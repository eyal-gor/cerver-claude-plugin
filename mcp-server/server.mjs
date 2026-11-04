#!/usr/bin/env node
// Cerver MCP server — makes Cerver a tool any agent can discover and call.
//
// Exposes the platform as three tools over the Model Context Protocol
// (stdio, JSON-RPC 2.0, newline-delimited — zero dependencies):
//
//   open_chat   → start a chat session for one of YOUR customers
//   send_message→ send a message, get the reply + what it cost
//   whoami      → which Cerver project this key is bound to
//
// An agent that speaks MCP can therefore pick Cerver as its AI backend
// without the developer wiring anything. Config (Claude Code / Cursor):
//
//   { "mcpServers": { "cerver": {
//       "command": "node",
//       "args": ["mcp/cerver/server.mjs"],
//       "env": { "CERVER_KEY": "ck_your_project_key" } } } }

const BASE = process.env.CERVER_BASE ?? "https://gateway.cerver.ai";
const KEY = process.env.CERVER_KEY ?? "";
const VERSION = "0.1.1";
const H = { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "User-Agent": `cerver-mcp/${VERSION}` };

// Cerver stores customer ids as UUIDs (so no emails or names land in the
// logs). Any other id is turned into a stable UUID by hashing it, so the
// same customer_id always maps to the same customer in the cost rollup.
import { createHash } from "node:crypto";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function customerUuid(id) {
  const raw = String(id).trim();
  if (UUID_RE.test(raw)) return raw.toLowerCase();
  const h = createHash("sha256").update("cerver-customer:" + raw).digest("hex");
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const TOOLS = [
  {
    name: "open_chat",
    description:
      "Open a Cerver chat session for one of your end-customers. Returns a session_id to pass to send_message. Cerver stores the conversation and attributes cost to this customer.",
    inputSchema: {
      type: "object",
      properties: {
        customer_id: { type: "string", description: "Your id for the end-customer this chat is for (e.g. 'cust_amy' or a UUID). Don't pass an email or a name. Cost is rolled up per customer_id." },
      },
      required: ["customer_id"],
    },
  },
  {
    name: "send_message",
    description: "Send a message in a Cerver chat session and get the assistant's reply plus what the message cost.",
    inputSchema: {
      type: "object",
      properties: {
        session_id: { type: "string", description: "The session_id returned by open_chat." },
        message: { type: "string", description: "The user's message." },
        model: { type: "string", description: "Optional model id. Defaults to a fast, cheap model." },
      },
      required: ["session_id", "message"],
    },
  },
  {
    name: "whoami",
    description: "Show which Cerver project this key is bound to (project slug + scope).",
    inputSchema: { type: "object", properties: {} },
  },
];

async function openChat({ customer_id }) {
  if (!customer_id) throw new Error("customer_id is required");
  const uuid = customerUuid(customer_id);
  const r = await fetch(`${BASE}/v2/sessions`, {
    method: "POST",
    headers: H,
    body: JSON.stringify({ compute: { provider: "online" }, metadata: { session_type: "chat", external_user_id: uuid } }),
  });
  if (!r.ok) throw new Error(`open_chat failed (HTTP ${r.status}): ${await r.text()}`);
  const s = await r.json();
  return `session_id: ${s.session_id}\ncustomer: ${customer_id} (stored as ${uuid})`;
}

async function sendMessage({ session_id, message, model }) {
  const r = await fetch(`${BASE}/v2/sessions/${session_id}/run-llm`, {
    method: "POST",
    headers: H,
    body: JSON.stringify({ input: message, model: model ?? "claude-haiku-4-5-20251001" }),
  });
  if (!r.ok) throw new Error(`send_message failed (HTTP ${r.status}): ${await r.text()}`);
  // run-llm streams SSE: text_delta (reply), usage (cost), error, done.
  let buf = "", reply = "", cost = null, err = null, notice = null;
  for await (const chunk of r.body) {
    buf += Buffer.from(chunk).toString();
    const frames = buf.split("\n\n");
    buf = frames.pop() ?? "";
    for (const f of frames) {
      const ev = /event: (.*)/.exec(f)?.[1];
      const data = /data: (.*)/.exec(f)?.[1];
      if (!ev || !data) continue;
      if (ev === "text_delta") reply += JSON.parse(data).content ?? "";
      else if (ev === "usage") cost = JSON.parse(data).cost_estimate_usd ?? null;
      else if (ev === "error") err = JSON.parse(data).message;
      else if (ev === "notice") notice = JSON.parse(data).message ?? null;
    }
  }
  if (err) throw new Error(err);
  // A notice means no model ran (a demo reply): tell the agent how to fix it.
  const costText = cost ? (cost < 0.01 ? cost.toFixed(5) : cost.toFixed(4)) : "0";
  return `${reply}\n\n— cost: $${costText}` + (notice ? `\n— setup needed: ${notice}` : "");
}

async function whoami() {
  const r = await fetch(`${BASE}/v2/auth/whoami`, { headers: { Authorization: H.Authorization } });
  if (!r.ok) throw new Error(`whoami failed (HTTP ${r.status})`);
  const w = await r.json();
  return `project: ${w.project_slug}\nscope: ${w.scope}\nkey: ${w.key_label}`;
}

const HANDLERS = { open_chat: openChat, send_message: sendMessage, whoami };

// ---- minimal MCP/JSON-RPC stdio transport (newline-delimited) ----
function send(msg) { process.stdout.write(JSON.stringify(msg) + "\n"); }
function ok(id, result) { send({ jsonrpc: "2.0", id, result }); }
function fail(id, message) { send({ jsonrpc: "2.0", id, error: { code: -32000, message } }); }

async function handle(msg) {
  const { id, method, params } = msg;
  if (method === "initialize") {
    return ok(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "cerver", version: VERSION },
    });
  }
  if (method === "notifications/initialized") return; // no response
  if (method === "tools/list") return ok(id, { tools: TOOLS });
  if (method === "tools/call") {
    const fn = HANDLERS[params?.name];
    if (!fn) return fail(id, `unknown tool: ${params?.name}`);
    if (!KEY) return fail(id, "CERVER_KEY is not set — put your project key (ck_…) in the server env.");
    try {
      const text = await fn(params.arguments ?? {});
      return ok(id, { content: [{ type: "text", text }] });
    } catch (e) {
      return ok(id, { content: [{ type: "text", text: `error: ${e.message}` }], isError: true });
    }
  }
  if (id !== undefined) fail(id, `unknown method: ${method}`);
}

let inbuf = "";
process.stdin.on("data", (d) => {
  inbuf += d.toString();
  let nl;
  while ((nl = inbuf.indexOf("\n")) >= 0) {
    const line = inbuf.slice(0, nl).trim();
    inbuf = inbuf.slice(nl + 1);
    if (line) Promise.resolve(JSON.parse(line)).then(handle).catch((e) => process.stderr.write(String(e) + "\n"));
  }
});
