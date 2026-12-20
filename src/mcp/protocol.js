// MCP JSON-RPC 2.0 handler (legacy 2024-11-05..2025-11-25 and stateless 2026-07-28).
import { SERVER, LEGACY, MODERN, SUPPORTED, instructionsFor, UserError } from "../config.js";
import { rpcError } from "../utils.js";
import { HANDLERS, toolsFor } from "./tools.js";
import { RESOURCES, RESOURCE_TEMPLATES, PROMPTS, readResource, getPrompt } from "./resources.js";
import { checkRate, auditRow } from "../core/audit.js";

// ---------- MCP / JSON-RPC ----------
function isModern(hdr, params) {
  const v = hdr || (params && params._meta && params._meta["io.modelcontextprotocol/protocolVersion"]) || "";
  return typeof v === "string" && v >= MODERN;
}
function serverMeta() { return { "io.modelcontextprotocol/serverInfo": { name: SERVER.name, version: SERVER.version } }; }

async function handleMessage(msg, env, hdrVer, ctx, exec) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return rpcError(null, -32600, "Invalid Request");
  if (typeof msg.method !== "string") {
    if ("result" in msg || "error" in msg) return null; // a response from the client: ignore
    return rpcError(msg.id, -32600, "Invalid Request");
  }
  if (!("id" in msg)) return null; // notification
  const id = msg.id;
  const params = msg.params && typeof msg.params === "object" && !Array.isArray(msg.params) ? msg.params : {};
  const modern = isModern(hdrVer, params);
  const ok = function (result) {
    if (modern) { result.resultType = "complete"; result._meta = Object.assign({}, result._meta || {}, serverMeta()); }
    return { jsonrpc: "2.0", id: id, result: result };
  };
  const ttl = function (r) { if (modern) { r.ttlMs = 60000; r.cacheScope = "private"; } return r; };
  const caps = {
    tools: { listChanged: false },
    resources: { listChanged: false },
    prompts: { listChanged: false }
  };
  switch (msg.method) {
    case "initialize": {
      const req = params.protocolVersion;
      const ver = LEGACY.indexOf(req) >= 0 ? req : LEGACY[LEGACY.length - 1];
      return { jsonrpc: "2.0", id: id, result: { protocolVersion: ver, capabilities: caps, serverInfo: { name: SERVER.name, title: SERVER.title, version: SERVER.version }, instructions: instructionsFor(ctx) } };
    }
    case "server/discover":
      return ok({ supportedVersions: SUPPORTED, capabilities: caps, serverInfo: { name: SERVER.name, title: SERVER.title, version: SERVER.version }, instructions: instructionsFor(ctx), ttlMs: 60000, cacheScope: "private" });
    case "ping":
      return { jsonrpc: "2.0", id: id, result: {} };
    case "tools/list":
      return ok(ttl({ tools: toolsFor(ctx) }));
    case "resources/list":
      return ok(ttl({ resources: RESOURCES }));
    case "resources/templates/list":
      return ok(ttl({ resourceTemplates: RESOURCE_TEMPLATES }));
    case "resources/read": {
      try {
        await checkRate(env.DB, ctx);
        const res = await readResource(params.uri, env.DB, ctx, env);
        return ok(res);
      } catch (e) {
        if (e instanceof UserError) return rpcError(id, -32002, e.message);
        console.error("resource error", params.uri, e && e.stack ? e.stack : String(e));
        return rpcError(id, -32603, "Failed to read resource.");
      }
    }
    case "prompts/list":
      return ok(ttl({ prompts: PROMPTS }));
    case "prompts/get": {
      try {
        await checkRate(env.DB, ctx);
        const res = await getPrompt(params.name, params.arguments || {}, env.DB, ctx, env);
        return ok(res);
      } catch (e) {
        if (e instanceof UserError) return rpcError(id, -32602, e.message);
        console.error("prompt error", params.name, e && e.stack ? e.stack : String(e));
        return rpcError(id, -32603, "Failed to render prompt.");
      }
    }
    case "tools/call": {
      const name = params.name;
      const handler = typeof name === "string" && Object.prototype.hasOwnProperty.call(HANDLERS, name) ? HANDLERS[name] : null;
      if (!handler) return rpcError(id, -32602, "Unknown tool: " + String(name));
      const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? params.arguments : {};
      let result, good = true, detail = "";
      try {
        await checkRate(env.DB, ctx);
        const text = await handler(env.DB, args, ctx, env, exec);
        result = { content: [{ type: "text", text: text }], isError: false };
      } catch (e) {
        good = false;
        if (e instanceof UserError) { detail = e.message; result = { content: [{ type: "text", text: e.message }], isError: true }; }
        else {
          detail = "internal error";
          console.error("tool error", name, e && e.stack ? e.stack : String(e));
          result = { content: [{ type: "text", text: "Memory storage error. Retry once; if it keeps failing, tell the user (the memory service may be down)." }], isError: true };
        }
      }
      const p = auditRow(env.DB, ctx, name, args, good, detail);
      if (exec && exec.waitUntil) exec.waitUntil(p); else await p;
      return ok(result);
    }
    default:
      return rpcError(id, -32601, "Method not found: " + msg.method);
  }
}


export { isModern, serverMeta, handleMessage };
