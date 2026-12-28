#!/usr/bin/env node
// agent-memvault CLI — OmniRoute-style local-first persistent memory for AI agents.
// Commands: start (default) | connect <tool> | configure <tool> | deploy | stdio | export | token | help

import { existsSync, mkdirSync, readFileSync, writeFileSync, openSync, closeSync, statSync, renameSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import readline from "node:readline";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, "..");
const cliPath = resolve(pkgRoot, "bin/agent-memvault.js");
const homeDir = resolve(homedir(), ".memvault");
const cfgFile = resolve(homeDir, "config.json");
const pidFile = resolve(homeDir, "memvault.pid");
const logFile = resolve(homeDir, "memvault.log");
const updateCheckFile = resolve(homeDir, "update-check.json");
const offlineAlertStamp = resolve(homeDir, ".last-offline-alert");

function getCliVersion() {
  try {
    return JSON.parse(readFileSync(resolve(pkgRoot, "package.json"), "utf8")).version || "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function compareSemverLocal(a, b) {
  const parse = (v) => {
    const clean = String(v || "").trim().replace(/^v/i, "").split("-")[0];
    if (!/^\d+(\.\d+){0,2}$/.test(clean)) return null;
    const p = clean.split(".").map((n) => parseInt(n, 10));
    while (p.length < 3) p.push(0);
    return p;
  };
  const pa = parse(a), pb = parse(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

const CLI_UPDATE_TTL_MS = 15 * 60 * 1000;

async function checkCliUpdate({ force = false } = {}) {
  const current = getCliVersion();
  if (process.env.CI && !force) return { current, latest: "", updateAvailable: false };
  try {
    if (!force && existsSync(updateCheckFile)) {
      const cached = JSON.parse(readFileSync(updateCheckFile, "utf8"));
      if (cached && cached.latest && (Date.now() - Date.parse(cached.checked_at || "")) < CLI_UPDATE_TTL_MS) {
        return { current, latest: cached.latest, updateAvailable: compareSemverLocal(cached.latest, current) > 0 };
      }
    }
  } catch { /* ignore stale cache */ }
  try {
    const r = await fetch("https://registry.npmjs.org/agent-memvault/latest", {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(2500)
    });
    if (!r.ok) return { current, latest: "", updateAvailable: false };
    const j = await r.json();
    const latest = typeof j?.version === "string" ? j.version.trim() : "";
    if (!latest) return { current, latest: "", updateAvailable: false };
    try {
      mkdirSync(homeDir, { recursive: true });
      writeFileSync(updateCheckFile, JSON.stringify({ latest, checked_at: new Date().toISOString() }, null, 2) + "\n", "utf8");
    } catch { /* ignore */ }
    return { current, latest, updateAvailable: compareSemverLocal(latest, current) > 0 };
  } catch {
    return { current, latest: "", updateAvailable: false };
  }
}

function printUpdateNotice(upd, { stderr = false } = {}) {
  if (!upd || !upd.updateAvailable || !upd.latest) return;
  const write = (line) => (stderr ? process.stderr.write(line + "\n") : console.log(line));
  write("");
  write("  ┌──────────────────────────────────────────────────────────");
  write("  │ MemVault Update Available");
  write(`  │ You are using:   v${upd.current}`);
  write(`  │ Newly published: v${upd.latest}`);
  write("  │ Update now:      agent-memvault update");
  write("  │ Or via npm:      npm install -g agent-memvault@latest");
  write("  └──────────────────────────────────────────────────────────");
  write("");
}

async function checkAndPrintUpdateNotice({ stderr = false } = {}) {
  const upd = await checkCliUpdate();
  if (upd.updateAvailable) printUpdateNotice(upd, { stderr });
  return upd;
}

function strFlag(val, fallback = "") {
  return typeof val === "string" && val.trim() ? val.trim() : fallback;
}

function portFlag(val, fallback = 3131) {
  if (val === undefined || val === null || val === "" || val === true) return fallback;
  const n = Number(val);
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    throw new Error(`Invalid port "${val}". Use an integer between 1 and 65535.`);
  }
  return n;
}

function parseArgs(argv) {
  const args = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq > 0) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const next = argv[i + 1];
        if (next && !next.startsWith("-")) {
          flags[a.slice(2)] = next;
          i++;
        } else {
          flags[a.slice(2)] = true;
        }
      }
    } else if (a === "-h") {
      flags.help = true;
    } else if (a === "-v" || a === "-V") {
      flags.version = true;
    } else if (a === "-d") {
      flags.daemon = true;
    } else if (a === "-p" && argv[i + 1]) {
      flags.port = argv[++i];
    } else {
      args.push(a);
    }
  }
  return { args, flags };
}

function loadOrCreateConfig() {
  mkdirSync(homeDir, { recursive: true });
  if (existsSync(cfgFile)) {
    try {
      const cfg = JSON.parse(readFileSync(cfgFile, "utf8"));
      if (cfg && typeof cfg.token === "string" && cfg.token.length >= 16) return cfg;
    } catch { /* regenerate below */ }
  }
  const token = "mv_" + randomBytes(24).toString("base64url");
  const cfg = {
    token,
    port: 3131,
    host: "127.0.0.1",
    dbPath: resolve(homeDir, "memvault.db"),
    relayUrl: ""
  };
  writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + "\n", { mode: 0o600 });
  return cfg;
}

function resolveEffectiveToken(flags = {}, cfg = null, { includeMemvaultEnv = true, preferMemvaultEnv = false } = {}) {
  const activeCfg = cfg || loadOrCreateConfig();
  const flagTok = strFlag(flags.token);
  if (flagTok) return { token: flagTok, source: "flag", overridden: flagTok !== activeCfg.token };
  const memTok = strFlag(process.env.MEMORY_TOKEN);
  const mvTok = includeMemvaultEnv ? strFlag(process.env.MEMVAULT_TOKEN) : "";
  const order = preferMemvaultEnv
    ? [["MEMVAULT_TOKEN", mvTok], ["MEMORY_TOKEN", memTok]]
    : [["MEMORY_TOKEN", memTok], ["MEMVAULT_TOKEN", mvTok]];
  for (const [source, tok] of order) {
    if (tok) return { token: tok, source, overridden: tok !== activeCfg.token };
  }
  return { token: activeCfg.token, source: "config", overridden: false };
}

function openBrowser(url) {
  const plat = process.platform;
  try {
    if (plat === "win32") spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
    else if (plat === "darwin") spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
    else spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
  } catch { /* headless or no opener available */ }
}

function sleepMs(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function isLocalUrl(rawUrl) {
  try {
    const h = new URL(rawUrl).hostname.toLowerCase();
    return h === "127.0.0.1" || h === "localhost" || h === "::1" || h === "[::1]";
  } catch {
    return false;
  }
}

function toBaseUrl(rawUrl) {
  return String(rawUrl || "").replace(/\/mcp\/?$/i, "").replace(/\/+$/, "");
}

async function isServerHealthy(baseUrl, timeoutMs = 1500) {
  try {
    const r = await fetch(`${toBaseUrl(baseUrl)}/health`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.ok && j.name === "agent-memory" ? j : null;
  } catch {
    return null;
  }
}

async function waitForHealthy(baseUrl, timeoutMs = 7000, earlyExitRef = null) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (earlyExitRef && earlyExitRef.exited) return null;
    const h = await isServerHealthy(baseUrl, 1000);
    if (h) return h;
    await sleepMs(200);
  }
  return null;
}

