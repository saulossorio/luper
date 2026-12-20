# Luper — instructions for agents

One static page (`index.html` + `vendor/`) that sends one prompt per list line to Anthropic, OpenAI or Gemini from the browser, with the user's own API key. No server, no build step.

## Two copies, always both
Every change goes to both:
1. **GitHub Pages** — commit and push to `main` (repo `saulossorio/luper`); wait until https://saulossorio.github.io/luper/ serves the new version before reporting.
2. **claude.ai artifact** — https://claude.ai/artifact/6CdEp8Fs8bYxJ44ityHfzN. Publish a copy of `index.html` **without the Content-Security-Policy meta line**, with `vendor/marked.min.js` and `vendor/purify.min.js` as files. Keep its capabilities (`sample` with web search, `downloads`).

Bump `VERSION` in `index.html` (semver) on every change and report "published as X.Y.Z".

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

## Testing
- Use Playwright with a mocked `https://api.anthropic.com/**` (models + messages) and a simulated `window.claude` for the artifact mode; check: no console errors, run completes, Retry failed works with inputs folded, exports enable, no horizontal scroll at 390px.
- Accuracy tests use a real long prompt and a real list, scored against public data (e.g. CVM FRE headcount). Results are summarised in Help › Test results; private company names are never published.
