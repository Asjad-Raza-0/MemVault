# MemVault Shared Telegram Bot Relay

A tiny Cloudflare Worker that lets **any** MemVault user (running on `localhost:3131` or their own Cloudflare Worker) connect to **one shared `@BotFather` bot** simply by pasting their numeric Chat ID in their dashboard.

## Privacy Guarantee
- Memory contents are forwarded to Telegram **in transit** and are **never saved** anywhere.
- Only ephemeral button-decision tokens (`status`, `chat_id`, SHA-256 secret hash, 15-minute TTL) live briefly in `RELAY_KV` and are deleted immediately once polled.
- Users who prefer zero relay can paste their own `@BotFather` token in MemVault instead.

## Deploy in 2 Minutes (100% Free)
1. Create a new bot with `@BotFather` (`/newbot`) and copy the token.
2. From the repo root, build the relay bundle:
   ```bash
   npm run build
   ```
3. Copy config and create a free KV namespace:
   ```bash
   cd telegram-relay
   cp wrangler.toml.example wrangler.toml
   npx wrangler kv namespace create RELAY_KV
   ```
   Paste the returned `id` into `telegram-relay/wrangler.toml` (uncomment the `[[kv_namespaces]]` block).
4. Set secrets and deploy:
   ```bash
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put ADMIN_SECRET
   npx wrangler deploy
   ```
5. Register the Telegram webhook once:
   ```bash
   curl -X POST https://memvault-telegram-relay.<your-subdomain>.workers.dev/api/setup \
     -H "Authorization: Bearer <YOUR_ADMIN_SECRET>"
   ```
6. Share your relay URL and bot username (`@YourBot`) with users!