function readPid() {
  try {
    const n = parseInt(readFileSync(pidFile, "utf8").trim(), 10);
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function isProcessAlive(pid) {
  if (!pid || !Number.isInteger(pid)) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e && e.code === "EPERM";
  }
}

function writePid(pid) {
  try {
    mkdirSync(homeDir, { recursive: true });
    writeFileSync(pidFile, String(pid) + "\n", "utf8");
  } catch { /* ignore */ }
}

function removePidIfSelf() {
  try {
    if (readPid() === process.pid) unlinkSync(pidFile);
  } catch { /* ignore */ }
}

function rotateLogIfNeeded() {
  try {
    mkdirSync(homeDir, { recursive: true });
    if (existsSync(logFile) && statSync(logFile).size > 5 * 1024 * 1024) {
      renameSync(logFile, `${logFile}.1`);
    }
  } catch { /* ignore */ }
}

function readLogTail(lines = 40) {
  try {
    if (!existsSync(logFile)) return "";
    const raw = readFileSync(logFile, "utf8");
    const arr = raw.trimEnd().split(/\r?\n/);
    return arr.slice(-lines).join("\n");
  } catch {
    return "";
  }
}

async function spawnDaemon(flags = {}) {
  const cfg = loadOrCreateConfig();
  const port = portFlag(flags.port ?? process.env.PORT ?? cfg.port, 3131);
  const host = strFlag(flags.host, process.env.HOST || cfg.host || "127.0.0.1");
  const connectHost = host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
  const baseUrl = `http://${connectHost}:${port}`;

  const existing = await isServerHealthy(baseUrl);
  if (existing) {
    return { alreadyRunning: true, url: baseUrl, pid: readPid(), health: existing };
  }

  rotateLogIfNeeded();
  const logFd = openSync(logFile, "a");
  const args = [cliPath, "start", "--no-open", "--background-worker", "--port", String(port), "--host", host];
  if (flags.db) args.push("--db", String(flags.db));
  if (flags.relay) args.push("--relay", String(flags.relay));
  if (flags.tools) args.push("--tools", String(flags.tools));
  if (flags.token) args.push("--token", String(flags.token));

  const earlyExit = { exited: false, code: null };
  let child;
  try {
    child = spawn(process.execPath, args, {
      detached: true,
      stdio: ["ignore", logFd, logFd],
      windowsHide: true,
      env: process.env
    });
    child.once("exit", (code) => {
      earlyExit.exited = true;
      earlyExit.code = code;
    });
    child.unref();
  } finally {
    closeSync(logFd);
  }

  if (child.pid) writePid(child.pid);
  const health = await waitForHealthy(baseUrl, 7000, earlyExit);
  if (!health) {
    const tail = readLogTail(15);
    throw new Error(`MemVault failed to start at ${baseUrl}.` + (tail ? `\nRecent log (${logFile}):\n${tail}` : ""));
  }
  return { alreadyRunning: false, url: baseUrl, pid: child.pid || readPid(), health };
}

async function stopDaemon() {
  const pid = readPid();
  if (!pid || !isProcessAlive(pid)) {
    try { if (existsSync(pidFile)) unlinkSync(pidFile); } catch { /* ignore */ }
    return { stopped: false, reason: "not_running" };
  }
  try {
    process.kill(pid, "SIGTERM");
  } catch (e) {
    return { stopped: false, reason: e.message };
  }
  const deadline = Date.now() + 3500;
  while (Date.now() < deadline && isProcessAlive(pid)) {
    await sleepMs(150);
  }
  if (isProcessAlive(pid)) {
    try { process.kill(pid, "SIGKILL"); } catch { /* ignore */ }
  }
  try { if (existsSync(pidFile)) unlinkSync(pidFile); } catch { /* ignore */ }
  return { stopped: true, pid };
}

function getServiceSpec() {
  const plat = process.platform;
  if (plat === "win32") {
    const startupDir = join(process.env.APPDATA || join(homedir(), "AppData", "Roaming"), "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
    const file = join(startupDir, "MemVault.vbs");
    const vbsQuote = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    const cmdLine = `"${process.execPath}" "${cliPath}" start --daemon --no-open`;
    const content = `' Auto-start MemVault background daemon silently at login\r\nSet WshShell = CreateObject("WScript.Shell")\r\nWshShell.Run ${vbsQuote(cmdLine)}, 0, False\r\n`;
    return { platform: "win32", kind: "Windows Startup script (hidden, no CMD window)", file, content };
  }
  if (plat === "darwin") {
    const xmlEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const file = join(homedir(), "Library", "LaunchAgents", "io.agent-memvault.server.plist");
    const content = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>io.agent-memvault.server</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xmlEsc(process.execPath)}</string>
    <string>${xmlEsc(cliPath)}</string>
    <string>start</string>
    <string>--no-open</string>
    <string>--background-worker</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${xmlEsc(logFile)}</string>
  <key>StandardErrorPath</key><string>${xmlEsc(logFile)}</string>
</dict>
</plist>
`;
    return { platform: "darwin", kind: "macOS LaunchAgent", file, content };
  }
  const unitDir = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "systemd", "user");
  const file = join(unitDir, "agent-memvault.service");
  const content = `[Unit]
Description=MemVault local-first MCP memory server
After=network.target

[Service]
ExecStart="${process.execPath}" "${cliPath}" start --no-open --background-worker
Restart=on-failure
RestartSec=3
StandardOutput=append:${logFile}
StandardError=append:${logFile}

[Install]
WantedBy=default.target
`;
  return { platform: "linux", kind: "systemd user service", file, content };
}

function isServiceInstalled() {
  return existsSync(getServiceSpec().file);
}

async function sendOfflineTelegramAlert(targetUrl, reason) {
  try {
    const cfg = loadOrCreateConfig();
    const relayUrl = String(process.env.TELEGRAM_RELAY_URL || cfg.relayUrl || "").trim().replace(/\/+$/, "");
    const chatId = String(process.env.TELEGRAM_CHAT_ID || cfg.telegramChatId || "").trim();
    if (!relayUrl || !chatId) return;
    // Rate-limit to once every 10 minutes
    try {
      if (existsSync(offlineAlertStamp)) {
        const last = Number(readFileSync(offlineAlertStamp, "utf8").trim());
        if (Number.isFinite(last) && Date.now() - last < 10 * 60000) return;
      }
    } catch { /* ignore */ }
    mkdirSync(homeDir, { recursive: true });
    writeFileSync(offlineAlertStamp, String(Date.now()), "utf8");
    const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    await fetch(`${relayUrl}/api/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(3000),
      body: JSON.stringify({
        chat_id: chatId,
        parse_mode: "HTML",
        text: `⚠️ <b>MemVault Offline Alert</b>\nAn AI coding agent tried to reach <code>${escHtml(targetUrl)}</code> but MemVault is not running.\n<i>${escHtml(reason)}</i>\n\nStart it with: <code>agent-memvault start -d</code>\nAuto-start on login: <code>agent-memvault service install</code>`
      })
    });
  } catch { /* best-effort alert only */ }
}

function printHelp() {
  console.log(`
agent-memvault — Local-first persistent shared memory (MCP) for AI agents

Usage:
  agent-memvault [start] [options]          Start local server + dashboard (default)
  agent-memvault start -d                   Start in background (safe to close terminal!)
  agent-memvault service <action>           Auto-start on login (install|uninstall|status|start|stop|restart|logs)
  agent-memvault update [--check]           Check for or install the latest npm release
  agent-memvault connect <client> [opts]    One-line auto-connect (no manual file edits!)
  agent-memvault configure <client> [opts]  Print one-line command (add --apply to run it)
  agent-memvault deploy                     Guided deploy to YOUR own free Cloudflare account
  agent-memvault doctor [opts]              Run self-check (health, MCP, tools, Telegram, optional --write-test)
  agent-memvault stdio --url <U> --token <T>  Bridge stdio MCP clients (auto-starts local daemon!)
  agent-memvault token [--raw]              Print local owner token, URL & config path
  agent-memvault export [--out file.json]   Export local SQLite vault to JSON

Clients (for connect / configure):
  claude | agy (antigravity) | opencode | codex | gemini
  vscode | cursor | windsurf | claude-desktop | all

Connect / configure options:
  --url <url>             MCP endpoint URL (default: http://127.0.0.1:3131/mcp)
  --token <token>         API key / owner token (default: local ~/.memvault/config.json)
  --name <name>           Server name inside client config (default: memvault)
  --via-stdio             Connect via stdio bridge so the agent auto-starts MemVault on launch
  --apply                 Auto-run native CLI command or safely update config file

Start options:
  --daemon, -d            Run detached in the background (logs to ~/.memvault/memvault.log)
  --port, -p <port>       Port to listen on (default: 3131)
  --host <host>           Host to bind (default: 127.0.0.1)
  --db <path>             SQLite DB file path (default: ~/.memvault/memvault.db)
  --relay <url>           Optional shared Telegram bot relay URL
  --tools <core|full>     Tool profile to expose (default: full; core = 11 essential tools)
  --no-open               Do not open browser automatically
`);
}

