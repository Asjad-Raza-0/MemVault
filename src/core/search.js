// Full-text search (FTS5 with LIKE fallback), hybrid RRF vector merge, and version snapshots.
import { nowIso, ph } from "../utils.js";
import { vectorSearchIds } from "./vectors.js";

// ---------- search ----------
function tokens(q, max) { return (String(q).match(/[\p{L}\p{N}_]+/gu) || []).slice(0, max); }
// o.scopes: null = all scopes (owner); [] = nothing; [..] = those scopes. Agents never see private or unreviewed notes.
async function searchEntries(db, o, env) {
  const now = nowIso();
  const where = ["e.review='approved'", "e.visibility='normal'"], params = [];
  if (o.scopes) {
    if (!o.scopes.length) return [];
    where.push("e.scope IN (" + ph(o.scopes.length) + ")"); params.push.apply(params, o.scopes);
  }
  if (o.kind) { where.push("e.kind=?"); params.push(o.kind); }
  if (o.status && o.status !== "all") { where.push("e.status=?"); params.push(o.status); }
  else if (!o.status && !o.inactive) where.push("e.status='active'");
  const isActiveOnly = o.status === "active" || (!o.status && !o.inactive);
  if (isActiveOnly) { where.push("(e.expires_at IS NULL OR e.expires_at>?)"); params.push(now); }
  if (o.agent) { where.push("e.agent=?"); params.push(o.agent); }
  if (o.tags && o.tags.length) {
    for (const tg of o.tags) { where.push("',' || e.tags || ',' LIKE ?"); params.push("%," + tg + ",%"); }
  }
  if (o.since) { where.push("e.updated_at>=?"); params.push(o.since); }
  if (o.until) { where.push("e.updated_at<=?"); params.push(o.until); }
  const orderSql = o.sort === "updated" ? "e.updated_at DESC, e.id DESC" : (o.sort === "recent" ? "e.created_at DESC, e.id DESC" : "score");
  const toks = tokens(o.q, 12);
  const useSemantic = !!(env && env.AI && env.VEC && o.semantic !== false && (!o.sort || o.sort === "relevance") && (!o.status || o.status === "active") && !o.inactive);
  const kwPromise = (async function () {
    if (!toks.length) return [];
    try {
      const fq = toks.map(function (t) { return '"' + t + '"*'; }).join(" OR ");
      const sql = "SELECT e.*, bm25(entries_fts, 5.0, 1.0, 2.0) AS score FROM entries_fts JOIN entries e ON e.id = entries_fts.rowid WHERE entries_fts MATCH ? AND " + where.join(" AND ") + " ORDER BY " + orderSql + " LIMIT ?";
      const stmt = db.prepare(sql);
      const r = await stmt.bind.apply(stmt, [fq].concat(params, [o.limit])).all();
      return r.results || [];
    } catch (err) { console.error("fts failed, falling back to LIKE:", String(err)); }
    const conds = [], lp = [];
    for (const t of toks.slice(0, 6)) {
      const like = "%" + t.replace(/[\\%_]/g, "\\$&") + "%";
      conds.push("(e.title LIKE ? ESCAPE '\\' OR e.content LIKE ? ESCAPE '\\' OR e.tags LIKE ? ESCAPE '\\')");
      lp.push(like, like, like);
    }
    const w2 = where.slice();
    if (conds.length) w2.push("(" + conds.join(" OR ") + ")");
    const fallbackOrder = o.sort === "recent" ? "e.created_at DESC, e.id DESC" : (o.sort === "updated" ? "e.updated_at DESC, e.id DESC" : "e.pinned DESC, e.updated_at DESC");
    const sql2 = "SELECT e.* FROM entries e WHERE " + w2.join(" AND ") + " ORDER BY " + fallbackOrder + " LIMIT ?";
    const stmt = db.prepare(sql2);
    const r2 = await stmt.bind.apply(stmt, params.concat(lp, [o.limit])).all();
    return r2.results || [];
  })();
  const semPromise = useSemantic ? vectorSearchIds(env, o.q, Math.max(o.limit * 2, 15)) : Promise.resolve([]);
  const [kwRows, semMatches] = await Promise.all([kwPromise, semPromise]);
  if (!semMatches.length) return kwRows;
  const semIds = semMatches.map(function (m) { return m.id; });
  const existingMap = new Map(kwRows.map(function (r) { return [r.id, r]; }));
  const missingIds = semIds.filter(function (id) { return !existingMap.has(id); });
  if (missingIds.length) {
    const sw = where.concat(["e.id IN (" + ph(missingIds.length) + ")"]);
    const stmt = db.prepare("SELECT e.* FROM entries e WHERE " + sw.join(" AND "));
    const r = await stmt.bind.apply(stmt, params.concat(missingIds)).all();
    for (const row of (r.results || [])) existingMap.set(row.id, row);
  }
  const rrf = new Map();
  kwRows.forEach(function (r, idx) { rrf.set(r.id, (rrf.get(r.id) || 0) + 1 / (40 + idx)); });
  semMatches.forEach(function (m, idx) { if (existingMap.has(m.id)) rrf.set(m.id, (rrf.get(m.id) || 0) + 1 / (40 + idx)); });
  return Array.from(rrf.entries()).sort(function (a, b) { return b[1] - a[1]; }).slice(0, o.limit).map(function (x) { return existingMap.get(x[0]); }).filter(Boolean);
}
async function searchSessions(db, q, scopes, limit, opts) {
  const toks = tokens(q, 6);
  if (!toks.length) return [];
  if (scopes && !scopes.length) return [];
  const conds = [], p = [];
  for (const t of toks) {
    const like = "%" + t.replace(/[\\%_]/g, "\\$&") + "%";
    conds.push("(summary LIKE ? ESCAPE '\\' OR completed LIKE ? ESCAPE '\\' OR next_steps LIKE ? ESCAPE '\\' OR open_questions LIKE ? ESCAPE '\\')");
    p.push(like, like, like, like);
  }
  let sql = "SELECT * FROM sessions WHERE review='approved' AND (" + conds.join(" OR ") + ")";
  if (scopes) { sql += " AND project IN (" + ph(scopes.length) + ")"; p.push.apply(p, scopes); }
  if (opts && opts.agent) { sql += " AND agent=?"; p.push(opts.agent); }
  if (opts && opts.since) { sql += " AND created_at>=?"; p.push(opts.since); }
  if (opts && opts.until) { sql += " AND created_at<=?"; p.push(opts.until); }
  sql += " ORDER BY id DESC LIMIT ?";
  p.push(limit);
  const stmt = db.prepare(sql);
  const r = await stmt.bind.apply(stmt, p).all();
  return r.results || [];
}
async function snapshot(db, e) {
  await db.prepare("INSERT INTO entry_versions (entry_id, version, title, content, kind, tags, agent, key_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(e.id, e.version || 1, e.title, e.content, e.kind, e.tags || "", e.agent || "unknown", e.key_id || "", nowIso()).run();
  await db.prepare("DELETE FROM entry_versions WHERE entry_id=? AND id NOT IN (SELECT id FROM entry_versions WHERE entry_id=? ORDER BY id DESC LIMIT 20)").bind(e.id, e.id).run();
}


export { tokens, searchEntries, searchSessions, snapshot };
