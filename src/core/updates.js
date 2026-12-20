// Lightweight, non-blocking npm update checker (zero local imports, works on Node.js and Cloudflare Workers).

const NPM_REGISTRY_URL = "https://registry.npmjs.org/agent-memvault/latest";
const UPDATE_CHECK_TTL_MS = 6 * 3600 * 1000;
const UPDATE_CACHE_KEY = "update_check_cache";

function parseSemverParts(v) {
  const clean = String(v || "").trim().replace(/^v/i, "").split("-")[0];
  if (!/^\d+(\.\d+){0,2}$/.test(clean)) return null;
  const parts = clean.split(".").map((n) => parseInt(n, 10));
  while (parts.length < 3) parts.push(0);
  return parts;
}

function compareSemver(a, b) {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

async function fetchLatestNpmVersion(pkg = "agent-memvault", timeoutMs = 3000) {
  try {
    const url = pkg === "agent-memvault" ? NPM_REGISTRY_URL : `https://registry.npmjs.org/${encodeURIComponent(pkg)}/latest`;
    const r = await fetch(url, {
      headers: { accept: "application/json" },
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined
    });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || typeof j.version !== "string" || !parseSemverParts(j.version)) return null;
    return { version: j.version.trim() };
  } catch {
    return null;
  }
}

async function readCachedUpdate(db) {
  if (!db) return null;
  try {
    const row = await db.prepare("SELECT value FROM app_settings WHERE key=?").bind(UPDATE_CACHE_KEY).first();
    if (!row || !row.value) return null;
    const parsed = JSON.parse(row.value);
    if (!parsed || typeof parsed.latest_version !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeCachedUpdate(db, latestVersion, checkedAt) {
  if (!db) return;
  try {
    const val = JSON.stringify({ latest_version: latestVersion, checked_at: checkedAt });
    await db.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at")
      .bind(UPDATE_CACHE_KEY, val, checkedAt).run();
  } catch { /* ignore pre-migration or read-only errors */ }
}

function buildUpdatePayload(currentVersion, latestVersion, checkedAt) {
  const latest = latestVersion || "";
  const available = !!(latest && compareSemver(latest, currentVersion) > 0);
  return {
    current_version: currentVersion,
    latest_version: latest,
    update_available: available,
    update_command: "agent-memvault update",
    npm_command: "npm install -g agent-memvault@latest",
    checked_at: checkedAt || ""
  };
}

async function getCachedUpdateInfo(db, currentVersion) {
  const cached = await readCachedUpdate(db);
  if (!cached) return buildUpdatePayload(currentVersion, "", "");
  return buildUpdatePayload(currentVersion, cached.latest_version, cached.checked_at);
}

async function checkForUpdate(db, currentVersion, opts = {}) {
  const force = Boolean(opts.force);
  const ttl = typeof opts.ttlMs === "number" ? opts.ttlMs : UPDATE_CHECK_TTL_MS;
  const cached = await readCachedUpdate(db);
  const cacheFresh = cached && cached.checked_at && (Date.now() - Date.parse(cached.checked_at)) < ttl;
  if (!force && cacheFresh) {
    return buildUpdatePayload(currentVersion, cached.latest_version, cached.checked_at);
  }
  if (opts.offline) {
    return buildUpdatePayload(currentVersion, cached ? cached.latest_version : "", cached ? cached.checked_at : "");
  }
  const fetched = await fetchLatestNpmVersion("agent-memvault", opts.timeoutMs || 3000);
  if (fetched && fetched.version) {
    const ts = new Date().toISOString();
    await writeCachedUpdate(db, fetched.version, ts);
    return buildUpdatePayload(currentVersion, fetched.version, ts);
  }
  return buildUpdatePayload(currentVersion, cached ? cached.latest_version : "", cached ? cached.checked_at : "");
}

export {
  NPM_REGISTRY_URL, UPDATE_CHECK_TTL_MS, UPDATE_CACHE_KEY,
  parseSemverParts, compareSemver, fetchLatestNpmVersion,
  readCachedUpdate, writeCachedUpdate, getCachedUpdateInfo, checkForUpdate
};