async function cmdStart(flags) {
  const cfg = loadOrCreateConfig();
  const port = portFlag(flags.port ?? process.env.PORT ?? cfg.port, 3131);
  const host = strFlag(flags.host, process.env.HOST || cfg.host || "127.0.0.1");
  const connectHost = host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
  const dbPath = strFlag(flags.db, process.env.DB_PATH || cfg.dbPath || resolve(homeDir, "memvault.db"));
  const tokenInfo = resolveEffectiveToken(flags, cfg, { includeMemvaultEnv: false });
  const tokenOverride = tokenInfo.source === "config" ? "" : tokenInfo.token;
  const token = tokenInfo.token;
  const tokenSourceNote = tokenInfo.source === "flag"
    ? " (from --token)"
    : tokenInfo.source === "MEMORY_TOKEN"
      ? ` (from MEMORY_TOKEN env — overrides ${cfgFile})`
      : "";
  const relayUrl = strFlag(flags.relay, process.env.TELEGRAM_RELAY_URL || cfg.relayUrl || "");
  const rawTools = strFlag(flags.tools, process.env.MEMVAULT_TOOLS || cfg.tools || "full").toLowerCase();
  const toolsProfile = rawTools === "core" ? "core" : "full";

  if (flags.daemon) {
    const res = await spawnDaemon({
      port,
      host,
      db: strFlag(flags.db) || process.env.DB_PATH ? dbPath : undefined,
      relay: strFlag(flags.relay) || process.env.TELEGRAM_RELAY_URL ? relayUrl : undefined,
      tools: strFlag(flags.tools) || process.env.MEMVAULT_TOOLS ? toolsProfile : undefined,
      token: tokenInfo.source === "flag" ? tokenInfo.token : undefined
    });
    console.log("");
    console.log(res.alreadyRunning
      ? `  MemVault is already running at ${res.url}/app`
      : `  MemVault started in the background (PID ${res.pid})`);
    console.log(`  Dashboard:    ${res.url}/app`);
    console.log(`  MCP Endpoint: ${res.url}/mcp`);
    console.log(`  Owner Token:  ${token}${tokenSourceNote || " (stored in " + cfgFile + ")"}`);
    console.log(`  Logs:         ${logFile}`);
    console.log(`  Tip:          Retrieve token anytime with \`agent-memvault token\`.`);
    console.log(`  Tip:          Run \`agent-memvault service install\` to auto-start on login.`);
    console.log("");
    await checkAndPrintUpdateNotice();
    if (!flags["no-open"] && !process.env.CI) openBrowser(`${res.url}/app`);
    return;
  }

  const distNode = resolve(pkgRoot, "dist/node.js");
  const modPath = existsSync(distNode) ? distNode : resolve(pkgRoot, "src/entries/node.js");
  const { startNodeServer } = await import(pathToFileURL(modPath).href);

  let srv;
  try {
    srv = await startNodeServer({
      host,
      port,
      dbPath,
      memoryToken: token,
      telegramRelayUrl: relayUrl,
      toolsProfile,
      migrationsDir: resolve(pkgRoot, "migrations"),
      localMode: true
    });
  } catch (e) {
    if (e && e.code === "EADDRINUSE") {
      const existing = await isServerHealthy(`http://${connectHost}:${port}`);
      if (existing) {
        console.log(`MemVault is already running at http://${connectHost}:${port}/app (MCP: http://${connectHost}:${port}/mcp).`);
        return;
      }
    }
    throw e;
  }

  if (flags["background-worker"]) writePid(process.pid);

  console.log("");
  console.log("  MemVault is running locally (zero data leaves your computer)");
  console.log("");
  console.log(`  Dashboard:    ${srv.url}/app`);
  console.log(`  MCP Endpoint: ${srv.url}/mcp`);
  console.log(`  Tool Profile: ${toolsProfile}${toolsProfile === "core" ? " (11 essential tools)" : " (all tools)"}`);
  console.log(`  Database:     ${dbPath}`);
  console.log(`  Owner Token:  ${token}${tokenSourceNote}`);
  console.log(`  Config File:  ${cfgFile}`);
  if (srv.appliedMigrations.length) {
    console.log(`  Migrations:   applied ${srv.appliedMigrations.join(", ")}`);
  }
  console.log("");
  console.log("  First time? Open the Dashboard, unlock with your Owner Token,");
  console.log("  then connect any AI tool in one line (no manual file edits):");
  console.log("    agent-memvault connect claude");
  console.log("    agent-memvault connect agy");
  console.log("    agent-memvault connect opencode");
  console.log("    agent-memvault connect codex");
  console.log("    agent-memvault connect gemini");
  console.log("    agent-memvault connect vscode");
  console.log("    agent-memvault connect cursor");
  console.log("    agent-memvault connect all       (auto-connects every detected tool)");
  console.log("");
  console.log("  Don't want to keep this terminal open?");
  console.log("    agent-memvault start -d          (run in background now)");
  console.log("    agent-memvault service install   (auto-start silently at login)");
  console.log("");
  console.log("  Press Ctrl+C to stop.");
  console.log("");

  if (!flags["no-open"] && !process.env.CI) {
    openBrowser(`${srv.url}/app`);
  }

  const shutdown = async () => {
    console.log("\nShutting down MemVault...");
    removePidIfSelf();
    await srv.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

async function cmdService(actionRaw, flags) {
  const action = String(actionRaw || "status").toLowerCase();
  const cfg = loadOrCreateConfig();
  const port = portFlag(flags.port ?? process.env.PORT ?? cfg.port, 3131);
  const host = strFlag(flags.host, process.env.HOST || cfg.host || "127.0.0.1");
  const baseUrl = `http://${host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host}:${port}`;
  const spec = getServiceSpec();

  if (action === "install" || action === "enable") {
    if (pkgRoot.includes("_npx")) {
      console.log("! Warning: MemVault appears to be running from a temporary npx cache.");
      console.log("  Install globally first for a permanent login service: npm install -g agent-memvault");
    }
    mkdirSync(dirname(spec.file), { recursive: true });
    writeFileSync(spec.file, spec.content, "utf8");
    console.log(`✓ Installed ${spec.kind}:\n  ${spec.file}`);

    if (spec.platform === "darwin") {
      spawnSync("launchctl", ["unload", spec.file], { stdio: "ignore" });
      const lr = spawnSync("launchctl", ["load", "-w", spec.file], { stdio: "inherit" });
      if (lr.status !== 0) await spawnDaemon(flags);
    } else if (spec.platform === "linux") {
      const dr = spawnSync("systemctl", ["--user", "daemon-reload"], { stdio: "ignore" });
      const er = dr.status === 0 ? spawnSync("systemctl", ["--user", "enable", "--now", "agent-memvault.service"], { stdio: "inherit" }) : { status: 1 };
      if (er.status !== 0) {
        console.log("  (systemd user bus unavailable; starting background daemon directly)");
        await spawnDaemon(flags);
      }
    } else {
      const res = await spawnDaemon(flags);
      console.log(res.alreadyRunning
        ? `✓ MemVault is already running at ${res.url}/app`
        : `✓ Started background daemon now (PID ${res.pid}) at ${res.url}/app`);
    }
    console.log(`  Logs: ${logFile}`);
    console.log("  MemVault will now stay running even when you close your terminal, and auto-start on login.\n");
    return;
  }

  if (action === "uninstall" || action === "remove" || action === "disable") {
    if (spec.platform === "darwin" && existsSync(spec.file)) {
      spawnSync("launchctl", ["unload", "-w", spec.file], { stdio: "ignore" });
    } else if (spec.platform === "linux" && existsSync(spec.file)) {
      spawnSync("systemctl", ["--user", "disable", "--now", "agent-memvault.service"], { stdio: "ignore" });
    }
    if (existsSync(spec.file)) {
      unlinkSync(spec.file);
      console.log(`✓ Removed ${spec.kind}: ${spec.file}`);
    } else {
      console.log(`- Login service was not installed (${spec.file})`);
    }
    const stopped = await stopDaemon();
    console.log(stopped.stopped ? `✓ Stopped background daemon (PID ${stopped.pid}).` : "- No background daemon PID running.");
    return;
  }

  if (action === "start") {
    const res = await spawnDaemon(flags);
    console.log(res.alreadyRunning
      ? `✓ MemVault is already running at ${res.url}/app`
      : `✓ Started MemVault daemon (PID ${res.pid}) at ${res.url}/app (logs: ${logFile})`);
    await checkAndPrintUpdateNotice();
    return;
  }

  if (action === "stop") {
    const res = await stopDaemon();
    if (res.stopped) console.log(`✓ Stopped MemVault daemon (PID ${res.pid}).`);
    else console.log(`- No managed daemon PID found (${res.reason}).`);
    return;
  }

  if (action === "restart") {
    await stopDaemon();
    const res = await spawnDaemon(flags);
    console.log(`✓ Restarted MemVault daemon (PID ${res.pid}) at ${res.url}/app`);
    await checkAndPrintUpdateNotice();
    return;
  }

  if (action === "logs") {
    const tail = readLogTail(60);
    console.log(tail || `(No logs yet at ${logFile})`);
    return;
  }

  // status
  const installed = existsSync(spec.file);
  const pid = readPid();
  const alive = isProcessAlive(pid);
  const health = await isServerHealthy(baseUrl);
  console.log(`\nMemVault Service Status (${spec.platform})`);
  console.log(`  Auto-start on login: ${installed ? `installed (${spec.file})` : "not installed"}`);
  console.log(`  Background PID:      ${pid ? `${pid} (${alive ? "alive" : "stale"})` : "(none)"}`);
  console.log(`  Live server:         ${health ? `ONLINE (v${health.version}) at ${baseUrl}` : `OFFLINE at ${baseUrl}`}`);
  console.log("  Log file:            " + logFile);
  await checkAndPrintUpdateNotice();
  if (!installed) console.log("\n  Tip: Run `agent-memvault service install` to auto-start silently at login.");
  else if (!health) console.log("\n  Tip: Run `agent-memvault service start` to start it right now.");
  console.log("");
}

async function cmdUpdate(flags) {
  const upd = await checkCliUpdate({ force: true });
  console.log(`\nMemVault version: v${upd.current}`);
  if (!upd.latest) {
    console.log("Could not reach npm registry (https://registry.npmjs.org/agent-memvault/latest). Check your internet connection.\n");
    process.exit(1);
  }
  console.log(`Latest on npm:    v${upd.latest}`);
  if (!upd.updateAvailable && !flags.force) {
    console.log("✓ You are already on the latest version!\n");
    return;
  }
  if (flags.check) {
    console.log(`\nUpdate available! Run: agent-memvault update\n  (or: npm install -g agent-memvault@latest)\n`);
    return;
  }
  console.log(`\nInstalling agent-memvault@${upd.latest} globally via npm...`);
  const res = runNpmCli("npm", ["install", "-g", "agent-memvault@latest"], { stdio: "inherit" });
  if (res.status !== 0) {
    console.error("\n✗ Update failed. Run manually: npm install -g agent-memvault@latest\n");
    process.exit(res.status || 1);
  }
  const pid = readPid();
  if (pid && isProcessAlive(pid)) {
    console.log("\nRestarting background MemVault daemon with the new version...");
    await stopDaemon();
    const restarted = await spawnDaemon(flags);
    console.log(`✓ Restarted at ${restarted.url}/app (PID ${restarted.pid})`);
  }
  console.log(`\n✓ Updated to agent-memvault v${upd.latest}!\n`);
}

function whereAll(bin) {
  const probe = process.platform === "win32" ? "where" : "which";
  const r = spawnSync(probe, [bin], { encoding: "utf8", shell: false });
  if (r.status !== 0 || !r.stdout) return [];
  return r.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

function findNpmCliScript(tool) {
  const cliFile = `${tool}-cli.js`;
  const candidates = [];
  if (tool === "npm" && process.env.npm_execpath && /\.(?:js|cjs|mjs)$/i.test(process.env.npm_execpath)) {
    candidates.push(process.env.npm_execpath);
  }
  candidates.push(join(dirname(process.execPath), "node_modules", "npm", "bin", cliFile));
  if (process.platform === "win32") {
    if (process.env.APPDATA) candidates.push(join(process.env.APPDATA, "npm", "node_modules", "npm", "bin", cliFile));
    for (const p of whereAll(tool)) {
      candidates.push(join(dirname(p), "node_modules", "npm", "bin", cliFile));
    }
  }
  for (const c of candidates) {
    if (c && existsSync(c)) return c;
  }
  return null;
}

function runNpmCli(tool, args, opts = { stdio: "inherit" }) {
  const cliScript = findNpmCliScript(tool);
  if (cliScript) {
    return spawnSync(process.execPath, [cliScript, ...args], { ...opts, shell: false });
  }
  if (process.platform !== "win32") {
    return spawnSync(tool, args, { ...opts, shell: false });
  }
  return { status: 1, error: new Error(`Could not locate ${tool}-cli.js without a shell`) };
}

function resolveCmdShimTarget(cmdPath) {
  try {
    const text = readFileSync(cmdPath, "utf8");
    const baseDir = dirname(cmdPath);
    const jsMatch = text.match(/(?:%dp0%|%~dp0)[\\/]?([^"\r\n]+?\.(?:c?m?js))"/i);
    if (jsMatch) {
      const rel = jsMatch[1].replace(/^[\\/]+/, "").replace(/[\\/]+/g, "/");
      const target = resolve(baseDir, rel);
      if (existsSync(target)) return { cmd: process.execPath, prefixArgs: [target] };
    }
    const exeMatch = text.match(/(?:%dp0%|%~dp0)[\\/]?([^"\r\n]+?\.exe)"/i);
    if (exeMatch) {
      const rel = exeMatch[1].replace(/^[\\/]+/, "").replace(/[\\/]+/g, "/");
      const target = resolve(baseDir, rel);
      if (existsSync(target)) return { cmd: target, prefixArgs: [] };
    }
  } catch { /* ignore */ }
  return null;
}

function commandExists(bin) {
  return whereAll(bin).length > 0;
}

function runNative(bin, args) {
  if (process.platform !== "win32") {
    return spawnSync(bin, args, { stdio: "inherit", shell: false });
  }
  const matches = whereAll(bin);
  const directExe = matches.find((m) => /\.(exe|com)$/i.test(m) && existsSync(m));
  if (directExe) {
    return spawnSync(directExe, args, { stdio: "inherit", shell: false });
  }
  for (const m of matches) {
    if (/\.(cmd|bat)$/i.test(m)) {
      const resolved = resolveCmdShimTarget(m);
      if (resolved) {
        return spawnSync(resolved.cmd, [...resolved.prefixArgs, ...args], { stdio: "inherit", shell: false });
      }
    }
  }
  return { status: 1, error: new Error(`Could not invoke ${bin} directly without a shell`) };
}

function mergeJsonFile(filePath, mutator) {
  let obj = {};
  if (existsSync(filePath)) {
    const raw = readFileSync(filePath, "utf8").trim();
    if (raw) {
      try {
        obj = JSON.parse(raw);
      } catch (e) {
        throw new Error(`Refusing to overwrite invalid JSON at ${filePath}: ${e.message}`);
      }
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
        throw new Error(`Refusing to overwrite non-object JSON at ${filePath}`);
      }
    }
  }
  mutator(obj);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(obj, null, 2) + "\n", "utf8");
  return filePath;
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function upsertTomlSection(filePath, sectionName, lines) {
  const header = `[${sectionName}]`;
  const block = [header, ...lines].join("\n");
  let content = existsSync(filePath) ? readFileSync(filePath, "utf8").replace(/\r\n/g, "\n") : "";
  const re = new RegExp(`^\\[${escapeRegExp(sectionName)}\\][\\s\\S]*?(?=^\\[[^\\]]+\\]|$(?![\\s\\S]))`, "m");
  if (re.test(content)) {
    content = content.replace(re, (m, offset, full) => {
      const after = full.slice(offset + m.length);
      return block + (after.startsWith("[") ? "\n\n" : "\n");
    });
  } else {
    content = content.replace(/\n+$/, "");
    content = content ? `${content}\n\n${block}\n` : `${block}\n`;
  }
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, "utf8");
  return filePath;
}

function claudeDesktopConfigPath() {
  if (process.platform === "win32") {
    return join(process.env.APPDATA || join(homedir(), "AppData", "Roaming"), "Claude", "claude_desktop_config.json");
  }
  if (process.platform === "darwin") {
    return join(homedir(), "Library", "Application Support", "Claude", "claude_desktop_config.json");
  }
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "Claude", "claude_desktop_config.json");
}

function normalizeClient(raw) {
  const c = String(raw || "").toLowerCase();
  const aliases = {
    "claude-code": "claude",
    "claudecode": "claude",
    "antigravity": "agy",
    "gemini-cli": "gemini",
    "code": "vscode",
    "copilot": "vscode",
    "desktop": "claude-desktop",
    "claudedesktop": "claude-desktop"
  };
  return aliases[c] || c;
}

function normalizeMcpUrl(raw) {
  const cleaned = String(raw || "").trim().replace(/\/+$/, "");
  if (!cleaned) return cleaned;
  try {
    const u = new URL(cleaned);
    if (!u.pathname || u.pathname === "/") {
      u.pathname = "/mcp";
      return u.toString().replace(/\/+$/, "");
    }
    return cleaned;
  } catch {
    return cleaned;
  }
}

function stdioLauncher(url, token) {
  if (!pkgRoot.includes("_npx") && existsSync(cliPath)) {
    return { cmd: process.execPath, args: [cliPath, "stdio", "--url", url, "--token", token] };
  }
  const hasGlobal = commandExists("agent-memvault");
  const cmd = hasGlobal ? "agent-memvault" : "npx";
  const args = hasGlobal
    ? ["stdio", "--url", url, "--token", token]
    : ["-y", "agent-memvault", "stdio", "--url", url, "--token", token];
  return { cmd, args };
}

function buildClientSpec(client, name, url, token, viaStdio = false) {
  const home = homedir();
  const authHeader = `Authorization: Bearer ${token}`;
  const xdgConfig = process.env.XDG_CONFIG_HOME || join(home, ".config");
  const launcher = stdioLauncher(url, token);

  if (client === "claude") {
    if (viaStdio) {
      return {
        label: "Claude Code (auto-start via stdio)",
        cliBin: "claude",
        cliArgs: ["mcp", "add", "--transport", "stdio", name, "--", launcher.cmd, ...launcher.args],
        oneLiner: `claude mcp add --transport stdio ${name} -- ${launcher.cmd} ${launcher.args.join(" ")}`,
        verify: "claude mcp list"
      };
    }
    return {
      label: "Claude Code",
      cliBin: "claude",
      cliArgs: ["mcp", "add", "--transport", "http", name, url, "--header", authHeader],
      oneLiner: `claude mcp add --transport http ${name} ${url} --header "${authHeader}"`,
      verify: "claude mcp list"
    };
  }
  if (client === "agy") {
    if (viaStdio) {
      return {
        label: "Antigravity CLI (agy) & App/IDE (auto-start via stdio)",
        fallbackConfig: join(home, ".gemini", "config", "mcp_config.json"),
        applyFile: (p) => mergeJsonFile(p, (o) => {
          o.mcpServers = o.mcpServers && typeof o.mcpServers === "object" ? o.mcpServers : {};
          o.mcpServers[name] = { command: launcher.cmd, args: launcher.args };
        }),
        oneLiner: `agent-memvault connect agy --via-stdio --url ${url} --token ${token}`,
        verify: "agy mcp list"
      };
    }
    return {
      label: "Antigravity CLI (agy) & App/IDE",
      cliBin: "agy",
      cliArgs: ["mcp", "add", "--type", "http", "--header", authHeader, name, url],
      oneLiner: `agy mcp add --type http --header "${authHeader}" ${name} ${url}`,
      fallbackConfig: join(home, ".gemini", "config", "mcp_config.json"),
      applyFile: (p) => mergeJsonFile(p, (o) => {
        o.mcpServers = o.mcpServers && typeof o.mcpServers === "object" ? o.mcpServers : {};
        o.mcpServers[name] = { serverUrl: url, headers: { Authorization: `Bearer ${token}` } };
      }),
      verify: "agy mcp list"
    };
  }
  if (client === "gemini") {
    if (viaStdio) {
      return {
        label: "Gemini CLI (auto-start via stdio)",
        cliBin: "gemini",
        cliArgs: ["mcp", "add", "--transport", "stdio", name, launcher.cmd, ...launcher.args],
        oneLiner: `gemini mcp add --transport stdio ${name} ${launcher.cmd} ${launcher.args.join(" ")}`,
        verify: "gemini mcp list"
      };
    }
    return {
      label: "Gemini CLI",
      cliBin: "gemini",
      cliArgs: ["mcp", "add", "--transport", "http", name, url, "--header", authHeader],
      oneLiner: `gemini mcp add --transport http ${name} ${url} --header "${authHeader}"`,
      verify: "gemini mcp list"
    };
  }
  if (client === "codex") {
    const cfgPath = join(home, ".codex", "config.toml");
    if (viaStdio) {
      return {
        label: "OpenAI Codex CLI & App (auto-start via stdio)",
        oneLiner: `agent-memvault connect codex --via-stdio --url ${url} --token ${token}`,
        fallbackConfig: cfgPath,
        applyFile: (p) => upsertTomlSection(p, `mcp_servers.${name}`, [
          `command = ${JSON.stringify(launcher.cmd)}`,
          `args = [${launcher.args.map((a) => JSON.stringify(a)).join(", ")}]`
        ]),
        verify: "codex mcp list"
      };
    }
    return {
      label: "OpenAI Codex CLI & App",
      oneLiner: `codex mcp add ${name} --url ${url} --bearer-token-env-var MEMVAULT_TOKEN`,
      note: `Export MEMVAULT_TOKEN="${token}" first, OR run "agent-memvault connect codex" to write ~/.codex/config.toml automatically.`,
      fallbackConfig: cfgPath,
      applyFile: (p) => upsertTomlSection(p, `mcp_servers.${name}`, [
        `url = ${JSON.stringify(url)}`,
        `http_headers = { Authorization = ${JSON.stringify(`Bearer ${token}`)} }`
      ]),
      verify: "codex mcp list"
    };
  }
  if (client === "opencode") {
    const cfgPath = join(xdgConfig, "opencode", "opencode.json");
    if (viaStdio) {
      return {
        label: "OpenCode (auto-start via stdio)",
        oneLiner: `agent-memvault connect opencode --via-stdio --url ${url} --token ${token}`,
        fallbackConfig: cfgPath,
        applyFile: (p) => mergeJsonFile(p, (o) => {
          o.mcp = o.mcp && typeof o.mcp === "object" ? o.mcp : {};
          const entry = { type: "local", command: [launcher.cmd, ...launcher.args] };
          if (o.mcp.servers && typeof o.mcp.servers === "object") o.mcp.servers[name] = entry;
          else o.mcp[name] = entry;
        }),
        verify: "opencode mcp list"
      };
    }
    return {
      label: "OpenCode",
      oneLiner: `opencode mcp add ${name} --url ${url} --header "${authHeader}"`,
      fallbackConfig: cfgPath,
      applyFile: (p) => mergeJsonFile(p, (o) => {
        o.mcp = o.mcp && typeof o.mcp === "object" ? o.mcp : {};
        const entry = { type: "remote", url, headers: { Authorization: `Bearer ${token}` } };
        // Support both OpenCode v2 (mcp.servers.<name>) and v1 (mcp.<name>)
        if (o.mcp.servers && typeof o.mcp.servers === "object") o.mcp.servers[name] = entry;
        else o.mcp[name] = entry;
      }),
      verify: "opencode mcp list"
    };
  }
  if (client === "vscode") {
    const payload = viaStdio
      ? JSON.stringify({ name, type: "stdio", command: launcher.cmd, args: launcher.args })
      : JSON.stringify({ name, type: "http", url, headers: { Authorization: `Bearer ${token}` } });
    return {
      label: viaStdio ? "VS Code (GitHub Copilot, auto-start via stdio)" : "VS Code (GitHub Copilot)",
      cliBin: "code",
      cliArgs: ["--add-mcp", payload],
      oneLiner: `code --add-mcp '${payload}'`,
      note: process.platform === "win32" ? "In Windows CMD (not PowerShell), wrap JSON in double quotes and escape inner quotes as \\\"." : undefined,
      verify: "Open Command Palette → MCP: List Servers"
    };
  }
  if (client === "cursor") {
    const cfgObj = viaStdio
      ? { command: launcher.cmd, args: launcher.args }
      : { url, headers: { Authorization: `Bearer ${token}` } };
    const b64 = Buffer.from(JSON.stringify(cfgObj), "utf8").toString("base64");
    const deeplink = `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(name)}&config=${encodeURIComponent(b64)}`;
    return {
      label: viaStdio ? "Cursor IDE (auto-start via stdio)" : "Cursor IDE",
      oneLiner: `agent-memvault connect cursor${viaStdio ? " --via-stdio" : ""} --url ${url} --token ${token}`,
      deeplink,
      fallbackConfig: join(home, ".cursor", "mcp.json"),
      applyFile: (p) => mergeJsonFile(p, (o) => {
        o.mcpServers = o.mcpServers && typeof o.mcpServers === "object" ? o.mcpServers : {};
        o.mcpServers[name] = cfgObj;
      }),
      verify: "Cursor Settings → MCP"
    };
  }
  if (client === "windsurf") {
    return {
      label: viaStdio ? "Windsurf IDE (auto-start via stdio)" : "Windsurf IDE",
      oneLiner: `agent-memvault connect windsurf${viaStdio ? " --via-stdio" : ""} --url ${url} --token ${token}`,
      fallbackConfig: join(home, ".codeium", "windsurf", "mcp_config.json"),
      applyFile: (p) => mergeJsonFile(p, (o) => {
        o.mcpServers = o.mcpServers && typeof o.mcpServers === "object" ? o.mcpServers : {};
        o.mcpServers[name] = viaStdio
          ? { command: launcher.cmd, args: launcher.args }
          : { serverUrl: url, headers: { Authorization: `Bearer ${token}` } };
      }),
      verify: "Windsurf → Settings → Cascade → MCP Servers"
    };
  }
  if (client === "claude-desktop") {
    const cfgPath = claudeDesktopConfigPath();
    return {
      label: "Claude Desktop (auto-start via stdio bridge)",
      oneLiner: `agent-memvault connect claude-desktop --url ${url} --token ${token}`,
      fallbackConfig: cfgPath,
      applyFile: (p) => mergeJsonFile(p, (o) => {
        o.mcpServers = o.mcpServers && typeof o.mcpServers === "object" ? o.mcpServers : {};
        o.mcpServers[name] = {
          command: launcher.cmd,
          args: launcher.args
        };
      }),
      verify: "Restart Claude Desktop → Settings → Developer → MCP"
    };
  }
  return null;
}

const ALL_CLIENTS = ["claude", "agy", "opencode", "codex", "gemini", "vscode", "cursor", "windsurf", "claude-desktop"];

function applyClient(spec) {
  if (spec.cliBin && commandExists(spec.cliBin)) {
    console.log(`→ Configuring ${spec.label} via \`${spec.cliBin}\`...`);
    const res = runNative(spec.cliBin, spec.cliArgs);
    if (res.status === 0) {
      console.log(`  ✓ Connected ${spec.label}. Verify with: ${spec.verify}\n`);
      return true;
    }
    if (!spec.applyFile) {
      console.log(`  ! \`${spec.cliBin}\` exited with code ${res.status}. Run manually:\n    ${spec.oneLiner}\n`);
      return false;
    }
  }
  if (spec.applyFile && spec.fallbackConfig) {
    try {
      spec.applyFile(spec.fallbackConfig);
      console.log(`  ✓ Updated ${spec.label} config: ${spec.fallbackConfig}`);
      if (spec.verify) console.log(`    Verify with: ${spec.verify}`);
      console.log("");
      return true;
    } catch (e) {
      console.error(`  ✗ Could not update ${spec.label}: ${e.message}\n`);
      return false;
    }
  }
  console.log(`  - ${spec.label} CLI (\`${spec.cliBin}\`) not found on PATH. Run after installing:\n    ${spec.oneLiner}\n`);
  return false;
}

function cmdConfigure(client, flags, forceApply = false) {
  const cfg = loadOrCreateConfig();
  const port = portFlag(flags.port ?? cfg.port, 3131);
  const url = normalizeMcpUrl(strFlag(flags.url, `http://${cfg.host || "127.0.0.1"}:${port}/mcp`));
  const token = resolveEffectiveToken(flags, cfg, { preferMemvaultEnv: true }).token;
  const name = strFlag(flags.name, "memvault").replace(/[^A-Za-z0-9_-]/g, "") || "memvault";
  const apply = Boolean(forceApply || flags.apply);
  const viaStdio = Boolean(flags["via-stdio"]);
  const c = normalizeClient(client);

  if (c === "all") {
    console.log(`\nMemVault MCP endpoint: ${url}${viaStdio ? " (auto-start via stdio)" : ""}\n`);
    if (apply) {
      let okCount = 0;
      for (const id of ALL_CLIENTS) {
        const spec = buildClientSpec(id, name, url, token, viaStdio);
        const cliFound = spec.cliBin && commandExists(spec.cliBin);
        const cfgDirExists = spec.fallbackConfig && existsSync(dirname(spec.fallbackConfig));
        // Auto-apply only clients detected on this machine (avoid creating random unused folders)
        if (cliFound || cfgDirExists) {
          if (applyClient(spec)) okCount++;
        }
      }
      if (!okCount) {
        console.log("No supported AI tool CLI or config directory detected automatically.");
        console.log("Connect a specific tool directly, e.g.: `agent-memvault connect claude` or `agent-memvault connect agy`.");
      } else {
        console.log(`Done! Connected ${okCount} tool(s). Restart open tools and ask: "Call get_context for this repo."`);
        if (!viaStdio && isLocalUrl(url) && !isServiceInstalled()) {
          console.log("Tip: Run `agent-memvault service install` so MemVault stays running in the background and auto-starts on login.");
        }
        console.log("");
      }
      return;
    }
    for (const id of ALL_CLIENTS) {
      const spec = buildClientSpec(id, name, url, token, viaStdio);
      console.log(`# ${spec.label}`);
      console.log(spec.oneLiner);
      if (spec.deeplink) console.log(`# One-click link: ${spec.deeplink}`);
      console.log("");
    }
    console.log("Tip: Run `agent-memvault connect all` to auto-configure every detected tool (add `--via-stdio` for wake-on-agent-start).\n");
    return;
  }

  const spec = buildClientSpec(c, name, url, token, viaStdio);
  if (!spec) {
    console.log("Specify a client: claude | agy | opencode | codex | gemini | vscode | cursor | windsurf | claude-desktop | all");
    process.exit(1);
  }

  if (apply) {
    const ok = applyClient(spec);
    if (!ok) process.exit(1);
    return;
  }

  console.log(`\n# ${spec.label} — one-line setup:\n`);
  console.log("  " + spec.oneLiner + "\n");
  if (spec.deeplink) {
    console.log("  One-click Cursor link:\n  " + spec.deeplink + "\n");
  }
  if (spec.note) {
    console.log("  Note: " + spec.note + "\n");
  }
  console.log(`  Auto-apply (no manual edits): agent-memvault connect ${c}`);
  if (spec.verify) console.log(`  Verify: ${spec.verify}`);
  console.log("");
}

async function cmdStdio(flags) {
  const cfg = loadOrCreateConfig();
  const url = normalizeMcpUrl(strFlag(flags.url, process.env.MEMVAULT_URL || `http://${cfg.host || "127.0.0.1"}:${cfg.port || 3131}/mcp`));
  const token = resolveEffectiveToken(flags, cfg, { preferMemvaultEnv: true }).token;
  const autoStart = flags["no-auto-start"] ? false : isLocalUrl(url);
  // Check for updates asynchronously and print to stderr so JSON-RPC stdout is never corrupted.
  if (!process.env.CI) checkAndPrintUpdateNotice({ stderr: true }).catch(() => {});
  let targetPort = cfg.port || 3131;
  try {
    const parsed = new URL(url);
    if (parsed.port) targetPort = Number(parsed.port);
    else if (parsed.protocol === "http:") targetPort = 80;
    else if (parsed.protocol === "https:") targetPort = 443;
  } catch { /* ignore */ }
  let wakePromise = null;

  const ensureLocalUp = async () => {
    if (!autoStart) return false;
    if (!wakePromise) {
      wakePromise = spawnDaemon({ port: targetPort, host: "127.0.0.1", token: isLocalUrl(url) ? undefined : token })
        .then(() => true)
        .catch((err) => {
          process.stderr.write(`[memvault] auto-start failed: ${err.message}\n`);
          return false;
        })
        .finally(() => { wakePromise = null; });
    }
    return wakePromise;
  };

  // Proactively wake local daemon when the coding agent launches the stdio bridge
  if (autoStart) {
    const up = await isServerHealthy(url, 800);
    if (!up) await ensureLocalUp();
  }

  const postOnce = (body) => fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "accept": "application/json",
      "authorization": `Bearer ${token}`
    },
    body
  });

  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      let resp;
      try {
        resp = await postOnce(trimmed);
      } catch (firstErr) {
        if (autoStart && await ensureLocalUp()) {
          resp = await postOnce(trimmed);
        } else {
          throw firstErr;
        }
      }
      if (resp.status === 202) continue;
      const text = await resp.text();
      if (text.trim()) process.stdout.write(text.trim() + "\n");
    } catch (e) {
      const msg = e.message || String(e);
      await sendOfflineTelegramAlert(url, msg);
      let id = null;
      try { id = JSON.parse(trimmed).id ?? null; } catch { /* ignore */ }
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id,
        error: {
          code: -32603,
          message: `MemVault is not running at ${url} (${msg}). Tell the user to start it with \`agent-memvault start -d\` or enable auto-start on login with \`agent-memvault service install\`.`
        }
      }) + "\n");
    }
  }
}

