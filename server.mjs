#!/usr/bin/env node
// Prompt Loop local server.
// Serves the page on 127.0.0.1 and runs one CLI request per list line
// (Claude Code, Codex CLI) using the subscription each CLI is signed in with.
// No API keys are used or stored.

import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(DIR, 'public');
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 4317;
const TOKEN = crypto.randomBytes(24).toString('hex');
const TIMEOUT_MS = 10 * 60 * 1000;
const MAX_BODY = 512 * 1024;

// Empty working directory: the CLIs never start inside a user folder.
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-loop-'));
process.on('exit', () => { try { fs.rmSync(WORK, { recursive: true, force: true }); } catch {} });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));

const IS_WIN = process.platform === 'win32';
const EXTRA_PATH = IS_WIN
  ? [process.env.APPDATA && path.join(process.env.APPDATA, 'npm'), path.join(os.homedir(), '.local', 'bin')]
  : ['/opt/homebrew/bin', '/usr/local/bin', path.join(os.homedir(), '.local/bin')];
const PATH_KEY = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
const ENV = { ...process.env, [PATH_KEY]: [process.env[PATH_KEY], ...EXTRA_PATH].filter(Boolean).join(path.delimiter) };

// ---------- CLI resolution ----------
// macOS/Linux: the CLI name is run directly.
// Windows: npm installs .cmd shims, which Node cannot run without a shell.
// The real entry point is resolved instead (a native .exe on PATH, or the
// package's JS file run with this Node), so no shell ever parses arguments.
const NPM_PKG = { claude: '@anthropic-ai/claude-code', codex: '@openai/codex' };
const resolved = {};

function spawnRaw(cmd, args) {
  return new Promise((resolve) => {
    let out = '';
    let child;
    try { child = spawn(cmd, args, { env: ENV, windowsHide: true }); } catch { return resolve(''); }
    child.stdout.on('data', (d) => { out += d; });
    child.on('error', () => resolve(''));
    child.on('close', () => resolve(out));
  });
}

async function resolveBin(name) {
  if (!IS_WIN) return { cmd: name, pre: [] };
  if (resolved[name]) return resolved[name];
  const found = (await spawnRaw('where.exe', [name])).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const exe = found.find((p) => /\.exe$/i.test(p));
  if (exe) return (resolved[name] = { cmd: exe, pre: [] });
  const roots = new Set();
  found.filter((p) => /\.(cmd|ps1)$/i.test(p) || !path.extname(p)).forEach((p) => roots.add(path.join(path.dirname(p), 'node_modules')));
  if (process.env.APPDATA) roots.add(path.join(process.env.APPDATA, 'npm', 'node_modules'));
  roots.add(path.join(path.dirname(process.execPath), 'node_modules'));
  for (const root of roots) {
    try {
      const dir = path.join(root, NPM_PKG[name]);
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      const rel = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin && pkg.bin[name];
      if (!rel) continue;
      const full = path.join(dir, rel);
      if (!fs.existsSync(full)) continue;
      return (resolved[name] = /\.exe$/i.test(full) ? { cmd: full, pre: [] } : { cmd: process.execPath, pre: [full] });
    } catch {}
  }
  return null;
}

// ---------- process helper ----------
async function run(name, args, opts = {}) {
  const bin = await resolveBin(name);
  if (!bin) return { code: -1, out: '', err: `${name} not found`, spawnError: true };
  return runResolved(bin.cmd, [...bin.pre, ...args], opts);
}

