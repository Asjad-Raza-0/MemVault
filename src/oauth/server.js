// OAuth 2.1 & 2.0 server (DCR, CIMD, PKCE S256/plain, token rotation, revoke, consent UI).
import { LEVELS, CORS } from "../config.js";
import { nowIso, clip, parseList, toHex, b64url } from "../utils.js";
import { buildCtx } from "../core/permissions.js";
import { checkIpRate } from "../core/audit.js";
import { sha256, tokenList, isOwnerToken, b64urlToBytes, verifyAccess } from "../core/auth.js";
import { adminAudit } from "../api/admin.js";
import { getTgConfig, createApprovalRequest, tgNotifyOAuthConnect } from "../telegram/bot.js";

// ---------- OAuth 2.1 & 2.0 for ANY remote-MCP client (Lovable, Claude, ChatGPT, Antigravity, Cursor, Windsurf, CIMD, DCR) ----------
const OAUTH_ACCESS_TTL = 3600, OAUTH_REFRESH_TTL = 60 * 86400, OAUTH_CODE_TTL = 600;
const ALLOWED_IDE_SCHEMES = ["vscode:", "vscode-insiders:", "cursor:", "windsurf:", "antigravity:", "claude:", "chatgpt:", "raycast:", "zed:", "kiro:", "trae:"];
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function oauthJson(obj, status, extra) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: Object.assign({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", pragma: "no-cache" }, CORS, extra || {}) });
}
function oauthErr(code, desc, status) { return oauthJson({ error: code, error_description: desc }, status || 400); }
function randToken(prefix) { const b = new Uint8Array(32); crypto.getRandomValues(b); return prefix + b64url(b); }
function protectedResourceMeta(origin, path) {
  const isMcp = !path || path === "/.well-known/oauth-protected-resource/mcp" || path.indexOf("/mcp") >= 0;
  const res = isMcp ? (origin + "/mcp") : origin;
  return { resource: res, authorization_servers: [origin], bearer_methods_supported: ["header"], scopes_supported: ["memory", "read", "write", "mcp:tools"], resource_name: "MemVault" };
}
function authServerMeta(origin) {
  return {
    issuer: origin,
    authorization_endpoint: origin + "/oauth/authorize",
    token_endpoint: origin + "/oauth/token",
    registration_endpoint: origin + "/oauth/register",
    revocation_endpoint: origin + "/oauth/revoke",
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256", "plain"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    scopes_supported: ["memory", "read", "write", "mcp:tools"],
    authorization_response_iss_parameter_supported: true,
    client_id_metadata_document_supported: true
  };
}
function isLoopbackHost(h) {
  h = String(h || "").toLowerCase();
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h === "::1";
}
function isBlockedPrivateHost(h) {
  h = String(h || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || isLoopbackHost(h)) return false;
  if (h === "0.0.0.0" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const p = h.split(".").map(Number);
    if (p.some(function (n) { return n > 255; })) return true;
    if (p[0] === 0 || p[0] === 10 || p[0] === 127) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true;
    return false;
  }
  if (h.indexOf(":") >= 0) return true; // block raw IPv6 literals except [::1]
  return h.indexOf(".") < 0;
}
function redirectAllowed(u, env) {
  if (!u || typeof u !== "string" || u.length > 500) return false;
  if (env && env.OAUTH_REDIRECT_ALLOW && String(env.OAUTH_REDIRECT_ALLOW).split(",").map(function (x) { return x.trim(); }).indexOf(u) >= 0) return true;
  let x;
  try { x = new URL(u); } catch (e) { return false; }
  if (x.hash || x.username || x.password) return false;
  const h = x.hostname.toLowerCase();
  if (env && env.OAUTH_REDIRECT_DENY) {
    const deny = String(env.OAUTH_REDIRECT_DENY).toLowerCase().split(",").map(function (d) { return d.trim(); }).filter(Boolean);
    if (deny.some(function (d) { return h === d || h.endsWith("." + d) || u.toLowerCase().indexOf(d) === 0; })) return false;
  }
  if (x.protocol === "https:") {
    if (isLoopbackHost(h)) return true;
    return !isBlockedPrivateHost(h);
  }
  if (x.protocol === "http:") return isLoopbackHost(h);
  return ALLOWED_IDE_SCHEMES.indexOf(x.protocol.toLowerCase()) >= 0;
}
function redirectMatches(allowedList, ru) {
  if (!ru || !Array.isArray(allowedList)) return false;
  if (allowedList.indexOf(ru) >= 0) return true;
  let u;
  try { u = new URL(ru); } catch (e) { return false; }
  const h = u.hostname.toLowerCase();
  const isLoopback = (u.protocol === "http:" || u.protocol === "https:") && isLoopbackHost(h);
  if (!isLoopback) return false;
  return allowedList.some(function (a) {
    try {
      const x = new URL(a);
      return x.protocol === u.protocol && x.hostname.toLowerCase() === h && x.pathname === u.pathname && (!x.port || x.port === u.port);
    } catch (e) { return false; }
  });
}
function inferAppName(ru) {
  try {
    const x = new URL(ru);
    const p = x.protocol.toLowerCase();
    if (p === "vscode:" || p === "vscode-insiders:") return "VS Code";
    if (p === "cursor:") return "Cursor";
    if (p === "windsurf:") return "Windsurf";
    if (p === "antigravity:") return "Antigravity";
    if (p === "claude:") return "Claude Desktop";
    if (p === "chatgpt:") return "ChatGPT Desktop";
    if (p === "raycast:") return "Raycast";
    if (p === "zed:") return "Zed";
    if (p === "kiro:") return "Kiro";
    if (p === "trae:") return "Trae";
    const h = x.hostname.toLowerCase();
    if (h === "lovable.dev" || h.endsWith(".lovable.dev") || h === "lovable.app" || h.endsWith(".lovable.app") || h.endsWith(".lovableproject.com")) return "Lovable";
    if (h === "chatgpt.com" || h === "chat.openai.com" || h === "platform.openai.com") return "ChatGPT";
    if (h === "claude.ai" || h === "claude.com") return "Claude";
    if (h === "antigravity.google") return "Antigravity";
    if (h === "cursor.com" || h === "cursor.sh" || h.endsWith(".cursor.sh")) return "Cursor";
    if (h === "windsurf.com" || h === "codeium.com") return "Windsurf";
    if (h === "replit.com" || h.endsWith(".replit.com")) return "Replit";
    if (h === "bolt.new" || h === "stackblitz.com") return "Bolt";
    if (h === "v0.dev" || h === "v0.app") return "v0";
    if (h === "vscode.dev" || h === "insiders.vscode.dev") return "VS Code";
    if (h === "zapier.com" || h.endsWith(".zapier.com")) return "Zapier";
    if (h === "make.com" || h.endsWith(".make.com")) return "Make";
    if (h.endsWith(".n8n.cloud")) return "n8n";
    if (h === "oauth.pstmn.io" || h === "postman.com") return "Postman";
    if (isLoopbackHost(h)) return "Local MCP Client";
    return h;
  } catch (e) { return "MCP Client"; }
}
function normOAuthScope(s) {
  const cleaned = String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().replace(/\s+/g, " ").slice(0, 200);
  return cleaned || "memory";
}
function redirectTo(ru, params) {
  const x = new URL(ru);
  Object.keys(params).forEach(function (k) { if (params[k] !== "" && params[k] !== undefined && params[k] !== null) x.searchParams.set(k, params[k]); });
  return new Response(null, { status: 302, headers: { location: x.toString(), "cache-control": "no-store" } });
}
function oauthPage(title, inner, status, scriptCode) {
  const n = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const csp = "default-src 'none'; style-src 'nonce-" + n + "' https://fonts.googleapis.com; font-src https://fonts.gstatic.com" + (scriptCode ? "; script-src 'nonce-" + n + "'; connect-src 'self'" : "") + "; base-uri 'none'; frame-ancestors 'none'";
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet"><title>' + esc(title) + ' — MemVault</title><style nonce="' + n + '">' +
    ":root{--bg:#0E1318;--surface:#141B22;--s2:#1B242D;--border:#26323E;--border-hi:#394A5C;--fg:#E6EDF3;--muted:#9FB0C0;--subtle:#8496A8;--acc:#2A9D8F;--acc-hi:#45C0B2;--acc-ink:#071A18;--bad:#E56060;--bad-bg:rgba(229,96,96,.12);--ok:#34B888;--ok-bg:rgba(52,184,136,.12);--r-sm:6px;--r-md:10px}" +
    "@media(prefers-color-scheme:light){:root{--bg:#F5F7F9;--surface:#FFFFFF;--s2:#ECEFF2;--border:#D5DCE3;--border-hi:#B5C0CC;--fg:#141C24;--muted:#4A5866;--subtle:#5E6D7C;--acc:#0F766E;--acc-hi:#0B5D57;--acc-ink:#FFFFFF;--bad:#B42318;--bad-bg:rgba(180,35,24,.09);--ok:#0B7A57;--ok-bg:rgba(11,122,87,.09)}}" +
    "*{box-sizing:border-box}body{font:14px/1.55 'IBM Plex Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--bg);color:var(--fg);-webkit-font-smoothing:antialiased}" +
    ".wrap{width:100%;max-width:460px}.brand{display:flex;align-items:center;gap:10px;margin-bottom:18px;font-weight:600;font-size:14px;color:var(--fg);letter-spacing:-0.01em}" +
    ".brand svg{width:20px;height:20px;color:var(--acc-hi);flex:0 0 auto}.brand span.tag{margin-left:auto;font-weight:500;font-size:12px;color:var(--subtle)}" +
    ".c{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);padding:26px}" +
    "h1{font-size:20px;font-weight:600;margin:0 0 10px;letter-spacing:-0.02em;line-height:1.25}p{margin:0 0 12px;color:var(--fg)}label{display:block;margin:14px 0 5px;font-size:13px;font-weight:500;color:var(--muted)}" +
    "select,input[type=password],input[type=text]{width:100%;font:inherit;padding:8px 11px;border-radius:var(--r-sm);border:1px solid var(--border-hi);background:var(--bg);color:var(--fg);min-height:38px}" +
    "select:focus-visible,input:focus-visible,button:focus-visible{outline:2px solid var(--acc-hi);outline-offset:2px}" +
    ".chk{display:flex;align-items:center;gap:9px;margin:14px 0;color:var(--fg);font-size:13.5px;cursor:pointer}.chk input{width:16px;height:16px;accent-color:var(--acc)}" +
    ".acts{display:flex;gap:10px;margin-top:20px}button{flex:1;font:inherit;font-size:13.5px;font-weight:500;min-height:40px;padding:9px 14px;border-radius:var(--r-sm);border:1px solid var(--border-hi);background:transparent;color:var(--fg);cursor:pointer;transition:background .12s,border-color .12s}" +
    "button:hover{background:var(--s2)}button.go{background:var(--acc);border-color:var(--acc);color:var(--acc-ink);font-weight:600}button.go:hover{background:var(--acc-hi);border-color:var(--acc-hi)}" +
    ".m{color:var(--muted);font-size:13px}.mono{font-family:'IBM Plex Mono',ui-monospace,'Cascadia Code','SFMono-Regular',Menlo,Consolas,monospace;font-size:12px}" +
    ".e{color:var(--bad);background:var(--bad-bg);border:1px solid var(--bad);padding:10px 12px;border-radius:var(--r-sm);font-size:13px;margin-bottom:14px}" +
    ".okbox{color:var(--fg);background:var(--ok-bg);border:1px solid var(--ok);padding:11px 13px;border-radius:var(--r-sm);font-size:13px;margin:14px 0;display:flex;gap:10px;align-items:flex-start}" +
    ".okbox svg{width:16px;height:16px;color:var(--ok);flex:0 0 auto;margin-top:2px}" +
    ".host{display:inline-block;font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:12px;padding:1px 7px;border-radius:var(--r-sm);background:var(--s2);border:1px solid var(--border);color:var(--muted);margin-left:4px}" +
    ".meta{padding:10px 12px;border-radius:var(--r-sm);background:var(--bg);border:1px solid var(--border);margin:12px 0;word-break:break-all}" +
    ".grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:460px){.grid2{grid-template-columns:1fr}.c{padding:20px}}" +
    '</style></head><body><div class="wrap"><div class="brand"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z"/><path d="M4 7.5 12 12l8-4.5"/><path d="M12 12v9"/></svg><span>MemVault</span><span class="tag">OAuth 2.1</span></div><div class="c"><h1>' + esc(title) + "</h1>" + inner + "</div></div>" +
    (scriptCode ? '<script nonce="' + n + '">' + scriptCode + "</script>" : "") + "</body></html>";
  return new Response(html, { status: status || 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": csp, "x-frame-options": "DENY", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" } });
}
async function ticketKey(env) { return crypto.subtle.importKey("raw", new TextEncoder().encode("oauth-ticket:" + tokenList(env)[0]), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]); }
async function signTicket(env, obj) {
  const p = b64url(new TextEncoder().encode(JSON.stringify(obj)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await ticketKey(env), new TextEncoder().encode(p)));
  return p + "." + b64url(sig);
}
async function readTicket(env, t) {
  const parts = String(t || "").split(".");
  if (parts.length !== 2) return null;
  try {
    if (!(await crypto.subtle.verify("HMAC", await ticketKey(env), b64urlToBytes(parts[1]), new TextEncoder().encode(parts[0])))) return null;
    const o = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
    return o && o.exp > Date.now() ? o : null;
  } catch (e) { return null; }
}
async function getClient(db, id) { return id ? await db.prepare("SELECT * FROM oauth_clients WHERE client_id=?").bind(String(id).slice(0, 512)).first() : null; }
function isPublicHttpsHost(h) {
  h = h.toLowerCase();
  if (!h || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.indexOf(":") >= 0) return false;
  return h.indexOf(".") > 0;
}
async function fetchCimdClient(db, clientId, redirectUri, env) {
  let u;
  try { u = new URL(clientId); } catch (e) { return null; }
  if (u.protocol !== "https:" || u.username || u.password || !isPublicHttpsHost(u.hostname)) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, 4500);
    const resp = await fetch(clientId, { headers: { accept: "application/json" }, signal: ctrl.signal });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const text = await resp.text();
    if (text.length > 16384) return null;
    const meta = JSON.parse(text);
    if (!meta || typeof meta !== "object" || meta.client_id !== clientId) return null;
    if (!Array.isArray(meta.redirect_uris) || !meta.redirect_uris.length || meta.redirect_uris.length > 16) return null;
    if (redirectUri && meta.redirect_uris.indexOf(redirectUri) < 0) return null;
    const allowedUris = meta.redirect_uris.filter(function (ru) { return typeof ru === "string" && redirectAllowed(ru, env); });
    if (!allowedUris.length) return null;
    const name = String(meta.client_name || u.hostname).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80) || u.hostname;
    const ts = nowIso();
    await db.prepare("INSERT INTO oauth_clients (client_id, client_name, redirect_uris, created_at) VALUES (?,?,?,?) ON CONFLICT(client_id) DO UPDATE SET client_name=excluded.client_name, redirect_uris=excluded.redirect_uris")
      .bind(clientId.slice(0, 512), name, JSON.stringify(allowedUris), ts).run();
    return { client_id: clientId.slice(0, 512), client_name: name, redirect_uris: JSON.stringify(allowedUris), created_at: ts, source: "cimd" };
  } catch (e) { return null; }
}
async function resolveOAuthClient(db, clientId, redirectUri, env) {
  const cid = String(clientId || "").trim().slice(0, 512);
  if (!cid) return null;
  const existing = await getClient(db, cid);
  if (existing) {
    if (/^https:\/\//i.test(cid) && redirectUri && !redirectMatches(parseList(existing.redirect_uris), redirectUri)) {
      const refreshed = await fetchCimdClient(db, cid, redirectUri, env);
      if (refreshed) return refreshed;
    }
    return existing;
  }
  if (/^https:\/\//i.test(cid)) {
    const cimd = await fetchCimdClient(db, cid, redirectUri, env);
    if (cimd) return cimd;
  }
  if (redirectUri && redirectAllowed(redirectUri, env) && !/[\u0000-\u001f]/.test(cid)) {
    return { client_id: cid, client_name: inferAppName(redirectUri), redirect_uris: JSON.stringify([redirectUri]), token_endpoint_auth_method: "none", client_secret_hash: "", recovered: true };
  }
  return null;
}