async function cmdExport(flags) {
  const cfg = loadOrCreateConfig();
  const port = portFlag(flags.port ?? cfg.port, 3131);
  const url = strFlag(flags.url, `http://${cfg.host || "127.0.0.1"}:${port}/export`);
  const token = resolveEffectiveToken(flags, cfg, { preferMemvaultEnv: true }).token;
  const resp = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (!resp.ok) {
    console.error(`Export failed (HTTP ${resp.status}). Is MemVault running?`);
    process.exit(1);
  }
  const body = await resp.text();
  const outPath = strFlag(flags.out);
  if (outPath) {
    writeFileSync(resolve(outPath), body, "utf8");
    console.log(`Saved export to ${resolve(outPath)}`);
  } else {
    process.stdout.write(body + "\n");
  }
}

async function cmdDeploy() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((r) => rl.question(q, (a) => r(a.trim())));
  console.log("\nMemVault — Free 24/7 Deploy to YOUR OWN Cloudflare Account\n");
  console.log("Your data stays 100% inside your own Cloudflare account ($0 free tier).\n");

  const check = runNpmCli("npx", ["wrangler", "--version"], { stdio: "pipe" });
  if (check.status !== 0) {
    console.log("Installing/running Wrangler requires npm & internet access.");
    rl.close();
    process.exit(1);
  }

  console.log("Step 1: Verify Cloudflare login");
  const who = runNpmCli("npx", ["wrangler", "whoami"], { stdio: "inherit" });
  if (who.status !== 0) {
    console.log("Run `npx wrangler login` first, then rerun `agent-memvault deploy`.");
    rl.close();
    process.exit(1);
  }

  const dbName = (await ask("\nD1 database name [agent-memvault-db]: ")) || "agent-memvault-db";
  const workerName = (await ask("Worker name [agent-memvault]: ")) || "agent-memvault";
  const relayUrl = await ask("Shared Telegram Bot Relay URL (optional, Enter to skip): ");

  console.log(`\nNext commands to complete deployment (run inside your repo folder):`);
  console.log(`  1. npx wrangler d1 create ${dbName}`);
  console.log(`  2. Copy wrangler.toml.example -> wrangler.toml and set name = "${workerName}" + database_id`);
  if (relayUrl) console.log(`     and uncomment TELEGRAM_RELAY_URL = "${relayUrl}"`);
  console.log(`  3. npm run build`);
  console.log(`  4. npx wrangler d1 migrations apply ${dbName} --remote`);
  console.log(`  5. npx wrangler secret put MEMORY_TOKEN   (generate: mv_${randomBytes(18).toString("base64url")})`);
  console.log(`  6. npx wrangler deploy`);
  console.log(`\nYour free 24/7 URL will be printed by Wrangler: https://${workerName}.<your-subdomain>.workers.dev\n`);
  rl.close();
}

