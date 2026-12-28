<div align="center">

<h1>MemVault</h1>
<p><strong>Local-first, zero-cost persistent shared memory over MCP for every AI coding agent.</strong></p>

<p>
  <a href="https://www.npmjs.com/package/agent-memvault"><img src="https://img.shields.io/npm/v/agent-memvault?color=2A9D8F&label=npm" alt="npm version" /></a>
  <a href="https://m8ven.ai/mcp/asjad-raza-0/memvault?s=readme"><img src="https://m8ven.ai/badge/mcp/asjad-raza-0/memvault" alt="M8ven Score" /></a>
  <a href="https://github.com/Asjad-Raza-0/MemVault/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-2A9D8F" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/node-%3E%3D22.5.0-34B888" alt="Node.js >= 22.5.0" />
  <img src="https://img.shields.io/badge/MCP-2024--11--05%20%E2%80%93%202026--07--28-45C0B2" alt="MCP compatible" />
  <img src="https://img.shields.io/badge/cost-%240%20free%20forever-34B888" alt="$0 cost" />
</p>

<p>
  <a href="https://agent-memvault.pages.dev">Website</a> &nbsp;·&nbsp;
  <a href="docs/GUIDE.md">Full Guide</a> &nbsp;·&nbsp;
  <a href="docs/AGENT_GUIDE.md">Agent Rules Template</a> &nbsp;·&nbsp;
  <a href="https://agent-memvault.pages.dev/docs.html">Online Docs</a> &nbsp;·&nbsp;
  <a href="PRIVACY.md">Privacy Policy</a> &nbsp;·&nbsp;
  <a href="https://www.npmjs.com/package/agent-memvault">npm</a> &nbsp;·&nbsp;
  <a href="https://t.me/TheMemVault_bot">Telegram Bot</a> &nbsp;·&nbsp;
  <a href="https://github.com/Asjad-Raza-0/MemVault/issues">Issues</a>
</p>

<br />

<a href="https://agent-memvault.pages.dev/assets/memvault-demo-30s.mp4">
  <img src="docs/assets/connect-demo.gif" alt="MemVault 30-second detailed demo: without MemVault vs auto-connect, with MemVault handoff, and guardrails" width="900" />
</a>
<p><sub><strong>30s 1080p demo (with audio):</strong> click the preview above to watch in Full HD — or <a href="https://agent-memvault.pages.dev/#demo">watch on the website</a> · <a href="docs/assets/memvault-demo-30s.mp4">MP4 in repo</a>.</sub></p>

</div>

---

## Executive Summary

**MemVault** (`agent-memvault`) gives all of your AI coding agents — **Claude Code, Antigravity CLI (`agy`), OpenCode, OpenAI Codex, Gemini CLI, VS Code (GitHub Copilot), Cursor, Windsurf, Claude Desktop, Claude.ai, ChatGPT, and Lovable** — one shared, persistent, security-hardened memory vault over the **Model Context Protocol (MCP)**.

- **Zero central database:** Your memories live on **your own computer** (`~/.memvault/memvault.db` via Node.js 22.5+ built-in `node:sqlite`) or in **your own free Cloudflare account** (D1 SQLite).
- **$0 to run:** Zero native addons, zero Docker requirement for local use, and optional 24/7 hosting on Cloudflare Workers Free.
- **One-line auto-connect:** Connect 9 local CLIs and IDEs automatically with `agent-memvault connect all` — no manual JSON/TOML edits.
- **Safe by default:** Automatic secret blocker (16 patterns), PII review queue, scoped `amk_` API keys with 4-tier RBAC, OAuth 2.1 + PKCE, version history with rollback & redaction, and optional **Telegram Guard** mobile approvals.

---

## The Problem with New Sessions — and How MemVault Solves It

Modern AI coding assistants suffer from **session amnesia**:

