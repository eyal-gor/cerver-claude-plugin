# Cerver MCP server

Makes Cerver a tool any MCP-speaking agent (Claude Code, Cursor, Windsurf, …)
can **discover and call** — so an agent can use Cerver as its AI backend
without the developer wiring anything by hand.

Three tools:

| tool | what it does |
|------|--------------|
| `open_chat` | start a chat session for one of your end-customers → `session_id` |
| `send_message` | send a message, get the reply **and what it cost** |
| `whoami` | which Cerver project this key is bound to |

Zero dependencies — plain Node (stdio, JSON-RPC 2.0).

## Add it

Get a project key (`ck_…`) from your [dashboard](https://cerver.ai/dashboard) →
API keys, then add to your agent's MCP config:

```json
{
  "mcpServers": {
    "cerver": {
      "command": "npx",
      "args": ["-y", "@cerver/mcp"],
      "env": { "CERVER_KEY": "ck_your_project_key" }
    }
  }
}
```

Claude Code: `claude mcp add cerver -e CERVER_KEY=ck_… -- npx -y @cerver/mcp`

No key and no credits yet? You get a short demo reply at $0, and the tool
result says what to add to get real answers.

## Try it without an agent

```bash
CERVER_KEY=ck_… printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
  '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"whoami","arguments":{}}}' \
  | node server.mjs
```

Every chat is tagged with the `customer_id` you pass, so cost rolls up
per end-customer in your dashboard. Your provider key stays in the project
vault — Cerver runs the model with it; it never reaches the agent.
