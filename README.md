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

When the page is opened as a claude.ai artifact, it also offers the Claude account signed in on claude.ai, with no API key.

## Keys

- The key is sent only to its provider (`connect-src` in the page's Content-Security-Policy allows only the three API hosts).
- With "Remember on this device" off, the key is kept in memory and is lost when the tab closes. With it on, the key is stored in the browser's `localStorage` for this site.
- Usage is billed to the key's account.

## Options

- `{item}` in the prompt is replaced with each line. Without it, the line is appended to the end of the prompt.
- Reasoning effort: Anthropic `output_config.effort`; OpenAI `reasoning.effort`. Not offered for Gemini.
- Web search: Anthropic `web_search` tool; OpenAI `web_search` tool; Gemini `google_search` grounding. Sources are listed with each result.
- Concurrent requests: 1 to 5.
- Results: one row per line; selecting a row opens the full output. Copy table (tab-separated) and CSV download.

## Hosting

Any static host. The page is `index.html` plus `vendor/` (marked 12.0.2, DOMPurify 3.5.0).
