// Audit logging and key/IP rate limiting.
import { RATE_PER_MIN, UserError } from "../config.js";
import { nowIso, clip } from "../utils.js";
import { slugify } from "./permissions.js";

// ---------- audit + rate limit ----------
async function checkRate(db, ctx) {
  const r = await db.prepare("SELECT ts FROM audit_log WHERE key_id=? ORDER BY id DESC LIMIT 1 OFFSET ?").bind(ctx.keyId, RATE_PER_MIN - 1).first();
  if (r && Date.parse(r.ts) > Date.now() - 60000) throw new UserError("Rate limit: too many memory calls from this key (" + RATE_PER_MIN + " per minute). Wait a minute, and stop looping.");
}
async function checkIpRate(db, request, prefix, maxCount, windowSec) {
  try {
    const rawIp = request.headers.get("cf-connecting-ip") || (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
    const ip = rawIp.slice(0, 64);
    const bucket = prefix + ":" + ip;
    const now = Date.now(), nowStr = new Date(now).toISOString();
    const row = await db.prepare("SELECT count, reset_at FROM rate_limits WHERE bucket=?").bind(bucket).first();
    if (!row || row.reset_at <= nowStr) {
      await db.prepare("INSERT INTO rate_limits (bucket, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET count=1, reset_at=excluded.reset_at")
        .bind(bucket, new Date(now + windowSec * 1000).toISOString()).run();
      return true;
    }
    if (row.count >= maxCount) return false;
    await db.prepare("UPDATE rate_limits SET count=count+1 WHERE bucket=?").bind(bucket).run();
    return true;
  } catch (e) { return true; }
}
function auditRow(db, ctx, tool, args, ok, detail) {
  const proj = typeof args.project === "string" ? slugify(args.project) : "";
  let target = "";
  if (args.id !== undefined) target = String(args.id);
  else if (args.ids !== undefined) target = clip(Array.isArray(args.ids) ? args.ids.join(",") : String(args.ids), 60);
  else if (args.old_id !== undefined && args.new_id !== undefined) target = clip(args.old_id + "->" + args.new_id, 60);
  else if (args.src !== undefined && args.dst !== undefined) target = clip(args.src + "->" + args.dst, 60);
  else if (args.old_slug !== undefined && args.new_slug !== undefined) target = clip(args.old_slug + "->" + args.new_slug, 60);
  else if (args.target_id !== undefined) target = String(args.target_id);
  else if (typeof args.slug === "string") target = clip(args.slug, 60);
  else if (typeof args.query === "string") target = clip(args.query, 60);
  else if (typeof args.title === "string") target = clip(args.title, 60);
  return (async function () {
    try {
      const r = await db.prepare("INSERT INTO audit_log (ts, key_id, tool, project, target, ok, detail) VALUES (?,?,?,?,?,?,?)").bind(nowIso(), ctx.keyId, tool, proj, target, ok ? 1 : 0, clip(detail || "", 160)).run();
      if (r.meta.last_row_id % 200 === 0) await db.prepare("DELETE FROM audit_log WHERE id < ?").bind(r.meta.last_row_id - 5000).run();
    } catch (e) { console.error("audit failed", String(e)); }
  })();
}


export { checkRate, checkIpRate, auditRow };
