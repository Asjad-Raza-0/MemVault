// Permissions, scopes, projects, and output formatting.
import { LEVELS, LV, STALE_DAYS, UserError } from "../config.js";
import { ago, clip, parseList } from "../utils.js";
import { maybeEscalateAccess } from "../telegram/bot.js";

// ---------- permissions ----------
function lv(x) { return LV[x] || 0; }
function buildCtx(k, grantRows) {
  const grants = Object.create(null);
  for (const g of grantRows) grants[g.project] = g.level;
  return { role: "agent", keyId: k.id, name: k.name, globalLevel: k.global_access, canCreate: !!k.can_create_projects, skipGlobal: !!k.skip_global, pack: k.pack || "default", grants: grants };
}
function ownerCtx() {
  return { role: "owner", keyId: "owner", name: "owner", globalLevel: "write", canCreate: true, skipGlobal: false, pack: "default", grants: Object.create(null) };
}
function levelFor(ctx, scope) {
  if (ctx.role === "owner") return 3;
  if (scope === "global") return lv(ctx.globalLevel);
  if (Object.prototype.hasOwnProperty.call(ctx.grants, scope)) return lv(ctx.grants[scope]);
  return lv(ctx.grants["*"]);
}
function hasAnyLevel(ctx, min) {
  if (ctx.role === "owner") return true;
  if (lv(ctx.globalLevel) >= min) return true;
  for (const k in ctx.grants) if (lv(ctx.grants[k]) >= min) return true;
  return false;
}
// null = unrestricted (owner). An EMPTY array means "nothing readable" and must never be treated as unrestricted.
async function readableScopes(ctx, db) {
  if (ctx.role === "owner") return null;
  const out = [];
  if (levelFor(ctx, "global") >= 1) out.push("global");
  if (lv(ctx.grants["*"]) >= 1) {
    const r = await db.prepare("SELECT slug FROM projects").all();
    for (const p of (r.results || [])) if (levelFor(ctx, p.slug) >= 1) out.push(p.slug);
  } else {
    for (const s in ctx.grants) if (s !== "*" && lv(ctx.grants[s]) >= 1) out.push(s);
  }
  return out;
}

// ---------- projects ----------
function slugify(s) {
  s = String(s || "").trim().replace(/\.git$/i, "");
  if (/[\\\/]/.test(s)) {
    const parts = s.split(/[\\\/]+/).filter(Boolean);
    s = (parts[parts.length - 1] || "").replace(/\.git$/i, "");
  }
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
}
async function findProject(db, raw) {
  const slug = slugify(raw);
  if (!slug) return null;
  let p = await db.prepare("SELECT * FROM projects WHERE slug=?").bind(slug).first();
  if (p) return p;
  p = await db.prepare("SELECT * FROM projects WHERE ',' || aliases || ',' LIKE ?").bind("%," + slug + ",%").first();
  return p || null;
}
async function visibleProjects(ctx, db, limit, withGoal) {
  const r = await db.prepare("SELECT slug, name, status, goal, updated_at FROM projects WHERE status!='archived' ORDER BY updated_at DESC LIMIT 300").all();
  return (r.results || []).filter(function (p) { return levelFor(ctx, p.slug) >= 1; }).slice(0, limit || 40);
}
async function resolveScope(ctx, db, raw, need, env, exec) {
  const slug = slugify(raw);
  if (!slug) throw new UserError('"project" is required: a project slug, or "global".');
  let scope = null;
  if (slug === "global") scope = "global";
  else { const p = await findProject(db, slug); if (p) scope = p.slug; }
  if (scope) {
    const have = levelFor(ctx, scope);
    if (have >= need) return scope;
    if (env && ctx.role !== "owner") {
      const granted = await maybeEscalateAccess(db, env, ctx, scope, need, exec);
      if (granted >= need) return scope;
    }
    if (have >= 1) throw new UserError('Your key has "' + LEVELS[have] + '" access to ' + scope + ', but this action needs "' + LEVELS[need] + '". Ask the owner to change your key\'s access.');
  }
  const list = await visibleProjects(ctx, db, 30);
  throw new UserError('Unknown project "' + raw + '", or your key has no access to it. Projects available to you: ' + (list.length ? list.map(function (x) { return x.slug; }).join(", ") : "(none)") +
    '. If it is one of these under another name, use that slug. If it really is a new project, ask the user, then create it with upsert_project (needs permission to create projects).');
}

// ---------- formatting ----------
function isStaleEntry(e) {
  if (!e || e.status !== "active" || !e.updated_at) return false;
  const t = Date.parse(e.updated_at);
  return !isNaN(t) && (Date.now() - t) > STALE_DAYS * 86400000;
}
function fmtEntry(e, n) {
  const meta = [e.kind];
  if (e.pinned) meta.push("pinned");
  if (e.status !== "active") meta.push(e.status);
  if (isStaleEntry(e)) meta.push("stale>" + STALE_DAYS + "d");
  if (e.expires_at) meta.push("exp " + String(e.expires_at).slice(0, 10));
  meta.push(ago(e.updated_at));
  if (e.agent && e.agent !== "unknown") meta.push(e.agent);
  return "- [#" + e.id + "] " + e.title + " (" + meta.join(", ") + ")\n  " + clip(e.content, n).replace(/\n/g, "\n  ");
}
function fmtSession(s, full) {
  const head = "### " + String(s.created_at).slice(0, 10) + " · " + s.agent + " (" + ago(s.created_at) + ")";
  const lines = [head, clip(s.summary, full ? 900 : 300)];
  const c = parseList(s.completed), n = parseList(s.next_steps), q = parseList(s.open_questions);
  if (c.length) lines.push("Completed: " + c.slice(0, full ? 10 : 3).join("; "));
  if (n.length) lines.push("Next steps: " + n.slice(0, full ? 10 : 4).join("; "));
  if (q.length) lines.push("Open questions: " + q.slice(0, full ? 6 : 2).join("; "));
  return lines.join("\n");
}


export {
  lv, buildCtx, ownerCtx, levelFor, hasAnyLevel, readableScopes,
  slugify, findProject, visibleProjects, resolveScope,
  isStaleEntry, fmtEntry, fmtSession
};
