// Telegram human-in-the-loop approvals, notifications, and webhook handler.
import { SERVER, STALE_DAYS, LEVELS, UserError } from "../config.js";
import { nowIso, apiJson, clip, ago, toHex, bindAll } from "../utils.js";
import { levelFor, lv, slugify, findProject } from "../core/permissions.js";
import { runBg, syncEntryVector, deleteEntryVectors } from "../core/vectors.js";
import { sha256, tokenList } from "../core/auth.js";
import { adminAudit } from "../api/admin.js";
import { esc, finalizeOAuthGrant, safeEq } from "../oauth/server.js";

// ---------- Telegram human-in-the-loop approvals & notifications ----------
const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
async function getSetting(db, k) {
  try {
    const r = await db.prepare("SELECT value FROM app_settings WHERE key=?").bind(k).first();
    return r ? r.value : null;
  } catch (e) { return null; }
}
async function setSetting(db, k, v) {
  await db.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at")
    .bind(k, String(v === undefined || v === null ? "" : v), nowIso()).run();
}
async function getTgConfig(db, env) {
  const settings = {
    tg_enabled: "1", tg_gate_oauth: "1", tg_gate_destructive: "1",
    tg_notify_propose: "1", tg_notify_oauth: "1", tg_notify_global: "1", tg_notify_keys: "1", tg_notify_deletes: "1", tg_notify_lifecycle: "1", tg_notify_updates: "1",
    policy_global_propose: "1", policy_pii_propose: "1", tg_chat_id: "", tg_relay_url: "", tg_bot_token: ""
  };
  try {
    const rows = (await db.prepare("SELECT key, value FROM app_settings WHERE key LIKE 'tg_%' OR key LIKE 'policy_%'").all()).results || [];
    for (const r of rows) settings[r.key] = r.value;
  } catch (e) { /* table might not exist yet pre-migration */ }
  const envToken = env && env.TELEGRAM_BOT_TOKEN ? String(env.TELEGRAM_BOT_TOKEN).trim() : "";
  const localToken = env && env.LOCAL_MODE === "1" ? String(settings.tg_bot_token || "").trim() : "";
  const token = envToken || localToken;
  const relayUrl = String((env && env.TELEGRAM_RELAY_URL) || settings.tg_relay_url || "").trim().replace(/\/+$/, "");
  const chatId = (env && env.TELEGRAM_CHAT_ID ? String(env.TELEGRAM_CHAT_ID).trim() : "") || settings.tg_chat_id || "";
  const mode = token ? "direct" : (relayUrl ? "relay" : "none");
  const enabled = !!(mode !== "none" && chatId && settings.tg_enabled !== "0");
  // Mask token from API responses
  const safeSettings = Object.assign({}, settings);
  delete safeSettings.tg_bot_token;
  return {
    mode: mode,
    token: token,
    tokenFromEnv: !!envToken,
    relayUrl: relayUrl,
    relayFromEnv: !!(env && env.TELEGRAM_RELAY_URL),
    chatId: chatId,
    enabled: enabled,
    settings: safeSettings
  };
}
const RELAY_POLL_MAP = new Map(); // pollId -> { secret, relayUrl, expiresAt }
async function tgSend(cfg, payload) {
  if (cfg.mode === "direct") {
    return await tgCall(cfg.token, "sendMessage", payload);
  }
  if (cfg.mode === "relay") {
    const body = Object.assign({}, payload, { client_version: SERVER.version });
    const hasButtons = !!(body.reply_markup && Array.isArray(body.reply_markup.inline_keyboard));
    let pollId = "", pollSecret = "";
    if (hasButtons) {
      pollId = "rp_" + toHex(crypto.getRandomValues(new Uint8Array(8)));
      pollSecret = "rs_" + toHex(crypto.getRandomValues(new Uint8Array(16)));
      body.poll_id = pollId;
      body.poll_secret = pollSecret;
    }
    const r = await fetch(cfg.relayUrl + "/api/send", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
    let j = null;
    try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j || !j.ok) throw new UserError("Telegram relay error: " + ((j && j.message) || ("HTTP " + r.status)));
    if (pollId) {
      RELAY_POLL_MAP.set(pollId, { secret: pollSecret, relayUrl: cfg.relayUrl, expiresAt: Date.now() + 15 * 60000 });
      return Object.assign({}, j.result || {}, { _relayPollId: pollId, _relayPollSecret: pollSecret });
    }
    return j.result || {};
  }
  throw new UserError("Telegram is not configured. Add a Relay URL + Chat ID, or set TELEGRAM_BOT_TOKEN.");
}
async function pollSingleRelayDecision(db, env, relayUrl, pollId, pollSecret) {
  try {
    const r = await fetch(relayUrl + "/api/poll?id=" + encodeURIComponent(pollId) + "&s=" + encodeURIComponent(pollSecret));
    if (r.status === 404) return { done: true, expired: true };
    if (!r.ok) return { done: false };
    const j = await r.json();
    if (j && j.status === "decided" && j.callback_data) {
      const banner = await applyCallbackData(db, env, j.callback_data);
      return { done: true, decided: true, banner: banner };
    }
    if (j && j.status === "expired") return { done: true, expired: true };
    return { done: false };
  } catch (e) { return { done: false }; }
}
async function pollAllRelayDecisions(db, env) {
  const now = Date.now();
  for (const [pollId, info] of RELAY_POLL_MAP.entries()) {
    if (info.expiresAt <= now) { RELAY_POLL_MAP.delete(pollId); continue; }
    const res = await pollSingleRelayDecision(db, env, info.relayUrl, pollId, info.secret);
    if (res.done) RELAY_POLL_MAP.delete(pollId);
  }
}
async function telegramWebhookSecret(env) {
  const base = (tokenList(env)[0] || "dev") + ":" + (env && env.TELEGRAM_BOT_TOKEN ? env.TELEGRAM_BOT_TOKEN : "");
  return toHex(await sha256("tg-webhook:" + base)).slice(0, 32);
}
async function tgCall(token, method, body) {
  const r = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body || {})
  });
  let j = null;
  try { j = await r.json(); } catch (e) {}
  if (!r.ok || !j || !j.ok) throw new UserError("Telegram API error (" + method + "): " + ((j && j.description) || ("HTTP " + r.status)));
  return j.result;
}
async function shouldGateDestructive(db, env) {
  const cfg = await getTgConfig(db, env);
  return cfg.enabled && cfg.settings.tg_gate_destructive !== "0";
}
async function tgNotifyPending(db, env, type, id, scope, kind, agent, keyName, bodyText) {
  try {
    const cfg = await getTgConfig(db, env);
    if (!cfg.enabled || cfg.settings.tg_notify_propose === "0") return;
    const msg = "📝 <b>Pending " + esc(type === "entry" ? "Memory" : "Session") + " #" + id + "</b>\n" +
      "<b>Project:</b> <code>" + esc(scope) + "</code> · <b>Kind:</b> <code>" + esc(kind) + "</code>\n" +
      "<b>Agent:</b> " + esc(agent) + " (" + esc(keyName) + ")\n\n" +
      esc(clip(bodyText, 500));
    await tgSend(cfg, {
      chat_id: cfg.chatId,
      text: msg,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [[
          { text: "✅ Approve", callback_data: "ap:" + type + ":" + id },
          { text: "❌ Reject", callback_data: "rj:" + type + ":" + id }
        ]]
      }
    });
  } catch (e) { console.error("tgNotifyPending", String(e)); }
}
async function tgNotifyOAuthConnect(db, env, keyId, clientName, hostname, gAll, gGlobal, canCreate) {
  try {
    const cfg = await getTgConfig(db, env);
    if (!cfg.enabled || cfg.settings.tg_notify_oauth === "0") return;
    const msg = "🔗 <b>OAuth App Connected</b>\n" +
      "<b>App:</b> " + esc(clientName) + " (<code>" + esc(hostname) + "</code>)\n" +
      "<b>Key ID:</b> <code>" + esc(keyId) + "</code>\n" +
      "<b>Access:</b> all=<code>" + esc(gAll) + "</code>, global=<code>" + esc(gGlobal) + "</code>" +
      (canCreate ? ", <b>can create projects</b>" : "");
    await tgSend(cfg, {
      chat_id: cfg.chatId,
      text: msg,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: [[{ text: "🚫 Revoke Access", callback_data: "rv:key:" + keyId }]] }
    });
  } catch (e) { console.error("tgNotifyOAuthConnect", String(e)); }
}
async function tgNotifyGlobalWrite(db, env, id, title, agent, keyName) {
  try {
    const cfg = await getTgConfig(db, env);
    if (!cfg.enabled || cfg.settings.tg_notify_global === "0") return;
    const msg = "🌍 <b>Global Memory Updated (#" + id + ")</b>\n<b>Title:</b> " + esc(title) + "\n<b>By:</b> " + esc(agent) + " (" + esc(keyName) + ")";
    await tgSend(cfg, { chat_id: cfg.chatId, text: msg, parse_mode: "HTML" });
  } catch (e) { console.error("tgNotifyGlobalWrite", String(e)); }
}
async function tgNotifyKeyCreated(db, env, keyId, name, globalAccess, grants) {
  try {
    const cfg = await getTgConfig(db, env);
    if (!cfg.enabled || cfg.settings.tg_notify_keys === "0") return;
    const gs = Object.keys(grants || {}).map(function (p) { return p + "=" + grants[p]; }).join(", ") || "none";
    const msg = "🔑 <b>New API Key Created</b>\n<b>Name:</b> " + esc(name) + " (<code>" + esc(keyId) + "</code>)\n<b>Global:</b> <code>" + esc(globalAccess) + "</code> · <b>Grants:</b> <code>" + esc(gs) + "</code>";
    await tgSend(cfg, {
      chat_id: cfg.chatId,
      text: msg,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: [[{ text: "🚫 Revoke Key", callback_data: "rv:key:" + keyId }]] }
    });
  } catch (e) { console.error("tgNotifyKeyCreated", String(e)); }
}
async function tgNotifyDelete(db, env, actionTitle, scope, targetTitle, actor) {
  try {
    const cfg = await getTgConfig(db, env);
    if (!cfg.enabled || cfg.settings.tg_notify_deletes === "0") return;
    const msg = "🗑 <b>" + esc(actionTitle) + "</b>\n<b>Scope:</b> <code>" + esc(scope) + "</code>\n<b>Target:</b> " + esc(clip(targetTitle, 140)) + "\n<b>By:</b> " + esc(actor);
    await tgSend(cfg, { chat_id: cfg.chatId, text: msg, parse_mode: "HTML" });
  } catch (e) { console.error("tgNotifyDelete", String(e)); }
}
async function tgNotifyLifecycle(db, env, state, detail) {
  try {
    const cfg = await getTgConfig(db, env);
    if (!cfg.enabled || cfg.settings.tg_notify_lifecycle === "0") return;
    const icon = state === "started" ? "🟢" : (state === "stopped" ? "🔴" : "⚠️");
    const label = state === "started" ? "MemVault Online" : (state === "stopped" ? "MemVault Stopped" : "MemVault Offline Alert");
    const msg = icon + " <b>" + esc(label) + "</b>\n" +
      "<b>Version:</b> <code>v" + esc(SERVER.version) + "</code>\n" +
      (detail ? esc(clip(detail, 260)) + "\n" : "") +
      "<i>" + esc(nowIso()) + "</i>";
    await tgSend(cfg, { chat_id: cfg.chatId, text: msg, parse_mode: "HTML" });
  } catch (e) { console.error("tgNotifyLifecycle", String(e)); }
}
async function tgNotifyUpdateAvailable(db, env, updateInfo) {
  try {
    if (!updateInfo || !updateInfo.update_available || !updateInfo.latest_version) return false;
    const cfg = await getTgConfig(db, env);
    if (!cfg.enabled || cfg.settings.tg_notify_updates === "0") return false;
    const last = await getSetting(db, "last_notified_npm_version");
    if (last === updateInfo.latest_version) return false;
    const msg = "🚀 <b>MemVault Update Available</b>\n" +
      "<b>You are using:</b> <code>v" + esc(updateInfo.current_version) + "</code>\n" +
      "<b>Newly published:</b> <code>v" + esc(updateInfo.latest_version) + "</code>\n\n" +
      "Update now: <code>agent-memvault update</code>\n" +
      "(or <code>npm install -g agent-memvault@latest</code>)\n" +
      "Restart service: <code>agent-memvault service restart</code>";
    await tgSend(cfg, {
      chat_id: cfg.chatId,
      text: msg,
      parse_mode: "HTML",
      notify_version: updateInfo.latest_version
    });
    await setSetting(db, "last_notified_npm_version", updateInfo.latest_version);
    return true;
  } catch (e) { console.error("tgNotifyUpdateAvailable", String(e)); return false; }
}
function formatUptime(startedIso) {
  const start = Date.parse(startedIso || "");
  if (isNaN(start)) return "";
  const totalSec = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (d > 0) return d + "d " + h + "h " + m + "m";
  if (h > 0) return h + "h " + m + "m";
  if (m > 0) return m + "m";
  return totalSec + "s";
}
async function createApprovalRequest(db, env, req, buttons, waitMs) {
  const cfg = await getTgConfig(db, env);
  if (!cfg.enabled) return { status: "disabled" };
  const id = "req_" + toHex(crypto.getRandomValues(new Uint8Array(6)));
  const pollSecret = req.pollSecret || "";
  const ts = nowIso();
  const exp = new Date(Date.now() + 10 * 60000).toISOString();
  await db.prepare("INSERT INTO approval_requests (id, kind, status, key_id, client_id, title, detail, payload, poll_secret, tg_chat_id, created_at, expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id, req.kind, "pending", req.keyId || "", req.clientId || "", clip(req.title, 140), clip(req.detail || "", 500), JSON.stringify(req.payload || {}), pollSecret, cfg.chatId, ts, exp).run();
  const kb = (buttons || [[{ text: "✅ Approve", action: "approve" }, { text: "❌ Deny", action: "deny" }]]).map(function (row) {
    return row.map(function (b) { return { text: b.text, callback_data: "ar:" + b.action + ":" + id }; });
  });
  let relayPollId = "", relayPollSecret = "";
  try {
    const text = "🛡 <b>Permission Request</b>\n<b>" + esc(req.title) + "</b>\n" + (req.detail ? esc(req.detail) + "\n" : "") + "<i>ID: <code>" + id + "</code></i>";
    const sent = await tgSend(cfg, { chat_id: cfg.chatId, text: text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb } });
    if (sent && sent.message_id) await db.prepare("UPDATE approval_requests SET tg_message_id=? WHERE id=?").bind(sent.message_id, id).run();
    if (sent && sent._relayPollId) { relayPollId = sent._relayPollId; relayPollSecret = sent._relayPollSecret; }
  } catch (e) {
    console.error("tg send approval", String(e));
  }
  if (!waitMs) return { id: id, status: "pending", pollSecret: pollSecret };
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    await sleep(1200);
    if (relayPollId && cfg.mode === "relay") {
      const pr = await pollSingleRelayDecision(db, env, cfg.relayUrl, relayPollId, relayPollSecret);
      if (pr.done) { RELAY_POLL_MAP.delete(relayPollId); relayPollId = ""; }
    }
    const row = await db.prepare("SELECT status, payload FROM approval_requests WHERE id=?").bind(id).first();
    if (row && row.status !== "pending") {
      let pl = {};
      try { pl = JSON.parse(row.payload || "{}"); } catch (e) {}
      return { id: id, status: row.status, action: pl._decision || row.status };
    }
  }
  return { id: id, status: "pending" };
}
async function requestAndWaitTelegram(db, env, req, buttons) {
  return createApprovalRequest(db, env, req, buttons, 18000);
}
async function maybeEscalateAccess(db, env, ctx, scope, need) {
  if (!(await shouldGateDestructive(db, env))) return 0;
  const needName = LEVELS[need] || "write";
  const res = await requestAndWaitTelegram(db, env, {
    kind: "write_escalation",
    keyId: ctx.keyId,
    title: 'Grant "' + needName + '" access on ' + scope,
    detail: "Key: " + (ctx.name || ctx.keyId) + "\nCurrent: " + LEVELS[levelFor(ctx, scope)],
    payload: { key_id: ctx.keyId, scope: scope, need: needName }
  }, [
    [{ text: "✅ Grant Write", action: "write" }, { text: "📝 Grant Propose", action: "propose" }],
    [{ text: "❌ Deny", action: "deny" }]
  ]);
  if (res.status === "approved" || res.status === "consumed") {
    const grantedLv = res.action === "propose" ? "propose" : "write";
    if (scope === "global") ctx.globalLevel = grantedLv;
    else ctx.grants[scope] = grantedLv;
    return lv(grantedLv);
  }
  if (res.status === "denied") throw new UserError('Access to "' + scope + '" was denied in Telegram.');
  throw new UserError('Key "' + (ctx.name || ctx.keyId) + '" needs "' + needName + '" on "' + scope + '". Approval sent to Telegram (#' + res.id + '); retry once approved.');
}
async function resolveApprovalRequest(db, env, id, action, source) {
  const ts = nowIso();
  const row = await db.prepare("SELECT * FROM approval_requests WHERE id=?").bind(id).first();
  if (!row) return { ok: false, error: "not_found", message: "Request not found." };
  if (row.status !== "pending") return { ok: false, error: "already_resolved", message: "Already " + row.status + "." };
  if (row.expires_at <= ts) {
    await db.prepare("UPDATE approval_requests SET status='expired', resolved_at=? WHERE id=? AND status='pending'").bind(ts, id).run();
    return { ok: false, error: "expired", message: "Request expired." };
  }
  const claim = await db.prepare("UPDATE approval_requests SET status='processing' WHERE id=? AND status='pending' AND expires_at>?").bind(id, ts).run();
  if (!claim.meta.changes) return { ok: false, error: "already_resolved", message: "Request already claimed or expired." };
  let payload = {};
  try { payload = JSON.parse(row.payload || "{}"); } catch (e) {}
  if (action === "deny") {
    if (row.kind === "permanent_delete" && payload.entry_id && payload.prev_status) {
      await db.prepare("UPDATE entries SET status=?, updated_at=?, version=version+1 WHERE id=?").bind(payload.prev_status, ts, Number(payload.entry_id)).run();
      const restored = await db.prepare("SELECT * FROM entries WHERE id=?").bind(Number(payload.entry_id)).first();
      if (restored && restored.status === "active") await syncEntryVector(env, restored);
    } else if (row.kind === "bulk_permanent_delete" && Array.isArray(payload.entries)) {
      for (const item of payload.entries) {
        const eid = Number(item && item.id);
        const prevSt = item && item.prev_status ? String(item.prev_status) : "active";
        if (!eid) continue;
        await db.prepare("UPDATE entries SET status=?, updated_at=?, version=version+1 WHERE id=?").bind(prevSt, ts, eid).run();
        if (prevSt === "active") {
          const restored = await db.prepare("SELECT * FROM entries WHERE id=?").bind(eid).first();
          if (restored) await syncEntryVector(env, restored);
        }
      }
    }
    await db.prepare("UPDATE approval_requests SET status='denied', resolved_at=? WHERE id=?").bind(ts, id).run();
    await adminAudit(db, "approval_denied:" + source, id, row.title);
    return { ok: true, status: "denied", summary: "❌ Denied: " + row.title };
  }
  let summary = "✅ Approved: " + row.title;
  try {
    if (row.kind === "permanent_delete") {
      const eid = Number(payload.entry_id);
      if (eid) {
        await db.prepare("DELETE FROM entries WHERE id=?").bind(eid).run();
        await db.prepare("DELETE FROM links WHERE src=? OR dst=?").bind(eid, eid).run();
        await db.prepare("DELETE FROM entry_versions WHERE entry_id=?").bind(eid).run();
        await deleteEntryVectors(env, [eid]);
      }
      summary = "✅ Deleted permanently: #" + eid + " " + (payload.title || "");
    } else if (row.kind === "bulk_permanent_delete") {
      const ids = Array.isArray(payload.entries) ? payload.entries.map(function (it) { return Number(it && it.id); }).filter(function (n) { return Number.isInteger(n) && n > 0; }) : [];
      if (ids.length) {
        const phs = ids.map(function () { return "?"; }).join(",");
        await db.batch([
          await bindAll(db, "DELETE FROM entries WHERE id IN (" + phs + ")", ids),
          await bindAll(db, "DELETE FROM links WHERE src IN (" + phs + ") OR dst IN (" + phs + ")", ids.concat(ids)),
          await bindAll(db, "DELETE FROM entry_versions WHERE entry_id IN (" + phs + ")", ids)
        ]);
        await deleteEntryVectors(env, ids);
      }
      summary = "✅ Bulk deleted permanently: " + ids.length + " note(s)";
    } else if (row.kind === "delete_project") {
      const slug = slugify(payload.slug || "");
      if (slug && slug !== "global") {
        const eRows = (await db.prepare("SELECT id FROM entries WHERE scope=?").bind(slug).all()).results || [];
        const eIds = eRows.map(function (x) { return x.id; });
        if (payload.archive_entries_only) {
          await db.prepare("UPDATE entries SET status='archived', updated_at=?, version=version+1 WHERE scope=? AND status='active'").bind(ts, slug).run();
          await db.prepare("UPDATE projects SET status='archived', updated_at=? WHERE slug=?").bind(ts, slug).run();
          if (eIds.length) await deleteEntryVectors(env, eIds);
          summary = "✅ Archived project " + slug + " and its " + eIds.length + " note(s)";
        } else {
          const stmts = [
            db.prepare("DELETE FROM links WHERE src IN (SELECT id FROM entries WHERE scope=?) OR dst IN (SELECT id FROM entries WHERE scope=?)").bind(slug, slug),
            db.prepare("DELETE FROM entry_versions WHERE entry_id IN (SELECT id FROM entries WHERE scope=?)").bind(slug),
            db.prepare("DELETE FROM entries WHERE scope=?").bind(slug),
            db.prepare("DELETE FROM sessions WHERE project=?").bind(slug),
            db.prepare("DELETE FROM grants WHERE project=?").bind(slug),
            db.prepare("DELETE FROM projects WHERE slug=?").bind(slug)
          ];
          await db.batch(stmts);
          if (eIds.length) await deleteEntryVectors(env, eIds);
          summary = "✅ Deleted project " + slug + " (" + eIds.length + " note(s) removed)";
        }
      }
    } else if (row.kind === "delete_session") {
      const sid = Number(payload.session_id);
      if (sid) await db.prepare("DELETE FROM sessions WHERE id=?").bind(sid).run();
      summary = "✅ Deleted session #" + sid;
    } else if (row.kind === "create_project") {
      const slug = slugify(payload.slug || "");
      if (slug && slug !== "global") {
        const ex = await findProject(db, slug);
        if (!ex) {
          const aliases = (payload.aliases || []).filter(function (x) { return x && x !== slug; }).join(",");
          await db.prepare("INSERT INTO projects (slug, name, description, goal, status, aliases, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)")
            .bind(slug, payload.name || slug, payload.description || "", payload.goal || "", payload.status || "active", aliases, ts, ts).run();
        }
        if (payload.key_id) {
          await db.prepare("INSERT OR REPLACE INTO grants (key_id, project, level) VALUES (?,?,'write')").bind(payload.key_id, slug).run();
          if (action === "grant") await db.prepare("UPDATE api_keys SET can_create_projects=1 WHERE id=?").bind(payload.key_id).run();
        }
      }
      summary = action === "grant" ? "🔓 Granted project creation & created " + slug : "✅ Created project " + slug + " for key";
    } else if (row.kind === "write_escalation") {
      const lvStr = action === "propose" ? "propose" : "write";
      if (payload.key_id && payload.scope) {
        if (payload.scope === "global") await db.prepare("UPDATE api_keys SET global_access=? WHERE id=?").bind(lvStr, payload.key_id).run();
        else await db.prepare("INSERT OR REPLACE INTO grants (key_id, project, level) VALUES (?,?,?)").bind(payload.key_id, payload.scope, lvStr).run();
      }
      summary = "✅ Granted " + lvStr + " on " + payload.scope;
    } else if (row.kind === "oauth_connect") {
      if (action === "write") {
        payload.gAll = "write"; payload.gGlobal = "write"; payload.canCreate = true;
        payload.grants = Object.assign({}, payload.grants || {}, { "*": "write" });
      } else if (action === "propose") {
        payload.gAll = "propose"; payload.gGlobal = "propose"; payload.canCreate = false;
        payload.grants = Object.assign({}, payload.grants || {}, { "*": "propose" });
      } else if (action === "read") {
        payload.gAll = "read"; payload.gGlobal = "read"; payload.canCreate = false;
        payload.grants = Object.assign({}, payload.grants || {}, { "*": "read" });
      }
      const r = await finalizeOAuthGrant(db, env, payload);
      payload.redirect_url = r.redirectUrl;
      summary = "✅ Connected " + (payload.client_name || "app") + " (" + r.keyId + " · all=" + payload.gAll + ")";
    }
    payload._decision = action;
    await db.prepare("UPDATE approval_requests SET status='approved', payload=?, resolved_at=? WHERE id=?").bind(JSON.stringify(payload), ts, id).run();
    await adminAudit(db, "approval_approved:" + source, id, summary);
    return { ok: true, status: "approved", summary: summary, payload: payload };
  } catch (err) {
    await db.prepare("UPDATE approval_requests SET status='pending' WHERE id=? AND status='processing'").bind(id).run();
    throw err;
  }
}
async function applyPendingDecision(db, type, id, action, source, env, exec) {
  const table = type === "entry" ? "entries" : "sessions";
  const ts = nowIso();
  const extra = type === "entry" ? ", updated_at='" + ts + "', version=version+1" : "";
  const r = await db.prepare("UPDATE " + table + " SET review=?" + extra + " WHERE id=? AND review='pending'").bind(action === "approve" ? "approved" : "rejected", id).run();
  if (!r.meta.changes) {
    const existing = await db.prepare("SELECT review FROM " + table + " WHERE id=?").bind(id).first();
    if (!existing) return { ok: false, error: "not_found", message: "Proposal " + type + " #" + id + " not found." };
    return { ok: false, error: "already_resolved", message: "Proposal " + type + " #" + id + " is already " + existing.review + " (no longer pending)." };
  }
  if (action === "approve") {
    if (type === "entry") {
      const links = (await db.prepare("SELECT dst FROM links WHERE src=? AND rel='supersedes'").bind(id).all()).results || [];
      const supIds = [];
      for (const l of links) {
        await db.prepare("UPDATE entries SET status='superseded', superseded_by=?, updated_at=?, version=version+1 WHERE id=? AND status='active'").bind(id, ts, l.dst).run();
        supIds.push(l.dst);
      }
      if (supIds.length) runBg(exec, deleteEntryVectors(env, supIds));
      const e = await db.prepare("SELECT * FROM entries WHERE id=?").bind(id).first();
      if (e) {
        if (e.scope !== "global") await db.prepare("UPDATE projects SET updated_at=? WHERE slug=?").bind(ts, e.scope).run();
        runBg(exec, syncEntryVector(env, e));
      }
    } else {
      const s = await db.prepare("SELECT project FROM sessions WHERE id=?").bind(id).first();
      if (s && s.project !== "global") await db.prepare("UPDATE projects SET updated_at=? WHERE slug=?").bind(ts, s.project).run();
    }
  }
  await adminAudit(db, action + "_" + type + ":" + source, id, "");
  return { ok: true, message: (action === "approve" ? "✅ Approved " : "❌ Rejected ") + type + " #" + id };
}
async function applyCallbackData(db, env, data) {
  const parts = String(data || "").split(":");
  if ((parts[0] === "ap" || parts[0] === "rj") && (parts[1] === "entry" || parts[1] === "session")) {
    const res = await applyPendingDecision(db, parts[1], parseInt(parts[2], 10) || 0, parts[0] === "ap" ? "approve" : "reject", "tg", env);
    return res.message;
  } else if (parts[0] === "rv" && parts[1] === "key" && parts[2]) {
    const ts = nowIso();
    await db.batch([
      db.prepare("UPDATE api_keys SET revoked_at=COALESCE(revoked_at, ?) WHERE id=?").bind(ts, parts[2]),
      db.prepare("UPDATE oauth_tokens SET revoked_at=COALESCE(revoked_at, ?) WHERE key_id=?").bind(ts, parts[2])
    ]);
    await adminAudit(db, "revoke_key:tg", parts[2], "revoked from telegram");
    return "🚫 Revoked key " + parts[2];
  } else if (parts[0] === "ar" && parts[1] && parts[2]) {
    const res = await resolveApprovalRequest(db, env, parts[2], parts[1], "tg");
    return res.summary || res.message;
  }
  return "Done";
}
async function handleTelegramUpdate(u, env, cfg) {
  const db = env.DB;
  if (!cfg || !cfg.token) return;
  if (u && u.callback_query) {
    const cq = u.callback_query;
    const chatId = String((cq.message && cq.message.chat && cq.message.chat.id) || (cq.from && cq.from.id) || "");
    if (!cfg.chatId || chatId !== cfg.chatId) {
      await tgCall(cfg.token, "answerCallbackQuery", { callback_query_id: cq.id, text: "Unauthorized chat.", show_alert: true }).catch(function () {});
      return;
    }
    const banner = await applyCallbackData(db, env, cq.data);
    await tgCall(cfg.token, "answerCallbackQuery", { callback_query_id: cq.id, text: clip(banner, 180) }).catch(function () {});
    if (cq.message && cq.message.message_id) {
      const orig = cq.message.text || "";
      await tgCall(cfg.token, "editMessageText", {
        chat_id: chatId,
        message_id: cq.message.message_id,
        text: esc(orig) + "\n\n<b>" + esc(banner) + "</b>",
        parse_mode: "HTML"
      }).catch(function () {});
    }
    return;
  }
  if (u && u.message && u.message.chat) {
    const chatId = String(u.message.chat.id);
    const txt = String(u.message.text || "").trim();
    if (txt.indexOf("/id") === 0 || (txt.indexOf("/start") === 0 && !cfg.chatId)) {
      await tgCall(cfg.token, "sendMessage", {
        chat_id: chatId,
        text: "🆔 Your Telegram Chat ID is: <code>" + esc(chatId) + "</code>\nPaste this in MemVault → Access → Telegram Bot settings.",
        parse_mode: "HTML"
      }).catch(function () {});
      return;
    }
    if (!cfg.chatId || chatId !== cfg.chatId) return;
    if (txt.indexOf("/help") === 0) {
      const helpMsg = "🛡 <b>MemVault Bot Commands</b>\n" +
        "/status — Server health, uptime, vault counts &amp; pending queue\n" +
        "/health — Quick online check &amp; DB status\n" +
        "/pending — Pending memories, sessions &amp; permission requests\n" +
        "/id — Show your numeric Telegram Chat ID\n" +
        "/help — Show this command list";
      await tgCall(cfg.token, "sendMessage", { chat_id: chatId, text: helpMsg, parse_mode: "HTML" }).catch(function () {});
      return;
    }
    if (txt.indexOf("/health") === 0) {
      let dbOk = false;
      try { await db.prepare("SELECT 1 AS x").first(); dbOk = true; } catch (e) {}
      const up = env && env.STARTED_AT ? formatUptime(env.STARTED_AT) : "";
      const modeLabel = env && env.LOCAL_MODE === "1" ? "Local SQLite" : "Cloudflare Workers";
      const hMsg = (dbOk ? "🟢" : "🔴") + " <b>MemVault Health</b>\n" +
        "DB: <b>" + (dbOk ? "ok" : "error") + "</b> · v<code>" + esc(SERVER.version) + "</code>\n" +
        "Mode: " + esc(modeLabel) + (up ? " · Uptime: <b>" + esc(up) + "</b>" : "");
      await tgCall(cfg.token, "sendMessage", { chat_id: chatId, text: hMsg, parse_mode: "HTML" }).catch(function () {});
      return;
    }
    if (txt.indexOf("/status") === 0 || txt.indexOf("/pending") === 0 || txt.indexOf("/start") === 0) {
      const now = nowIso();
      const soon = new Date(Date.now() + 7 * 86400000).toISOString();
      const staleCutoff = new Date(Date.now() - STALE_DAYS * 86400000).toISOString();
      const [pe, ps, pa, act, prj, ses, stl, expSoon, lastAud] = await Promise.all([
        db.prepare("SELECT COUNT(*) AS n FROM entries WHERE review='pending'").first(),
        db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE review='pending'").first(),
        db.prepare("SELECT COUNT(*) AS n FROM approval_requests WHERE status='pending' AND expires_at>?").bind(now).first(),
        db.prepare("SELECT COUNT(*) AS n FROM entries WHERE status='active' AND review='approved' AND visibility='normal'").first(),
        db.prepare("SELECT COUNT(*) AS n FROM projects WHERE status!='archived'").first(),
        db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE review='approved'").first(),
        db.prepare("SELECT COUNT(*) AS n FROM entries WHERE status='active' AND review='approved' AND visibility='normal' AND updated_at<?").bind(staleCutoff).first(),
        db.prepare("SELECT COUNT(*) AS n FROM entries WHERE status='active' AND review='approved' AND visibility='normal' AND expires_at IS NOT NULL AND expires_at>? AND expires_at<=?").bind(now, soon).first(),
        db.prepare("SELECT tool, key_id, ts FROM audit_log ORDER BY id DESC LIMIT 1").first().catch(function () { return null; })
      ]);
      const up = env && env.STARTED_AT ? formatUptime(env.STARTED_AT) : "";
      const modeLabel = env && env.LOCAL_MODE === "1" ? "Local SQLite" : "Cloudflare Workers";
      const lastLine = lastAud ? ("\nLast call: <code>" + esc(lastAud.tool) + "</code> (" + esc(lastAud.key_id || "unknown") + ", " + esc(ago(lastAud.ts)) + ")") : "";
      const msg = "🟢 <b>MemVault Online</b> (v<code>" + esc(SERVER.version) + "</code>)\n" +
        "<b>Mode:</b> " + esc(modeLabel) + (up ? " · <b>Uptime:</b> " + esc(up) : "") + "\n" +
        "<b>Vault:</b> " + (act ? act.n : 0) + " notes · " + (prj ? prj.n : 0) + " projects · " + (ses ? ses.n : 0) + " sessions\n" +
        "<b>Hygiene:</b> " + (stl ? stl.n : 0) + " stale (&gt;" + STALE_DAYS + "d) · " + (expSoon ? expSoon.n : 0) + " expiring (&lt;7d)\n" +
        "<b>Pending:</b> " + (pe ? pe.n : 0) + " memories · " + (ps ? ps.n : 0) + " sessions · " + (pa ? pa.n : 0) + " approvals" +
        lastLine + "\n\nCommands: /status · /health · /pending · /id · /help";
      await tgCall(cfg.token, "sendMessage", { chat_id: chatId, text: msg, parse_mode: "HTML" }).catch(function () {});
    }
  }
}
async function telegramWebhookRoute(request, env) {
  const cfg = await getTgConfig(dbOrNull(env), env);
  if (!cfg.token) return apiJson({ error: "not_configured" }, 503);
  const expected = await telegramWebhookSecret(env);
  const got = request.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!got || !safeEq(got, expected)) return apiJson({ error: "forbidden" }, 403);
  let u;
  try { u = await request.json(); } catch (e) { return apiJson({ ok: true }); }
  await handleTelegramUpdate(u, env, cfg);
  return apiJson({ ok: true });
}
function dbOrNull(env) { return env && env.DB ? env.DB : null; }


export {
  sleep, getSetting, setSetting, getTgConfig, telegramWebhookSecret, tgCall, tgSend,
  pollSingleRelayDecision, pollAllRelayDecisions, applyCallbackData, handleTelegramUpdate,
  shouldGateDestructive, tgNotifyPending, tgNotifyOAuthConnect, tgNotifyGlobalWrite,
  tgNotifyKeyCreated, tgNotifyDelete, tgNotifyLifecycle, tgNotifyUpdateAvailable, formatUptime, createApprovalRequest, requestAndWaitTelegram,
  maybeEscalateAccess, resolveApprovalRequest, applyPendingDecision,
  telegramWebhookRoute, dbOrNull
};
