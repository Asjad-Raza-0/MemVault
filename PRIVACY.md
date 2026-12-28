# Privacy Policy — MemVault (`agent-memvault`)

**Effective date:** December 28, 2026

MemVault is an open-source, self-hosted, local-first Model Context Protocol (MCP) server for AI coding agents. The project maintainers do **not** operate a central database for your memories and do **not** collect telemetry, analytics, or advertising identifiers.

## 1. Where your data lives

Your memories, projects, sessions, links, version history, API key hashes, and audit logs are stored exclusively in the database you control:

- **Local mode (default):** A SQLite file on your own machine (`~/.memvault/memvault.db` or the path set via `DB_PATH`), plus optional daily local backups in `~/.memvault/backups/`.
- **Cloudflare Workers mode (optional):** A D1 SQLite database inside **your own** Cloudflare account, with optional Workers AI embeddings, Vectorize semantic index, and R2 daily backups inside the same account.
- **Docker mode (optional):** A SQLite file inside your own mounted volume (e.g., `/data/memvault.db`).

MemVault maintainers have no access to any of those databases.

## 2. Credentials and tokens

- Owner tokens (`MEMORY_TOKEN`, `MEMORY_TOKEN_2`) and scoped agent keys (`amk_...`) are read from your environment or stored locally in `~/.memvault/config.json` (mode `0600`). API keys in the database are stored as SHA-256 hashes, not plaintext.
- MemVault includes a built-in secret blocker (16 patterns) that refuses to save API keys, private keys, JWTs, database URLs with passwords, and similar credentials into memories or sessions.
- Possible personal data (emails, phone numbers, SSN-like numbers, and Luhn-valid payment cards) written by non-owner keys is flagged for owner review when PII policy enforcement is enabled.

## 3. Outbound network connections

MemVault makes outbound HTTP requests only when the corresponding feature is active:

- **npm update check (optional, enabled by default in server/CLI):** Fetches public package metadata from `https://registry.npmjs.org/agent-memvault/latest` to display update notices. No memories, tokens, project names, or user identifiers are sent. Disable in CI by setting `CI=1`.
- **Telegram Guard — Direct mode (optional):** If you configure your own `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`, MemVault communicates directly with `https://api.telegram.org`.
- **Telegram Guard — Shared Relay mode (optional):** If you opt in to the shared relay (`TELEGRAM_RELAY_URL`), notification text is forwarded to Telegram **in transit only** and is **never stored** in the relay's database or KV. Only ephemeral button-decision records (TTL up to 15 minutes, deleted once polled) and numeric Telegram chat IDs for optional release announcements (opt out anytime via `/mute`) are kept in Cloudflare KV. For zero-relay operation, use your own `@BotFather` token instead.
- **Cloudflare optional bindings:** When deployed to your own Cloudflare account with Workers AI, Vectorize, or R2 enabled, note text is sent only to your own Cloudflare account bindings to compute embeddings and store backups.
- **Dashboard fonts:** The web dashboard (`/app`) may load Google Fonts (`fonts.googleapis.com`) in the browser.

## 4. MCP clients and third-party AI providers

When you connect an AI client (such as Claude Code, Claude Desktop, Claude.ai, ChatGPT, Codex, OpenCode, Gemini CLI, Antigravity CLI, VS Code, Cursor, or Windsurf) to your MemVault server, any memories returned by MCP tools are passed to that AI provider under **that provider's** privacy policy and terms.

## 5. Data retention, export, and deletion

You have full control over all data stored in your MemVault instance:

- **Export:** Use `export_memory` or `agent-memvault export` to export your data as JSON (format 3), or `export_rules_md` for Markdown.
- **Redact:** Use `redact_memory` to scrub sensitive text from a note **and** its version history.
- **Delete:** Use `forget_memory`, `bulk_forget`, `delete_session`, or `delete_project` to archive or permanently delete records, or delete `~/.memvault/memvault.db` (or your D1 database) directly.
- **Shared Telegram relay:** Send `/mute` to stop release broadcasts; pending approval decisions expire automatically within 15 minutes.

## 6. Children's privacy

MemVault is a developer tool not directed at children under 13 and does not knowingly collect personal information from children.

## 7. Changes and contact

Updates to this policy are committed to the public repository at [`PRIVACY.md`](https://github.com/Asjad-Raza-0/MemVault/blob/main/PRIVACY.md) and published at [https://agent-memvault.pages.dev/privacy.html](https://agent-memvault.pages.dev/privacy.html).

For privacy questions or security reports, open an issue at [https://github.com/Asjad-Raza-0/MemVault/issues](https://github.com/Asjad-Raza-0/MemVault/issues).
