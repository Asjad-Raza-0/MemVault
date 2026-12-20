// Shared Web-Standard HTTP router (Cloudflare Workers, Node.js, Docker).
import { SERVER, SUPPORTED, MAX_BODY, CORS, UserError } from "./config.js";
import { json, apiJson, rpcError } from "./utils.js";
import { authenticate, verifyAccess, csrfOk, tokenList, uiResponse } from "./core/auth.js";
import { ownerCtx } from "./core/permissions.js";
import { adminRoute, buildExportPayload } from "./api/admin.js";
import { handleMessage } from "./mcp/protocol.js";
import { oauthRoute, oauthErr } from "./oauth/server.js";
import { telegramWebhookRoute } from "./telegram/bot.js";

// ---------- routing ----------
async function route(request, env, exec) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method;
  const isApi = path === "/api" || path.indexOf("/api/") === 0;
  if (method === "OPTIONS") return new Response(null, { status: 204, headers: isApi ? {} : Object.assign({ "access-control-max-age": "86400" }, CORS) });

  if (path === "/health" && (method === "GET" || method === "HEAD")) {
    let up = false;
    try { await env.DB.prepare("SELECT 1 AS x").first(); up = true; } catch (e) { console.error("health db", String(e)); }
    return json({ ok: up, name: SERVER.name, version: SERVER.version }, up ? 200 : 503);
  }
  if (path === "/telegram/webhook" && method === "POST") return telegramWebhookRoute(request, env);
  if (path.indexOf("/.well-known/") === 0 || path.indexOf("/oauth/") === 0) {
    try { const o = await oauthRoute(request, env, path, method, exec); if (o) return o; }
    catch (e) { console.error("oauth error", e && e.stack ? e.stack : String(e)); return oauthErr("server_error", "Internal error.", 500); }
    return json({ error: "not_found" }, 404);
  }
  if (path === "/favicon.ico" && (method === "GET" || method === "HEAD")) return new Response(null, { status: 204, headers: { "cache-control": "public, max-age=86400" } });
  if (path === "/" && (method === "GET" || method === "HEAD") && !request.headers.get("authorization")) {
    const acc = request.headers.get("accept") || "";
    const isMcpProbe = /\bapplication\/json\b|\btext\/event-stream\b/i.test(acc) && !/\btext\/html\b/i.test(acc);
    const xrw = request.headers.get("x-requested-with");
    if (!isMcpProbe && xrw !== "memvault-ui" && xrw !== "agent-memory-ui") {
      return new Response(null, { status: 302, headers: { location: url.origin + "/app", "cache-control": "no-store" } });
    }
  }
  if (path === "/app" && (method === "GET" || method === "HEAD")) return uiResponse(method === "HEAD");
  if (!isApi && path !== "/" && path !== "/mcp" && path !== "/export") return json({ error: "not_found" }, 404);
  if (!tokenList(env).length) return json({ error: "server_not_configured" }, 503);
  let ctx = await authenticate(request, env, exec);
  if (!ctx && isApi) {
    const acc = await verifyAccess(request, env);
    if (acc) {
      if (!csrfOk(request)) return apiJson({ error: "csrf", message: "Cross-site write blocked." }, 403);
      ctx = ownerCtx(); ctx.via = "access"; ctx.email = acc.email;
    }
  }
  if (!ctx) {
    const rm = path === "/mcp" ? "/.well-known/oauth-protected-resource/mcp" : "/.well-known/oauth-protected-resource";
    return (isApi ? apiJson : json)({ error: "unauthorized" }, 401, { "www-authenticate": isApi ? 'Bearer realm="memvault"' : 'Bearer realm="memvault", resource_metadata="' + url.origin + rm + '"' });
  }

  if (isApi || path === "/export") {
    if (ctx.role !== "owner") return json({ error: "forbidden", message: "Owner token required." }, 403);
  }
  if (isApi) {
    try { return await adminRoute(request, env, path, ctx, exec); }
    catch (e) {
      if (e instanceof UserError) return apiJson({ error: "bad_request", message: e.message }, 400);
      console.error("admin error", e && e.stack ? e.stack : String(e));
      return apiJson({ error: "internal_error" }, 500);
    }
  }

  if (path === "/export") {
    if (method !== "GET") return json({ error: "method_not_allowed" }, 405, { allow: "GET" });
    return json(await buildExportPayload(env.DB), 200, { "content-disposition": 'attachment; filename="memvault-export.json"' });
  }

  if (method !== "POST") return new Response(null, { status: 405, headers: Object.assign({ allow: "POST, OPTIONS" }, CORS) });
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY) return json(rpcError(null, -32600, "Request too large"), 413);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(rpcError(null, -32600, "Request too large"), 413);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return json(rpcError(null, -32700, "Parse error"), 400); }

  const hdrVer = request.headers.get("mcp-protocol-version");
  const firstId = body && !Array.isArray(body) && typeof body === "object" ? body.id : null;
  if (hdrVer && SUPPORTED.indexOf(hdrVer) < 0) return json(rpcError(firstId, -32022, "Unsupported protocol version", { supported: SUPPORTED, requested: hdrVer }), 400);

  const isBatch = Array.isArray(body);
  const msgs = isBatch ? body : [body];
  if (!msgs.length || msgs.length > 20) return json(rpcError(null, -32600, "Invalid Request"), 400);
  if (!isBatch && body && typeof body === "object") {
    const hm = request.headers.get("mcp-method");
    if (hm && typeof body.method === "string" && hm !== body.method) return json(rpcError(firstId, -32020, "Mcp-Method header does not match request body"), 400);
    const hn = request.headers.get("mcp-name");
    if (hn && body.method === "tools/call" && body.params && body.params.name !== hn) return json(rpcError(firstId, -32020, "Mcp-Name header does not match request body"), 400);
  }
  const reqProfile = (url.searchParams.get("tools") || request.headers.get("x-memvault-tools") || env.MEMVAULT_TOOLS || "full").toLowerCase();
  ctx.toolProfile = reqProfile === "core" ? "core" : "full";
  const responses = [];
  for (const m of msgs) {
    const r = await handleMessage(m, env, hdrVer, ctx, exec);
    if (r) responses.push(r);
  }
  if (!responses.length) return new Response(null, { status: 202, headers: CORS });
  return json(isBatch ? responses : responses[0]);
}


export { route };
