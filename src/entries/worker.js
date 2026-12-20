// Cloudflare Workers entrypoint (fetch + scheduled cron).
import { nowIso, json, rpcError, ph, bindAll } from "../utils.js";
import { SERVER } from "../config.js";
import { deleteEntryVectors } from "../core/vectors.js";
import { checkForUpdate } from "../core/updates.js";
import { tgNotifyUpdateAvailable } from "../telegram/bot.js";
import { adminAudit, runR2Backup } from "../api/admin.js";
import { route } from "../router.js";

export default {
  async fetch(request, env, exec) {
    try { return await route(request, env, exec); }
    catch (e) {
      console.error("unhandled", e && e.stack ? e.stack : String(e));
      return json(rpcError(null, -32603, "Internal error"), 500);
    }
  },
  async scheduled(event, env, exec) {
    const db = env.DB;
    const ts = nowIso();
    try {
      const exp = (await db.prepare("SELECT id FROM entries WHERE status='active' AND expires_at IS NOT NULL AND expires_at<=? LIMIT 200").bind(ts).all()).results || [];
      if (exp.length) {
        const ids = exp.map(function (r) { return r.id; });
        await (await bindAll(db, "UPDATE entries SET status='archived', updated_at=?, version=version+1 WHERE id IN (" + ph(ids.length) + ")", [ts].concat(ids))).run();
        await deleteEntryVectors(env, ids);
      }
      await db.prepare("DELETE FROM rate_limits WHERE reset_at<?").bind(ts).run();
      await db.prepare("DELETE FROM oauth_tokens WHERE expires_at<?").bind(new Date(Date.now() - 7 * 86400000).toISOString()).run();
      await db.prepare("DELETE FROM oauth_codes WHERE expires_at<?").bind(new Date(Date.now() - 86400000).toISOString()).run();
      if (env.BACKUP_BUCKET) {
        const res = await runR2Backup(env, db);
        await adminAudit(db, "scheduled_backup", res.key, res.entries + " entries");
      }
      const upd = await checkForUpdate(db, SERVER.version);
      if (upd && upd.update_available) {
        await tgNotifyUpdateAvailable(db, env, upd);
      }
    } catch (e) {
      console.error("scheduled error", e && e.stack ? e.stack : String(e));
    }
  }
};