| Without MemVault | With MemVault |
| --- | --- |
| **Fresh chat = blank slate.** Every new session forgets yesterday's architectural decisions, constraints, and dead ends. | **Instant briefing.** `get_context` starts every session with a token-budgeted summary of rules, goals, decisions, gotchas, and the last session handoff. |
| **Tool-switching silos.** Context built in Claude Code is invisible to Cursor, Codex, Antigravity CLI, or OpenCode. | **One shared brain.** End work with `save_session` in one tool; pick up immediately in any other connected tool. |
| **Token bloat.** Re-pasting old transcripts and giant docs wastes context window and slows answers. | **Token-budgeted packs.** Choose `minimal` (1,000), `default` (2,500), `coding` (3,500), `planning` (3,500), or `full` (5,000) tokens — overflow notes appear as titles only. |
| **Messy, stale notes.** Scattered markdown files accumulate contradictions, duplicates, and outdated TODOs. | **Structured lifecycle.** 11 typed kinds, `supersede_memory`, `merge_memories`, auto-expiry (`expires_in_days`), version snapshots, and 90-day stale detection. |
| **Accidental secret leaks.** Pasting context into flat files risks committing API keys or personal data. | **Guardrails built in.** Blocks 16 secret patterns outright, flags PII into a Review queue, and supports `redact_memory` across full version history. |

```text
  Claude Code ──┐
  Antigravity ──┤                               ┌── Local node:sqlite (~/.memvault/memvault.db)
  OpenCode ─────┼──► MemVault MCP Server ───────┤
  Codex / CLI ──┤    (40 tools · RBAC · OAuth)  └── Cloudflare D1 (+ Workers AI · Vectorize · R2)
  Cursor / IDE ─┘               │
                                └──► Optional Telegram Guard (Shared Relay or Private @BotFather)
```

---

## Visual Feature Breakdown

### Key Capabilities

| Area | Highlights |
| --- | --- |
| **MCP Toolset (40 Tools)** | Briefing (`get_context`), capture (`remember`, `remember_batch`, `save_session`), search & discovery (`search_memory`, `list_memories`, `list_tags`, `list_sessions`, `get_related`, `check_duplicates`), inspection (`get_memory`, `get_session`, `memory_history`, `whoami`, `memory_stats`, `list_expiring`, `review_stale`), curation (`update_memory`, `revert_memory`, `restore_memory`, `update_session`, `link_memories`, `supersede_memory`, `merge_memories`), safety (`forget_memory`, `bulk_forget`, `redact_memory`, `delete_session`), projects (`upsert_project`, `list_projects`, `rename_project`, `delete_project`), review & approvals (`list_proposals`, `approve_proposal`, `reject_proposal`, `get_approval_status`, `list_approvals`), and portability (`export_memory`, `import_memory`, `export_rules_md`). Use `--tools=core` (or `?tools=core`) for an ultra-lean 11-tool profile. |
| **MCP Resources & Prompts** | Built-in resources (`memvault://rules`, `memvault://agent-guide`, `memvault://project/{slug}/brief`, `memvault://project/{slug}/rules`) and prompts (`start_session`, `wrap_up`). |
| **11 Memory Kinds** | `decision` · `constraint` · `avoid` · `gotcha` · `lesson` · `goal` · `todo` · `preference` · `profile` · `fact` · `note` |
| **5 Knowledge Links** | `relates_to` · `depends_on` · `supersedes` · `blocks` · `derived_from` |
| **Role-Based Access (RBAC)** | Per-key scoped `amk_` tokens across `none` / `read` / `propose` / `write` with global, per-project, and `*` wildcard grants. Read-only keys don't even see write tools in their MCP schema. |
| **Secret & PII Guards** | Blocks private keys, `sk-`, Stripe live keys, `amk_/amo_/amr_/amc_`, GitHub, npm, HuggingFace, SendGrid, AWS `AKIA`, Google `AIza`, Slack `xox`, JWTs, Telegram bot tokens, DB URLs with passwords, Bearer tokens, and credential assignments. Flags emails, phones, SSN-like numbers, and Luhn-valid cards for owner review. |
| **OAuth 2.1 & Protocol** | Speaks legacy MCP (`2024-11-05` .. `2025-11-25`) and stateless `2026-07-28`. Built-in OAuth 2.1 + PKCE + Dynamic Client Registration for Claude.ai, ChatGPT, and Lovable. |
| **Embedded Dashboard** | Full Archive Slate workspace at `/app` with dark & light modes, `Ctrl+K` / `Cmd+K` quick jump, Overview, Memories/Sessions, interactive Knowledge Graph, Review queue, Access & Telegram settings, and System health/backups. |
| **Optional Cloud Superpowers** | On Cloudflare Workers Free: 24/7 global HTTPS, D1 SQLite + FTS5, optional Workers AI (`@cf/baai/bge-small-en-v1.5`) + Vectorize semantic search, and optional R2 daily cron backups (`03:00 UTC`). |

### Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Overview &amp; One-Line Connect (Dark)</strong><br /><br />
      <img src="docs/assets/dashboard-overview.png" alt="MemVault dashboard overview in dark mode" />
    </td>
    <td width="50%" align="center">
      <strong>Overview &amp; Projects (Light)</strong><br /><br />
      <img src="docs/assets/dashboard-overview-light.png" alt="MemVault dashboard overview in light mode" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Memories &amp; Session Handoffs</strong><br /><br />
      <img src="docs/assets/dashboard-memories.png" alt="MemVault memories table showing pinned, pending, and typed notes" />
    </td>
    <td width="50%" align="center">
      <strong>Interactive Knowledge Graph</strong><br /><br />
      <img src="docs/assets/dashboard-graph.png" alt="MemVault interactive force-directed knowledge graph" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Proposal &amp; PII Review Queue</strong><br /><br />
      <img src="docs/assets/dashboard-review.png" alt="MemVault review queue for approving or rejecting agent proposals" />
    </td>
    <td width="50%" align="center">
      <strong>Scoped Keys, Policies &amp; Telegram Guard</strong><br /><br />
      <img src="docs/assets/dashboard-access.png" alt="MemVault access control, security policies, and Telegram bot approval settings" />
    </td>
  </tr>
</table>

<details>
<summary><strong>Additional Visual Slots &amp; Video Walkthrough (Placeholders)</strong></summary>

- **Full Narrated Video Walkthrough (MP4):**
  `<!-- PLACEHOLDER: Upload a 60–90s MP4 screen recording via GitHub's README editor drag-and-drop so it renders as an inline <video> player, or paste a YouTube/Loom link here. -->`
  *Recommended chapters: 0:00 Local install · 0:20 `agent-memvault connect all` · 0:40 Calling `whoami` & `get_context` · 0:55 Switching from Claude Code to Cursor/Antigravity.*
- **Telegram Mobile Approval Screenshot:**
  `<!-- PLACEHOLDER: docs/assets/telegram-approval.png — Screenshot showing an Approve / Deny button notification inside Telegram. -->`
- **Multi-Client Live Demo Screenshot:**
  `<!-- PLACEHOLDER: docs/assets/live-handoff.png — Side-by-side capture of Claude Code saving a session and Cursor/agy loading it. -->`

</details>

---

## Quickstart (60 Seconds)

**Requirement:** Node.js `>= 22.5.0` (uses built-in `node:sqlite` — no compiler or native builds).

### 1. Install and start MemVault
```bash
npm install -g agent-memvault
agent-memvault
```
This creates `~/.memvault/config.json` (random Owner Token, mode `0600`) and `~/.memvault/memvault.db`, then opens the dashboard at **`http://127.0.0.1:3131/app`**.

**Don't want to keep a terminal window open?**
```bash
agent-memvault start -d          # run detached in the background now
agent-memvault service install   # auto-start silently on login (Windows/macOS/Linux)
```
Or pass `--via-stdio` when connecting any tool (e.g., `agent-memvault connect all --via-stdio`) so the coding agent itself wakes MemVault automatically on launch with zero background service!

