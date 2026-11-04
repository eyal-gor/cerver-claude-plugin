---
name: cerver-backend
description: Use when the user is building an app that needs an AI chat or AI feature for its own customers and wants to know what each customer costs, cap spend, or avoid putting a model key in the client. Wires the app to Cerver (cerver.ai) and uses the cerver MCP tools to try it.
---

# Cerver as the AI backend for an app

Cerver runs the model calls for an app's end customers. Each chat is a session
tagged with the customer, so the app owner can see cost per customer and cap
spend per project. The provider key stays in Cerver, never in the client.

## Setup

1. The user needs a project key (`ck_…`) from https://cerver.ai/dashboard.
   If `CERVER_KEY` isn't set, tell them to create a project there, copy its key,
   and run `export CERVER_KEY=ck_…` before starting Claude Code.
2. Check it works with the `whoami` tool.

## Try it

- `open_chat` with a `customer_id` (an id from their app, never an email or
  name) returns a `session_id`.
- `send_message` with that `session_id` returns the reply and its cost.
- If the result says "setup needed", no model ran: the project has no model
  key and no credits. Pass on the steps it gives (add a key in the dashboard,
  or at https://cerver.ai/quickstart#real-answers).

## Wiring it into their code

Server side only. Two HTTP calls to `https://gateway.cerver.ai`, with
`Authorization: Bearer $CERVER_KEY`:

1. `POST /v2/sessions` with
   `{"compute":{"provider":"online"},"metadata":{"session_type":"chat","external_user_id":"<customer uuid>"}}`
   → `session_id`. `external_user_id` must be a UUID.
2. `POST /v2/sessions/<session_id>/run-llm` with `{"input":"<message>"}` →
   a server-sent event stream: `text_delta` (reply text), `usage` (cost),
   `notice` (setup hints, don't show these to end users), `done`.

Cost per customer: `GET /v2/account/usage-by-customer?days=30`.
Full guide: https://cerver.ai/quickstart
