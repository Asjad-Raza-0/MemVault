// Admin REST API (/api/*) for the web workspace (owner / Access only).
import {
  SERVER, KINDS, ENTRY_STATUS, LEVELS, LINK_RELS, LIM, STALE_DAYS,
  SCHEMA_VERSION, PACKS, UserError
} from "../config.js";
import {
  nowIso, apiJson, clip, uniq, estTokens, toHex, b64url, ph, bindAll,
  optStr, reqStr, optInt, normTags, assertNoSecrets
} from "../utils.js";
import { buildCtx, ownerCtx, slugify, findProject } from "../core/permissions.js";
import { runBg, syncEntryVector, deleteEntryVectors } from "../core/vectors.js";
import { snapshot } from "../core/search.js";
import {
  getContext, mergeMemories, upsertProject, redactMemory, updateSession, importMemoryBundle
} from "../mcp/tools.js";
import { sha256 } from "../core/auth.js";
import { checkForUpdate, getCachedUpdateInfo } from "../core/updates.js";
import {
  getTgConfig, setSetting, tgCall, tgSend, tgNotifyKeyCreated, tgNotifyUpdateAvailable,
  resolveApprovalRequest, applyPendingDecision, telegramWebhookSecret
} from "../telegram/bot.js";

// ---------- admin API (owner only; no CORS) ----------
async function readJsonBody(request) {
  const raw = await request.text();
  if (raw.length > 64 * 1024) throw new UserError("Request body too large.");
  if (!raw.trim()) return {};
  let v;
  try { v = JSON.parse(raw); } catch (e) { throw new UserError("Body must be valid JSON."); }
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new UserError("Body must be a JSON object.");
  return v;
}
async function parseGrants(db, v) {
  if (v === undefined) return null;
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new UserError('"grants" must be an object like {"my-project": "write", "*": "read"}.');
  const out = {};
  for (const k of Object.keys(v)) {
    let slug;
    if (k === "*") slug = "*";
    else {
      const s = slugify(k);
      if (!s || s === "global") throw new UserError('Bad project in grants: "' + k + '" (use global_access for the global notes).');
      const p = await findProject(db, s);
      if (!p) throw new UserError('Unknown project in grants: "' + k + '".');
      slug = p.slug;
    }
    const level = String(v[k]).toLowerCase();
    if (LEVELS.indexOf(level) < 0) throw new UserError('Bad level "' + v[k] + '" for ' + k + ". Use: " + LEVELS.join(", ") + ".");
    out[slug] = level;
  }
  if (Object.keys(out).length > 100) throw new UserError("Too many grants (max 100).");
  return out;
}
function keyView(k, grantRows) {
  const grants = {};
  (grantRows || []).forEach(function (g) { grants[g.project] = g.level; });
  return { id: k.id, name: k.name, oauth: !!k.client_id, token_hint: k.token_hint ? "…" + k.token_hint : "", global_access: k.global_access, can_create_projects: !!k.can_create_projects, skip_global: !!k.skip_global, pack: k.pack, expires_at: k.expires_at, revoked_at: k.revoked_at, last_used_at: k.last_used_at, created_at: k.created_at, grants: grants };
}
function validPack(p) { const s = String(p || "default").toLowerCase(); if (!PACKS[s]) throw new UserError("Unknown pack. Use: " + Object.keys(PACKS).join(", ") + "."); return s; }
function validLevel(v, dflt) { const s = String(v === undefined || v === null || v === "" ? dflt : v).toLowerCase(); if (LEVELS.indexOf(s) < 0) throw new UserError("Bad access level. Use: " + LEVELS.join(", ") + "."); return s; }
async function adminAudit(db, tool, target, detail) {
  try { await db.prepare("INSERT INTO audit_log (ts, key_id, tool, project, target, ok, detail) VALUES (?,?,?,?,?,1,?)").bind(nowIso(), "admin", "admin:" + tool, "", clip(String(target || ""), 60), clip(detail || "", 160)).run(); } catch (e) { /* best-effort */ }
}

