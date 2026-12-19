#!/usr/bin/env node
// agent-memvault CLI — OmniRoute-style local-first persistent memory for AI agents.
// Commands: start (default) | configure <tool> | deploy | stdio | export | token | help

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, dirname } from "node:path";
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
  agent-memvault [start] [options]        Start local server + dashboard (default)
  agent-memvault configure <client>       Print or apply MCP config for a client
  agent-memvault deploy                   Guided deploy to YOUR own free Cloudflare account
  agent-memvault stdio --url <U> --token <T>  Bridge stdio MCP clients to HTTP endpoint
  agent-memvault token                    Print local owner token & config path
  agent-memvault export [--out file.json] Export local SQLite vault to JSON

Clients for configure:
  claude | opencode | cursor | antigravity | codex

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
  console.log("  Connect an AI tool:");
  console.log("    agent-memvault configure claude");
  console.log("    agent-memvault configure opencode");
  console.log("    agent-memvault configure cursor");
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

function cmdConfigure(client, flags) {
  const cfg = loadOrCreateConfig();
  const url = String(flags.url || `http://${cfg.host || "127.0.0.1"}:${flags.port || cfg.port || 3131}/mcp`);
  const token = String(flags.token || cfg.token);
  const c = String(client || "").toLowerCase();

  if (c === "claude" || c === "claude-code") {
    const cmd = `claude mcp add --transport http memvault ${url} --header "Authorization: Bearer ${token}"`;
    console.log("\nRun this command to add MemVault to Claude Code:\n");
    console.log("  " + cmd + "\n");
    if (flags.apply) {
      const res = spawnSync("claude", ["mcp", "add", "--transport", "http", "memvault", url, "--header", `Authorization: Bearer ${token}`], { stdio: "inherit", shell: true });
      process.exit(res.status || 0);
    }
    return;
  }

  if (c === "opencode") {
    console.log("\nAdd this to your opencode.json:\n");
    console.log(JSON.stringify({
      mcp: {
        memvault: {
          type: "remote",
          url,
          headers: { Authorization: `Bearer ${token}` }
        }
      }
    }, null, 2));
    console.log("");
    return;
  }

  if (c === "cursor" || c === "antigravity" || c === "windsurf" || c === "vscode") {
    console.log(`\nAdd this to your ${c} MCP config JSON:\n`);
    console.log(JSON.stringify({
      mcpServers: {
        memvault: {
          serverUrl: url,
          headers: { Authorization: `Bearer ${token}` }
        }
      }
    }, null, 2));
    console.log("");
    return;
  }

  if (c === "codex") {
    console.log("\nAdd this to ~/.codex/config.toml:\n");
    console.log(`[mcp_servers.memvault]`);
    console.log(`url = "${url}"`);
    console.log(`bearer_token = "${token}"\n`);
    return;
  }

  console.log("Specify a client: claude | opencode | cursor | antigravity | codex");
  process.exit(1);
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
} else if (cmd === "configure" || cmd === "config") {
  cmdConfigure(args[1], flags);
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
