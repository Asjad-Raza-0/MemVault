// Stateless-first Shared Telegram Bot Relay Worker for MemVault.
// Lets ANY MemVault user (localhost or self-hosted Cloudflare) receive alerts & tap
// Approve/Reject buttons using ONE shared @BotFather bot — just by pasting their Chat ID.
//
// Privacy: memory text is forwarded to Telegram in transit and NEVER persisted.
// Only ephemeral button-decision tokens (TTL 15 min) and numeric subscriber chat IDs
// (for optional release update alerts; /mute opts out) are stored in RELAY_KV when bound.

import { compareSemver, fetchLatestNpmVersion } from "../../src/core/updates.js";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization"
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS }
  });
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function safeEq(a, b) {
  a = String(a || "");
  b = String(b || "");
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s)));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function webhookSecret(env) {
  return (await sha256Hex("memvault-relay-webhook:" + (env.TELEGRAM_BOT_TOKEN || ""))).slice(0, 32);
}

async function tgCall(token, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body || {})
  });
  let j = null;
  try { j = await r.json(); } catch { /* ignore */ }
  if (!r.ok || !j || !j.ok) {
    throw new Error(`Telegram API error (${method}): ${(j && j.description) || ("HTTP " + r.status)}`);
  }
  return j.result;
}

// In-memory fallback for ephemeral button decisions and subscribers if RELAY_KV is not bound (dev/tests).
const MEM_STORE = new Map();
const MEM_SUBS = new Map();
const MEM_UNSUB = new Set();
const MEM_NOTIFIED = new Map();
const MEM_META = new Map();
const DECISION_TTL_SEC = 900; // 15 min
const NOTIFIED_TTL_SEC = 14 * 86400; // 14 days

function cleanSemver(v) {
  const s = String(v || "").trim().replace(/^v/i, "");
  return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(s) ? s.slice(0, 32) : "";
}

async function recordSubscriber(env, chatId, clientVersion = "") {
  if (!isValidChatId(chatId)) return;
  const key = "sub:" + chatId;
  const now = new Date().toISOString();
  const ver = cleanSemver(clientVersion);
  try {
    if (env.RELAY_KV) {
      // Check first so repeated /api/send calls do not burn Cloudflare KV write quota unless version changed.
      const existingRaw = await env.RELAY_KV.get(key);
      if (existingRaw) {
        if (!ver) return;
        let existing = {};
        try { existing = JSON.parse(existingRaw) || {}; } catch {}
        if (existing.last_version === ver) return;
        await env.RELAY_KV.put(key, JSON.stringify({ ...existing, last_version: ver, updated_at: now }));
        return;
      }
      await env.RELAY_KV.put(key, JSON.stringify(ver ? { added_at: now, last_version: ver } : { added_at: now }));
    } else {
      const existing = MEM_SUBS.get(chatId);
      if (!existing) MEM_SUBS.set(chatId, ver ? { added_at: now, last_version: ver } : { added_at: now });
      else if (ver && existing.last_version !== ver) MEM_SUBS.set(chatId, { ...existing, last_version: ver, updated_at: now });
    }
  } catch { /* best-effort */ }
}

async function readSubscriberInfo(env, chatId) {
  try {
    if (env.RELAY_KV) {
      const raw = await env.RELAY_KV.get("sub:" + chatId);
      return raw ? JSON.parse(raw) : {};
    }
    return MEM_SUBS.get(chatId) || {};
  } catch {
    return {};
  }
}

async function readNotifiedVersion(env, chatId) {
  try {
    if (env.RELAY_KV) return (await env.RELAY_KV.get("notified:" + chatId)) || "";
    const hit = MEM_NOTIFIED.get(chatId);
    if (!hit || hit.exp <= Date.now()) { MEM_NOTIFIED.delete(chatId); return ""; }
    return hit.ver;
  } catch {
    return "";
  }
}

