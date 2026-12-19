#!/usr/bin/env node
// agent-memvault CLI — OmniRoute-style local-first persistent memory for AI agents.
// Commands: start (default) | connect <tool> | configure <tool> | deploy | stdio | export | token | help

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import readline from "node:readline";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, "..");
const homeDir = resolve(homedir(), ".memvault");
const cfgFile = resolve(homeDir, "config.json");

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

function openBrowser(url) {
  const plat = process.platform;
  try {
    if (plat === "win32") spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
    else if (plat === "darwin") spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
    else spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
  } catch { /* headless or no opener available */ }
}

function printHelp() {
  console.log(`
agent-memvault — Local-first persistent shared memory (MCP) for AI agents

Usage:
  agent-memvault [start] [options]          Start local server + dashboard (default)
  agent-memvault connect <client> [opts]    One-line auto-connect (no manual file edits!)
  agent-memvault configure <client> [opts]  Print one-line command (add --apply to run it)
  agent-memvault deploy                     Guided deploy to YOUR own free Cloudflare account
  agent-memvault stdio --url <U> --token <T>  Bridge stdio MCP clients to HTTP endpoint
  agent-memvault token                      Print local owner token & config path
  agent-memvault export [--out file.json]   Export local SQLite vault to JSON

Clients (for connect / configure):
  claude | agy (antigravity) | opencode | codex | gemini
  vscode | cursor | windsurf | claude-desktop | all

Connect / configure options:
  --url <url>             MCP endpoint URL (default: http://127.0.0.1:3131/mcp)
  --token <token>         API key / owner token (default: local ~/.memvault/config.json)
  --name <name>           Server name inside client config (default: memvault)
  --apply                 Auto-run native CLI command or safely update config file

Start options:
  --port, -p <port>       Port to listen on (default: 3131)
  --host <host>           Host to bind (default: 127.0.0.1)
  --db <path>             SQLite DB file path (default: ~/.memvault/memvault.db)
  --relay <url>           Optional shared Telegram bot relay URL
  --no-open               Do not open browser automatically
`);
}