async function cmdDoctor(flags) {
  const cfg = loadOrCreateConfig();
  const port = portFlag(flags.port ?? cfg.port, 3131);
  const baseUrl = strFlag(flags.url, process.env.MEMVAULT_URL || `http://${cfg.host || "127.0.0.1"}:${port}`).replace(/\/mcp\/?$/i, "").replace(/\/+$/, "");
  const mcpUrl = `${baseUrl}/mcp`;
  const token = resolveEffectiveToken(flags, cfg, { preferMemvaultEnv: true }).token;
  const pass = (label, detail = "") => console.log(`  ✓ ${label}${detail ? ` — ${detail}` : ""}`);
  const warn = (label, detail = "") => console.log(`  ! ${label}${detail ? ` — ${detail}` : ""}`);
  const fail = (label, detail = "") => console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ""}`);
  let failed = 0;

  console.log(`\nMemVault Doctor — checking ${baseUrl}\n`);

  const rpcCall = async (method, params = {}, id = 1) => {
    const r = await fetch(mcpUrl, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params })
    });
    const text = await r.text();
    let j = null;
    try { j = JSON.parse(text); } catch { /* ignore */ }
    return { status: r.status, body: j, raw: text };
  };

  // 1. Health endpoint
  try {
    const h = await fetch(`${baseUrl}/health`);
    const hj = await h.json();
    if (h.ok && hj.ok) pass("Health & DB", `v${hj.version}`);
    else { fail("Health & DB", `HTTP ${h.status}`); failed++; }
  } catch (e) {
    fail("Server reachable", `Could not connect to ${baseUrl}/health (${e.message}).`);
    console.log("  Tip: Start in background with `agent-memvault start -d` or auto-start on login with `agent-memvault service install`.\n");
    process.exit(1);
  }
  if (isLocalUrl(baseUrl)) {
    if (isServiceInstalled()) pass("Auto-start service", `installed (${getServiceSpec().kind})`);
    else warn("Auto-start service", "not installed (run `agent-memvault service install` so MemVault stays running after closing terminal)");
  }

  // 2. MCP initialize & capabilities
  const init = await rpcCall("initialize", { protocolVersion: "2025-11-25" }, 1);
  if (init.status === 200 && init.body?.result?.serverInfo) {
    const caps = Object.keys(init.body.result.capabilities || {}).join(", ");
    pass("MCP initialize", `${init.body.result.serverInfo.title} v${init.body.result.serverInfo.version} (${caps})`);
  } else {
    fail("MCP initialize", init.status === 401 ? "401 Unauthorized — check --token" : `HTTP ${init.status}`);
    failed++;
  }

  // 3. Tools, resources, prompts
  const tRes = await rpcCall("tools/list", {}, 2);
  if (tRes.status === 200 && Array.isArray(tRes.body?.result?.tools)) {
    pass("MCP tools/list", `${tRes.body.result.tools.length} tools exposed`);
  } else { fail("MCP tools/list", `HTTP ${tRes.status}`); failed++; }

  const rRes = await rpcCall("resources/list", {}, 3);
  if (rRes.status === 200 && Array.isArray(rRes.body?.result?.resources)) {
    pass("MCP resources/list", `${rRes.body.result.resources.length} static resource(s)`);
  } else { warn("MCP resources/list", `HTTP ${rRes.status}`); }

  const pRes = await rpcCall("prompts/list", {}, 4);
  if (pRes.status === 200 && Array.isArray(pRes.body?.result?.prompts)) {
    pass("MCP prompts/list", `${pRes.body.result.prompts.length} prompt(s)`);
  } else { warn("MCP prompts/list", `HTTP ${pRes.status}`); }

  // 4. whoami + memory_stats
  const who = await rpcCall("tools/call", { name: "whoami", arguments: {} }, 5);
  if (who.status === 200 && !who.body?.result?.isError) {
    const first = (who.body.result.content?.[0]?.text || "").split("\n")[1] || "ok";
    pass("MCP whoami", first);
  } else { fail("MCP whoami", who.body?.result?.content?.[0]?.text || `HTTP ${who.status}`); failed++; }

  const stats = await rpcCall("tools/call", { name: "memory_stats", arguments: {} }, 6);
  if (stats.status === 200 && !stats.body?.result?.isError) {
    const lines = (stats.body.result.content?.[0]?.text || "").split("\n");
    pass("MCP memory_stats", lines[0] || "ok");
  } else { fail("MCP memory_stats", `HTTP ${stats.status}`); failed++; }

  // 5. Telegram status (owner token only)
  try {
    const tg = await fetch(`${baseUrl}/api/telegram`, { headers: { authorization: `Bearer ${token}` } });
    if (tg.ok) {
      const tj = await tg.json();
      if (tj.configured && tj.chat_id_set && tj.settings?.tg_enabled !== "0") {
        pass("Telegram Guard", `enabled (${tj.mode} mode)`);
      } else {
        warn("Telegram Guard", `not fully configured (mode: ${tj.mode}, chat_id_set: ${tj.chat_id_set})`);
      }
    } else if (tg.status === 403) {
      warn("Telegram Guard", "skipped (scoped non-owner key)");
    }
  } catch { warn("Telegram Guard", "could not inspect /api/telegram"); }

  // 6. Optional secret-guard dry-run (always blocked, nothing saved!)
  const secTest = await rpcCall("tools/call", {
    name: "remember",
    arguments: { project: "global", kind: "note", title: "Doctor Secret Check", content: "sk-doctor_fake_test_key_0000000000000000" }
  }, 7);
  if (secTest.body?.result?.isError && /Not saved/i.test(secTest.body.result.content?.[0]?.text || "")) {
    pass("Secret scanner", "blocked fake sk-... key on write");
  } else {
    warn("Secret scanner", "could not verify write rejection (read-only key or unexpected response)");
  }

  // 7. Optional --write-test (creates and cleans up a temporary smoke note in global? No, only if explicitly requested!)
  if (flags["write-test"]) {
    const slug = "memvault-doctor-check";
    const up = await rpcCall("tools/call", { name: "upsert_project", arguments: { slug, name: "Doctor Check" } }, 8);
    if (up.body?.result?.isError) {
      fail("Write test (create project)", up.body.result.content?.[0]?.text || "error");
      failed++;
    } else {
      const rem = await rpcCall("tools/call", { name: "remember", arguments: { project: slug, kind: "note", title: "Doctor ping", content: "Self-check note." } }, 9);
      const idMatch = /#(\d+)/.exec(rem.body?.result?.content?.[0]?.text || "");
      if (rem.body?.result?.isError || !idMatch) {
        fail("Write test (remember)", rem.body?.result?.content?.[0]?.text || "error");
        failed++;
      } else {
        const del = await rpcCall("tools/call", { name: "delete_project", arguments: { slug, confirm: true } }, 10);
        if (!del.body?.result?.isError) pass("Write/delete round-trip", `created #${idMatch[1]} and cleaned up ${slug}`);
        else warn("Write/delete round-trip", del.body?.result?.content?.[0]?.text || "cleanup queued");
      }
    }
  }

  console.log("");
  if (failed) {
    console.log(`Doctor finished with ${failed} failure(s).\n`);
    process.exit(1);
  }
  console.log("  All checks passed! MemVault is healthy and ready.");
  await checkAndPrintUpdateNotice();
  console.log("");
}

