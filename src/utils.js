// Tiny helpers, lenient argument parsing, secret & PII guards.
import { CORS, LIM, UserError } from "./config.js";

// ---------- tiny helpers ----------
const nowIso = () => new Date().toISOString();
function json(obj, status, extra) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, CORS, extra || {})
  });
}
// Admin API responses: deliberately NO CORS headers (same-origin UI only).
function apiJson(obj, status, extra) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }, extra || {})
  });
}
function rpcError(id, code, message, data) {
  const error = { code: code, message: message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: "2.0", id: id === undefined ? null : id, error: error };
}
function clean(s) { return String(s).replace(/\u0000/g, "").replace(/\r\n/g, "\n").trim(); }
function clip(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
function ago(iso) {
  const t = Date.parse(iso);
  if (isNaN(t)) return "";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 90) return "just now";
  const m = s / 60; if (m < 90) return Math.round(m) + "m ago";
  const h = m / 60; if (h < 36) return Math.round(h) + "h ago";
  const d = h / 24; if (d < 60) return Math.round(d) + "d ago";
  return Math.round(d / 30) + "mo ago";
}
function uniq(a) { return Array.from(new Set(a)); }
function parseList(s) { try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function estTokens(s) { return Math.ceil(String(s).length / 4); }
function toHex(bytes) { return Array.from(bytes, function (b) { return b.toString(16).padStart(2, "0"); }).join(""); }
function b64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function ph(n) { return Array(n).fill("?").join(","); }
async function bindAll(db, sql, params) { const st = db.prepare(sql); return params.length ? st.bind.apply(st, params) : st; }

// ---------- argument parsing (lenient: LLMs send odd shapes) ----------
function optStr(a, k, max) {
  const v = a[k];
  if (v === undefined || v === null) return "";
  let s;
  if (typeof v === "string") s = v;
  else if (typeof v === "number" || typeof v === "boolean") s = String(v);
  else throw new UserError('"' + k + '" must be a string.');
  s = clean(s);
  if (s.length > max) throw new UserError('"' + k + '" is too long (' + s.length + " > " + max + " chars). Shorten it or split it into several memories.");
  return s;
}
function reqStr(a, k, max) {
  const s = optStr(a, k, max);
  if (!s) throw new UserError('"' + k + '" is required.');
  return s;
}
function optInt(a, k) {
  const v = a[k];
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new UserError('"' + k + '" must be a positive integer.');
  return n;
}
function optNonNegInt(a, k) {
  const v = a[k];
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new UserError('"' + k + '" must be a non-negative integer.');
  return n;
}
function parseDateFilter(raw, isEnd, isFuture) {
  if (!raw) return null;
  const s = String(raw).trim();
  const rel = /^(\d{1,4})([hdw])$/i.exec(s);
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2].toLowerCase();
    const mult = unit === "h" ? 3600000 : (unit === "d" ? 86400000 : 7 * 86400000);
    return new Date(Date.now() + (isFuture ? 1 : -1) * n * mult).toISOString();
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s + (isEnd ? "T23:59:59.999Z" : "T00:00:00.000Z");
  }
  const ms = Date.parse(s);
  if (isNaN(ms)) throw new UserError('Invalid date "' + s + '". Use ISO date (e.g. 2026-12-01) or relative (e.g. 24h, 7d, 2w).');
  return new Date(ms).toISOString();
}
function optBool(a, k) {
  const v = a[k];
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "boolean") return v;
  if (v === 1) return true;
  if (v === 0) return false;
  if (typeof v === "string") {
    const t = v.trim().toLowerCase();
    if (t === "true" || t === "yes" || t === "1") return true;
    if (t === "false" || t === "no" || t === "0") return false;
  }
  throw new UserError('"' + k + '" must be true or false.');
}
function optList(a, k, maxItem) {
  let v = a[k];
  if (v === undefined || v === null || v === "") return [];
  if (typeof v === "string") {
    const t = v.trim();
    if (t[0] === "[") { try { v = JSON.parse(t); } catch (e) { v = t.split(/\n+/); } }
    else v = t.split(/\n+/);
  }
  if (!Array.isArray(v)) throw new UserError('"' + k + '" must be a list of strings.');
  const out = [];
  for (const it of v) {
    let s = typeof it === "string" ? it : (it === null || it === undefined ? "" : JSON.stringify(it));
    s = clean(s).replace(/^[-*•]\s+/, "");
    if (!s) continue;
    out.push(clip(s, maxItem));
  }
  if (out.length > LIM.items) throw new UserError('"' + k + '" has too many items (max ' + LIM.items + ").");
  return out;
}
function normTags(v) {
  if (v === undefined || v === null || v === "") return "";
  let list = v;
  if (typeof v === "string") list = v.split(/[,\n]+/);
  if (!Array.isArray(list)) throw new UserError('"tags" must be a list of short strings.');
  const out = uniq(list.map(function (t) { return String(t).toLowerCase().trim().replace(/[^a-z0-9_.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30); }).filter(Boolean)).slice(0, 12);
  const joined = out.join(",");
  return joined.length > LIM.tags ? joined.slice(0, LIM.tags) : joined;
}
function normAgent(v) {
  const s = typeof v === "string" ? v.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) : "";
  return s || "unknown";
}