async function oauthRegister(request, env) {
  if (!(await checkIpRate(env.DB, request, "oauth_reg", 25, 600))) return oauthErr("temporarily_unavailable", "Too many registration attempts; try again later.", 429);
  const raw = await request.text();
  if (raw.length > 16384) return oauthErr("invalid_client_metadata", "Body too large.");
  let b;
  try { b = JSON.parse(raw); } catch (e) { return oauthErr("invalid_client_metadata", "Body must be JSON."); }
  if (!b || typeof b !== "object" || Array.isArray(b)) return oauthErr("invalid_client_metadata", "Body must be a JSON object.");
  const uris = b.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 16 || uris.some(function (u) { return typeof u !== "string" || u.length > 500 || !redirectAllowed(u, env); }))
    return oauthErr("invalid_redirect_uri", "Redirect URIs must be valid https callbacks, localhost addresses, or supported IDE URI schemes.");
  const authMethod = String(b.token_endpoint_auth_method || "none");
  if (["none", "client_secret_post", "client_secret_basic"].indexOf(authMethod) < 0)
    return oauthErr("invalid_client_metadata", "Supported token_endpoint_auth_method: none, client_secret_post, client_secret_basic.");
  const name = String(b.client_name || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80) || inferAppName(uris[0]);
  const scope = normOAuthScope(b.scope);
  const db = env.DB;
  const hourAgo = new Date(Date.now() - 3600000).toISOString();
  const recent = await db.prepare("SELECT COUNT(*) AS n FROM oauth_clients WHERE created_at>?").bind(hourAgo).first();
  if (recent && recent.n >= 60) return oauthErr("temporarily_unavailable", "Too many registrations; try again later.", 429);
  const total = await db.prepare("SELECT COUNT(*) AS n FROM oauth_clients").first();
  if (total && total.n >= 500) {
    await db.prepare("DELETE FROM oauth_clients WHERE client_id NOT IN (SELECT client_id FROM api_keys WHERE client_id!='') AND created_at<?").bind(new Date(Date.now() - 30 * 86400000).toISOString()).run();
    const t2 = await db.prepare("SELECT COUNT(*) AS n FROM oauth_clients").first();
    if (t2 && t2.n >= 500) return oauthErr("temporarily_unavailable", "Client registry is full.", 429);
  }
  const id = "cl_" + b64url(crypto.getRandomValues(new Uint8Array(18)));
  const secret = authMethod === "none" ? "" : randToken("ams_");
  const secretHash = secret ? toHex(await sha256(secret)) : "";
  const ts = nowIso();
  await db.prepare("INSERT INTO oauth_clients (client_id, client_name, redirect_uris, token_endpoint_auth_method, client_secret_hash, scope, created_at) VALUES (?,?,?,?,?,?,?)")
    .bind(id, name, JSON.stringify(uris), authMethod, secretHash, scope, ts).run();
  const res = {
    client_id: id,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: name,
    redirect_uris: uris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: authMethod,
    scope: scope
  };
  if (secret) {
    res.client_secret = secret;
    res.client_secret_expires_at = 0;
  }
  return oauthJson(res, 201);
}