> Lost your Owner Token? Run `agent-memvault token`.

### 2. Unlock the dashboard & (optionally) create scoped keys
Sign in with the Owner Token printed in your terminal. For least-privilege access, open **Access → New key** to mint a separate `amk_` key per AI tool (or use your local Owner Token directly to get started fast).

### 3. Connect all detected AI tools in one line
Open a **second terminal** while MemVault is running:
```bash
agent-memvault connect all
```
No manual JSON or TOML file editing — MemVault runs each tool's native CLI or safely merges into its config without overwriting existing MCP servers.

### 4. Verify your connection
Restart any open AI tool and ask:
> *"Call `whoami` and `get_context` for this project."*

---

## Where to Get `YOUR_TOKEN`

Every native CLI command and remote connection uses one of three auth modes:

| Setup | Token Prefix | How to get or generate it |
| --- | --- | --- |
| **Localhost Owner Token** | `mv_...` | Auto-generated on first run and stored in `~/.memvault/config.json` (mode `0600`). Run **`agent-memvault token`** (or **`agent-memvault token --raw`** for scripts/agents). |
| **Scoped Agent Key** *(recommended)* | `amk_...` | Open `/app` → **Access → New key**, choose per-project grants (`read`, `propose`, or `write`), and copy immediately (shown once). |
| **Cloudflare Workers / Docker** | `mv_...` (≥ 16 chars) | Generate your own random token with the command below and save it as `MEMORY_TOKEN` (`npx wrangler secret put MEMORY_TOKEN` or Docker env). |
| **Claude.ai / ChatGPT / Lovable** | OAuth 2.1 | No token required — connect via HTTPS and approve sign-in in `/app` or Telegram. |

```bash
# Cross-platform generator for Cloudflare Workers / Docker MEMORY_TOKEN
node -e "console.log('mv_'+require('crypto').randomBytes(24).toString('base64url'))"

# Retrieve your existing local Owner Token (bare value for scripts)
agent-memvault token --raw
```

*(Windows PowerShell: `$tok = agent-memvault token --raw`)*

---

## Coding-Agent Setup Prompts

Paste any of these prompts directly into **Claude Code, Antigravity (`agy`), Codex, OpenCode, Cursor, or Gemini CLI** so the agent sets up MemVault safely for you.

<details open>
<summary><strong>Prompt 1 — Full Local Install &amp; Auto-Connect</strong></summary>

```text
Set up MemVault (agent-memvault) on my machine and connect this coding tool to it.

Steps:
1. Check that Node.js >= 22.5.0 is installed (`node -v`).
2. Install globally if missing: `npm install -g agent-memvault`
3. Start it persistently so it stays running after closing the terminal:
   - Run `agent-memvault service install` (auto-start on login), OR `agent-memvault start -d`.
4. Run `agent-memvault doctor` to verify health, DB, and MCP tools.
5. Read the local Owner Token safely with `agent-memvault token --raw` (do NOT print or commit it anywhere, and do NOT save it in memory).
6. Connect this tool (and any other detected tools if helpful) with `agent-memvault connect all`, or configure this tool specifically using URL `http://127.0.0.1:3131/mcp` and header `Authorization: Bearer <TOKEN>`.
7. Restart/reload MCP if needed, then verify by calling `whoami` and `get_context` for this repo.
8. Summarize what you connected and remind me where to mint scoped `amk_` keys (`http://127.0.0.1:3131/app` -> Access -> New key).
```

</details>

<details>
<summary><strong>Prompt 2 — Connect to an Existing Remote / Cloudflare Server</strong></summary>

```text
Connect this coding tool to my existing MemVault MCP server.

Server URL: https://YOUR-WORKER.workers.dev/mcp
Server name: memvault
Token: Ask me to provide my scoped `amk_` key (from /app -> Access -> New key) or my MEMORY_TOKEN.