async function cmdStart(flags) {
  const cfg = loadOrCreateConfig();
  const port = Number(flags.port || process.env.PORT || cfg.port || 3131);
  const host = String(flags.host || process.env.HOST || cfg.host || "127.0.0.1");
  const dbPath = String(flags.db || process.env.DB_PATH || cfg.dbPath || resolve(homeDir, "memvault.db"));
  const token = String(flags.token || process.env.MEMORY_TOKEN || cfg.token);
  const relayUrl = String(flags.relay || process.env.TELEGRAM_RELAY_URL || cfg.relayUrl || "");

  const distNode = resolve(pkgRoot, "dist/node.js");
  const modPath = existsSync(distNode) ? distNode : resolve(pkgRoot, "src/entries/node.js");
  const { startNodeServer } = await import(`file://${modPath.replace(/\\/g, "/")}`);

  const srv = await startNodeServer({
    host,
    port,
    dbPath,
    memoryToken: token,
    telegramRelayUrl: relayUrl,
    migrationsDir: resolve(pkgRoot, "migrations"),
    localMode: true
  });

  console.log("");
  console.log("  MemVault is running locally (zero data leaves your computer)");
  console.log("");
  console.log(`  Dashboard:    ${srv.url}/app`);
  console.log(`  MCP Endpoint: ${srv.url}/mcp`);
  console.log(`  Database:     ${dbPath}`);
  console.log(`  Owner Token:  ${token}`);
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
  console.log("  Press Ctrl+C to stop.");
  console.log("");

  if (!flags["no-open"] && !process.env.CI) {
    openBrowser(`${srv.url}/app`);
  }

  const shutdown = async () => {
    console.log("\nShutting down MemVault...");
    await srv.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

function commandExists(bin) {
  const probe = process.platform === "win32" ? "where" : "which";
  const r = spawnSync(probe, [bin], { stdio: "ignore", shell: false });
  return r.status === 0;
}

function runNative(bin, args) {
  // On Windows, npm/CLI shims (*.cmd) need shell execution; quote args with spaces safely.
  if (process.platform === "win32") {
    const quoted = args.map((a) => (/[\s"&|<>^()]/.test(a) ? `"${String(a).replace(/"/g, '\\"')}"` : String(a)));
    return spawnSync(`${bin} ${quoted.join(" ")}`, { stdio: "inherit", shell: true });
  }
  return spawnSync(bin, args, { stdio: "inherit", shell: false });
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
  let content = existsSync(filePath) ? readFileSync(filePath, "utf8") : "";
  const re = new RegExp(`^\\[${escapeRegExp(sectionName)}\\][\\s\\S]*?(?=^\\[[^\\]]+\\]|$(?![\\s\\S]))`, "m");
  if (re.test(content)) {
    content = content.replace(re, block + "\n\n");
  } else {
    if (content.length && !content.endsWith("\n")) content += "\n";
    if (content.length && !content.endsWith("\n\n")) content += "\n";
    content += block + "\n";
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
  return String(raw || "").trim().replace(/\/+$/, "");
}

function buildClientSpec(client, name, url, token) {
  const home = homedir();
  const authHeader = `Authorization: Bearer ${token}`;
  const xdgConfig = process.env.XDG_CONFIG_HOME || join(home, ".config");

  if (client === "claude") {
    return {
      label: "Claude Code",
      cliBin: "claude",
      cliArgs: ["mcp", "add", "--transport", "http", name, url, "--header", authHeader],
      oneLiner: `claude mcp add --transport http ${name} ${url} --header "${authHeader}"`,
      verify: "claude mcp list"
    };
  }
  if (client === "agy") {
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
    const payload = JSON.stringify({ name, type: "http", url, headers: { Authorization: `Bearer ${token}` } });
    return {
      label: "VS Code (GitHub Copilot)",
      cliBin: "code",
      cliArgs: ["--add-mcp", payload],
      oneLiner: `code --add-mcp '${payload}'`,
      verify: "Open Command Palette → MCP: List Servers"
    };
  }
  if (client === "cursor") {
    const cfgObj = { url, headers: { Authorization: `Bearer ${token}` } };
    const b64 = Buffer.from(JSON.stringify(cfgObj), "utf8").toString("base64");
    const deeplink = `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(name)}&config=${encodeURIComponent(b64)}`;
    return {
      label: "Cursor IDE",
      oneLiner: `agent-memvault connect cursor --url ${url} --token ${token}`,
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
      label: "Windsurf IDE",
      oneLiner: `agent-memvault connect windsurf --url ${url} --token ${token}`,
      fallbackConfig: join(home, ".codeium", "windsurf", "mcp_config.json"),
      applyFile: (p) => mergeJsonFile(p, (o) => {
        o.mcpServers = o.mcpServers && typeof o.mcpServers === "object" ? o.mcpServers : {};
        o.mcpServers[name] = { serverUrl: url, headers: { Authorization: `Bearer ${token}` } };
      }),
      verify: "Windsurf → Settings → Cascade → MCP Servers"
    };
  }
  if (client === "claude-desktop") {
    const cfgPath = claudeDesktopConfigPath();
    return {
      label: "Claude Desktop (via stdio bridge)",
      oneLiner: `agent-memvault connect claude-desktop --url ${url} --token ${token}`,
      fallbackConfig: cfgPath,
      applyFile: (p) => mergeJsonFile(p, (o) => {
        o.mcpServers = o.mcpServers && typeof o.mcpServers === "object" ? o.mcpServers : {};
        o.mcpServers[name] = {
          command: "npx",
          args: ["-y", "agent-memvault", "stdio", "--url", url, "--token", token]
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
  const url = normalizeMcpUrl(flags.url || `http://${cfg.host || "127.0.0.1"}:${flags.port || cfg.port || 3131}/mcp`);
  const token = String(flags.token || cfg.token);
  const name = String(flags.name || "memvault").replace(/[^A-Za-z0-9_-]/g, "") || "memvault";
  const apply = Boolean(forceApply || flags.apply);
  const c = normalizeClient(client);

  if (c === "all") {
    console.log(`\nMemVault MCP endpoint: ${url}\n`);
    if (apply) {
      let okCount = 0;
      for (const id of ALL_CLIENTS) {
        const spec = buildClientSpec(id, name, url, token);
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
        console.log(`Done! Connected ${okCount} tool(s). Restart open tools and ask: "Call get_context for this repo."\n`);
      }
      return;
    }
    for (const id of ALL_CLIENTS) {
      const spec = buildClientSpec(id, name, url, token);
      console.log(`# ${spec.label}`);
      console.log(spec.oneLiner);
      if (spec.deeplink) console.log(`# One-click link: ${spec.deeplink}`);
      console.log("");
    }
    console.log("Tip: Run `agent-memvault connect all` to auto-configure every detected tool without editing files.\n");
    return;
  }

  const spec = buildClientSpec(c, name, url, token);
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
  const url = String(flags.url || process.env.MEMVAULT_URL || `http://${cfg.host || "127.0.0.1"}:${cfg.port || 3131}/mcp`);
  const token = String(flags.token || process.env.MEMVAULT_TOKEN || cfg.token);

  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "accept": "application/json",
          "authorization": `Bearer ${token}`
        },
        body: trimmed
      });
      if (resp.status === 202) continue;
      const text = await resp.text();
      if (text.trim()) process.stdout.write(text.trim() + "\n");
    } catch (e) {
      let id = null;
      try { id = JSON.parse(trimmed).id ?? null; } catch { /* ignore */ }
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id,
        error: { code: -32603, message: `MemVault bridge error: ${e.message || e}` }
      }) + "\n");
    }
  }
}

async function cmdExport(flags) {
  const cfg = loadOrCreateConfig();
  const url = String(flags.url || `http://${cfg.host || "127.0.0.1"}:${cfg.port || 3131}/export`);
  const token = String(flags.token || cfg.token);
  const resp = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (!resp.ok) {
    console.error(`Export failed (HTTP ${resp.status}). Is MemVault running?`);
    process.exit(1);
  }
  const body = await resp.text();
  if (flags.out) {
    writeFileSync(resolve(String(flags.out)), body, "utf8");
    console.log(`Saved export to ${resolve(String(flags.out))}`);
  } else {
    process.stdout.write(body + "\n");
  }
}

async function cmdDeploy() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((r) => rl.question(q, (a) => r(a.trim())));
  console.log("\nMemVault — Free 24/7 Deploy to YOUR OWN Cloudflare Account\n");
  console.log("Your data stays 100% inside your own Cloudflare account ($0 free tier).\n");

  const check = spawnSync("npx", ["wrangler", "--version"], { stdio: "pipe", shell: true });
  if (check.status !== 0) {
    console.log("Installing/running Wrangler requires npm & internet access.");
    rl.close();
    process.exit(1);
  }

  console.log("Step 1: Verify Cloudflare login");
  const who = spawnSync("npx", ["wrangler", "whoami"], { stdio: "inherit", shell: true });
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

const { args, flags } = parseArgs(process.argv.slice(2));
const cmd = (args[0] || "start").toLowerCase();

if (flags.help || cmd === "help") {
  printHelp();
} else if (cmd === "start" || cmd === "serve") {
  cmdStart(flags).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "connect") {
  cmdConfigure(args[1] || "all", flags, true);
} else if (cmd === "configure" || cmd === "config") {
  cmdConfigure(args[1] || "all", flags, false);
} else if (cmd === "stdio") {
  cmdStdio(flags).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "export") {
  cmdExport(flags).catch((e) => { console.error(e.message || e); process.exit(1); });
} else if (cmd === "token") {
  const cfg = loadOrCreateConfig();
  console.log(`Token:  ${cfg.token}`);
  console.log(`Config: ${cfgFile}`);
} else if (cmd === "deploy") {
  cmdDeploy().catch((e) => { console.error(e.message || e); process.exit(1); });
} else {
  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(1);
}