// ---------- secret guard ----------
const SECRET_PATTERNS = [
  ["a private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["an API key (sk-...)", /\bsk-[A-Za-z0-9_-]{20,}/],
  ["a Stripe live key", /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/],
  ["an agent-memory key or OAuth token (amk_/amo_/amr_/amc_...)", /\bam[kocr]_[A-Za-z0-9_-]{20,}/],
  ["a GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ["an npm token", /\bnpm_[A-Za-z0-9]{30,}/],
  ["a HuggingFace token", /\bhf_[A-Za-z0-9]{30,}/],
  ["a SendGrid API key", /\bSG\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ["an AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["a Google API key", /\bAIza[0-9A-Za-z_-]{30,}/],
  ["a Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["a JWT", /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ["a Telegram bot token", /\b\d{8,10}:[A-Za-z0-9_-]{30,}/],
  ["a database URL with embedded password", /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s\/]+:[^@\s]{8,}@/i],
  ["a bearer token", /\bBearer\s+[A-Za-z0-9._~+\/-]{24,}/i],
  ["a credential assignment (key/token/password = value)", /\b(?:api[_-]?key|secret|token|passw(?:or)?d|pwd)\b["']?\s*[:=]\s*["']?[A-Za-z0-9\/+_.~-]{16,}/i]
];
function assertNoSecrets(texts) {
  const blob = texts.filter(Boolean).join("\n");
  for (const p of SECRET_PATTERNS) {
    if (p[1].test(blob)) {
      throw new UserError("Not saved: this looks like " + p[0] + ". Never store secrets in memory. Save only a reference instead (e.g. 'API key is in the .env file as FOO_KEY') and try again.");
    }
  }
}
function luhnOk(digits) {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
}
function detectPII(texts) {
  const blob = texts.filter(Boolean).join("\n");
  const hits = [];
  const emailM = blob.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g);
  if (emailM && emailM.some(function (e) { return !/@example\.(com|org|net)$/i.test(e) && !/@localhost$/i.test(e); })) hits.push("email address");
  const phoneM = blob.match(/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g);
  if (phoneM && phoneM.some(function (p) { const d = p.replace(/\D/g, ""); return d.length >= 10 && d.length <= 15 && !/^(19|20)\d{2}/.test(d); })) hits.push("phone number");
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(blob)) hits.push("SSN-like number");
  const cardM = blob.match(/\b(?:\d[ -]*?){13,19}\b/g);
  if (cardM && cardM.some(function (c) { const d = c.replace(/\D/g, ""); return d.length >= 13 && d.length <= 19 && luhnOk(d); })) hits.push("card number");
  return hits;
}


export {
  nowIso, json, apiJson, rpcError, clean, clip, ago, uniq, parseList, estTokens,
  toHex, b64url, ph, bindAll,
  optStr, reqStr, optInt, optNonNegInt, parseDateFilter, optBool, optList, normTags, normAgent,
  SECRET_PATTERNS, assertNoSecrets, luhnOk, detectPII
};
