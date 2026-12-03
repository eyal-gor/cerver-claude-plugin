# Cerver plugin (Agent Plugins format)

Lets bots in Rakazo, or any app that reads [Agent Plugins](https://agent-plugins.org), use your own computers through [Cerver](https://cerver.ai).

- **MCP server:** `https://gateway.cerver.ai/mcp` (streamable HTTP)
- **Sign-in:** OAuth 2.1 with PKCE and dynamic client registration. Click **Sign in**, sign in with Cerver, and choose what the app may do: look only, or run work. No key to paste.
- **Skill:** `cerver-pool`, which explains when and how to use the tools.

## Tools

| Tool | What it does |
| --- | --- |
| `cerver_start` | Account, computers it can use, next step |
| `list_computers` | Your pool: own machines and connected cloud providers |
| `find_computer` | Best computers for what the work needs |
| `ask_agent` / `get_answer` | Hand a task to Claude Code or Codex on a free computer |
| `start_computer` / `run` | Start a session and run shell commands |
| `move_session` | Move a running session to another computer |
| `stop_session` | End it; cloud computers turn off |
| `whoami` | Which account and project |

## Setup

1. Create a free account at [cerver.ai](https://cerver.ai) and connect a computer: `curl -fsSL https://cerver.ai/install.sh | bash`.
2. In Rakazo: **Integrations → + → From GitHub**, paste this folder's URL, **Connect**, then **Sign in**.
