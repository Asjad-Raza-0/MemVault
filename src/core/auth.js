// Authentication: owner tokens, scoped amk_ keys, OAuth amo_ tokens, Cloudflare Access JWT, CSRF, and UI response.
import { SERVER } from "../config.js";
import { nowIso, toHex, b64url } from "../utils.js";
import { buildCtx, ownerCtx } from "./permissions.js";
import { authOauth } from "../oauth/server.js";
import { UI_HTML } from "../ui/dashboard.js";

// ---------- auth ----------
async function sha256(s) { return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))); }
function tokenList(env) { return [env.MEMORY_TOKEN, env.MEMORY_TOKEN_2].filter(function (t) { return typeof t === "string" && t.length >= 16; }); }
function extractToken(request) {
  const h = (request.headers.get("authorization") || "").trim();
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return (m ? m[1] : request.headers.get("x-api-key") || "").trim();
}
async function isOwnerToken(given, env) {
  const gd = await sha256(given);
  let okAny = false;
  for (const t of tokenList(env)) {
    const td = await sha256(t);
    let same;
    if (crypto.subtle.timingSafeEqual) same = crypto.subtle.timingSafeEqual(gd, td);
    else { let d = 0; for (let i = 0; i < gd.length; i++) d |= gd[i] ^ td[i]; same = d === 0; }
    if (same) okAny = true;
  }
  return okAny;
}
// Returns a ctx, or null when the token is missing/unknown/revoked/expired.
async function authenticate(request, env, exec) {
  const given = extractToken(request);
  if (!given) return null;
  if (await isOwnerToken(given, env)) return ownerCtx();
  if (/^amo_[A-Za-z0-9_-]{20,200}$/.test(given)) return await authOauth(given, env, exec);
  if (!/^amk_[A-Za-z0-9_-]{20,200}$/.test(given)) return null;
  const hash = toHex(await sha256(given));
  const k = await env.DB.prepare("SELECT * FROM api_keys WHERE token_hash=?").bind(hash).first();
  if (!k || k.revoked_at) return null;
  if (k.expires_at && k.expires_at <= nowIso()) return null;
  const gr = await env.DB.prepare("SELECT project, level FROM grants WHERE key_id=?").bind(k.id).all();
  if (!k.last_used_at || Date.now() - Date.parse(k.last_used_at) > 600000) {
    const p = env.DB.prepare("UPDATE api_keys SET last_used_at=? WHERE id=?").bind(nowIso(), k.id).run().catch(function () {});
    if (exec && exec.waitUntil) exec.waitUntil(p);
  }
  return buildCtx(k, gr.results || []);
}


let JWKS_CACHE = { at: 0, keys: null, team: "" };
function b64urlToBytes(s) {
  s = String(s).replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function accessKeys(team, force) {
  if (!force && JWKS_CACHE.keys && JWKS_CACHE.team === team && Date.now() - JWKS_CACHE.at < 3600000) return JWKS_CACHE.keys;
  const r = await fetch("https://" + team + "/cdn-cgi/access/certs");
  if (!r.ok) throw new Error("access certs " + r.status);
  const j = await r.json();
  JWKS_CACHE = { at: Date.now(), keys: j.keys || [], team: team };
  return JWKS_CACHE.keys;
}
// Verifies a Cloudflare Access JWT (header Cf-Access-Jwt-Assertion). Returns {email} or null. Never trusts header presence alone.
async function verifyAccess(request, env) {
  const jwt = request.headers.get("cf-access-jwt-assertion");
  if (!jwt || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return null;
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3) return null;
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
    if (header.alg !== "RS256") return null;
    const team = String(env.ACCESS_TEAM_DOMAIN).replace(/^https?:\/\//, "").replace(/\/+$/, "");
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now - 30 || (payload.nbf && payload.nbf > now + 30)) return null;
    if (payload.iss !== "https://" + team) return null;
    const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (aud.indexOf(env.ACCESS_AUD) < 0) return null;
    let keys = await accessKeys(team, false);
    let jwk = keys.find(function (k) { return k.kid === header.kid; });
    if (!jwk) { keys = await accessKeys(team, true); jwk = keys.find(function (k) { return k.kid === header.kid; }); }
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const good = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
    if (!good) return null;
    const email = String(payload.email || "").toLowerCase();
    if (env.ACCESS_ALLOWED_EMAILS) {
      const allow = String(env.ACCESS_ALLOWED_EMAILS).toLowerCase().split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      if (allow.indexOf(email) < 0) return null;
    }
    return { email: email || "unknown" };
  } catch (e) { console.error("access verify failed", String(e)); return null; }
}
// Cookie-authenticated (Access) writes must come from our own UI, same origin.
function csrfOk(request) {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const xrw = request.headers.get("x-requested-with");
  if (xrw !== "memvault-ui" && xrw !== "agent-memory-ui") return false;
  const o = request.headers.get("origin");
  if (o) { try { if (new URL(o).host !== new URL(request.url).host) return false; } catch (e) { return false; } }
  return true;
}
function uiResponse(head) {
  const n = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const html = UI_HTML.split("__N__").join(n).split("__VER__").join(SERVER.version);
  return new Response(head ? null : html, { status: 200, headers: {
    "content-type": "text/html; charset=utf-8", "cache-control": "no-store",
    "content-security-policy": "default-src 'none'; script-src 'nonce-" + n + "'; style-src 'nonce-" + n + "' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY"
  } });
}


export {
  sha256, tokenList, extractToken, isOwnerToken, authenticate,
  b64urlToBytes, accessKeys, verifyAccess, csrfOk, uiResponse
};
