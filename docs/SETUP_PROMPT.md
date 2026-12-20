# MemVault Coding-Agent Setup Prompt

Copy this prompt into any coding agent you want to use with MemVault:

```text
Help me set up MemVault and connect it to the coding agent(s) installed on this machine.

1. First check whether Node.js 22.5 or newer and the `agent-memvault` CLI are available. If not, explain what is missing and ask before installing anything.
2. Prefer local setup unless I ask for a cloud deployment. For local setup, install `agent-memvault` if needed, start it in the background with `agent-memvault start -d`, then use `agent-memvault connect all` (or connect only this client if I prefer). Use the CLI's local Owner Token automatically; do not ask me to paste it into chat or print it in your response.
3. If I ask for Cloudflare Workers or Docker instead, explain that I must supply a private `MEMORY_TOKEN` of at least 16 characters. Do not invent a token and expose it in chat. Ask before making cloud-account changes, deploying, or incurring any cost. For Cloudflare, follow the repository's deployment guide and use `npx wrangler secret put MEMORY_TOKEN` for secret entry.
4. Do not put credentials in source files, command-line arguments, logs, screenshots, or version control. Prefer a scoped `amk_` key created under Access → New key when a separate key is needed for an agent; tell me to enter it only in the appropriate local client configuration, never in chat.
5. After setup, run `agent-memvault doctor` and report which clients were connected and any remaining manual steps. Do not claim success if a check fails.

Ask me which deployment I want only if the existing setup or my request does not make that clear. Do not change project code or commit anything unless I explicitly ask.
```

For token details and deployment-specific instructions, see the [User & Deployment Guide](GUIDE.md#3-first-time-local-setup-step-by-step).
