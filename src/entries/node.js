// Node.js HTTP entrypoint for local-first (`agent-memvault start`) and Docker deployments.
// Uses built-in `node:sqlite` (zero native addons) and supports Telegram Long Polling + Shared Bot Relay.
import http from "node:http";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve, dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { openSqliteD1 } from "../db/sqlite.js";
import { runMigrations } from "../db/migrate.js";
import { route } from "../router.js";
import { SERVER } from "../config.js";
import { buildExportPayload } from "../api/admin.js";
import { checkForUpdate } from "../core/updates.js";
import { startTelegramLoop } from "../telegram/polling.js";
import { tgNotifyLifecycle, tgNotifyUpdateAvailable } from "../telegram/bot.js";
import { nowIso, ph, bindAll } from "../utils.js";
import { json, rpcError } from "../utils.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function resolveMigrationsDir(customDir) {
  if (customDir) return customDir;
  // Works both when running from dist/node.js and src/entries/node.js
  return resolve(__dirname, "../migrations");
}

function toWebRequest(req, publicUrl) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "127.0.0.1";
  const proto = req.headers["x-forwarded-proto"] || "http";
  const base = publicUrl ? publicUrl.replace(/\/+$/, "") : `${proto}://${host}`;
  const url = new URL(req.url || "/", base);

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else {
      headers.set(k, v);
    }
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const init = { method: req.method, headers };
  if (hasBody) {
    init.body = req;
    init.duplex = "half";
  }
  return new Request(url.toString(), init);
}

async function sendWebResponse(webRes, res) {
  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  if (!webRes.body) {
    res.end();
    return;
  }
  const ab = await webRes.arrayBuffer();
  res.end(Buffer.from(ab));
}

function isSafeBackupName(name) {
  return typeof name === "string" && /^memvault-[A-Za-z0-9._-]+\.json$/.test(name) && basename(name) === name && !name.includes("..");
}

function createLocalBackupStore(backupDir, maxKeep = 14) {
  return {
    dir: backupDir,
    list() {
      try {
        if (!existsSync(backupDir)) return [];
        return readdirSync(backupDir)
          .filter((f) => isSafeBackupName(f))
          .map((f) => {
            const st = statSync(join(backupDir, f));
            return { name: f, size: st.size, created_at: st.mtime.toISOString() };
          })
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, 50);
      } catch {
        return [];
      }
    },
    async save(db) {
      mkdirSync(backupDir, { recursive: true });
      const payload = await buildExportPayload(db);
      const ts = nowIso();
      const name = `memvault-${ts.replace(/[:.]/g, "-")}.json`;
      const full = join(backupDir, name);
      writeFileSync(full, JSON.stringify(payload, null, 2), "utf8");
      const size = statSync(full).size;
      // Prune oldest backups beyond maxKeep
      try {
        const files = readdirSync(backupDir)
          .filter((f) => isSafeBackupName(f))
          .map((f) => ({ f, t: statSync(join(backupDir, f)).mtimeMs }))
          .sort((a, b) => b.t - a.t);
        for (const old of files.slice(maxKeep)) {
          try { unlinkSync(join(backupDir, old.f)); } catch { /* ignore */ }
        }
      } catch { /* ignore */ }
      return { name, path: full, size, entries: payload.entries.length, projects: payload.projects.length, created_at: ts };
    },
    read(name) {
      if (!isSafeBackupName(name)) return null;
      const full = join(backupDir, name);
      if (!existsSync(full)) return null;
      return readFileSync(full, "utf8");
    }
  };
}

let lastPrintedUpdateVer = "";
function printServerUpdateBanner(info) {
  if (!info || !info.update_available || !info.latest_version) return;
  if (lastPrintedUpdateVer === info.latest_version) return;
  lastPrintedUpdateVer = info.latest_version;
  console.log("");
  console.log("  ┌──────────────────────────────────────────────────────────");
  console.log("  │ MemVault Update Available");
  console.log(`  │ You are using:   v${info.current_version}`);
  console.log(`  │ Newly published: v${info.latest_version}`);
  console.log("  │ Update now:      agent-memvault update");
  console.log("  │ Or via npm:      npm install -g agent-memvault@latest");
  console.log("  └──────────────────────────────────────────────────────────");
  console.log("");
}

async function runUpdatePoll(db, env, opts = {}) {
  if (opts.enableUpdateCheck === false || process.env.CI) return;
  try {
    const info = await checkForUpdate(db, SERVER.version);
    if (info.update_available) {
      printServerUpdateBanner(info);
      if (opts.enableTelegram !== false) {
        await tgNotifyUpdateAvailable(db, env, info);
      }
    }
  } catch (e) {
    console.error("update poll error", String(e));
  }
}

async function runMaintenance(db, env, opts = {}) {
  const ts = nowIso();
  try {
    const exp = (await db.prepare("SELECT id FROM entries WHERE status='active' AND expires_at IS NOT NULL AND expires_at<=? LIMIT 200").bind(ts).all()).results || [];
    if (exp.length) {
      const ids = exp.map((r) => r.id);
      await (await bindAll(db, "UPDATE entries SET status='archived', updated_at=?, version=version+1 WHERE id IN (" + ph(ids.length) + ")", [ts].concat(ids))).run();
    }
    await db.prepare("DELETE FROM rate_limits WHERE reset_at<?").bind(ts).run();
    await db.prepare("DELETE FROM oauth_tokens WHERE expires_at<?").bind(new Date(Date.now() - 7 * 86400000).toISOString()).run();
    await db.prepare("DELETE FROM oauth_codes WHERE expires_at<?").bind(new Date(Date.now() - 86400000).toISOString()).run();
    if (env && env.LOCAL_BACKUPS && opts.enableAutoBackup !== false) {
      const existing = env.LOCAL_BACKUPS.list();
      const lastMs = existing.length ? Date.parse(existing[0].created_at) : 0;
      if (!lastMs || Date.now() - lastMs > 20 * 3600 * 1000) {
        await env.LOCAL_BACKUPS.save(db);
      }
    }
    await runUpdatePoll(db, env, opts);
  } catch (e) {
    console.error("maintenance error", String(e));
  }
}