function runResolved(cmd, args, { input = '', signal, timeout = TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    let out = '', err = '', done = false;
    let child;
    try {
      child = spawn(cmd, args, { cwd: WORK, env: ENV, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    } catch (e) {
      return resolve({ code: -1, out: '', err: String(e.message || e), spawnError: true });
    }
    const finish = (r) => { if (!done) { done = true; clearTimeout(t); signal?.removeEventListener('abort', onAbort); resolve(r); } };
    const onAbort = () => { child.kill('SIGTERM'); finish({ code: -1, out, err, aborted: true }); };
    const t = setTimeout(() => { child.kill('SIGTERM'); finish({ code: -1, out, err, timedOut: true }); }, timeout);
    signal?.addEventListener('abort', onAbort);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => finish({ code: -1, out, err: String(e.message || e), spawnError: e.code === 'ENOENT' }));
    child.on('close', (code) => finish({ code, out, err }));
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

function lastLine(s, re) {
  const lines = s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) if (!re || re.test(lines[i])) return lines[i];
  return '';
}

// ---------- providers ----------
const PROVIDERS = {
  claude: {
    name: 'Anthropic',
    cli: 'Claude Code',
    bin: 'claude',
    login: 'claude auth login',
    async status() {
      const r = await run('claude', ['auth', 'status'], { timeout: 20000 });
      if (r.spawnError) return { installed: false };
      try { return { installed: true, signedIn: !!JSON.parse(r.out).loggedIn }; } catch { return { installed: true, signedIn: r.code === 0 }; }
    },
    async models() {
      const efforts = ['low', 'medium', 'high', 'xhigh', 'max'];
      return [
        { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', efforts },
        { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', efforts },
        { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', efforts: [] }
      ];
    },
    async ask({ prompt, model, effort, web }, signal) {
      const args = ['-p', '--model', model, '--output-format', 'json', '--no-session-persistence',
        '--setting-sources', '', '--strict-mcp-config', '--tools', web ? 'WebSearch,WebFetch' : ''];
      if (web) args.push('--allowedTools', 'WebSearch', 'WebFetch');
      if (effort) args.push('--effort', effort);
      const r = await run('claude', args, { input: prompt, signal });
      if (r.aborted) return { error: 'cancelled' };
      if (r.timedOut) return { error: 'timeout', message: 'Request exceeded 10 minutes.' };
      if (r.spawnError) return { error: 'not_installed', message: 'Claude Code is not installed.' };
      let j = null;
      try { j = JSON.parse(lastLine(r.out, /^\{/)); } catch {}
      if (!j) return { error: 'failed', message: (lastLine(r.err) || lastLine(r.out) || 'Claude Code returned no output.').slice(0, 500) };
      const used = Object.keys(j.modelUsage || {});
      const raw = (r.err + '\n' + r.out);
      if (/unrecognized_model|model.*not (found|available)|not available on your plan/i.test(raw) && !used.includes(model)) {
        return { error: 'model_unavailable', message: `${model} is not available on this account.` };
      }
      if (j.is_error || j.terminal_reason !== 'completed') {
        const msg = typeof j.result === 'string' && j.result ? j.result : (lastLine(r.err) || j.terminal_reason || 'Request failed.');
        if (/rate.?limit|usage limit|limit reached/i.test(msg)) return { error: 'rate_limited', message: msg.slice(0, 500) };
        if (/log ?in|auth|credential/i.test(msg)) return { error: 'signed_out', message: 'Claude Code is not signed in. Run: claude auth login' };
        return { error: 'failed', message: msg.slice(0, 500) };
      }
      const u = (j.modelUsage || {})[model];
      if (!u) return { error: 'model_unavailable', message: `Response came from ${used.join(', ') || 'an unknown model'}, not ${model}. Output discarded.` };
      return { text: String(j.result || ''), model, truncated: j.stop_reason === 'max_tokens' };
    }
  },

  codex: {
    name: 'OpenAI',
    cli: 'Codex CLI',
    bin: 'codex',
    login: 'codex login',
    async status() {
      const r = await run('codex', ['login', 'status'], { timeout: 20000 });
      if (r.spawnError) return { installed: false };
      return { installed: true, signedIn: r.code === 0 && /logged in/i.test(r.out + r.err) };
    },
    async models() {
      const r = await run('codex', ['debug', 'models'], { timeout: 30000 });
      if (r.code !== 0) return [];
      try {
        // "ultra" and "persistent" delegate or run for hours: excluded.
        const skip = new Set(['ultra', 'persistent']);
        return JSON.parse(r.out).models
          .filter((m) => m.visibility === 'list')
          .map((m) => ({ id: m.slug, name: m.display_name, efforts: (m.supported_reasoning_levels || []).map((e) => e.effort).filter((e) => !skip.has(e)) }));
      } catch { return []; }
    },
    async ask({ prompt, model, effort, web }, signal) {
      const outFile = path.join(WORK, 'codex-' + crypto.randomBytes(8).toString('hex') + '.txt');
      const args = ['exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-C', WORK, '-m', model, '--json', '-o', outFile];
      if (effort) args.push('-c', `model_reasoning_effort="${effort}"`);
      args.push('-c', web ? 'web_search="live"' : 'web_search="disabled"');
      args.push('-');
      const r = await run('codex', args, { input: prompt, signal });
      let text = '';
      try { text = fs.readFileSync(outFile, 'utf8'); fs.rmSync(outFile, { force: true }); } catch {}
      if (r.aborted) return { error: 'cancelled' };
      if (r.timedOut) return { error: 'timeout', message: 'Request exceeded 10 minutes.' };
      if (r.spawnError) return { error: 'not_installed', message: 'Codex CLI is not installed.' };
      const events = r.out.split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
      const errEv = events.filter((e) => e.type === 'error' || e.type === 'turn.failed').pop();
      const errMsg = (errEv && (errEv.message || errEv.error?.message)) || lastLine(r.err, /error/i);
      if (r.code !== 0 || !text.trim()) {
        const m = String(errMsg || 'Codex CLI returned no output.');
        if (/refresh|sign in|log ?in|unauthori[sz]ed|401/i.test(m)) return { error: 'signed_out', message: 'Codex CLI is not signed in. Run: codex login' };
        if (/model.*(not (found|supported|available|exist))|does not exist|unsupported model|invalid model/i.test(m)) return { error: 'model_unavailable', message: `${model} is not available on this account.` };
        if (/rate.?limit|usage limit|quota|429/i.test(m)) return { error: 'rate_limited', message: m.slice(0, 500) };
        return { error: 'failed', message: m.slice(0, 500) };
      }
      return { text, model };
    }
  }
};

// ---------- HTTP ----------
function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const STATIC = {
  '/vendor/marked.min.js': 'text/javascript; charset=utf-8',
  '/vendor/purify.min.js': 'text/javascript; charset=utf-8'
};

const server = http.createServer(async (req, res) => {
  // Only this machine, only this origin: blocks DNS rebinding and requests from other websites.
  const okHosts = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
  if (!okHosts.includes(req.headers.host)) return send(res, 403, { error: 'forbidden' });
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8').replace('__TOKEN__', TOKEN);
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    return send(res, 200, html, 'text/html; charset=utf-8');
  }
  if (req.method === 'GET' && STATIC[url.pathname]) {
    return send(res, 200, fs.readFileSync(path.join(PUBLIC, url.pathname)), STATIC[url.pathname]);
  }

  if (!url.pathname.startsWith('/api/')) return send(res, 404, { error: 'not_found' });
  if (req.headers['x-token'] !== TOKEN) return send(res, 403, { error: 'forbidden' });

  if (req.method === 'GET' && url.pathname === '/api/providers') {
    const list = await Promise.all(Object.entries(PROVIDERS).map(async ([id, p]) => {
      const st = await p.status();
      const models = st.installed && st.signedIn ? await p.models() : [];
      return { id, name: p.name, cli: p.cli, login: p.login, ...st, models };
    }));
    return send(res, 200, { providers: list });
  }

  if (req.method === 'POST' && url.pathname === '/api/run') {
    let body = '';
    for await (const c of req) { body += c; if (body.length > MAX_BODY) return send(res, 413, { error: 'prompt_too_large', message: 'Prompt exceeds 512 KB.' }); }
    let p;
    try { p = JSON.parse(body); } catch { return send(res, 400, { error: 'bad_request' }); }
    const prov = PROVIDERS[p.provider];
    if (!prov || typeof p.prompt !== 'string' || !p.prompt.trim() || typeof p.model !== 'string' || !/^[\w.\-]+$/.test(p.model)) return send(res, 400, { error: 'bad_request' });
    if (p.effort && !/^[a-z]+$/.test(p.effort)) return send(res, 400, { error: 'bad_request' });
    const ctl = new AbortController();
    res.on('close', () => { if (!res.writableEnded) ctl.abort(); });
    const t0 = Date.now();
    const out = await prov.ask({ prompt: p.prompt, model: p.model, effort: p.effort || '', web: !!p.web }, ctl.signal);
    if (ctl.signal.aborted) return;
    return send(res, 200, { ...out, ms: Date.now() - t0 });
  }

  return send(res, 404, { error: 'not_found' });
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Port ${PORT} is in use. Prompt Loop may already be running at http://127.0.0.1:${PORT}`);
  else console.error(e.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  const url = `http://127.0.0.1:${PORT}`;
  console.log(`Prompt Loop running at ${url}  (close this window or press Ctrl+C to stop)`);
  if (process.env.OPEN_BROWSER === '1') {
    const [cmd, args] = IS_WIN ? ['explorer.exe', [url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    try { spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true }).unref(); } catch {}
  }
});