async function markNotifiedVersion(env, chatId, version) {
  const ver = cleanSemver(version);
  if (!ver || !isValidChatId(chatId)) return;
  try {
    if (env.RELAY_KV) await env.RELAY_KV.put("notified:" + chatId, ver, { expirationTtl: NOTIFIED_TTL_SEC });
    else MEM_NOTIFIED.set(chatId, { ver, exp: Date.now() + NOTIFIED_TTL_SEC * 1000 });
  } catch { /* ignore */ }
}

async function isMuted(env, chatId) {
  try {
    if (env.RELAY_KV) return !!(await env.RELAY_KV.get("unsub:" + chatId));
    return MEM_UNSUB.has(chatId);
  } catch {
    return false;
  }
}

async function setMuted(env, chatId, mute) {
  try {
    if (env.RELAY_KV) {
      if (mute) await env.RELAY_KV.put("unsub:" + chatId, "1");
      else await env.RELAY_KV.delete("unsub:" + chatId);
    } else {
      if (mute) MEM_UNSUB.add(chatId);
      else MEM_UNSUB.delete(chatId);
    }
  } catch { /* ignore */ }
}

async function deleteSubscriber(env, chatId) {
  try {
    if (env.RELAY_KV) await env.RELAY_KV.delete("sub:" + chatId);
    else MEM_SUBS.delete(chatId);
  } catch { /* ignore */ }
}