export async function startNodeServer(opts = {}) {
  const host = opts.host || process.env.HOST || "127.0.0.1";
  const port = opts.port !== undefined ? Number(opts.port) : Number(process.env.PORT || 3131);
  const dbPath = opts.dbPath || process.env.DB_PATH || "./memvault.db";
  const publicUrl = opts.publicUrl || process.env.PUBLIC_URL || "";
  const memoryToken = opts.memoryToken || process.env.MEMORY_TOKEN || "";
  const rawToolsProfile = String(opts.toolsProfile || process.env.MEMVAULT_TOOLS || "full").toLowerCase();
  const toolsProfile = rawToolsProfile === "core" ? "core" : "full";
  const migrationsDir = resolveMigrationsDir(opts.migrationsDir);

  if (!memoryToken || memoryToken.length < 16) {
    throw new Error("MEMORY_TOKEN must be at least 16 characters.");
  }

  const db = openSqliteD1(dbPath);
  const applied = await runMigrations(db, migrationsDir);

  const backupDir = opts.backupDir || (dbPath !== ":memory:" ? join(dirname(dbPath), "backups") : "");
  const localBackups = opts.enableLocalBackup !== false && backupDir ? createLocalBackupStore(backupDir) : null;

  const env = {
    DB: db,
    MEMORY_TOKEN: memoryToken,
    MEMORY_TOKEN_2: opts.memoryToken2 || process.env.MEMORY_TOKEN_2 || "",
    TELEGRAM_BOT_TOKEN: opts.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || "",
    TELEGRAM_CHAT_ID: opts.telegramChatId || process.env.TELEGRAM_CHAT_ID || "",
    TELEGRAM_RELAY_URL: opts.telegramRelayUrl || process.env.TELEGRAM_RELAY_URL || "",
    OAUTH_REDIRECT_ALLOW: opts.oauthRedirectAllow || process.env.OAUTH_REDIRECT_ALLOW || "",
    MEMVAULT_TOOLS: toolsProfile,
    STARTED_AT: nowIso(),
    LOCAL_MODE: opts.localMode === false ? "0" : "1",
    LOCAL_BACKUPS: localBackups
  };

  const pendingBg = new Set();
  const exec = {
    waitUntil(p) {
      if (!p || typeof p.then !== "function") return;
      pendingBg.add(p);
      p.catch((e) => console.error("bg error", String(e))).finally(() => pendingBg.delete(p));
    }
  };

  const stopTelegram = opts.enableTelegram === false ? () => {} : startTelegramLoop(env);
  const maintTimer = setInterval(() => runMaintenance(db, env, opts), 6 * 3600 * 1000);
  if (maintTimer.unref) maintTimer.unref();
  const updateTimer = (opts.enableUpdateCheck === false || process.env.CI)
    ? null
    : setInterval(() => runUpdatePoll(db, env, opts), 15 * 60 * 1000);
  if (updateTimer && updateTimer.unref) updateTimer.unref();

  const server = http.createServer(async (req, res) => {
    try {
      const webReq = toWebRequest(req, publicUrl);
      const webRes = await route(webReq, env, exec);
      await sendWebResponse(webRes, res);
    } catch (e) {
      console.error("unhandled node error", e && e.stack ? e.stack : String(e));
      const fallback = json(rpcError(null, -32603, "Internal error"), 500);
      await sendWebResponse(fallback, res);
    }
  });

  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(port, host, () => resolveListen());
  });

  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;
  const url = publicUrl || `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${actualPort}`;
  if (opts.enableTelegram !== false) {
    exec.waitUntil(tgNotifyLifecycle(db, env, "started", `Listening at ${url} (tool profile: ${toolsProfile})`));
  }
  if (opts.enableUpdateCheck !== false && !process.env.CI) {
    exec.waitUntil(runUpdatePoll(db, env, opts));
  }

  return {
    server,
    db,
    env,
    url,
    port: actualPort,
    appliedMigrations: applied,
    async close() {
      if (opts.enableTelegram !== false) {
        await Promise.race([
          tgNotifyLifecycle(db, env, "stopped", `Server at ${url} shut down cleanly.`),
          new Promise((r) => setTimeout(r, 3000))
        ]).catch(() => {});
      }
      stopTelegram();
      clearInterval(maintTimer);
      if (updateTimer) clearInterval(updateTimer);
      await new Promise((r) => server.close(() => r()));
      await Promise.allSettled([...pendingBg]);
      db.close();
    }
  };
}

// Run directly when executed via `node dist/node.js` (e.g. Docker)
const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  startNodeServer({ localMode: process.env.LOCAL_MODE !== "0" })
    .then((s) => {
      console.log(`MemVault server running at ${s.url}/app (MCP: ${s.url}/mcp)`);
    })
    .catch((e) => {
      console.error("Failed to start MemVault:", e.message);
      process.exit(1);
    });
}