async function adminRoute(request, env, path, ctx, exec) {
  const db = env.DB, method = request.method;
  const seg = path.split("/").filter(Boolean); // ["api", ...]
  const res = seg[1];

  if (res === "keys") {
    if (seg.length === 2 && method === "GET") {
      const ks = (await db.prepare("SELECT * FROM api_keys ORDER BY created_at DESC LIMIT 200").all()).results || [];
      const gs = (await db.prepare("SELECT key_id, project, level FROM grants").all()).results || [];
      return apiJson({ keys: ks.map(function (k) { return keyView(k, gs.filter(function (g) { return g.key_id === k.id; }).map(function (g) { return { project: g.project, level: g.level }; })); }) });
    }
    if (seg.length === 2 && method === "POST") {
      const b = await readJsonBody(request);
      const name = reqStr(b, "name", LIM.keyname);
      const dup = await db.prepare("SELECT id FROM api_keys WHERE lower(name)=lower(?) AND revoked_at IS NULL").bind(name).first();
      if (dup) throw new UserError('An active key named "' + name + '" already exists (' + dup.id + ").");
      const grants = (await parseGrants(db, b.grants)) || {};
      const globalAccess = validLevel(b.global_access, "read");
      const pack = validPack(b.pack);
      let expires = null;
      if (b.expires_in_days !== undefined && b.expires_in_days !== null && b.expires_in_days !== "") {
        const d = Number(b.expires_in_days);
        if (!Number.isFinite(d) || d < 0.01 || d > 3650) throw new UserError('"expires_in_days" must be between 0.01 and 3650.');
        expires = new Date(Date.now() + d * 86400000).toISOString();
      }
      const raw = new Uint8Array(32); crypto.getRandomValues(raw);
      const token = "amk_" + b64url(raw);
      const id = "k_" + toHex(crypto.getRandomValues(new Uint8Array(4)));
      const ts = nowIso();
      const skipGlobal = b.skip_global === true ? 1 : 0;
      const stmts = [db.prepare("INSERT INTO api_keys (id, name, token_hash, token_hint, role, global_access, can_create_projects, skip_global, pack, expires_at, created_at) VALUES (?,?,?,?, 'agent', ?,?,?,?,?,?)")
        .bind(id, name, toHex(await sha256(token)), token.slice(-4), globalAccess, b.can_create_projects === true ? 1 : 0, skipGlobal, pack, expires, ts)];
      Object.keys(grants).forEach(function (p) { stmts.push(db.prepare("INSERT INTO grants (key_id, project, level) VALUES (?,?,?)").bind(id, p, grants[p])); });
      await db.batch(stmts);
      await adminAudit(db, "create_key", id, name);
      runBg(exec, tgNotifyKeyCreated(db, env, id, name, globalAccess, grants));
      const k = await db.prepare("SELECT * FROM api_keys WHERE id=?").bind(id).first();
      return apiJson({ key: keyView(k, Object.keys(grants).map(function (p) { return { project: p, level: grants[p] }; })), token: token, note: "Copy this token now. It is shown only once and cannot be recovered." }, 201);
    }
    const kid = seg[2];
    const k = kid ? await db.prepare("SELECT * FROM api_keys WHERE id=?").bind(kid).first() : null;
    if (!k) return apiJson({ error: "key_not_found" }, 404);
    if (seg.length === 4 && seg[3] === "revoke" && method === "POST") {
      const ts = nowIso();
      await db.batch([
        db.prepare("UPDATE api_keys SET revoked_at=COALESCE(revoked_at, ?) WHERE id=?").bind(ts, kid),
        db.prepare("UPDATE oauth_tokens SET revoked_at=COALESCE(revoked_at, ?) WHERE key_id=?").bind(ts, kid)
      ]);
      await adminAudit(db, "revoke_key", kid, k.name);
      return apiJson({ ok: true, id: kid, revoked: true });
    }
    if (seg.length === 3 && method === "PATCH") {
      const b = await readJsonBody(request);
      const sets = [], vals = [];
      if (b.name !== undefined) { sets.push("name=?"); vals.push(reqStr(b, "name", LIM.keyname)); }
      if (b.global_access !== undefined) { sets.push("global_access=?"); vals.push(validLevel(b.global_access)); }
      if (b.can_create_projects !== undefined) { sets.push("can_create_projects=?"); vals.push(b.can_create_projects === true ? 1 : 0); }
      if (b.skip_global !== undefined) { sets.push("skip_global=?"); vals.push(b.skip_global === true ? 1 : 0); }
      if (b.pack !== undefined) { sets.push("pack=?"); vals.push(validPack(b.pack)); }
      if (b.expires_at !== undefined) {
        if (b.expires_at === null) { sets.push("expires_at=NULL"); }
        else { const t = Date.parse(b.expires_at); if (isNaN(t)) throw new UserError('"expires_at" must be an ISO date or null.'); sets.push("expires_at=?"); vals.push(new Date(t).toISOString()); }
      }
      const grants = await parseGrants(db, b.grants);
      const stmts = [];
      if (sets.length) { const st = db.prepare("UPDATE api_keys SET " + sets.join(", ") + " WHERE id=?"); stmts.push(st.bind.apply(st, vals.concat([kid]))); }
      if (grants) {
        stmts.push(db.prepare("DELETE FROM grants WHERE key_id=?").bind(kid));
        Object.keys(grants).forEach(function (p) { stmts.push(db.prepare("INSERT INTO grants (key_id, project, level) VALUES (?,?,?)").bind(kid, p, grants[p])); });
      }
      if (!stmts.length) throw new UserError("Nothing to update.");
      await db.batch(stmts);
      await adminAudit(db, "update_key", kid, Object.keys(b).join(","));
      const k2 = await db.prepare("SELECT * FROM api_keys WHERE id=?").bind(kid).first();
      const g2 = (await db.prepare("SELECT project, level FROM grants WHERE key_id=?").bind(kid).all()).results || [];
      return apiJson({ key: keyView(k2, g2) });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "audit" && method === "GET") {
    const u = new URL(request.url);
    const n = Math.min(Math.max(parseInt(u.searchParams.get("limit") || "100", 10) || 100, 1), 500);
    const key = u.searchParams.get("key");
    const r = key
      ? await db.prepare("SELECT * FROM audit_log WHERE key_id=? ORDER BY id DESC LIMIT ?").bind(key, n).all()
      : await db.prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?").bind(n).all();
    return apiJson({ audit: r.results || [] });
  }

  if (res === "packs" && method === "GET") {
    return apiJson({ packs: Object.keys(PACKS).map(function (n) { return { name: n, description: PACKS[n].desc, budget_tokens: PACKS[n].budget }; }) });
  }

  if (res === "pending") {
    if (seg.length === 2 && method === "GET") {
      const e = await db.prepare("SELECT id, scope, kind, title, substr(content,1,400) AS content, agent, key_id, flagged_reason, created_at FROM entries WHERE review='pending' ORDER BY id LIMIT 200").all();
      const s = await db.prepare("SELECT id, project, agent, substr(summary,1,400) AS summary, key_id, flagged_reason, created_at FROM sessions WHERE review='pending' ORDER BY id LIMIT 200").all();
      const a = await db.prepare("SELECT id, kind, status, key_id, client_id, title, detail, created_at, expires_at FROM approval_requests WHERE status='pending' AND expires_at>? ORDER BY created_at DESC LIMIT 100").bind(nowIso()).all();
      return apiJson({ entries: e.results || [], sessions: s.results || [], approvals: a.results || [] });
    }
    // /api/pending/<entry|session>/<id>/<approve|reject>
    if (seg.length === 5 && method === "POST") {
      const type = seg[2], id = parseInt(seg[3], 10), action = seg[4];
      if ((type !== "entry" && type !== "session") || !id || (action !== "approve" && action !== "reject")) return apiJson({ error: "bad_request" }, 400);
      const r = await applyPendingDecision(db, type, id, action, "ui", env, exec);
      if (!r.ok) return apiJson({ error: r.error || "not_pending", message: r.message }, 404);
      return apiJson({ ok: true, id: id, result: action === "approve" ? "approved" : "rejected" });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "preview" && method === "GET") {
    const u = new URL(request.url);
    const keyId = u.searchParams.get("key") || "owner";
    let pctx;
    if (keyId === "owner") pctx = ownerCtx();
    else {
      const k = await db.prepare("SELECT * FROM api_keys WHERE id=?").bind(keyId).first();
      if (!k) return apiJson({ error: "key_not_found" }, 404);
      const g = (await db.prepare("SELECT project, level FROM grants WHERE key_id=?").bind(keyId).all()).results || [];
      pctx = buildCtx(k, g);
    }
    const args = {};
    ["project", "pack", "query", "budget_tokens"].forEach(function (n) { const v = u.searchParams.get(n); if (v) args[n] = v; });
    const text = await getContext(db, args, pctx, env);
    return apiJson({ key: keyId, tokens: estTokens(text), text: text });
  }

  const more = await adminData(request, env, seg, method, ctx, exec);
  return more || apiJson({ error: "not_found" }, 404);
}


// ---------- admin: data API used by the web UI (owner / Access only) ----------
async function scopeOrThrow(db, raw) {
  const slug = slugify(raw);
  if (!slug) throw new UserError('"project" is required.');
  if (slug === "global") return "global";
  const p = await findProject(db, slug);
  if (!p) throw new UserError('Unknown project "' + raw + '".');
  return p.slug;
}
async function buildExportPayload(db) {
  const p = await db.prepare("SELECT * FROM projects ORDER BY slug").all();
  const e = await db.prepare("SELECT * FROM entries ORDER BY id").all();
  const s = await db.prepare("SELECT * FROM sessions ORDER BY id").all();
  const l = await db.prepare("SELECT * FROM links ORDER BY id").all();
  const v = await db.prepare("SELECT * FROM entry_versions ORDER BY id").all();
  const k = await db.prepare("SELECT id, name, token_hint, global_access, can_create_projects, skip_global, pack, expires_at, revoked_at, last_used_at, created_at FROM api_keys ORDER BY created_at").all();
  const g = await db.prepare("SELECT * FROM grants ORDER BY key_id, project").all();
  return { exported_at: nowIso(), format: 3, projects: p.results || [], entries: e.results || [], sessions: s.results || [], links: l.results || [], versions: v.results || [], keys: k.results || [], grants: g.results || [] };
}
async function runR2Backup(env, db) {
  if (!env || !env.BACKUP_BUCKET) throw new UserError("BACKUP_BUCKET R2 binding is not configured.");
  const payload = await buildExportPayload(db);
  const ts = nowIso();
  const key = "backups/" + ts.slice(0, 10) + "/memvault-" + ts.replace(/[:.]/g, "-") + ".json";
  await env.BACKUP_BUCKET.put(key, JSON.stringify(payload), { httpMetadata: { contentType: "application/json; charset=utf-8" } });
  return { key: key, entries: payload.entries.length, projects: payload.projects.length };
}
async function adminData(request, env, seg, method, ctx, exec) {
  const db = env.DB, res = seg[1];
  if (res === "me" && method === "GET") {
    const upd = await getCachedUpdateInfo(db, SERVER.version);
    return apiJson({
      via: ctx.via || "token",
      email: ctx.email || "",
      origin: new URL(request.url).origin,
      version: SERVER.version,
      name: SERVER.title,
      local_backups: !!(env && env.LOCAL_BACKUPS),
      latest_version: upd.latest_version,
      update_available: upd.update_available,
      update_command: upd.update_command,
      npm_command: upd.npm_command
    });
  }

  if (res === "update" && method === "GET") {
    const u = new URL(request.url);
    const force = u.searchParams.get("force") === "1" || u.searchParams.get("force") === "true";
    const info = await checkForUpdate(db, SERVER.version, { force, offline: u.searchParams.get("offline") === "1" });
    if (info && info.update_available) {
      runBg(exec, tgNotifyUpdateAvailable(db, env, info));
    }
    return apiJson(info);
  }

  if (res === "stats" && method === "GET") {
    let dbOk = false;
    try { await db.prepare("SELECT 1 AS x").first(); dbOk = true; } catch (e) {}
    const staleCutoff = new Date(Date.now() - STALE_DAYS * 86400000).toISOString();
    const now = nowIso();
    const soon = new Date(Date.now() + 7 * 86400000).toISOString();
    const [statusRows, pinRow, privRow, staleRow, expRow, projRow, sessRow, linkRow, keyRows, pendERow, pendSRow, pendARow, staleList, dupRows] = await Promise.all([
      db.prepare("SELECT status, COUNT(*) AS n FROM entries GROUP BY status").all(),
      db.prepare("SELECT COUNT(*) AS n FROM entries WHERE status='active' AND pinned=1").first(),
      db.prepare("SELECT COUNT(*) AS n FROM entries WHERE visibility='private'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM entries WHERE status='active' AND review='approved' AND updated_at<?").bind(staleCutoff).first(),
      db.prepare("SELECT COUNT(*) AS n FROM entries WHERE status='active' AND expires_at IS NOT NULL AND expires_at>? AND expires_at<=?").bind(now, soon).first(),
      db.prepare("SELECT COUNT(*) AS n FROM projects").first(),
      db.prepare("SELECT COUNT(*) AS n FROM sessions").first(),
      db.prepare("SELECT COUNT(*) AS n FROM links").first(),
      db.prepare("SELECT revoked_at, expires_at, client_id FROM api_keys").all(),
      db.prepare("SELECT COUNT(*) AS n FROM entries WHERE review='pending'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE review='pending'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM approval_requests WHERE status='pending' AND expires_at>?").bind(now).first(),
      db.prepare("SELECT id, scope, kind, title, agent, updated_at FROM entries WHERE status='active' AND review='approved' AND updated_at<? ORDER BY updated_at ASC LIMIT 25").bind(staleCutoff).all(),
      db.prepare("SELECT id, scope, kind, title, tags, updated_at, substr(content,1,160) AS snip FROM entries WHERE status='active' AND review='approved' ORDER BY updated_at DESC LIMIT 600").all()
    ]);
    const st = { active: 0, done: 0, superseded: 0, archived: 0 };
    (statusRows.results || []).forEach(function (r) { st[r.status] = r.n; });
    const total = st.active + st.done + st.superseded + st.archived;
    let keysActive = 0, keysOAuth = 0;
    (keyRows.results || []).forEach(function (k) {
      if (!k.revoked_at && !(k.expires_at && k.expires_at <= now)) {
        keysActive++;
        if (k.client_id) keysOAuth++;
      }
    });
    // Lightweight duplicate candidate detection (same scope + normalized title or high token Jaccard overlap)
    const entries = dupRows.results || [];
    const byKey = {};
    const normTitle = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
    entries.forEach(function (e) {
      const k = e.scope + "::" + normTitle(e.title);
      if (!normTitle(e.title)) return;
      (byKey[k] || (byKey[k] = [])).push(e);
    });
    const duplicates = [];
    const usedPairs = new Set();
    Object.keys(byKey).forEach(function (k) {
      if (byKey[k].length > 1) {
        duplicates.push({ reason: "Exact title match", scope: byKey[k][0].scope, items: byKey[k].slice(0, 5) });
        byKey[k].forEach(function (e) { usedPairs.add(e.id); });
      }
    });
    const tokCache = new Map();
    const getToks = function (e) {
      if (!tokCache.has(e.id)) tokCache.set(e.id, new Set(normTitle(e.title).split(" ").filter(function (w) { return w.length > 2; })));
      return tokCache.get(e.id);
    };
    const byScope = {};
    entries.forEach(function (e) { if (!usedPairs.has(e.id)) (byScope[e.scope] || (byScope[e.scope] = [])).push(e); });
    Object.keys(byScope).forEach(function (sc) {
      const list = byScope[sc].slice(0, 80);
      for (let i = 0; i < list.length && duplicates.length < 15; i++) {
        const a = list[i], ta = getToks(a);
        if (ta.size < 2) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j], tb = getToks(b);
          if (tb.size < 2) continue;
          let inter = 0;
          ta.forEach(function (w) { if (tb.has(w)) inter++; });
          const uni = ta.size + tb.size - inter;
          if (uni > 0 && inter / uni >= 0.72) {
            duplicates.push({ reason: "Similar title (" + Math.round((inter / uni) * 100) + "%)", scope: sc, items: [a, b] });
            break;
          }
        }
      }
    });
    const tgCfg = await getTgConfig(db, env);
    return apiJson({
      version: SERVER.version,
      schema_version: SCHEMA_VERSION,
      stale_days: STALE_DAYS,
      server_time: now,
      services: {
        db: dbOk,
        vectorize: !!(env && env.VEC && env.AI),
        r2_backups: !!(env && env.BACKUP_BUCKET),
        local_backups: !!(env && env.LOCAL_BACKUPS),
        telegram_configured: !!(tgCfg.token || tgCfg.mode === "relay"),
        telegram_chat_set: !!tgCfg.chatId,
        telegram_enabled: tgCfg.settings.tg_enabled !== "0"
      },
      counts: {
        active: st.active, done: st.done, superseded: st.superseded, archived: st.archived, total: total,
        pinned: pinRow ? pinRow.n : 0, private: privRow ? privRow.n : 0,
        stale: staleRow ? staleRow.n : 0, expiring_soon: expRow ? expRow.n : 0,
        projects: projRow ? projRow.n : 0, sessions: sessRow ? sessRow.n : 0, links: linkRow ? linkRow.n : 0,
        keys_active: keysActive, keys_oauth: keysOAuth,
        pending_entries: pendERow ? pendERow.n : 0, pending_sessions: pendSRow ? pendSRow.n : 0, pending_approvals: pendARow ? pendARow.n : 0
      },
      stale_notes: staleList.results || [],
      duplicates: duplicates
    });
  }

  if (res === "graph" && method === "GET") {
    const ps = (await db.prepare("SELECT slug, name, status, group_name AS grp, substr(goal,1,200) AS goal, (SELECT COUNT(*) FROM entries e WHERE e.scope=p.slug) AS n FROM projects p ORDER BY updated_at DESC LIMIT 200").all()).results || [];
    const es = (await db.prepare("SELECT id, scope, kind, title, substr(content,1,160) AS snip, tags, status, pinned, visibility, review, version, agent, updated_at FROM entries ORDER BY updated_at DESC LIMIT 4000").all()).results || [];
    const ls = (await db.prepare("SELECT id, src, dst, rel FROM links LIMIT 8000").all()).results || [];
    return apiJson({ projects: ps, entries: es, links: ls, truncated: es.length >= 4000 });
  }

  if (res === "projects") {
    if (seg.length === 2 && method === "POST") {
      const b = await readJsonBody(request);
      const msg = await upsertProject(db, b, ownerCtx());
      if (b.group !== undefined) await db.prepare("UPDATE projects SET group_name=? WHERE slug=?").bind(optStr(b, "group", 60), slugify(b.slug)).run();
      await adminAudit(db, "project", b.slug, msg);
      return apiJson({ ok: true, message: msg }, 201);
    }
    if (seg.length === 3 && method === "PATCH") {
      const p = await findProject(db, seg[2]);
      if (!p) return apiJson({ error: "project_not_found" }, 404);
      const b = await readJsonBody(request);
      b.slug = p.slug;
      const msg = await upsertProject(db, b, ownerCtx());
      if (b.group !== undefined) await db.prepare("UPDATE projects SET group_name=? WHERE slug=?").bind(optStr(b, "group", 60), p.slug).run();
      await adminAudit(db, "project", p.slug, msg);
      return apiJson({ ok: true, message: msg });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "entries") {
    if (seg.length === 3 && seg[2] === "bulk" && method === "POST") {
      const b = await readJsonBody(request);
      const action = String(b.action || "").toLowerCase();
      const ids = Array.isArray(b.ids) ? uniq(b.ids.map(Number).filter(function (n) { return Number.isInteger(n) && n > 0; })).slice(0, 100) : [];
      if (!ids.length) throw new UserError("Select at least one note.");
      const ts = nowIso();
      if (action === "archive" || action === "restore" || action === "done") {
        const st = action === "restore" ? "active" : (action === "done" ? "done" : "archived");
        const stmt = db.prepare("UPDATE entries SET status=?, updated_at=?, version=version+1, agent='admin', key_id='admin' WHERE id IN (" + ph(ids.length) + ")");
        await stmt.bind.apply(stmt, [st, ts].concat(ids)).run();
        if (action === "restore") {
          const rows = (await (await bindAll(db, "SELECT * FROM entries WHERE id IN (" + ph(ids.length) + ")", ids)).all()).results || [];
          rows.forEach(function (row) { runBg(exec, syncEntryVector(env, row)); });
        } else {
          runBg(exec, deleteEntryVectors(env, ids));
        }
        await adminAudit(db, "bulk_" + action, ids.length + " notes", ids.slice(0, 10).join(","));
        return apiJson({ ok: true, count: ids.length });
      }
      if (action === "delete") {
        const p1 = db.prepare("DELETE FROM entries WHERE id IN (" + ph(ids.length) + ")");
        const p2 = db.prepare("DELETE FROM links WHERE src IN (" + ph(ids.length) + ") OR dst IN (" + ph(ids.length) + ")");
        const p3 = db.prepare("DELETE FROM entry_versions WHERE entry_id IN (" + ph(ids.length) + ")");
        await db.batch([p1.bind.apply(p1, ids), p2.bind.apply(p2, ids.concat(ids)), p3.bind.apply(p3, ids)]);
        runBg(exec, deleteEntryVectors(env, ids));
        await adminAudit(db, "bulk_delete", ids.length + " notes", ids.slice(0, 10).join(","));
        return apiJson({ ok: true, count: ids.length });
      }
      throw new UserError("Unsupported bulk action.");
    }
    if (seg.length === 3 && seg[2] === "merge" && method === "POST") {
      const b = await readJsonBody(request);
      const msg = await mergeMemories(db, b, ownerCtx(), env, exec);
      await adminAudit(db, "merge_entries", String(b.target_id || ""), Array.isArray(b.source_ids) ? b.source_ids.join(",") : "");
      return apiJson({ ok: true, message: msg });
    }
    if (seg.length === 2 && method === "POST") {
      const b = await readJsonBody(request);
      const scope = await scopeOrThrow(db, optStr(b, "project", 200));
      const kr = optStr(b, "kind", 30).toLowerCase();
      const kind = KINDS.indexOf(kr) >= 0 ? kr : "note";
      const title = reqStr(b, "title", LIM.title), content = reqStr(b, "content", LIM.content);
      const tags = normTags(b.tags);
      assertNoSecrets([title, content, tags]);
      const vis = b.visibility === "private" ? "private" : "normal";
      const ts = nowIso();
      const r = await db.prepare("INSERT INTO entries (scope, kind, title, content, tags, pinned, status, visibility, agent, key_id, created_at, updated_at) VALUES (?,?,?,?,?,?, 'active', ?, 'admin', 'admin', ?, ?)")
        .bind(scope, kind, title, content, tags, b.pinned === true ? 1 : 0, vis, ts, ts).run();
      if (scope !== "global") await db.prepare("UPDATE projects SET updated_at=? WHERE slug=?").bind(ts, scope).run();
      const created = await db.prepare("SELECT * FROM entries WHERE id=?").bind(r.meta.last_row_id).first();
      if (created) runBg(exec, syncEntryVector(env, created));
      await adminAudit(db, "create_entry", r.meta.last_row_id, title);
      return apiJson({ ok: true, id: r.meta.last_row_id }, 201);
    }
    const id = parseInt(seg[2], 10);
    if (!id) return apiJson({ error: "bad_request" }, 400);
    const e = await db.prepare("SELECT * FROM entries WHERE id=?").bind(id).first();
    if (!e) return apiJson({ error: "entry_not_found" }, 404);
    if (seg.length === 3 && method === "GET") {
      const vs = (await db.prepare("SELECT version, title, content, agent, key_id, created_at FROM entry_versions WHERE entry_id=? ORDER BY id DESC LIMIT 20").bind(id).all()).results || [];
      const ls = (await db.prepare("SELECT l.id, l.src, l.dst, l.rel, o.title AS other_title, o.scope AS other_scope FROM links l JOIN entries o ON o.id = CASE WHEN l.src=? THEN l.dst ELSE l.src END WHERE l.src=? OR l.dst=? LIMIT 60").bind(id, id, id).all()).results || [];
      return apiJson({ entry: e, versions: vs, links: ls });
    }
    if (seg.length === 3 && method === "PATCH") {
      const b = await readJsonBody(request);
      const exp = Number(b.expected_version);
      if (exp && exp !== e.version) throw new UserError("Conflict: this note is now at version " + e.version + " (you edited v" + exp + "). Reload it and retry.");
      const sets = [], vals = [], texts = [];
      if (b.title !== undefined) { const t = reqStr(b, "title", LIM.title); sets.push("title=?"); vals.push(t); texts.push(t); }
      if (b.content !== undefined) { const c = reqStr(b, "content", LIM.content); sets.push("content=?"); vals.push(c); texts.push(c); }
      if (b.tags !== undefined) { sets.push("tags=?"); vals.push(normTags(b.tags)); }
      if (b.kind !== undefined) { const k = optStr(b, "kind", 30).toLowerCase(); if (KINDS.indexOf(k) < 0) throw new UserError("kind must be one of: " + KINDS.join(", ")); sets.push("kind=?"); vals.push(k); }
      if (b.pinned !== undefined) { sets.push("pinned=?"); vals.push(b.pinned === true ? 1 : 0); }
      if (b.status !== undefined) { const s = optStr(b, "status", 20).toLowerCase(); if (ENTRY_STATUS.indexOf(s) < 0) throw new UserError("status must be one of: " + ENTRY_STATUS.join(", ")); sets.push("status=?"); vals.push(s); }
      if (b.visibility !== undefined) { if (b.visibility !== "normal" && b.visibility !== "private") throw new UserError('visibility must be "normal" or "private".'); sets.push("visibility=?"); vals.push(b.visibility); }
      if (b.project !== undefined) { sets.push("scope=?"); vals.push(await scopeOrThrow(db, optStr(b, "project", 200))); }
      if (!sets.length) throw new UserError("Nothing to update.");
      assertNoSecrets(texts);
      await snapshot(db, e);
      sets.push("agent='admin'", "key_id='admin'", "updated_at=?", "version=version+1");
      vals.push(nowIso());
      const st = db.prepare("UPDATE entries SET " + sets.join(", ") + " WHERE id=?");
      await st.bind.apply(st, vals.concat([id])).run();
      await adminAudit(db, "edit_entry", id, Object.keys(b).join(","));
      const updated = await db.prepare("SELECT * FROM entries WHERE id=?").bind(id).first();
      if (updated) runBg(exec, syncEntryVector(env, updated));
      return apiJson({ entry: updated });
    }
    if (seg.length === 3 && method === "DELETE") {
      await db.prepare("DELETE FROM entries WHERE id=?").bind(id).run();
      await db.prepare("DELETE FROM links WHERE src=? OR dst=?").bind(id, id).run();
      await db.prepare("DELETE FROM entry_versions WHERE entry_id=?").bind(id).run();
      runBg(exec, deleteEntryVectors(env, [id]));
      await adminAudit(db, "delete_entry", id, e.title);
      return apiJson({ ok: true });
    }
    if (seg.length === 4 && seg[3] === "redact" && method === "POST") {
      const b = await readJsonBody(request);
      b.id = id;
      const msg = await redactMemory(db, b, ownerCtx(), env, exec);
      await adminAudit(db, "redact_entry", id, msg);
      return apiJson({ ok: true, message: msg });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "sessions") {
    if (seg.length === 2 && method === "GET") {
      const u = new URL(request.url);
      const proj = slugify(u.searchParams.get("project") || "");
      const lim = Math.min(Math.max(parseInt(u.searchParams.get("limit") || "100", 10) || 100, 1), 300);
      const r = proj
        ? await db.prepare("SELECT * FROM sessions WHERE project=? ORDER BY id DESC LIMIT ?").bind(proj, lim).all()
        : await db.prepare("SELECT * FROM sessions ORDER BY id DESC LIMIT ?").bind(lim).all();
      return apiJson({ sessions: r.results || [] });
    }
    if (seg.length === 3 && method === "PATCH") {
      const id = parseInt(seg[2], 10);
      if (!id) return apiJson({ error: "bad_request" }, 400);
      const b = await readJsonBody(request);
      b.id = id;
      const msg = await updateSession(db, b, ownerCtx(), env, exec);
      await adminAudit(db, "update_session", id, msg);
      return apiJson({ ok: true, message: msg });
    }
    if (seg.length === 3 && method === "DELETE") {
      const id = parseInt(seg[2], 10);
      if (!id) return apiJson({ error: "bad_request" }, 400);
      await db.prepare("DELETE FROM sessions WHERE id=?").bind(id).run();
      await adminAudit(db, "delete_session", id, "");
      return apiJson({ ok: true });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "telegram") {
    if (seg.length === 2 && method === "GET") {
      const cfg = await getTgConfig(db, env);
      const recent = (await db.prepare("SELECT id, kind, status, key_id, title, detail, created_at, resolved_at, expires_at FROM approval_requests ORDER BY created_at DESC LIMIT 30").all()).results || [];
      return apiJson({
        mode: cfg.mode,
        configured: cfg.mode !== "none",
        local_mode: env && env.LOCAL_MODE === "1",
        token_env: cfg.tokenFromEnv,
        relay_env: cfg.relayFromEnv,
        relay_url: cfg.relayUrl,
        chat_id_set: !!cfg.chatId,
        chat_id_env: !!env.TELEGRAM_CHAT_ID,
        chat_id_masked: cfg.chatId ? String(cfg.chatId).replace(/^(.{2}).*(.{2})$/, "$1••••$2") : "",
        settings: cfg.settings,
        approvals: recent
      });
    }
    if (seg.length === 2 && method === "POST") {
      const b = await readJsonBody(request);
      const boolKeys = ["tg_enabled", "tg_gate_oauth", "tg_gate_destructive", "tg_notify_propose", "tg_notify_oauth", "tg_notify_global", "tg_notify_keys", "tg_notify_deletes", "tg_notify_lifecycle", "tg_notify_updates", "policy_global_propose", "policy_pii_propose"];
      for (const k of boolKeys) {
        if (b[k] !== undefined) await setSetting(db, k, b[k] ? "1" : "0");
      }
      if (b.tg_chat_id !== undefined) {
        const cid = String(b.tg_chat_id || "").trim();
        if (cid && !/^-?\d{4,20}$/.test(cid)) throw new UserError("Chat ID must be numeric (e.g. 123456789 or -100...).");
        await setSetting(db, "tg_chat_id", cid);
      }
      if (b.tg_relay_url !== undefined) {
        const ru = String(b.tg_relay_url || "").trim().replace(/\/+$/, "");
        if (ru) {
          let parsed;
          try { parsed = new URL(ru); } catch (e) { throw new UserError("Relay URL must be a valid https:// (or http://localhost) URL."); }
          if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"))) {
            throw new UserError("Relay URL must use https://.");
          }
        }
        await setSetting(db, "tg_relay_url", ru);
      }
      if (b.tg_bot_token !== undefined && env && env.LOCAL_MODE === "1") {
        const bt = String(b.tg_bot_token || "").trim();
        if (bt && !/^\d{6,12}:[A-Za-z0-9_-]{25,}$/.test(bt)) throw new UserError("Bot token format looks invalid (expected 123456789:ABCdef...).");
        await setSetting(db, "tg_bot_token", bt);
      }
      await adminAudit(db, "telegram_config", "settings", "updated");
      const cfg = await getTgConfig(db, env);
      return apiJson({ ok: true, mode: cfg.mode, configured: cfg.mode !== "none", chat_id_set: !!cfg.chatId, relay_url: cfg.relayUrl, settings: cfg.settings });
    }
    if (seg.length === 3 && seg[2] === "setup" && method === "POST") {
      const cfg = await getTgConfig(db, env);
      if (cfg.mode !== "direct") throw new UserError("Webhook registration is only needed when using your own TELEGRAM_BOT_TOKEN on a public HTTPS URL. Shared Relay and localhost long-polling work automatically.");
      const origin = new URL(request.url).origin;
      const secret = await telegramWebhookSecret(env);
      const me = await tgCall(cfg.token, "getMe", {});
      await tgCall(cfg.token, "setWebhook", { url: origin + "/telegram/webhook", secret_token: secret, allowed_updates: ["message", "callback_query"] });
      await setSetting(db, "tg_webhook_origin", origin);
      await adminAudit(db, "telegram_webhook", me && me.username ? "@" + me.username : "bot", origin);
      return apiJson({ ok: true, bot: me, webhook_url: origin + "/telegram/webhook" });
    }
    if (seg.length === 3 && seg[2] === "test" && method === "POST") {
      const cfg = await getTgConfig(db, env);
      if (cfg.mode === "none") throw new UserError("Configure a Shared Bot Relay URL or your own Telegram Bot Token first.");
      if (!cfg.chatId) throw new UserError("Telegram Chat ID is not configured yet. Send /id to the bot and paste your numeric Chat ID.");
      await tgSend(cfg, {
        chat_id: cfg.chatId,
        text: "🛡 <b>MemVault Connected (" + (cfg.mode === "relay" ? "Shared Relay" : "Direct Bot") + ")</b>\nRisky permissions, OAuth requests, and pending reviews will appear here.",
        parse_mode: "HTML"
      });
      return apiJson({ ok: true, mode: cfg.mode });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "approvals") {
    if (seg.length === 4 && method === "POST") {
      const id = seg[2], decision = seg[3];
      if (decision !== "approve" && decision !== "deny" && decision !== "grant" && decision !== "once" && decision !== "write" && decision !== "propose" && decision !== "read") return apiJson({ error: "bad_request" }, 400);
      const r = await resolveApprovalRequest(db, env, id, decision === "approve" ? "approve" : decision, "ui");
      return apiJson(r);
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "links") {
    if (seg.length === 2 && method === "POST") {
      const b = await readJsonBody(request);
      const src = optInt(b, "src"), dst = optInt(b, "dst");
      if (!src || !dst || src === dst) throw new UserError('"src" and "dst" must be two different note ids.');
      const rel = (optStr(b, "rel", 30) || "relates_to").toLowerCase();
      if (LINK_RELS.indexOf(rel) < 0) throw new UserError("rel must be one of: " + LINK_RELS.join(", "));
      const n = await db.prepare("SELECT COUNT(*) AS n FROM entries WHERE id IN (?,?)").bind(src, dst).first();
      if (!n || n.n !== 2) throw new UserError("Both notes must exist.");
      const r = await db.prepare("INSERT OR IGNORE INTO links (src, dst, rel, created_at) VALUES (?,?,?,?)").bind(src, dst, rel, nowIso()).run();
      await adminAudit(db, "link", src + ">" + dst, rel);
      return apiJson({ ok: true, created: r.meta.changes > 0 }, 201);
    }
    if (seg.length === 3 && method === "DELETE") {
      const r = await db.prepare("DELETE FROM links WHERE id=?").bind(parseInt(seg[2], 10) || 0).run();
      await adminAudit(db, "unlink", seg[2], "");
      return apiJson({ ok: true, removed: r.meta.changes > 0 });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "vectors" && seg[2] === "reindex" && method === "POST") {
    if (!env.AI || !env.VEC) throw new UserError("Workers AI or Vectorize binding is not configured.");
    const rows = (await db.prepare("SELECT * FROM entries WHERE status='active' AND review='approved' AND visibility='normal' ORDER BY id LIMIT 1000").all()).results || [];
    let indexed = 0;
    for (const row of rows) {
      await syncEntryVector(env, row);
      indexed++;
    }
    await adminAudit(db, "reindex_vectors", String(indexed), "Vectorize backfill");
    return apiJson({ ok: true, indexed: indexed });
  }

  if (res === "backups") {
    if (!env.BACKUP_BUCKET) throw new UserError("R2 BACKUP_BUCKET binding is not configured.");
    if (seg.length === 2 && method === "GET") {
      const list = await env.BACKUP_BUCKET.list({ prefix: "backups/", limit: 50 });
      return apiJson({ backups: (list.objects || []).map(function (o) { return { key: o.key, size: o.size, uploaded: o.uploaded }; }) });
    }
    if (seg.length === 2 && method === "POST") {
      const r = await runR2Backup(env, db);
      await adminAudit(db, "r2_backup", r.key, r.entries + " entries");
      return apiJson(Object.assign({ ok: true }, r), 201);
    }
    if (seg.length === 3 && seg[2] === "download" && method === "GET") {
      const u = new URL(request.url);
      const key = String(u.searchParams.get("key") || "");
      if (!key.startsWith("backups/") || key.indexOf("..") >= 0 || !key.endsWith(".json")) return apiJson({ error: "bad_key" }, 400);
      const obj = await env.BACKUP_BUCKET.get(key);
      if (!obj) return apiJson({ error: "not_found" }, 404);
      const name = key.split("/").pop() || "memvault-backup.json";
      return new Response(await obj.text(), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "content-disposition": 'attachment; filename="' + name.replace(/[^A-Za-z0-9._-]/g, "_") + '"' } });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "local-backups") {
    if (!env || !env.LOCAL_BACKUPS) throw new UserError("Local backups are only available in local SQLite mode.");
    if (seg.length === 2 && method === "GET") {
      return apiJson({ backups: env.LOCAL_BACKUPS.list(), dir: env.LOCAL_BACKUPS.dir });
    }
    if (seg.length === 2 && method === "POST") {
      const saved = await env.LOCAL_BACKUPS.save(db);
      await adminAudit(db, "local_backup", saved.name, saved.entries + " entries");
      return apiJson(Object.assign({ ok: true }, saved), 201);
    }
    if (seg.length === 3 && seg[2] === "download" && method === "GET") {
      const u = new URL(request.url);
      const name = String(u.searchParams.get("name") || "");
      const raw = env.LOCAL_BACKUPS.read(name);
      if (raw === null) return apiJson({ error: "not_found" }, 404);
      return new Response(raw, {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
          "content-disposition": 'attachment; filename="' + name.replace(/[^A-Za-z0-9._-]/g, "_") + '"'
        }
      });
    }
    return apiJson({ error: "method_not_allowed" }, 405);
  }

  if (res === "import" && method === "POST") {
    const b = await readJsonBody(request);
    const out = await importMemoryBundle(db, b, env, exec);
    await adminAudit(db, "import", out.entries + " entries", out.projects + " projects");
    return apiJson(Object.assign({ ok: true }, out));
  }
  return null;
}


export {
  readJsonBody, parseGrants, keyView, validPack, validLevel, adminAudit,
  adminRoute, scopeOrThrow, buildExportPayload, runR2Backup, adminData
};
