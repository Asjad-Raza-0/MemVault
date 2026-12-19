# MemVault (`agent-memvault`)

Local-first, zero-cost persistent shared memory over **Model Context Protocol (MCP)** for AI coding agents (**Claude Code, OpenCode, Cursor, Antigravity, Codex, Claude.ai, ChatGPT, and Lovable**).

- **Website:** [agent-memvault.pages.dev](https://agent-memvault.pages.dev) · **Docs:** [agent-memvault.pages.dev/docs.html](https://agent-memvault.pages.dev/docs.html)
- **Shared Telegram Bot:** [@TheMemVault_bot](https://t.me/TheMemVault_bot) · Relay URL: `https://memvault-telegram-relay.denver-bim.workers.dev`
- **Source:** [github.com/Asjad-Raza-0/MemVault](https://github.com/Asjad-Raza-0/MemVault)

- **Zero central database:** Your memories live on **your own computer** (`~/.memvault/memvault.db`) or in **your own free Cloudflare account** (D1 SQLite).
- **$0 to run:** Built on Node.js 22.5+ built-in `node:sqlite` (zero native addons) and optional Cloudflare Workers Free tier.
- **Telegram approvals:** Share one Telegram bot relay by entering only your numeric Chat ID, or plug in your own private `@BotFather` token (uses long polling on localhost — no webhook or domain required).
- **Safe by default:** Automatic secret blocker, PII review queue, scoped `amk_` API keys, OAuth 2.1 + PKCE, and full JSON export/import.

---

## Quick Start (Localhost — 30 seconds)

Requires Node.js `>= 22.5.0`.

```bash
npm install -g agent-memvault
agent-memvault
```

This creates `~/.memvault/config.json` (with a random owner token), migrates `~/.memvault/memvault.db`, starts the MCP server at `http://127.0.0.1:3131/mcp`, and opens the dashboard at `http://127.0.0.1:3131/app`.

Connect your tools:

```bash
agent-memvault configure claude
agent-memvault configure opencode
agent-memvault configure cursor
agent-memvault configure antigravity
agent-memvault configure codex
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

## Static Website (Cloudflare Pages)

The public landing site and docs live in `website/` (pure HTML/CSS/JS — zero backend, $0 on Cloudflare Pages):

1. In Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages**.
2. Connect your GitHub repo.
3. Set **Build command:** *(empty)* and **Build output directory:** `website`.
4. Deploy!

---

## Development

```bash
npm install
npm run build   # Builds dist/worker.js, dist/node.js, dist/relay.js
npm test        # Runs end-to-end tests against real node:sqlite + relay mocks
```

### Publishing to npm

```bash
npm login
npm publish --access public
```

---

## License

[MIT](LICENSE)