async function listSubscribers(env) {
  const out = [];
  if (env.RELAY_KV && typeof env.RELAY_KV.list === "function") {
    let cursor;
    do {
      const page = await env.RELAY_KV.list({ prefix: "sub:", cursor, limit: 1000 });
      for (const k of (page.keys || [])) {
        const cid = String(k.name || "").slice(4);
        if (isValidChatId(cid)) out.push(cid);
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor && out.length < 10000);
    return out;
  }
  for (const cid of MEM_SUBS.keys()) out.push(cid);
  return out;
}

async function readMeta(env, key) {
  try {
    if (env.RELAY_KV) return (await env.RELAY_KV.get("meta:" + key)) || "";
    return MEM_META.get(key) || "";
  } catch {
    return "";
  }
}

async function writeMeta(env, key, val) {
  try {
    if (env.RELAY_KV) await env.RELAY_KV.put("meta:" + key, String(val || ""));
    else MEM_META.set(key, String(val || ""));
  } catch { /* ignore */ }
}

async function broadcastRelease(env, opts = {}) {
  const previous = await readMeta(env, "last_broadcast_version");
  let version = opts.version ? String(opts.version).trim().replace(/^v/i, "") : "";
  if (!version) {
    const latest = await fetchLatestNpmVersion("agent-memvault", 4000);
    if (!latest || !latest.version) return { ok: false, reason: "npm_unreachable", previous };
    version = latest.version;
  }
  if (!/^\d+\.\d+\.\d+/.test(version)) {
    return { ok: false, reason: "invalid_version", version };
  }
  if (!opts.force && previous && compareSemver(version, previous) <= 0) {
    return { ok: true, skipped: true, reason: "already_broadcast", version, previous };
  }

  const subs = await listSubscribers(env);
  const notes = opts.notes ? "\n" + esc(String(opts.notes).trim().slice(0, 600)) + "\n" : "";

  let sent = 0, skippedMuted = 0, skippedUpToDate = 0, skippedAlreadyNotified = 0, failed = 0, pruned = 0;
  for (let i = 0; i < subs.length; i++) {
    const cid = subs[i];
    if (await isMuted(env, cid)) { skippedMuted++; continue; }
    const info = await readSubscriberInfo(env, cid);
    const knownVer = cleanSemver(info && info.last_version);
    if (!opts.force && knownVer && compareSemver(version, knownVer) <= 0) {
      skippedUpToDate++;
      continue;
    }
    if (!opts.force) {
      const notifiedVer = await readNotifiedVersion(env, cid);
      if (notifiedVer && compareSemver(version, notifiedVer) <= 0) {
        skippedAlreadyNotified++;
        continue;
      }
    }
    const verLine = knownVer
      ? `<b>You are using:</b> <code>v${esc(knownVer)}</code>\n<b>Newly published:</b> <code>v${esc(version)}</code>\n`
      : `<b>Newly published:</b> <code>v${esc(version)}</code>\n<b>Your version:</b> check with <code>agent-memvault --version</code>\n`;
    const msg =
      `🚀 <b>MemVault Update Available</b>\n` +
      verLine +
      notes +
      `\nUpdate now: <code>agent-memvault update</code>\n` +
      `(or <code>npm install -g agent-memvault@latest</code>)\n` +
      `Restart background daemon: <code>agent-memvault service restart</code>\n\n` +
      `<i>Release notes: https://github.com/Asjad-Raza-0/MemVault/releases\nSend /mute anytime to stop release alerts.</i>`;
    if (opts.dryRun) { sent++; continue; }
    try {
      await tgCall(env.TELEGRAM_BOT_TOKEN, "sendMessage", {
        chat_id: cid,
        text: msg,
        parse_mode: "HTML",
        disable_web_page_preview: true
      });
      await markNotifiedVersion(env, cid, version);
      sent++;
    } catch (e) {
      const errMsg = String((e && e.message) || e);
      if (/blocked|chat not found|user is deactivated|kicked/i.test(errMsg)) {
        await deleteSubscriber(env, cid);
        pruned++;
      } else {
        failed++;
      }
    }
    if (subs.length > 25 && i > 0 && i % 25 === 0) {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (!opts.dryRun) await writeMeta(env, "last_broadcast_version", version);
  return { ok: true, version, previous, total_subscribers: subs.length, sent, skipped_muted: skippedMuted, skipped_up_to_date: skippedUpToDate, skipped_already_notified: skippedAlreadyNotified, failed, pruned, dry_run: !!opts.dryRun };
}

async function storePending(env, pollId, record) {
  const raw = JSON.stringify(record);
  if (env.RELAY_KV) {
    await env.RELAY_KV.put("p:" + pollId, raw, { expirationTtl: DECISION_TTL_SEC });
  } else {
    MEM_STORE.set("p:" + pollId, { raw, exp: Date.now() + DECISION_TTL_SEC * 1000 });
  }
}

async function readPending(env, pollId) {
  if (env.RELAY_KV) {
    const raw = await env.RELAY_KV.get("p:" + pollId);
    return raw ? JSON.parse(raw) : null;
  }
  const hit = MEM_STORE.get("p:" + pollId);
  if (!hit || hit.exp <= Date.now()) {
    MEM_STORE.delete("p:" + pollId);
    return null;
  }
  return JSON.parse(hit.raw);
}

async function deletePending(env, pollId) {
  if (env.RELAY_KV) await env.RELAY_KV.delete("p:" + pollId);
  else MEM_STORE.delete("p:" + pollId);
}

function isValidChatId(id) {
  return /^-?\d{4,20}$/.test(String(id || "").trim());
}

// Very lightweight per-chat rate check using Cache API when available.
async function checkSendRate(chatId) {
  try {
    if (typeof caches === "undefined" || !caches.default) return true;
    const key = new Request(`https://rate.internal/tg-relay/${chatId}`);
    const hit = await caches.default.match(key);
    const count = hit ? Number(await hit.text()) : 0;
    if (count >= 40) return false;
    await caches.default.put(
      key,
      new Response(String(count + 1), { headers: { "cache-control": "public, max-age=60" } })
    );
    return true;
  } catch {
    return true;
  }
}

export async function handleRelayRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method;

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { "access-control-max-age": "86400", ...CORS } });
  }

  if (path === "/" || path === "/health") {
    const latestVersion = await readMeta(env, "last_broadcast_version");
    return json({
      ok: !!env.TELEGRAM_BOT_TOKEN,
      service: "memvault-telegram-relay",
      kv: !!env.RELAY_KV,
      bot_username: env.BOT_USERNAME || "",
      latest_version: latestVersion || undefined
    }, env.TELEGRAM_BOT_TOKEN ? 200 : 503);
  }

  if (!env.TELEGRAM_BOT_TOKEN) {
    return json({ error: "not_configured", message: "Set TELEGRAM_BOT_TOKEN secret." }, 503);
  }

  // Optional one-shot webhook setup (protected by ADMIN_SECRET if configured)
  if (path === "/api/setup" && method === "POST") {
    if (env.ADMIN_SECRET) {
      const auth = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      if (!safeEq(auth, env.ADMIN_SECRET)) return json({ error: "forbidden" }, 403);
    }
    const secret = await webhookSecret(env);
    const me = await tgCall(env.TELEGRAM_BOT_TOKEN, "getMe", {});
    await tgCall(env.TELEGRAM_BOT_TOKEN, "setWebhook", {
      url: url.origin + "/webhook",
      secret_token: secret,
      allowed_updates: ["message", "callback_query"]
    });
    return json({ ok: true, bot: { id: me.id, username: me.username }, webhook_url: url.origin + "/webhook" });
  }

  // Admin-only: manually trigger a release broadcast (or dry-run) and check subscriber count.
  if (path === "/api/subscribers" && method === "GET") {
    if (!env.ADMIN_SECRET) return json({ error: "admin_secret_not_set" }, 503);
    const auth = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!safeEq(auth, env.ADMIN_SECRET)) return json({ error: "forbidden" }, 403);
    const subs = await listSubscribers(env);
    let muted = 0;
    for (const cid of subs) if (await isMuted(env, cid)) muted++;
    return json({ ok: true, total: subs.length, active: subs.length - muted, muted, last_broadcast_version: await readMeta(env, "last_broadcast_version") });
  }

  if (path === "/api/notify-release" && method === "POST") {
    if (!env.ADMIN_SECRET) return json({ error: "admin_secret_not_set" }, 503);
    const auth = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!safeEq(auth, env.ADMIN_SECRET)) return json({ error: "forbidden" }, 403);
    let body = {};
    try { const raw = await request.text(); if (raw.trim()) body = JSON.parse(raw); } catch { return json({ error: "invalid_json" }, 400); }
    const res = await broadcastRelease(env, {
      version: body.version,
      notes: body.notes,
      force: body.force === true,
      dryRun: body.dry_run === true
    });
    return json(res, res.ok ? 200 : 502);
  }

  // Forward a message (and optional interactive approval buttons) to a user's Chat ID.
  if (path === "/api/send" && method === "POST") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
    const chatId = String(body.chat_id || "").trim();
    const text = String(body.text || "").slice(0, 3800);
    if (!isValidChatId(chatId)) return json({ error: "invalid_chat_id", message: "chat_id must be numeric." }, 400);
    if (!text) return json({ error: "missing_text" }, 400);
    if (!(await checkSendRate(chatId))) return json({ error: "rate_limited", message: "Too many messages for this chat ID." }, 429);

    const payload = {
      chat_id: chatId,
      text,
      parse_mode: body.parse_mode === "HTML" ? "HTML" : undefined
    };

    const pollId = typeof body.poll_id === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(body.poll_id) ? body.poll_id : "";
    const pollSecret = typeof body.poll_secret === "string" && /^[A-Za-z0-9_-]{16,120}$/.test(body.poll_secret) ? body.poll_secret : "";
    const hasButtons = !!(body.reply_markup && Array.isArray(body.reply_markup.inline_keyboard));

    if (hasButtons && pollId && pollSecret) {
      const actionMap = {};
      let idx = 0;
      const rewritten = body.reply_markup.inline_keyboard.map((row) =>
        (Array.isArray(row) ? row : []).map((btn) => {
          const id = String(idx++);
          actionMap[id] = String(btn.callback_data || "");
          // Keep callback_data short (<= 64 bytes per Telegram Bot API limit)
          return { text: String(btn.text || "OK").slice(0, 40), callback_data: `r:${pollId}:${id}` };
        })
      );
      payload.reply_markup = { inline_keyboard: rewritten };
      await storePending(env, pollId, {
        status: "pending",
        chat_id: chatId,
        secret_hash: await sha256Hex(pollSecret),
        actions: actionMap
      });
    }

    try {
      const sent = await tgCall(env.TELEGRAM_BOT_TOKEN, "sendMessage", payload);
      await recordSubscriber(env, chatId, body.client_version || request.headers.get("x-memvault-version") || "");
      if (body.notify_version) await markNotifiedVersion(env, chatId, body.notify_version);
      return json({ ok: true, result: { message_id: sent.message_id } });
    } catch (e) {
      if (pollId) await deletePending(env, pollId);
      return json({ error: "telegram_error", message: String(e.message || e) }, 502);
    }
  }

  // Ephemeral one-time poll for button decisions (localhost or cloud instances).
  if (path === "/api/poll" && method === "GET") {
    const pollId = url.searchParams.get("id") || "";
    const secret = url.searchParams.get("s") || "";
    if (!pollId || !secret) return json({ error: "bad_request" }, 400);
    const rec = await readPending(env, pollId);
    if (!rec) return json({ status: "expired" }, 404);
    if (!safeEq(rec.secret_hash, await sha256Hex(secret))) return json({ error: "forbidden" }, 403);
    if (rec.status === "decided") {
      await deletePending(env, pollId);
      return json({ status: "decided", callback_data: rec.callback_data });
    }
    return json({ status: "pending" });
  }

  // Telegram webhook receiver
  if (path === "/webhook" && method === "POST") {
    const expected = await webhookSecret(env);
    const got = request.headers.get("x-telegram-bot-api-secret-token") || "";
    if (!got || !safeEq(got, expected)) return json({ error: "forbidden" }, 403);

    let u;
    try { u = await request.json(); } catch { return json({ ok: true }); }

    if (u && u.message && u.message.chat) {
      const chatId = String(u.message.chat.id);
      const txt = String(u.message.text || "").trim();
      if (txt.startsWith("/start") || txt.startsWith("/id")) {
        await recordSubscriber(env, chatId);
        if (txt.startsWith("/start")) await setMuted(env, chatId, false);
        await tgCall(env.TELEGRAM_BOT_TOKEN, "sendMessage", {
          chat_id: chatId,
          text:
            `🆔 <b>Your MemVault Chat ID:</b>\n<code>${esc(chatId)}</code>\n\n` +
            `Paste this Chat ID in your MemVault dashboard:\n<b>Access → Telegram Bot → Owner Telegram Chat ID</b>.\n\n` +
            `<i>Privacy: this relay forwards messages in transit and never stores your memories. You will also get new release alerts (send /mute anytime to opt out).</i>`,
          parse_mode: "HTML"
        }).catch(() => {});
      } else if (txt.startsWith("/version") || txt.startsWith("/update")) {
        const fetched = await fetchLatestNpmVersion("agent-memvault", 3500);
        const latest = (fetched && fetched.version) || await readMeta(env, "last_broadcast_version") || "unknown";
        await tgCall(env.TELEGRAM_BOT_TOKEN, "sendMessage", {
          chat_id: chatId,
          text:
            `📦 <b>MemVault Latest Release:</b> <code>v${esc(latest)}</code>\n\n` +
            `Update: <code>agent-memvault update</code>\n` +
            `Or: <code>npm install -g agent-memvault@latest</code>\n` +
            `Restart daemon: <code>agent-memvault service restart</code>`,
          parse_mode: "HTML"
        }).catch(() => {});
      } else if (txt.startsWith("/mute") || txt.startsWith("/unsubscribe")) {
        await setMuted(env, chatId, true);
        await tgCall(env.TELEGRAM_BOT_TOKEN, "sendMessage", {
          chat_id: chatId,
          text: `🔕 Release update alerts muted for this chat. Send <code>/unmute</code> anytime to re-enable.`,
          parse_mode: "HTML"
        }).catch(() => {});
      } else if (txt.startsWith("/unmute") || txt.startsWith("/subscribe")) {
        await recordSubscriber(env, chatId);
        await setMuted(env, chatId, false);
        await tgCall(env.TELEGRAM_BOT_TOKEN, "sendMessage", {
          chat_id: chatId,
          text: `🔔 Release update alerts enabled! You will be notified when new <code>agent-memvault</code> versions are published.`,
          parse_mode: "HTML"
        }).catch(() => {});
      } else if (txt.startsWith("/help")) {
        await tgCall(env.TELEGRAM_BOT_TOKEN, "sendMessage", {
          chat_id: chatId,
          text:
            `🛡 <b>MemVault Shared Bot Relay</b>\n` +
            `• <code>/id</code> — Get your numeric Chat ID\n` +
            `• <code>/version</code> — Check latest npm version &amp; update command\n` +
            `• <code>/mute</code> / <code>/unmute</code> — Toggle npm release alerts\n` +
            `• <code>/help</code> — Show this help message\n\n` +
            `<i>For zero-relay privacy, you can always use your own @BotFather token instead.</i>`,
          parse_mode: "HTML"
        }).catch(() => {});
      }
      return json({ ok: true });
    }

    if (u && u.callback_query) {
      const cq = u.callback_query;
      const fromChat = String((cq.message && cq.message.chat && cq.message.chat.id) || (cq.from && cq.from.id) || "");
      const parts = String(cq.data || "").split(":");
      if (parts[0] !== "r" || !parts[1] || parts[2] === undefined) {
        await tgCall(env.TELEGRAM_BOT_TOKEN, "answerCallbackQuery", { callback_query_id: cq.id, text: "Unknown action." }).catch(() => {});
        return json({ ok: true });
      }
      const pollId = parts[1];
      const actionIdx = parts[2];
      const rec = await readPending(env, pollId);
      if (!rec) {
        await tgCall(env.TELEGRAM_BOT_TOKEN, "answerCallbackQuery", { callback_query_id: cq.id, text: "Request expired.", show_alert: true }).catch(() => {});
        return json({ ok: true });
      }
      if (rec.chat_id !== fromChat) {
        await tgCall(env.TELEGRAM_BOT_TOKEN, "answerCallbackQuery", { callback_query_id: cq.id, text: "Unauthorized chat.", show_alert: true }).catch(() => {});
        return json({ ok: true });
      }
      if (rec.status === "decided") {
        await tgCall(env.TELEGRAM_BOT_TOKEN, "answerCallbackQuery", { callback_query_id: cq.id, text: "Already handled." }).catch(() => {});
        return json({ ok: true });
      }
      const origData = (rec.actions && rec.actions[actionIdx]) || "";
      await storePending(env, pollId, {
        status: "decided",
        chat_id: rec.chat_id,
        secret_hash: rec.secret_hash,
        callback_data: origData
      });
      await tgCall(env.TELEGRAM_BOT_TOKEN, "answerCallbackQuery", { callback_query_id: cq.id, text: "Sent to MemVault!" }).catch(() => {});
      if (cq.message && cq.message.message_id) {
        const origText = cq.message.text || "";
        await tgCall(env.TELEGRAM_BOT_TOKEN, "editMessageText", {
          chat_id: fromChat,
          message_id: cq.message.message_id,
          text: esc(origText) + "\n\n<b>✓ Decision recorded — syncing with your MemVault.</b>",
          parse_mode: "HTML"
        }).catch(() => {});
      }
      return json({ ok: true });
    }

    return json({ ok: true });
  }

  return json({ error: "not_found" }, 404);
}

export { broadcastRelease, recordSubscriber, listSubscribers, isMuted, setMuted };

export default {
  fetch(request, env) {
    return handleRelayRequest(request, env);
  },
  async scheduled(event, env, ctx) {
    if (!env.TELEGRAM_BOT_TOKEN) return;
    const job = broadcastRelease(env, { force: false }).catch((e) => console.error("release cron error", String(e)));
    if (ctx && ctx.waitUntil) ctx.waitUntil(job);
    else await job;
  }
};