async function consentPage(env, request, client, ru, ticket, authed, tgGate, errMsg, status) {
  let hostname = "";
  try { hostname = new URL(ru).host; } catch (e) { hostname = ru; }
  const opts = function (sel, extra) { return (extra || []).concat(LEVELS).map(function (l) { return '<option value="' + l + '"' + (l === sel ? " selected" : "") + ">" + l + "</option>"; }).join(""); };
  let projects = "";
  if (authed) {
    const ps = (await env.DB.prepare("SELECT slug, name FROM projects WHERE status!='archived' ORDER BY name LIMIT 100").all()).results || [];
    projects = ps.map(function (p) { return '<label>' + esc(p.name) + ' <span class="m">(' + esc(p.slug) + ')</span></label><select name="p_' + esc(p.slug) + '">' + opts("—", ["—"]) + "</select>"; }).join("");
  }
  const inner = (errMsg ? '<div class="e" role="alert">' + esc(errMsg) + "</div>" : "") +
    "<p><b>" + esc(client.client_name) + '</b> <span class="host">' + esc(hostname) + "</span>" + (client.recovered ? '<span class="host">auto-linked</span>' : "") + " is requesting access to your MemVault workspace.</p>" +
    '<div class="meta mono m">Callback: ' + esc(ru) + "</div>" +
    '<p class="m">Approve only if you initiated this connection. Access can be narrowed or revoked anytime from the Access tab.</p>' +
    '<form method="post" action="/oauth/authorize"><input type="hidden" name="ticket" value="' + esc(ticket) + '">' +
    '<div class="grid2"><div><label>All projects</label><select name="g_all">' + opts("read") + "</select></div>" +
    '<div><label>Global notes</label><select name="g_global">' + opts("read") + "</select></div></div>" +
    '<label class="chk"><input type="checkbox" name="can_create" value="1"> Allow creating new projects</label>' +
    (authed ? (projects ? '<p class="m">Per-project overrides ("—" inherits "All projects"):</p>' + projects : "") : '<p class="m">You can refine per-project grants later in Access or directly from Telegram.</p>') +
    '<p class="m">Levels: read views notes; propose queues changes for review; write saves directly.</p>' +
    (tgGate ? '<div class="okbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg><div><b>Telegram approval required.</b> Submitting sends a confirmation card to your Telegram bot without exposing your owner token here.</div></div>' : (authed ? "" : '<label>Owner token</label><input type="password" name="owner_token" autocomplete="off" placeholder="Paste MEMORY_TOKEN" required>')) +
    '<div class="acts"><button name="decision" value="deny" formnovalidate>Deny</button><button class="go" name="decision" value="allow">' + (tgGate ? "Send approval request" : "Allow access") + "</button></div></form>";
  return oauthPage("Connect " + client.client_name, inner, status || 200);
}
async function finalizeOAuthGrant(db, env, d) {
  const ts = nowIso();
  const keyId = "k_" + toHex(crypto.getRandomValues(new Uint8Array(4)));
  const stmts = [
    db.prepare("INSERT OR IGNORE INTO oauth_clients (client_id, client_name, redirect_uris, created_at) VALUES (?,?,?,?)")
      .bind(d.cid, d.client_name, JSON.stringify([d.ru]), ts),
    db.prepare("INSERT INTO api_keys (id, name, token_hash, token_hint, role, global_access, can_create_projects, pack, client_id, created_at) VALUES (?,?,?,'', 'agent', ?, ?, 'default', ?, ?)")
      .bind(keyId, "OAuth: " + clip(d.client_name, 40) + " (" + d.hostname + ")", "oauth:" + keyId, d.gGlobal, d.canCreate ? 1 : 0, d.cid, ts)
  ];
  Object.keys(d.grants || {}).forEach(function (p) { stmts.push(db.prepare("INSERT INTO grants (key_id, project, level) VALUES (?,?,?)").bind(keyId, p, d.grants[p])); });
  const code = randToken("amc_");
  stmts.push(db.prepare("INSERT INTO oauth_codes (code_hash, client_id, redirect_uri, code_challenge, code_challenge_method, scope, key_id, resource, expires_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(toHex(await sha256(code)), d.cid, d.ru, d.cc || "", d.ccm || "S256", d.scope || "memory", keyId, d.res || "", new Date(Date.now() + OAUTH_CODE_TTL * 1000).toISOString()));
  await db.batch(stmts);
  await adminAudit(db, "oauth_grant", keyId, d.client_name);
  const x = new URL(d.ru);
  x.searchParams.set("code", code);
  if (d.st) x.searchParams.set("state", d.st);
  if (d.origin) x.searchParams.set("iss", d.origin);
  return { keyId: keyId, redirectUrl: x.toString() };
}
async function oauthAuthorizeGet(request, env) {
  const u = new URL(request.url), q = u.searchParams, origin = u.origin;
  const ru = q.get("redirect_uri") || "";
  const client = await resolveOAuthClient(env.DB, q.get("client_id"), ru, env);
  if (!client) return oauthPage("Unknown app", "<p>This sign-in request refers to an unrecognized application or disallowed redirect URI. Remove the connector, add it again, and retry.</p>", 400);
  if (!ru || !redirectMatches(parseList(client.redirect_uris), ru)) return oauthPage("Bad redirect", "<p>The return address does not match what this application registered, so the request was stopped.</p>", 400);
  const state = q.get("state") || "";
  const fail = function (code, desc) { return redirectTo(ru, { error: code, error_description: desc, state: state, iss: origin }); };
  if (q.get("response_type") !== "code") return fail("unsupported_response_type", "Only response_type=code is supported.");
  const cc = q.get("code_challenge") || "";
  const ccm = q.get("code_challenge_method") || (cc ? "plain" : "");
  const isConfidential = !!(client.client_secret_hash && client.token_endpoint_auth_method && client.token_endpoint_auth_method !== "none");
  if (cc) {
    if (ccm !== "S256" && ccm !== "plain") return fail("invalid_request", "code_challenge_method must be S256 or plain.");
    if (!/^[A-Za-z0-9._~-]{43,128}$/.test(cc)) return fail("invalid_request", "Invalid PKCE code_challenge.");
  } else if (!isConfidential) {
    return fail("invalid_request", "PKCE (code_challenge) is required for public OAuth clients.");
  }
  const resource = q.get("resource") || "";
  if (resource && resource.indexOf(origin) !== 0) return fail("invalid_target", "Unknown resource.");
  const scope = normOAuthScope(q.get("scope") || client.scope);
  const authed = !!(await verifyAccess(request, env));
  const cfg = await getTgConfig(env.DB, env);
  const tgGate = !!(cfg.enabled && cfg.settings.tg_gate_oauth !== "0");
  const ticket = await signTicket(env, { cid: client.client_id, cname: client.client_name, ru: ru, cc: cc, ccm: ccm || "S256", scope: scope, st: state, res: resource, rec: !!client.recovered, exp: Date.now() + 15 * 60000 });
  return consentPage(env, request, client, ru, ticket, authed, tgGate, "", 200);
}
async function oauthAuthorizePost(request, env, exec) {
  if (!(await checkIpRate(env.DB, request, "oauth_auth", 30, 600))) return oauthPage("Too many requests", "<p>Too many authorization attempts. Wait a few minutes and try again.</p>", 429);
  const raw = await request.text();
  if (raw.length > 32768) return oauthPage("Too large", "<p>Request too large.</p>", 413);
  const f = new URLSearchParams(raw), origin = new URL(request.url).origin, db = env.DB;
  const t = await readTicket(env, f.get("ticket"));
  if (!t) return oauthPage("Request expired", "<p>This approval request is invalid or has expired. Go back to the app and start the connection again.</p>", 400);
  const client = await resolveOAuthClient(db, t.cid, t.ru, env);
  if (!client || !redirectMatches(parseList(client.redirect_uris), t.ru)) return oauthPage("Unknown app", "<p>This application is no longer registered.</p>", 400);
  if (f.get("decision") !== "allow") return redirectTo(t.ru, { error: "access_denied", error_description: "The owner denied the request.", state: t.st, iss: origin });
  const cfg = await getTgConfig(db, env);
  const tgGate = !!(cfg.enabled && cfg.settings.tg_gate_oauth !== "0");
  let authed = !!(await verifyAccess(request, env));
  if (!authed) {
    if (tgGate) {
      const tenMinAgo = new Date(Date.now() - 600000).toISOString();
      const pendN = await db.prepare("SELECT COUNT(*) AS n FROM approval_requests WHERE kind='oauth_connect' AND created_at>?").bind(tenMinAgo).first();
      if (pendN && pendN.n >= 10) return oauthPage("Too many requests", "<p>Too many recent connection requests. Approve or deny pending requests in Telegram, or wait a few minutes and try again.</p>", 429);
    } else {
      const n = await db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE key_id='oauth-form' AND ts>?").bind(new Date(Date.now() - 600000).toISOString()).first();
      if (n && n.n >= 8) return oauthPage("Too many attempts", "<p>Too many wrong tokens. Wait ten minutes and try again.</p>", 429);
      const given = String(f.get("owner_token") || "").trim();
      if (given && (await isOwnerToken(given, env))) authed = true;
      else {
        await db.prepare("INSERT INTO audit_log (ts, key_id, tool, project, target, ok, detail) VALUES (?, 'oauth-form', 'oauth:bad_token', '', ?, 0, '')").bind(nowIso(), clip(client.client_name, 40)).run();
        return consentPage(env, request, client, t.ru, f.get("ticket"), false, false, "That owner token is not valid.", 401);
      }
    }
  }
  const grants = {};
  const gAll = String(f.get("g_all") || "read");
  if (LEVELS.indexOf(gAll) < 0) return oauthPage("Bad request", "<p>Invalid access level.</p>", 400);
  if (gAll !== "none") grants["*"] = gAll;
  const gGlobal = String(f.get("g_global") || "read");
  if (LEVELS.indexOf(gGlobal) < 0) return oauthPage("Bad request", "<p>Invalid access level.</p>", 400);
  const canCreate = f.get("can_create") === "1";
  if (authed) {
    const ps = (await db.prepare("SELECT slug FROM projects").all()).results || [];
    for (const p of ps) {
      const v = f.get("p_" + p.slug);
      if (v && v !== "—") { if (LEVELS.indexOf(v) < 0) return oauthPage("Bad request", "<p>Invalid access level.</p>", 400); grants[p.slug] = v; }
    }
  }
  let hostname = ""; try { hostname = new URL(t.ru).hostname || new URL(t.ru).protocol.replace(":", ""); } catch (e) { /* ignore */ }
  const grantData = { cid: client.client_id, client_name: client.client_name, ru: t.ru, cc: t.cc || "", ccm: t.ccm || "S256", scope: t.scope || "memory", st: t.st, res: t.res || "", origin: origin, hostname: hostname, gAll: gAll, gGlobal: gGlobal, canCreate: canCreate, grants: grants };
  if (tgGate) {
    const pollSecret = randToken("ps_");
    const isFullWrite = gAll === "write" && gGlobal === "write" && canCreate;
    const buttons = isFullWrite
      ? [[{ text: "🔓 Approve (Write + Create)", action: "approve" }, { text: "👀 Read-Only", action: "read" }], [{ text: "❌ Deny", action: "deny" }]]
      : (gAll === "read" && gGlobal === "read" && !canCreate && Object.keys(grants).length <= 1
        ? [[{ text: "🔓 Approve Write + Create", action: "write" }, { text: "👀 Approve Read-Only", action: "read" }], [{ text: "📝 Propose Only", action: "propose" }, { text: "❌ Deny", action: "deny" }]]
        : [[{ text: "🔓 Full Write + Create", action: "write" }, { text: "✅ Approve (" + gAll + ")", action: "approve" }], [{ text: "📝 Propose Only", action: "propose" }, { text: "❌ Deny", action: "deny" }]]);
    const req = await createApprovalRequest(db, env, {
      kind: "oauth_connect",
      clientId: client.client_id,
      title: "Connect " + client.client_name + " (" + hostname + ")",
      detail: "Callback: " + clip(t.ru, 200) + "\nRequested: All=" + gAll + ", Global=" + gGlobal + (canCreate ? ", Create projects=yes" : ""),
      payload: grantData,
      pollSecret: pollSecret
    }, buttons, 0);
    return new Response(null, { status: 303, headers: { location: origin + "/oauth/wait?req=" + encodeURIComponent(req.id) + "&s=" + encodeURIComponent(pollSecret), "cache-control": "no-store" } });
  }
  const done = await finalizeOAuthGrant(db, env, grantData);
  const np = tgNotifyOAuthConnect(db, env, done.keyId, client.client_name, hostname, gAll, gGlobal, canCreate);
  if (exec && exec.waitUntil) exec.waitUntil(np); else await np;
  return new Response(null, { status: 302, headers: { location: done.redirectUrl, "cache-control": "no-store" } });
}
async function oauthWaitGet(request, env) {
  const u = new URL(request.url);
  const id = u.searchParams.get("req") || "";
  const s = u.searchParams.get("s") || "";
  if (!id || !s) return oauthPage("Invalid request", "<p>Missing approval request parameters.</p>", 400);
  const inner = '<p id="st">Waiting for your confirmation in Telegram…</p><p class="m">Open your Telegram bot chat and tap <b>Approve</b> (or choose an access level). This page will redirect automatically.</p>';
  const js = "const id=" + JSON.stringify(id) + ",s=" + JSON.stringify(s) + ";async function poll(){try{const r=await fetch('/oauth/status?req='+encodeURIComponent(id)+'&s='+encodeURIComponent(s));const j=await r.json();if(j.status==='approved'&&j.redirect_url){location.href=j.redirect_url;return}if(j.status==='consumed'){document.getElementById('st').textContent='Connection already completed. You may close this window.';return}if(j.status==='denied'||j.status==='expired'){document.getElementById('st').textContent='Request '+j.status+'. You may close this window.';return}}catch(e){}setTimeout(poll,1500)}setTimeout(poll,900);";
  return oauthPage("Waiting for Telegram", inner, 200, js);
}
async function oauthStatusGet(request, env) {
  const u = new URL(request.url);
  const id = u.searchParams.get("req") || "", s = u.searchParams.get("s") || "";
  if (!id || !s) return oauthJson({ error: "bad_request" }, 400);
  const row = await env.DB.prepare("SELECT status, payload, poll_secret, expires_at FROM approval_requests WHERE id=?").bind(id).first();
  if (!row || !safeEq(row.poll_secret, s)) return oauthJson({ error: "not_found" }, 404);
  if (row.status === "pending" && row.expires_at <= nowIso()) return oauthJson({ status: "expired" });
  if (row.status === "approved") {
    let pl = {};
    try { pl = JSON.parse(row.payload || "{}"); } catch (e) {}
    await env.DB.prepare("UPDATE approval_requests SET status='consumed' WHERE id=? AND status='approved'").bind(id).run();
    return oauthJson({ status: "approved", redirect_url: pl.redirect_url || "" });
  }
  return oauthJson({ status: row.status });
}
async function issueTokens(db, keyId, clientId, scope) {
  const access = randToken("amo_"), refresh = randToken("amr_"), now = Date.now(), ts = new Date(now).toISOString();
  const sc = normOAuthScope(scope);
  await db.batch([
    db.prepare("INSERT INTO oauth_tokens (token_hash, kind, key_id, client_id, scope, expires_at, created_at) VALUES (?, 'access', ?, ?, ?, ?, ?)").bind(toHex(await sha256(access)), keyId, clientId, sc, new Date(now + OAUTH_ACCESS_TTL * 1000).toISOString(), ts),
    db.prepare("INSERT INTO oauth_tokens (token_hash, kind, key_id, client_id, scope, expires_at, created_at) VALUES (?, 'refresh', ?, ?, ?, ?, ?)").bind(toHex(await sha256(refresh)), keyId, clientId, sc, new Date(now + OAUTH_REFRESH_TTL * 1000).toISOString(), ts)
  ]);
  if (Math.random() < 0.05) {
    await db.prepare("DELETE FROM oauth_tokens WHERE expires_at<?").bind(new Date(now - 7 * 86400000).toISOString()).run();
    await db.prepare("DELETE FROM oauth_codes WHERE expires_at<?").bind(new Date(now - 86400000).toISOString()).run();
  }
  return { access_token: access, token_type: "Bearer", expires_in: OAUTH_ACCESS_TTL, refresh_token: refresh, scope: sc };
}
function safeEq(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function oauthToken(request, env) {
  if (!(await checkIpRate(env.DB, request, "oauth_tok", 60, 60))) return oauthErr("temporarily_unavailable", "Too many token requests.", 429);
  const raw = await request.text();
  if (raw.length > 16384) return oauthErr("invalid_request", "Body too large.");
  let p;
  try { p = (request.headers.get("content-type") || "").indexOf("json") >= 0 ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw)); } catch (e) { return oauthErr("invalid_request", "Malformed body."); }
  if (!p || typeof p !== "object") return oauthErr("invalid_request", "Malformed body.");
  const db = env.DB;
  let cid = p.client_id, csec = p.client_secret;
  const basic = /^Basic\s+(.+)$/i.exec(request.headers.get("authorization") || "");
  if (basic) {
    try {
      const dec = atob(basic[1]), i = dec.indexOf(":");
      const bid = decodeURIComponent((i >= 0 ? dec.slice(0, i) : dec).replace(/\+/g, " "));
      const bsec = i >= 0 ? decodeURIComponent(dec.slice(i + 1).replace(/\+/g, " ")) : "";
      if (!cid) cid = bid;
      if (!csec && bsec) csec = bsec;
    } catch (e) { /* ignore */ }
  }
  const client = await getClient(db, cid);
  if (!client) return oauthErr("invalid_client", "Unknown client_id.", 401);
  if (client.client_secret_hash) {
    if (!csec || !safeEq(toHex(await sha256(String(csec))), client.client_secret_hash)) {
      return oauthErr("invalid_client", "Invalid client_secret.", 401);
    }
  }
  const now = nowIso();
  if (p.grant_type === "authorization_code") {
    const code = String(p.code || "");
    if (!code) return oauthErr("invalid_request", "code is required.");
    const row = await db.prepare("SELECT * FROM oauth_codes WHERE code_hash=?").bind(toHex(await sha256(code))).first();
    if (!row || row.client_id !== client.client_id || (p.redirect_uri !== undefined && row.redirect_uri !== p.redirect_uri) || row.expires_at <= now) {
      return oauthErr("invalid_grant", "Invalid or expired authorization code.");
    }
    const claim = await db.prepare("UPDATE oauth_codes SET used=1 WHERE code_hash=? AND used=0").bind(row.code_hash).run();
    if (!claim.meta.changes) return oauthErr("invalid_grant", "Authorization code already used.");
    if (row.code_challenge) {
      const v = String(p.code_verifier || "");
      if (!/^[A-Za-z0-9._~-]{43,128}$/.test(v)) return oauthErr("invalid_grant", "PKCE verification failed.");
      const expected = (row.code_challenge_method === "plain") ? v : b64url(await sha256(v));
      if (!safeEq(expected, row.code_challenge)) return oauthErr("invalid_grant", "PKCE verification failed.");
    } else if (!client.client_secret_hash) {
      return oauthErr("invalid_grant", "PKCE code_verifier is required.");
    }
    if (p.resource && String(p.resource).indexOf(new URL(request.url).origin) !== 0) return oauthErr("invalid_target", "Unknown resource.");
    const k = await db.prepare("SELECT * FROM api_keys WHERE id=?").bind(row.key_id).first();
    if (!k || k.revoked_at) return oauthErr("invalid_grant", "This connection was revoked.");
    return oauthJson(await issueTokens(db, k.id, client.client_id, row.scope || "memory"));
  }
  if (p.grant_type === "refresh_token") {
    const rt = String(p.refresh_token || "");
    if (!/^amr_[A-Za-z0-9_-]{20,200}$/.test(rt)) return oauthErr("invalid_grant", "Invalid refresh token.");
    const hash = toHex(await sha256(rt));
    const row = await db.prepare("SELECT * FROM oauth_tokens WHERE token_hash=? AND kind='refresh'").bind(hash).first();
    if (!row || row.revoked_at || row.expires_at <= now || row.client_id !== client.client_id) return oauthErr("invalid_grant", "Invalid or expired refresh token.");
    const k = await db.prepare("SELECT * FROM api_keys WHERE id=?").bind(row.key_id).first();
    if (!k || k.revoked_at) return oauthErr("invalid_grant", "This connection was revoked.");
    const claim = await db.prepare("UPDATE oauth_tokens SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL").bind(now, hash).run();
    if (!claim.meta.changes) return oauthErr("invalid_grant", "Refresh token already used.");
    return oauthJson(await issueTokens(db, k.id, client.client_id, row.scope || "memory"));
  }
  return oauthErr("unsupported_grant_type", "Use authorization_code or refresh_token.");
}
async function oauthRevoke(request, env) {
  const raw = await request.text();
  let p = {};
  try { p = (request.headers.get("content-type") || "").indexOf("json") >= 0 ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw)); } catch (e) { p = {}; }
  const t = String((p && p.token) || "");
  if (/^am[or]_[A-Za-z0-9_-]{20,200}$/.test(t)) await env.DB.prepare("UPDATE oauth_tokens SET revoked_at=COALESCE(revoked_at, ?) WHERE token_hash=?").bind(nowIso(), toHex(await sha256(t))).run();
  return oauthJson({});
}
async function authOauth(given, env, exec) {
  const t = await env.DB.prepare("SELECT * FROM oauth_tokens WHERE token_hash=? AND kind='access'").bind(toHex(await sha256(given))).first();
  if (!t || t.revoked_at || t.expires_at <= nowIso()) return null;
  const k = await env.DB.prepare("SELECT * FROM api_keys WHERE id=?").bind(t.key_id).first();
  if (!k || k.revoked_at || (k.expires_at && k.expires_at <= nowIso())) return null;
  const gr = await env.DB.prepare("SELECT project, level FROM grants WHERE key_id=?").bind(k.id).all();
  if (!k.last_used_at || Date.now() - Date.parse(k.last_used_at) > 600000) {
    const p = env.DB.prepare("UPDATE api_keys SET last_used_at=? WHERE id=?").bind(nowIso(), k.id).run().catch(function () {});
    if (exec && exec.waitUntil) exec.waitUntil(p);
  }
  const c = buildCtx(k, gr.results || []);
  c.via = "oauth";
  return c;
}
async function oauthRoute(request, env, path, method, exec) {
  const origin = new URL(request.url).origin;
  if (path.indexOf("/.well-known/oauth-protected-resource") === 0) return method === "GET" ? oauthJson(protectedResourceMeta(origin, path)) : null;
  if (path.indexOf("/.well-known/oauth-authorization-server") === 0 || path.indexOf("/.well-known/openid-configuration") === 0) return method === "GET" ? oauthJson(authServerMeta(origin)) : null;
  if (!tokenList(env).length) return oauthErr("server_error", "Server is not configured.", 503);
  if (path === "/oauth/register" && method === "POST") return oauthRegister(request, env);
  if (path === "/oauth/token" && method === "POST") return oauthToken(request, env);
  if (path === "/oauth/revoke" && method === "POST") return oauthRevoke(request, env);
  if (path === "/oauth/authorize" && method === "GET") return oauthAuthorizeGet(request, env);
  if (path === "/oauth/authorize" && method === "POST") return oauthAuthorizePost(request, env, exec);
  if (path === "/oauth/wait" && method === "GET") return oauthWaitGet(request, env);
  if (path === "/oauth/status" && method === "GET") return oauthStatusGet(request, env);
  return null;
}


export {
  OAUTH_ACCESS_TTL, OAUTH_REFRESH_TTL, OAUTH_CODE_TTL, ALLOWED_IDE_SCHEMES,
  esc, oauthJson, oauthErr, randToken, protectedResourceMeta, authServerMeta,
  isLoopbackHost, isBlockedPrivateHost, redirectAllowed, redirectMatches,
  inferAppName, normOAuthScope, redirectTo, oauthPage, ticketKey, signTicket,
  readTicket, getClient, isPublicHttpsHost, fetchCimdClient, resolveOAuthClient,
  oauthRegister, consentPage, finalizeOAuthGrant, oauthAuthorizeGet, oauthAuthorizePost,
  oauthWaitGet, oauthStatusGet, issueTokens, safeEq, oauthToken, oauthRevoke,
  authOauth, oauthRoute
};