Steps:
1. Confirm the server URL ends with `/mcp` and reaches `/health` over HTTPS.
2. Ask me for the token if I have not supplied it yet. Never invent a token.
3. Configure this tool with HTTP transport and header `Authorization: Bearer <TOKEN>` (or run `agent-memvault connect <client> --url <URL> --token <TOKEN>`).
4. Do NOT echo, log, commit, or store the token in memory notes or repository files.
5. Verify by calling `whoami` and `get_context` for this repository. Report any permission limits shown by `whoami`.
```

</details>

<details>
<summary><strong>Prompt 3 — Deploy Free to Your Own Cloudflare Workers Account</strong></summary>

```text
Deploy MemVault to my own free Cloudflare Workers account so I can access it 24/7 and connect Claude.ai / ChatGPT / Lovable via OAuth 2.1.

Steps:
1. Clone or open the MemVault repo (`https://github.com/Asjad-Raza-0/MemVault`) and run `npm install`.
2. Verify Cloudflare authentication with `npx wrangler whoami` (if not logged in, ask me to run `npx wrangler login`).
3. Create a D1 database: `npx wrangler d1 create agent-memvault-db`
4. Copy `wrangler.toml.example` to `wrangler.toml` and insert the returned `database_id` (never commit `wrangler.toml`).
5. Run `npm run build` and apply migrations: `npx wrangler d1 migrations apply agent-memvault-db --remote`
6. Generate a random owner token prefixed with `mv_` (>= 24 bytes) and tell me how to run `npx wrangler secret put MEMORY_TOKEN` without committing or logging it.
7. Run `npx wrangler deploy`, check `/health`, and print the final `https://<worker>.workers.dev/mcp` URL plus OAuth setup notes for web apps.
```

</details>

> Want your agents to follow the `get_context` → `remember` → `save_session` loop automatically? Copy [docs/AGENT_GUIDE.md](docs/AGENT_GUIDE.md) into `AGENTS.md`, `CLAUDE.md`, or `.cursor/rules/memvault.md`.

---

## Tool-by-Tool Integration Quickstarts

In every native command below:
- Replace `YOUR_URL` with `http://127.0.0.1:3131/mcp` (local) or `https://YOUR-WORKER.workers.dev/mcp` (Cloudflare Workers).
- Replace `YOUR_TOKEN` with your Owner Token (`mv_...`) or a scoped `amk_` key (see [Where to Get `YOUR_TOKEN`](#where-to-get-your_token)).
- Run **`agent-memvault configure all`** anytime to print every command **pre-filled with your real local token**.

> **Remote URL or scoped key with auto-connect:**
> ```bash
> agent-memvault connect <client> --url https://YOUR-WORKER.workers.dev/mcp --token amk_YOUR_KEY
> ```

### Claude Code
```bash
# Recommended (auto-connect)
agent-memvault connect claude

# Native CLI
claude mcp add --transport http memvault YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"

# Verify
claude mcp list
```

### Antigravity CLI (`agy`) & App/IDE
```bash
# Recommended (auto-connect; falls back to ~/.gemini/config/mcp_config.json)
agent-memvault connect agy

# Native CLI (important: flags MUST come BEFORE `memvault`)
agy mcp add --type http --header "Authorization: Bearer YOUR_TOKEN" memvault YOUR_URL

# Verify
agy mcp list
```

### OpenCode
```bash
# Recommended (auto-connect; safely merges ~/.config/opencode/opencode.json)
agent-memvault connect opencode

# Native CLI
opencode mcp add memvault --url YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"

# Verify
opencode mcp list
```

### OpenAI Codex CLI & App
```bash
# Recommended (auto-connect; writes ~/.codex/config.toml directly — no env var needed)
agent-memvault connect codex

# Native CLI (export MEMVAULT_TOKEN first)
export MEMVAULT_TOKEN="YOUR_TOKEN"
codex mcp add memvault --url YOUR_URL --bearer-token-env-var MEMVAULT_TOKEN

# Verify
codex mcp list
```
*(Windows PowerShell: `$env:MEMVAULT_TOKEN="YOUR_TOKEN"`)*

### Gemini CLI
```bash
# Recommended (auto-connect)
agent-memvault connect gemini

# Native CLI
gemini mcp add --transport http memvault YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"

# Verify
gemini mcp list
```

### VS Code (GitHub Copilot)
```bash
# Recommended (auto-connect)
agent-memvault connect vscode

# Native CLI (bash/zsh/PowerShell)
code --add-mcp '{"name":"memvault","type":"http","url":"YOUR_URL","headers":{"Authorization":"Bearer YOUR_TOKEN"}}'

# Windows CMD: wrap JSON in double quotes and escape inner quotes as \"
# Verify: Command Palette -> "MCP: List Servers"
```

### Cursor IDE
```bash
# Auto-connect (safely merges ~/.cursor/mcp.json)
agent-memvault connect cursor

# Or print a one-click cursor:// install deeplink
agent-memvault configure cursor

# Verify: Cursor Settings -> MCP
```

### Windsurf IDE
```bash
# Auto-connect (safely merges ~/.codeium/windsurf/mcp_config.json)
agent-memvault connect windsurf

# Verify: Windsurf -> Settings -> Cascade -> MCP Servers
```

### Claude Desktop (stdio bridge)
Claude Desktop uses stdio transport locally, so MemVault provides a built-in `stdio` bridge:
```bash
# Auto-connect (detects Windows, macOS, and Linux config paths automatically)
agent-memvault connect claude-desktop

# Verify: Restart Claude Desktop -> Settings -> Developer -> MCP
```

### Cloud Web Apps: Claude.ai, ChatGPT & Lovable
Cloud web apps require a public **HTTPS** endpoint — they cannot reach `127.0.0.1:3131`.

1. Deploy MemVault to your own free Cloudflare Workers account (see [Cloudflare deployment](#deploy-to-your-own-free-cloudflare-account)).
2. Add a new remote MCP connector using URL: **`https://YOUR-WORKER.workers.dev/mcp`**.
3. Select **OAuth** authentication (MemVault handles **OAuth 2.1 + PKCE + Dynamic Client Registration** automatically).
4. Approve the sign-in request inside your dashboard or Telegram — no token pasting required.

---

## Optional: Telegram Approvals (Telegram Guard)

Open **Access → Telegram bot approvals** inside `/app`:

- **Shared Bot Relay (easiest):**
   - Message `/id` to [@TheMemVault_bot](https://t.me/TheMemVault_bot) in Telegram.
   - Paste your numeric **Chat ID** and relay URL `https://memvault-telegram-relay.denver-bim.workers.dev`.
   - Click **Save** → **Send test**.
   - Bonus commands: `/version` (latest npm release), `/mute` & `/unmute` (toggle release alerts), `/help`.
   *(Memory text is forwarded in transit only and never stored on the relay; ephemeral button decisions expire in 15 minutes.)*
2. **Your Own Private `@BotFather` Bot (zero relay):**
   - Create a bot via `@BotFather` (`/newbot`).
   - **On localhost:** Paste the token into the dashboard — MemVault uses long polling automatically (no webhook or tunnel needed).
   - **On Cloudflare Workers:** Run `npx wrangler secret put TELEGRAM_BOT_TOKEN`, then click **Register webhook**.

Maintainers who want to host their own shared relay: see [telegram-relay/README.md](telegram-relay/README.md).

---

## Deploy to Your Own Free Cloudflare Account

Ideal for 24/7 uptime, **Claude.ai / ChatGPT / Lovable**, and optional semantic search & daily R2 backups:

```bash
cp wrangler.toml.example wrangler.toml
npx wrangler login
npx wrangler d1 create agent-memvault-db
# Paste the returned database_id into wrangler.toml

npm run build
npx wrangler d1 migrations apply agent-memvault-db --remote
npx wrangler secret put MEMORY_TOKEN
npx wrangler deploy
```

Or launch the guided CLI helper:
```bash
agent-memvault deploy
```

*(Optional bindings in `wrangler.toml.example`: `[ai]` + `[[vectorize]]` for semantic search, `[[r2_buckets]]` for daily `03:00 UTC` backups, and Cloudflare Access vars for the dashboard API.)*

---

## Run with Docker

```bash
MEMORY_TOKEN=your-strong-random-token-here docker compose up -d
```

- Persists SQLite data at `/data/memvault.db` in the `memvault_data` volume.
- Built-in health check polls `GET /health`.
- Behind a reverse proxy or HTTPS domain? Set `PUBLIC_URL=https://memvault.yourdomain.com`.

---

## CLI Reference

| Command | Description |
| --- | --- |
| `agent-memvault` *(or `start`)* | Start the local server, dashboard, and Telegram poller (`--daemon`/`-d`, `--port`, `--host`, `--db`, `--relay`, `--tools core|full`, `--no-open`). |
| `agent-memvault service <action>` | Manage background daemon & login auto-start (`install`, `uninstall`, `status`, `start`, `stop`, `restart`, `logs`). |
| `agent-memvault update [--check]` | Check npm for a newer release, install globally, and restart the background daemon automatically. |
| `agent-memvault doctor` | Run a 30-second self-check (health, DB, auto-start service, MCP, tools, resources, prompts, secret scanner, Telegram status; optional `--write-test`). |
| `agent-memvault connect <client>` | Auto-connect `claude`, `agy`, `opencode`, `codex`, `gemini`, `vscode`, `cursor`, `windsurf`, `claude-desktop`, or `all` (add `--via-stdio` for auto-start on agent launch). |
| `agent-memvault configure <client>` | Print the pre-filled native one-line command without modifying anything (add `--apply` to execute, `--via-stdio` for stdio auto-start). |
| `agent-memvault stdio --url U --token T` | Bridge stdio-only MCP clients to an HTTP MemVault endpoint (automatically wakes local daemon unless `--no-auto-start`). |
| `agent-memvault deploy` | Guided deployment walkthrough for your own free Cloudflare account. |
| `agent-memvault export --out file.json` | Export your local SQLite vault to a portable JSON file. |
| `agent-memvault token [--raw]` | Print your local Owner Token (`mv_...`), MCP URL, Dashboard URL, and `~/.memvault/config.json` path (`--raw` prints only the token for scripts/agents). |

---

## Best Practices

1. **Always start and end with the loop:** Call `get_context(project="<repo-name>")` at the start of every session and `save_session` before wrapping up or switching tools.
2. **Store signal, not noise:** Save durable *decisions (and why)*, constraints, gotchas, dead ends, and preferences. Never store raw logs, copied source files, or anything easily derived from the repo.
3. **Never keep secrets in notes:** Reference environment variable names (e.g., `"Stripe key lives in .env as STRIPE_SECRET_KEY"`). MemVault's secret guard blocks raw keys automatically.
4. **Use scoped `amk_` keys instead of your Owner Token:** Assign `read` for exploratory agents, `propose` for new/untrusted agents so writes wait in **Review**, and `write` only where needed.
5. **Keep context lean:** Set a smaller default pack (`minimal` or `coding`) per key and use `expires_in_days` on temporary TODOs so old notes don't crowd new sessions.
6. **Prevent race conditions:** When multiple agents edit the same note, pass `expected_version` to `update_memory`.
7. **Prune & merge periodically:** Check **Review** for flagged items, merge duplicates with `merge_memories`, and resolve stale (>90 day) notes surfaced by `memory_stats`.
8. **Back up regularly:** Local SQLite mode auto-saves daily snapshots to `~/.memvault/backups` (newest 14 kept, trigger/download anytime in **System → Health & backups**). Or run `agent-memvault export --out backup.json`, or enable R2 daily backups on Cloudflare.

---

## Troubleshooting

| Symptom | Cause & Fix |
| --- | --- |
| **`node:sqlite` / version error on startup** | MemVault requires Node.js `>= 22.5.0`. Check `node -v` and upgrade Node. |
| **`agent-memvault` cannot connect / port 3131 in use** | Start with another port: `agent-memvault --port 3132` and pass `--url http://127.0.0.1:3132/mcp` to `connect`. |
| **`agy mcp add` fails with flag/argument error** | Antigravity CLI requires flags **before** the server name: `agy mcp add --type http --header "Authorization: Bearer YOUR_TOKEN" memvault YOUR_URL`. |
| **Codex reports missing bearer token** | `codex mcp add` reads `MEMVAULT_TOKEN` from your shell. Export it first, or run `agent-memvault connect codex` to write `~/.codex/config.toml` directly. |
| **Claude Desktop doesn't show MemVault tools** | Fully quit and restart Claude Desktop after running `agent-memvault connect claude-desktop`. Ensure the local MemVault server is running and `npx` is on your `PATH`. |
| **`401 unauthorized` from MCP client** | Verify your token with `agent-memvault token`, check that the key wasn't revoked in **Access**, and ensure the header format is exactly `Authorization: Bearer <token>`. |
| **Agent says a project is "unknown"** | Check `whoami` and `list_projects`. Scoped keys only see explicitly granted projects; add an alias or grant access in **Access**. |
| **`Not saved: this looks like ...` error** | The secret guard blocked a key/token/password pattern. Replace the literal value with a reference (e.g., `.env` variable name) and retry. |
| **Telegram test message doesn't arrive** | Confirm you sent `/id` to [@TheMemVault_bot](https://t.me/TheMemVault_bot) first (Telegram bots cannot DM users who haven't messaged them) and double-check your numeric Chat ID. |
| **Claude.ai / ChatGPT can't reach `127.0.0.1:3131`** | Cloud web apps need public HTTPS. Deploy to Cloudflare Workers Free (above) and connect via OAuth. |

---

## Contributing

Contributions, bug reports, docs improvements, and new AI-tool connectors are very welcome!

### Local Development
```bash
git clone https://github.com/Asjad-Raza-0/MemVault.git
cd MemVault
npm install
npm run build   # Bundles dist/worker.js, dist/node.js, dist/relay.js via esbuild
npm test        # Runs end-to-end tests against real node:sqlite, OAuth & relay mocks
```

### Repository Layout
```text
bin/agent-memvault.js   CLI entrypoint (start, connect, configure, stdio, export, deploy)
src/entries/            Runtime entrypoints (Node.js/Docker & Cloudflare Worker)
src/mcp/                MCP protocol handler, 40 tools, resources & prompts
src/core/               Auth, RBAC permissions, search, vectors, audit
src/db/                 node:sqlite D1 adapter & migration runner
src/oauth/              OAuth 2.1 + PKCE + Dynamic Client Registration
src/telegram/           Bot notifications, long polling & shared relay client
src/ui/dashboard.js     Embedded Archive Slate web dashboard (/app)
migrations/             SQLite / D1 schema migrations
telegram-relay/         Optional shared Telegram bot relay worker
website/                Cloudflare Pages landing site & docs
test/                   End-to-end tests (node:test)
docs/                   GUIDE.md & README media assets
```

### Pull Request Checklist
- Keep changes focused, minimal, and free of extra runtime dependencies where built-ins suffice.
- Never commit secrets, `wrangler.toml`, `.env`, `.dev.vars`, or `*.db` files.
- Run `npm run build` and `npm test` and confirm all tests pass.
- Update `README.md` or `docs/GUIDE.md` if you change CLI flags, supported clients, or MCP tools.
- Open an issue first for large architectural changes so we can align on design.

---

## License

Released under the [MIT License](LICENSE). See the [Privacy Policy](PRIVACY.md) for data-handling details. Built with care for open-source AI workflows.
