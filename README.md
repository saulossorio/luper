# Luper

Web page that runs one prompt against each line of a list. Each line is sent as a separate request to the selected model; a request contains only the prompt and its own line.

The page is static and has no server. Requests go from the browser directly to the provider's API, using the API key entered on the page.

## Providers

| Provider | API | Key |
|---|---|---|
| Anthropic | Messages API | https://console.anthropic.com/settings/keys |
| OpenAI | Responses API | https://platform.openai.com/api-keys |
| Google Gemini | Gemini API | https://aistudio.google.com/apikey |

The model list comes from each provider's models endpoint for the entered key. A request for a model that the key cannot use returns an error; no other model is used in its place.

When the page is opened as a claude.ai artifact, it also offers the Claude account signed in on claude.ai, with no API key. On the GitHub Pages version, the provider "Claude (claude.ai account) ↗" opens that artifact (https://claude.ai/artifact/6CdEp8Fs8bYxJ44ityHfzN) in a new tab; it opens only for accounts it is shared with.

## Keys

- The key is sent only to its provider (`connect-src` in the page's Content-Security-Policy allows only the three API hosts).
- With "Remember on this device" off, the key is kept in memory and is lost when the tab closes. With it on, the key is stored in the browser's `localStorage` for this site.
- Usage is billed to the key's account.

## Options

- `{item}` in the prompt is replaced with each line. Without it, the line is appended to the end of the prompt.
- Reasoning effort: Anthropic `output_config.effort`; OpenAI `reasoning.effort`. Not offered for Gemini.
- Web search: Anthropic `web_search` tool; OpenAI `web_search` tool; Gemini `google_search` grounding. Sources are listed with each result.
- Defaults: reasoning effort medium ("default" sends no effort setting), web search on, 1 concurrent request.
- Concurrent requests: 1, 2, 3 or 5.

## Interface

- Sidebar: provider, API key, model, reasoning effort, web search, concurrent requests.
- Prompt and List side by side. The list box keeps one item per row, with every other row faintly shaded; "Remove duplicate lines" is off by default. After Run both fold into one line; Edit opens them again.
- Bottom bar, fixed to the window: a line with the state or a short error and the count, the progress bar, Edit (opens the prompt and list) and one main button that follows the run: Run → Stop while running → Continue after a stop (only unfinished lines) / Retry failed (only failed lines) / Run again after a finished run (shown after Edit or a setting change). Lines with a result are never sent again unless Run again is chosen; lines added later run on their own. The bar never changes size or position.
- Result window text: labels in soft teal boxes, numbers and years highlighted in teal, headings with a teal mark, roomy spacing, tables full width in a rounded box, notes in an amber box; single line breaks are kept.
- Results: one row per line with a state icon (queued, running, done, error, stopped). A row opens the full output; the ‹ › buttons next to Copy output or the arrow keys move between rows; sources and the prompt sent are folded under the output.
- Export: Copy table (tab-separated), Download CSV, Download Excel (.xlsx, written in the page; cells are cut at 32,767 characters).
- Header menu: Clear (a second click, "Confirm clear", erases the prompt, list, keys and settings Luper saved in the browser and resets the page to its defaults without reloading; light/dark mode is kept), light/dark switch (without a saved choice the system setting applies), Help. On narrow screens the three show as icons.
- Motion: every state change uses one short transition (180 ms); dialogs fade in and out; theme changes cross-fade. Turned off when the system asks for reduced motion.
- Help holds all explanations, including Test results: a comparison with the Claude app on a real research prompt, scored against CVM headcount data.

## Hosting

Any static host. The page is `index.html` plus `vendor/` (marked 12.0.2, DOMPurify 3.5.0). Published on GitHub Pages: https://saulossorio.github.io/luper/
