# MemVault User & Deployment Guide

This companion guide walks you through **everything from your first local setup to scoped keys, Telegram approvals, Docker, and free 24/7 Cloudflare Workers deployment**.

> Looking for the quick overview and exact one-line integration commands? See the main [README](../README.md). To have a coding agent perform setup, use the [copy-paste setup prompt](SETUP_PROMPT.md).

---

## Table of Contents

1. [Understanding the Problem: Session Amnesia](#1-understanding-the-problem-session-amnesia)
2. [How MemVault Works (Architecture)](#2-how-memvault-works-architecture)
3. [First-Time Local Setup (Step by Step)](#3-first-time-local-setup-step-by-step)
4. [Memory Lifecycle, Kinds & Context Packs](#4-memory-lifecycle-kinds--context-packs)
5. [Scoped Keys, RBAC & Safety Guards](#5-scoped-keys-rbac--safety-guards)
6. [Telegram Approvals (Shared Relay vs Private Bot)](#6-telegram-approvals-shared-relay-vs-private-bot)
7. [Connecting Cloud Web Apps (OAuth 2.1)](#7-connecting-cloud-web-apps-oauth-21)
8. [Deploying Free to Cloudflare Workers](#8-deploying-free-to-cloudflare-workers)
9. [Running with Docker](#9-running-with-docker)
10. [Backups, Export & Restore](#10-backups-export--restore)
11. [Recommended Daily Workflow](#11-recommended-daily-workflow)

---

## 1. Understanding the Problem: Session Amnesia

Every time you start a new chat or switch between AI coding tools, the model starts with a blank slate:

| Pain point | What happens today | How MemVault fixes it |
| --- | --- | --- |
| **New session amnesia** | Decisions, constraints, and gotchas vanish when you open a fresh chat. | `get_context` injects a compact briefing of your rules, goals, decisions, gotchas, and last session. |
| **Tool switching silos** | Claude Code, Cursor, Codex, Antigravity CLI, and OpenCode cannot see each other's context. | Every tool connects to one MCP endpoint and shares the same project slugs and handoffs. |
| **Token bloat** | Pasting giant transcripts or docs wastes context window and degrades accuracy. | Token-budgeted packs (`minimal` 1,000 → `full` 5,000 tokens) list overflow notes by title only. |
| **Stale / messy notes** | Markdown files accumulate contradictions and outdated TODOs. | Version snapshots, `supersede_memory`, `merge_memories`, expiry dates, and 90-day stale flags keep notes sharp. |
| **Accidental leaks** | Pasting configs into notes risks committing secrets or PII. | 11 secret regex blockers reject keys outright; PII detection routes sensitive notes to Review. |

---

## 2. How MemVault Works (Architecture)

```text
  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
  │   Local CLIs     │  │   IDEs / Apps    │  │  Cloud Web Apps  │
  │ Claude Code, agy │  │ VS Code, Cursor  │  │ Claude.ai,       │
  │ OpenCode, Codex, │  │ Windsurf, Claude │  │ ChatGPT, Lovable │
  │ Gemini CLI       │  │ Desktop (stdio)  │  │ (OAuth 2.1+PKCE) │
  └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘
           │  Bearer token / amk_ key                  │ HTTPS + OAuth
           └──────────────────┬────────────────────────┘
                              ▼
             ┌──────────────────────────────────┐
             │      MemVault MCP Server         │
             │  Streamable HTTP (stateless)     │
             │  40 tools · RBAC · Secret Guard  │
             │  Embedded Dashboard (/app)       │
             └───────┬──────────────────┬───────┘
                     ▼                  ▼
        ┌─────────────────────┐  ┌─────────────────────────┐
        │  Storage (Your Own) │  │  Telegram Guard (Opt.)  │
        │ • Local node:sqlite │  │ • Shared Relay Bot      │
        │   ~/.memvault/      │  │   (ephemeral 15m KV)    │
        │ • Or Cloudflare D1  │  │ • Or Private @BotFather │
        │   (+ AI/Vec/R2)     │  │   (long poll / webhook) │
        └─────────────────────┘  └─────────────────────────┘
```

- **Protocol support:** Legacy MCP (`2024-11-05`, `2025-03-26`, `2025-06-18`, `2025-11-25`) and the stateless `2026-07-28` revision.
- **Zero central database:** Everything stays on your machine (`~/.memvault/memvault.db`) or in your own free Cloudflare account.
- **Built-in SQLite:** Uses Node.js 22.5+ built-in `node:sqlite` — no `node-gyp`, C++ compiler, or native binary downloads.

---

## 3. First-Time Local Setup (Step by Step)

### Prerequisites
- **Node.js `>= 22.5.0`** (check with `node -v`)
- At least one supported AI coding tool

### Step 1 — Install and start MemVault
```bash
npm install -g agent-memvault
agent-memvault
```
On first run, MemVault:
1. Creates `~/.memvault/config.json` (mode `0600`) with a randomly generated **Owner Token** (`mv_...`).
2. Creates `~/.memvault/memvault.db` and applies SQLite migrations automatically.
3. Starts the dashboard, MCP endpoint, and local Telegram poller on `http://127.0.0.1:3131`.
4. Opens `http://127.0.0.1:3131/app` in your browser (disable with `--no-open`).

> Forgot your Owner Token later? Run `agent-memvault token`.

The `YOUR_TOKEN` placeholder in connection examples means:
- **Local install:** The random Owner Token printed when MemVault starts, also available with `agent-memvault token`.
- **Cloudflare Workers or Docker:** A secret you generate and provide as `MEMORY_TOKEN` (at least 16 characters). For Cloudflare, `agent-memvault deploy` prints a randomly generated candidate and `npx wrangler secret put MEMORY_TOKEN` prompts for the value.
- **A scoped agent key:** Create one in the dashboard under **Access → New key**. Copy the `amk_` value when it is shown; it cannot be displayed again later.

The local Owner Token is not available from a website or account page: it is stored in `~/.memvault/config.json`. Do not commit or share it. For local client setup, `agent-memvault connect all` uses the local token without requiring you to copy it.

### Step 2 — Unlock the dashboard
Paste your Owner Token into the **Unlock workspace** prompt. It stays in that browser tab's `sessionStorage` only.

### Step 3 — (Recommended) Create scoped `amk_` keys
Instead of handing your Owner Token to every agent:
1. Open **Access → New key**.
2. Name the key after the tool (e.g. `claude-code-local` or `cursor-propose`).
3. Choose:
   - **Global access:** `none`, `read`, `propose`, or `write`
   - **Project grants:** per-project overrides (or wildcard `*`)
   - **Default context pack:** `minimal`, `default`, `coding`, `planning`, or `full`
   - **Can create projects:** allow or deny `upsert_project`
4. Copy the generated `amk_...` token (shown once).

### Step 4 — Connect your tools in one line
Open a **second terminal** while MemVault runs:
```bash
# Auto-detect and connect every installed tool safely:
agent-memvault connect all

# Or pass a scoped key / remote URL:
agent-memvault connect claude --url http://127.0.0.1:3131/mcp --token amk_YOUR_KEY
```
`connect` either calls the tool's native CLI (`claude`, `agy`, `gemini`, `code`) or safely merges MemVault into its config file without overwriting existing MCP servers.

### Step 5 — Verify your connection
Restart any open IDE/CLI tool and ask:
> *"Call `whoami` and `get_context` for this project."*

---

## 4. Memory Lifecycle, Kinds & Context Packs

### Project scopes
- **`global`** — Rules and preferences that apply across all your projects (e.g., coding style, test conventions). Non-owner writes to `global` are routed to the **Review** queue by default.
- **`<project-slug>`** — Usually your repo or folder name (lowercased, slugified). Aliases are supported via `upsert_project` so renamed folders still match.

### The 11 memory kinds
| Kind | What belongs here |
| --- | --- |
| `decision` | Architectural or library choices **and why** |
| `constraint` | Hard requirements (budgets, versions, SLAs) |
| `avoid` | Anti-patterns, dead ends, things not to repeat |
| `gotcha` | Non-obvious bugs, platform quirks, CLI ordering traps |
| `lesson` | Reusable insights discovered during debugging |
| `goal` | High-level project objectives |
| `todo` | Follow-up tasks (use `expires_in_days` for short-lived ones) |
| `preference` | Your personal coding/communication preferences |
| `profile` | Stable background facts (usually `global`) |
| `fact` | Verified stable facts about a system or environment |
| `note` | General durable context |

### Context packs (`get_context`)
| Pack | Default Budget | Global Max | Sessions | Best For |
| --- | --- | --- | --- | --- |
| `minimal` | 1,000 tokens | 3 | 1 | Fast checks, small tasks, tight context windows |
| `default` | 2,500 tokens | 8 | 2 | Everyday development |
| `coding` | 3,500 tokens | 6 | 1 | Implementation sessions (prioritizes constraints, decisions, gotchas, todos) |
| `planning` | 3,500 tokens | 8 | 4 | Architecture & roadmap reviews (more session history) |
| `full` | 5,000 tokens | 25 | 4 | Deep onboarding or major refactors |

You can also override `budget_tokens` (`500`–`8000`) or pass `include_global: false` on any `get_context` call.

---

## 5. Scoped Keys, RBAC & Safety Guards

### Access levels
| Level | Capabilities |
| --- | --- |
| `none` | Project is invisible to this key |
| `read` | Can read notes/sessions; **write tools are hidden** from the MCP tool list |
| `propose` | Can call `remember` and `save_session`, but items wait in **Review** until approved |
| `write` | Direct writes, edits, merges, links, and soft-archiving (global/PII writes still gated for non-owners) |
| `owner` | Full control including `approve_proposal`, `reject_proposal`, `import_memory`, key management, and permanent deletes |

### Built-in secret blocker
MemVault scans titles, contents, tags, and session fields before saving. It rejects:
- Private keys (`-----BEGIN ... PRIVATE KEY-----`)
- OpenAI/API keys (`sk-...`), MemVault tokens (`amk_`, `amo_`, `amr_`, `amc_`)
- GitHub tokens (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`)
- AWS access keys (`AKIA...`), Google API keys (`AIza...`), Slack tokens (`xox...`)
- JWTs (`eyJ...`), Telegram bot tokens, Bearer tokens, and `api_key/secret/token/password = ...` assignments

### PII review queue
When enabled (default on), non-owner writes containing email addresses, phone numbers, SSN-like numbers, or Luhn-valid card numbers are held as `pending` in **Review** instead of going live immediately.

### History, optimistic locking & redaction
- Every edit automatically saves a snapshot in version history (`memory_history`).
- Pass `expected_version` to `update_memory` to prevent two agents from silently overwriting each other.
- `redact_memory` scrubs specified terms (or the entire note) and optionally purges all prior snapshots.

---

## 6. Telegram Approvals (Shared Relay vs Private Bot)

Approve or reject pending memories, permanent deletes, permission escalations, and OAuth sign-ins right from your phone.

### Option A — Shared Bot Relay (Fastest, zero bot setup)
1. Open [@TheMemVault_bot](https://t.me/TheMemVault_bot) in Telegram and send `/id`.
2. Copy your numeric Chat ID.
3. In the MemVault dashboard, open **Access → Telegram bot approvals**.
4. Enter:
   - **Owner Telegram chat ID:** `<your numeric ID>`
   - **Shared bot relay URL:** `https://memvault-telegram-relay.denver-bim.workers.dev`
5. Click **Save** and **Send test**.

> **Privacy note:** Memory text is forwarded to Telegram in transit and never stored on the relay. Only ephemeral button-decision records live in `RELAY_KV` for up to 15 minutes and are deleted once polled.

### Option B — Your Own Private `@BotFather` Bot (Zero relay)
1. Message `@BotFather` → `/newbot` → copy the bot token.
2. **Localhost:** Paste the bot token directly in **Access → Telegram bot approvals**. MemVault automatically uses long polling (no webhook, tunnel, or domain needed).
3. **Cloudflare Workers:** Run:
   ```bash
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   ```
   Then click **Register webhook** in the dashboard.

### Self-hosting the shared relay
Maintainers can deploy their own relay in 2 minutes — see [telegram-relay/README.md](../telegram-relay/README.md).

---

## 7. Connecting Cloud Web Apps (OAuth 2.1)

**Claude.ai**, **ChatGPT**, and **Lovable** run in the cloud and require a **public HTTPS endpoint** — they cannot reach `http://127.0.0.1:3131`.

1. Deploy MemVault to your own free Cloudflare Workers account (Section 8 below).
2. Add a remote MCP connector with URL: `https://YOUR-WORKER.workers.dev/mcp`.
3. Select **OAuth** authentication. MemVault exposes OAuth 2.1 discovery metadata, PKCE, and Dynamic Client Registration automatically.
4. Approve the app inside your dashboard (or Telegram if Telegram Guard is enabled). No Owner Token pasting required.

---

## 8. Deploying Free to Cloudflare Workers

Cloudflare Workers Free gives you 24/7 uptime, global HTTPS, D1 SQLite with FTS5, and optional AI semantic search + daily backups — all at $0.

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

`MEMORY_TOKEN` is your own random secret, not a token issued by Cloudflare. Keep it private. `agent-memvault deploy` prints a randomly generated candidate, or generate one yourself in a terminal with:
```bash
node -e "console.log('mv_' + require('node:crypto').randomBytes(24).toString('base64url'))"
```
For Workers, run `npx wrangler secret put MEMORY_TOKEN` and enter the value when prompted. For Docker, put it in the ignored `.env` file as `MEMORY_TOKEN=<generated-value>` before running `docker compose up -d`. The deployed Owner Token unlocks the dashboard; for coding agents, create narrower `amk_` keys in **Access → New key** where possible.

Or run the interactive guided helper:
```bash
agent-memvault deploy
```

### Optional Cloudflare bindings (`wrangler.toml.example`)
- **Semantic search:** Uncomment `[ai]` (`@cf/baai/bge-small-en-v1.5`) and `[[vectorize]]` (`--dimensions=384 --metric=cosine`).
- **Automated daily backups:** Uncomment `[[r2_buckets]]` (`BACKUP_BUCKET`) to enable the daily `03:00 UTC` cron backup.
- **Dashboard Access protection:** Set `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, and `ACCESS_ALLOWED_EMAILS` for Cloudflare Access JWT verification.
- **OAuth redirect allowlist:** Set `OAUTH_REDIRECT_ALLOW` (comma-separated) to restrict allowed redirect URIs.

---

## 9. Running with Docker

```bash
# Add MEMORY_TOKEN=<your-random-token> to the ignored .env file, then:
docker compose up -d
```

- Data persists in `/data/memvault.db` via the `memvault_data` volume.
- Health check polls `GET /health` automatically every 30 seconds.
- When placing behind Nginx/Caddy/Traefik on HTTPS, set `PUBLIC_URL=https://memvault.yourdomain.com` so OAuth metadata advertises the correct public origin.

---

## 10. Backups, Export & Restore

```bash
# CLI export (while local server is running)
agent-memvault export --out memvault-backup.json

# Or download straight from the dashboard:
# Overview → Export JSON   (or GET /export with Owner Token)
```

To restore or migrate from localhost to Cloudflare Workers (or vice versa):
- Use the `import_memory` MCP tool (owner-only), passing the exported JSON bundle, **or**
- Open **System → Backups / Import** in the dashboard.

Duplicate active notes (same scope, kind, and title) are skipped safely during import.

---

## 11. Recommended Daily Workflow

1. **Start of session:** Have your agent call `get_context(project="<repo-name>")`.
2. **During work:** Record durable decisions (with *why*), gotchas, constraints, and dead ends using `remember`.
3. **Avoid noise:** Do not store raw logs, copied source files, or anything easily derived from `git log` or reading the code.
4. **Switching tools / wrapping up:** Call `save_session` with a crisp summary, `completed`, `next_steps`, and `open_questions`.
5. **Weekly hygiene:** Glance at **Review** for pending proposals and check **Memories** for stale (>90d) or completed TODOs.
