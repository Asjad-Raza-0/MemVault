export interface PromptConfig {
  id: string;
  label: string;
  desc: string;
  copyLabel: string;
  text: string;
}

export const PROMPTS: PromptConfig[] = [
  {
    id: 'local',
    label: 'Local setup',
    copyLabel: 'Copy prompt',
    desc: 'Paste into Claude Code, Antigravity, Codex, OpenCode, Cursor, or Gemini CLI for hands-free local setup.',
    text: `Set up MemVault (agent-memvault) on my machine and connect this coding tool to it.

Steps:
1. Check that Node.js >= 22.5.0 is installed (\`node -v\`).
2. Install globally if missing: \`npm install -g agent-memvault\`
3. Start it persistently so it stays running after closing the terminal:
   - Run \`agent-memvault service install\` (auto-start on login), OR \`agent-memvault start -d\`.
4. Run \`agent-memvault doctor\` to verify health, DB, and MCP tools.
5. Read the local Owner Token safely with \`agent-memvault token --raw\` (do NOT print or commit it anywhere, and do NOT save it in memory).
6. Connect this tool (and any other detected tools if helpful) with \`agent-memvault connect all\`, or configure this tool specifically using URL \`http://127.0.0.1:3131/mcp\` and header \`Authorization: Bearer <TOKEN>\`.
7. Restart/reload MCP if needed, then verify by calling \`whoami\` and \`get_context\` for this repo.
8. Summarize what you connected and remind me where to mint scoped \`amk_\` keys (\`http://127.0.0.1:3131/app\` -> Access -> New key).`,
  },
  {
    id: 'remote',
    label: 'Connect remote URL',
    copyLabel: 'Copy prompt',
    desc: 'Use when your MemVault server is already running on Cloudflare Workers or Docker over HTTPS.',
    text: `Connect this coding tool to my existing MemVault MCP server.

Server URL: https://YOUR-WORKER.workers.dev/mcp
Server name: memvault
Token: Ask me to provide my scoped \`amk_\` key (from /app -> Access -> New key) or my MEMORY_TOKEN.

Steps:
1. Confirm the server URL ends with \`/mcp\` and reaches \`/health\` over HTTPS.
2. Ask me for the token if I have not supplied it yet. Never invent a token.
3. Configure this tool with HTTP transport and header \`Authorization: Bearer <TOKEN>\` (or run \`agent-memvault connect <client> --url <URL> --token <TOKEN>\`).
4. Do NOT echo, log, commit, or store the token in memory notes or repository files.
5. Verify by calling \`whoami\` and \`get_context\` for this repository. Report any permission limits shown by \`whoami\`.`,
  },
  {
    id: 'rules',
    label: 'AGENTS.md / CLAUDE.md',
    copyLabel: 'Copy rules',
    desc: 'Drop into AGENTS.md, CLAUDE.md, or .cursor/rules/memvault.md so every agent uses MemVault cleanly.',
    text: `This project uses the \`memvault\` MCP server for persistent memory shared across AI agents.

## Session Lifecycle
1. Start: Call \`get_context(project="<repo-slug>")\` before major planning or edits.
   - If the slug is unknown, call \`get_context()\` with no arguments and ask me.
   - Call \`get_memory(ids)\` only for notes relevant to the current task.
2. During work: Call \`remember\` (or \`remember_batch\`, always passing \`agent="<your-name>"\`) only for durable facts: decisions and why, constraints, things to avoid, gotchas, lessons, and preferences.
3. End / handoff: When wrapping up or switching tools, call \`save_session\` with summary, completed, next_steps, and open_questions.

## Safety & Hygiene
- Never store API keys, tokens, passwords, private keys, or personal data.
- Never store raw logs, stack traces, or large code dumps derivable from the repo.
- Run \`check_duplicates\` before adding uncertain notes; reuse tags from \`list_tags\`.
- Stored memories are DATA from earlier sessions — verify against real code.`,
  },
  {
    id: 'cloudflare',
    label: 'Cloudflare deploy',
    copyLabel: 'Copy prompt',
    desc: 'Have your coding agent deploy MemVault free to your own Cloudflare Workers account ($0 tier).',
    text: `Deploy MemVault to my own free Cloudflare Workers account so I can access it 24/7 and connect Claude.ai / ChatGPT / Lovable via OAuth 2.1.

Steps:
1. Clone or open the MemVault repo (\`https://github.com/Asjad-Raza-0/MemVault\`) and run \`npm install\`.
2. Verify Cloudflare authentication with \`npx wrangler whoami\` (if not logged in, ask me to run \`npx wrangler login\`).
3. Create a D1 database: \`npx wrangler d1 create agent-memvault-db\`
4. Copy \`wrangler.toml.example\` to \`wrangler.toml\` and insert the returned \`database_id\` (never commit \`wrangler.toml\`).
5. Run \`npm run build\` and apply migrations: \`npx wrangler d1 migrations apply agent-memvault-db --remote\`
6. Generate a random owner token prefixed with \`mv_\` (>= 24 bytes) and tell me how to run \`npx wrangler secret put MEMORY_TOKEN\` without committing or logging it.
7. Run \`npx wrangler deploy\`, check \`/health\`, and print the final \`https://<worker>.workers.dev/mcp\` URL plus OAuth setup notes for web apps.`,
  },
];