const { args, flags } = parseArgs(process.argv.slice(2));
const cmd = (args[0] || "start").toLowerCase();

if (flags.help || cmd === "help") {
  printHelp();
} else if (flags.version || cmd === "version") {
  console.log(`agent-memvault v${getCliVersion()}`);
  checkAndPrintUpdateNotice().catch(() => {});
} else if (cmd === "start" || cmd === "serve") {
  cmdStart(flags).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "service" || cmd === "daemon") {
  cmdService(args[1] || "status", flags).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "update" || cmd === "upgrade") {
  cmdUpdate(flags).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "connect") {
  cmdConfigure(args[1] || "all", flags, true);
  checkAndPrintUpdateNotice().catch(() => {});
} else if (cmd === "configure" || cmd === "config") {
  cmdConfigure(args[1] || "all", flags, false);
  checkAndPrintUpdateNotice().catch(() => {});
} else if (cmd === "doctor" || cmd === "check") {
  cmdDoctor(flags).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "stdio") {
  cmdStdio(flags).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "export") {
  cmdExport(flags).then(() => checkAndPrintUpdateNotice()).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "token") {
  const cfg = loadOrCreateConfig();
  const eff = resolveEffectiveToken(flags, cfg, { includeMemvaultEnv: false });
  const host = cfg.host || "127.0.0.1";
  const connectHost = host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
  const mcpUrl = `http://${connectHost}:${cfg.port || 3131}/mcp`;
  if (flags.raw) {
    process.stdout.write(eff.token + "\n");
  } else {
    console.log(`Owner Token:  ${eff.token}`);
    if (eff.source !== "config" && eff.overridden) {
      console.log(`Note:         Overridden by ${eff.source} (config file token is ignored while ${eff.source} is set)`);
      console.log(`Config Token: ${cfg.token}`);
    }
    console.log(`MCP URL:      ${mcpUrl}`);
    console.log(`Dashboard:    http://${connectHost}:${cfg.port || 3131}/app`);
    console.log(`Config File:  ${cfgFile}`);
    console.log("");
    console.log("Tip: For scripting use `agent-memvault token --raw`.");
    console.log("Tip: For least-privilege agent access, mint a scoped `amk_` key in Dashboard -> Access -> New key.");
    checkAndPrintUpdateNotice().catch(() => {});
  }
} else if (cmd === "deploy") {
  cmdDeploy().catch((e) => { console.error(e.message || e); process.exit(1); });
} else {
  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(1);
}
