# Cerver: computers for your AI

Your AI can talk. Cerver lets it work.

Cerver turns your computers (the Mac mini under the desk, the Linux box, the
laptop) into one pool, and adds cloud computers on demand when yours are busy or
too small. Claude, ChatGPT, Cursor or any MCP client can then run commands on
them, or hand a task to Claude Code or Codex on the subscription you already pay
for.

- **Your machines:** connect a Mac or Linux box with one command.
- **More when you need it:** cloud computers on your own E2B or Vercel account,
  turned off when the job is done. Your first ones are free.
- **You decide what it may do:** look only or run work, which computers, for how long.

## Claude Code

```
/plugin marketplace add eyal-gor/cerver-claude-plugin
/plugin install cerver@cerver
```

Sign in with Cerver when asked. No key to paste.

## Any MCP client (claude.ai, ChatGPT, Cursor, …)

Add a remote MCP server with this address and sign in:

```
https://gateway.cerver.ai/mcp
```

## Just the skill

```
npx skills add eyal-gor/cerver-claude-plugin
```

The `cerver-pool` skill tells an agent how to use the pool: check what is free,
start a computer, run work or hand it to an agent, and stop when done.

## What is in this repo

| Folder | What |
|---|---|
| `plugins/cerver/` | Claude Code plugin: the remote MCP server + the `cerver-pool` skill |
| `agent-plugin/` | The same for Agent Plugins hosts |
| `mcp-server/` | `server.json` for the MCP Registry, and an older stdio server (`@cerver/mcp`) for the chat API |

MIT licensed. Website: https://cerver.ai · Support: https://cerver.ai/support
