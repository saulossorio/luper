# Prompt Loop

Local tool that runs one prompt against each line of a list. Each line is sent as a separate request to the selected model; a request contains only the prompt and its own line.

Requests go through the AI command-line tools installed on the computer, signed in with the user's subscription. No API keys are used or stored.

## Providers

| Provider | CLI | Sign-in command |
|---|---|---|
| Anthropic | Claude Code (`claude`) | `claude auth login` |
| OpenAI | Codex CLI (`codex`) | `codex login` |

The model list for OpenAI comes from `codex debug models`. A request for a model that the account cannot use returns an error; no other model is used in its place.

## Requirements

- macOS or Windows
- Node.js 20 or later (https://nodejs.org, LTS version)
- At least one of the CLIs above, installed and signed in:
  - Claude Code: `npm i -g @anthropic-ai/claude-code`
  - Codex CLI: `npm i -g @openai/codex`

On Windows, run these commands in Command Prompt (`cmd`). PowerShell may block `npm` with an execution policy error.

## Start

| System | Launcher |
|---|---|
| macOS | Double-click `start.command` |
| Windows | Double-click `start.cmd` |

Or run `node server.mjs` and open `http://127.0.0.1:4317`.

The launchers open the page at `http://127.0.0.1:4317`. Closing the terminal window stops the server. Set `PORT` to use another port.

On first run, macOS may block `start.command` (right-click › Open), and Windows SmartScreen may block `start.cmd` (More info › Run anyway).

## Options

- `{item}` in the prompt is replaced with each line. Without it, the line is appended to the end of the prompt.
- Reasoning effort: values supported by the selected model.
- Web search: Claude Code `WebSearch`/`WebFetch` tools; Codex `web_search = "live"`.
- Concurrent requests: 1 to 3.
- Results: one row per line; selecting a row opens the full output. Copy table (tab-separated) and CSV download.

## Security

- The server listens on `127.0.0.1` only and rejects requests with any other `Host` header.
- API routes require a token generated at each start and embedded in the served page; other websites cannot call them.
- The CLIs run in an empty temporary directory. Claude Code runs with no tools except web search when enabled, no user settings and no MCP servers. Codex runs with a read-only sandbox and no saved session.
