# Luper — instructions for agents

One static page (`index.html` + `vendor/`) that sends one prompt per list line to Anthropic, OpenAI or Gemini from the browser, with the user's own API key. No server, no build step.

## Two copies, always both (no automatic sync)
The claude.ai artifact does **not** follow GitHub. Every change, however small, goes to both, with the same version:

1. Bump `VERSION` in `index.html` (semver). Update README.md / Help text if behaviour changed.
2. **GitHub Pages:** commit and push to `main` (repo `saulossorio/luper`, author = GitHub noreply address). Wait until `curl -s https://saulossorio.github.io/luper/ | grep "VERSION = 'X.Y.Z'"` matches before reporting.
3. **claude.ai artifact** https://claude.ai/artifact/6CdEp8Fs8bYxJ44ityHfzN:
   - Build the copy: `grep -v 'http-equiv="Content-Security-Policy"' index.html > <scratch>/luper.html` (the CSP meta line breaks the artifact runtime).
   - In a new conversation, first `Artifact read` that URL (a publish to an artifact not read in the conversation is refused), then publish with `url` = that link, `file_path` = the copy, and `files` = `{"vendor/marked.min.js": ..., "vendor/purify.min.js": ...}`.
   - Omit `capabilities` so the stored ones carry forward (`sample` with `webSearch: true`, `downloads`). Never pass `{}`.
4. **Verify sync:** `Artifact read` the URL, strip the runtime wrapper, and compare with `index.html` minus the CSP line; both must show the same `VERSION`.
5. Report "published as X.Y.Z" (both copies).

## How the page decides the access mode
If `window.claude.use` exists (opened as a claude.ai artifact), the provider "Claude (claude.ai account)" is added and selected by default; requests use `claude.use('sample')` with `cache: false`, and CSV/Excel go through `claude.use('downloads')`. Otherwise only the API-key providers appear. The provider choice is stored only when the user changes it (`lu:prov`).

## Rules
- Never fall back to another model; a model error stops the run.
- The version number next to the title is a hidden link to the other copy; keep it discreet.
- No explanatory text on the main screen; explanations go in Help. Labels are short and plain; no marketing copy.
- Every state change gets a short transition (`--t`, `--ease`); no instant flashes or reloads. Respect prefers-reduced-motion.
- Check visual changes in WebKit too (the owner uses Safari) and at 390px width.
- One primary action (Run). Secondary controls (Collapse, Edit, Help, theme) are quiet text, not buttons that look like calls to action.
- Icons are SVG masks in CSS (`--ic-*` variables, `data:` URIs allowed by `img-src`). No external scripts beyond `vendor/`.
- Light and dark tokens live on `:root`; the theme switch sets `data-theme` and stores `lu:theme`.
- `localStorage` keys use the `lu:` prefix and every access is wrapped in try/catch.

## Bottom bar modes
`#dock[data-mode]`: ready (Stop | Run), stopped (Stop | Continue), done (Edit | Done), failed (Edit | Retry failed). Change them only through `setMode()`. Before changing this, walk every path (stop mid-run, continue, edit, setting change, Clear, retry, open folded inputs) and keep the two buttons and the count at fixed widths.

## Testing
- Use Playwright with a mocked `https://api.anthropic.com/**` (models + messages) and a simulated `window.claude` for the artifact mode; check: no console errors, run completes, Retry failed works with inputs folded, exports enable, no horizontal scroll at 390px.
- Accuracy tests use a real long prompt and a real list, scored against public data (e.g. CVM FRE headcount). Results are summarised in Help › Test results; private company names are never published.
