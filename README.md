# MemVault (`agent-memvault`)

Local-first, zero-cost persistent shared memory over **Model Context Protocol (MCP)** for AI coding agents (**Claude Code, Antigravity CLI, OpenCode, Codex, Gemini CLI, VS Code, Cursor, Windsurf, Claude Desktop, Claude.ai, ChatGPT, and Lovable**).

- **Website:** [agent-memvault.pages.dev](https://agent-memvault.pages.dev) · **Docs:** [agent-memvault.pages.dev/docs.html](https://agent-memvault.pages.dev/docs.html)
- **Shared Telegram Bot:** [@TheMemVault_bot](https://t.me/TheMemVault_bot) · Relay URL: `https://memvault-telegram-relay.denver-bim.workers.dev`
- **Source:** [github.com/Asjad-Raza-0/MemVault](https://github.com/Asjad-Raza-0/MemVault)
- **npm:** [npmjs.com/package/agent-memvault](https://www.npmjs.com/package/agent-memvault)

- **Zero central database:** Your memories live on **your own computer** (`~/.memvault/memvault.db`) or in **your own free Cloudflare account** (D1 SQLite).
- **$0 to run:** Built on Node.js 22.5+ built-in `node:sqlite` (zero native addons) and optional Cloudflare Workers Free tier.
- **Telegram approvals:** Share one Telegram bot relay by entering only your numeric Chat ID, or plug in your own private `@BotFather` token (uses long polling on localhost — no webhook or domain required).
- **Safe by default:** Automatic secret blocker, PII review queue, scoped `amk_` API keys, OAuth 2.1 + PKCE, and full JSON export/import.

---

## First-Time Setup (Start to Connected in 60 Seconds)

Requires Node.js `>= 22.5.0`.

1. **Install and start MemVault** (creates `~/.memvault/config.json` + `~/.memvault/memvault.db`):
   ```bash
   npm install -g agent-memvault
   agent-memvault
   ```
   Copy the **Owner Token** printed in the terminal (you can always run `agent-memvault token` later).
2. **Unlock your dashboard** at `http://127.0.0.1:3131/app` using your Owner Token.
   *(Optional: open **Access → New key** to create a separate scoped `amk_` key for each AI tool.)*
3. **Connect any AI tool in one line** — open a **second terminal** while MemVault runs (no manual file edits needed!):
   ```bash
   agent-memvault connect all       # Auto-connects every detected tool at once
   ```
   Or connect one tool at a time:
   ```bash
   agent-memvault connect claude          # Claude Code
   agent-memvault connect agy             # Antigravity CLI & App/IDE
   agent-memvault connect opencode        # OpenCode
   agent-memvault connect codex           # OpenAI Codex CLI & App
   agent-memvault connect gemini          # Gemini CLI
   agent-memvault connect vscode          # VS Code (GitHub Copilot)
   agent-memvault connect cursor          # Cursor IDE
   agent-memvault connect windsurf        # Windsurf IDE
   agent-memvault connect claude-desktop  # Claude Desktop (stdio bridge)
   ```
   Using a **Cloudflare Worker URL** or scoped `amk_` key? Pass `--url` and `--token`:
   ```bash
   agent-memvault connect claude --url https://YOUR-WORKER.workers.dev/mcp --token amk_YOUR_KEY
   ```
4. **Verify it works** — restart your AI tool and ask:
   > *"Call `whoami` and `get_context` for this project."*

---

## Native One-Line Commands (No `agent-memvault` CLI Needed)

Replace `YOUR_URL` (`http://127.0.0.1:3131/mcp` or `https://YOUR-WORKER.workers.dev/mcp`) and `YOUR_TOKEN`:

| Tool | One-line command |
| --- | --- |
| **Claude Code** | `claude mcp add --transport http memvault YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"` |
| **Antigravity CLI (`agy`)** | `agy mcp add --type http --header "Authorization: Bearer YOUR_TOKEN" memvault YOUR_URL` *(flags must come before `memvault`)* |
| **Gemini CLI** | `gemini mcp add --transport http memvault YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"` |
| **OpenCode** | `opencode mcp add memvault --url YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"` |
| **OpenAI Codex CLI** | `codex mcp add memvault --url YOUR_URL --bearer-token-env-var MEMVAULT_TOKEN` *(set `MEMVAULT_TOKEN=YOUR_TOKEN`, or use `agent-memvault connect codex`)* |
| **VS Code (Copilot)** | `code --add-mcp '{"name":"memvault","type":"http","url":"YOUR_URL","headers":{"Authorization":"Bearer YOUR_TOKEN"}}'` |
| **Cursor IDE** | `agent-memvault connect cursor` *(also prints a one-click `cursor://` install link)* |
| **Windsurf IDE** | `agent-memvault connect windsurf` |
| **Claude Desktop** | `agent-memvault connect claude-desktop` |
| **Claude.ai / ChatGPT / Lovable** | Require public HTTPS — deploy to your own free Cloudflare Worker, then add `https://YOUR-WORKER.workers.dev/mcp` as a remote MCP connector with **OAuth** (no token pasting needed). |

Print **every** one-liner pre-filled with your real local token anytime:
```bash
agent-memvault configure all
```

---

## Telegram Approvals (Two Options)

Open **Access → Telegram bot approvals** in `/app`:

1. **Shared bot relay (easiest):** Send `/id` to [@TheMemVault_bot](https://t.me/TheMemVault_bot) in Telegram, paste the relay URL `https://memvault-telegram-relay.denver-bim.workers.dev` and your numeric Chat ID in the dashboard, click **Save**, and click **Send test**.
2. **Your own private bot (zero relay):** Create a bot with `@BotFather` (`/newbot`).
   - On **localhost**: paste the bot token in the dashboard — MemVault uses long polling automatically.
   - On **Cloudflare Workers**: run `npx wrangler secret put TELEGRAM_BOT_TOKEN`, then click **Register webhook**.

### Deploying the Shared Telegram Bot Relay (Maintainers)

See [telegram-relay/README.md](telegram-relay/README.md) for the 2-minute Cloudflare Workers Free deployment guide.

---

## Deploy to Your Own Free Cloudflare Account (24/7 + Web Apps)

Use this mode if you also want **Claude.ai**, **ChatGPT**, or **Lovable** (cloud apps that require a public HTTPS URL) or 24/7 Telegram webhooks:

```bash
cp wrangler.toml.example wrangler.toml
npx wrangler login
npx wrangler d1 create agent-memvault-db
# Paste database_id into wrangler.toml
npm run build
npx wrangler d1 migrations apply agent-memvault-db --remote
npx wrangler secret put MEMORY_TOKEN
npx wrangler deploy
```

Or run the guided helper:

```bash
agent-memvault deploy
```

*(Optional bindings in `wrangler.toml.example`: Workers AI + Vectorize for semantic search, R2 for daily automated backups.)*

---

## Docker

```bash
MEMORY_TOKEN=your-strong-random-token-here docker compose up -d
```

Data persists in `/data/memvault.db` via the `memvault_data` volume.

---

## Development

```bash
npm install
npm run build   # Builds dist/worker.js, dist/node.js, dist/relay.js
npm test        # Runs end-to-end tests against real node:sqlite + relay mocks
```

---

## License

[MIT](LICENSE)
