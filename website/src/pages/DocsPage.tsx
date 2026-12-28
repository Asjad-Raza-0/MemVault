import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search } from 'lucide-react';
import { Layout } from '../components/Layout';
import { CodePanel } from '../components/CodePanel';
import { MobileToc, ScrollSpyNav, type TocItem } from '../components/ScrollSpyNav';
import { InteractiveGridBackground } from '../components/ui/InteractiveGridBackground';
import { JOURNAL_EASE, KineticReveal } from '../components/ui/KineticReveal';
import { PROMPTS } from '../data/prompts';

const TOC: TocItem[] = [
  { id: 'first-time', label: 'First-time setup' },
  { id: 'tokens', label: 'Getting YOUR_TOKEN' },
  { id: 'agent-prompts', label: 'Coding-agent prompts' },
  { id: 'one-liners', label: 'One-line connect' },
  { id: 'native', label: 'Native CLI commands' },
  { id: 'web-apps', label: 'Claude.ai / ChatGPT' },
  { id: 'cli', label: 'CLI reference' },
  { id: 'telegram', label: 'Telegram approvals' },
  { id: 'relay', label: 'Host shared relay bot' },
  { id: 'cloudflare', label: 'Deploy to Cloudflare' },
  { id: 'docker', label: 'Run with Docker' },
  { id: 'security', label: 'Security notes' },
];

const PROMPT_TITLES: Record<string, string> = {
  local: 'Prompt 1 — Full local install & auto-connect',
  remote: 'Prompt 2 — Connect to an existing remote / Cloudflare server',
  rules: 'Prompt 3 — Project rules (AGENTS.md / CLAUDE.md / .cursor/rules/memvault.md)',
  cloudflare: 'Prompt 4 — Deploy free to your own Cloudflare account',
};

const QUICK_SEARCH_INDEX = [
  { id: 'first-time', label: 'First-time setup (60s)', keywords: 'install node service start doctor verify' },
  { id: 'tokens', label: 'Getting YOUR_TOKEN', keywords: 'mv_ amk_ memory_token oauth generate secret' },
  { id: 'agent-prompts', label: 'Coding-agent setup prompts', keywords: 'agents.md claude.md rules prompt local remote cloudflare' },
  { id: 'one-liners', label: 'One-line auto-connect', keywords: 'connect all claude agy opencode codex gemini vscode cursor windsurf desktop' },
  { id: 'native', label: 'Native CLI commands', keywords: 'claude mcp add agy gemini opencode codex code cursor windsurf' },
  { id: 'web-apps', label: 'Web apps: Claude.ai, ChatGPT & Lovable', keywords: 'oauth pkce https connector' },
  { id: 'cli', label: 'CLI reference', keywords: 'service update doctor stdio export configure token' },
  { id: 'telegram', label: 'Telegram approvals', keywords: 'relay botfather webhook polling /id /status /mute' },
  { id: 'relay', label: 'Host shared relay bot', keywords: 'relay_kv admin_secret telegram-relay wrangler' },
  { id: 'cloudflare', label: 'Deploy to Cloudflare', keywords: 'workers d1 r2 vectorize wrangler' },
  { id: 'docker', label: 'Run with Docker', keywords: 'docker-compose volume public_url' },
  { id: 'security', label: 'Security notes', keywords: 'gitignore secret regex pii propose rbac' },
];

export function DocsPage() {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return QUICK_SEARCH_INDEX.filter(
      (item) => item.label.toLowerCase().includes(q) || item.keywords.includes(q),
    );
  }, [query]);

  return (
    <Layout
      navLinks={[
        { label: 'Overview', href: 'index.html' },
        { label: 'Tokens', href: 'index.html#tokens' },
        { label: 'Prompts', href: 'index.html#prompts' },
        { label: 'Docs', href: 'docs.html', current: true },
        { label: 'Privacy', href: 'privacy.html' },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
      ]}
      mobileLinks={[
        { label: 'Overview', href: 'index.html' },
        { label: 'Documentation', href: 'docs.html', current: true },
        { label: 'Getting YOUR_TOKEN', href: '#tokens' },
        { label: 'Coding-agent prompts', href: '#agent-prompts' },
        { label: 'One-line connect', href: '#one-liners' },
        { label: 'Telegram approvals', href: '#telegram' },
        { label: 'Privacy', href: 'privacy.html' },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
      ]}
      footerLinks={[
        { label: 'Home', href: 'index.html' },
        { label: 'Tokens', href: 'index.html#tokens' },
        { label: 'Prompts', href: 'index.html#prompts' },
        { label: 'Privacy', href: 'privacy.html' },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
        { label: 'npm: agent-memvault', href: 'https://www.npmjs.com/package/agent-memvault' },
      ]}
    >
      {/* Subtle architectural docs banner (no overflow-hidden so search dropdown floats cleanly) */}
      <div className="relative z-20 border-b border-[var(--border)] bg-[var(--surface)]">
        <InteractiveGridBackground variant="light" particles={false} />
        <div className="mv-wrap relative z-[1] py-11">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, ease: JOURNAL_EASE }}
            className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
          >
            <div>
              <h1 className="mv-h1 !mb-3 !max-w-none !text-[clamp(2.1rem,4vw,3rem)]">
                MemVault documentation
              </h1>
              <p className="!mb-0 max-w-[60ch] text-[15.5px]">
                Everything needed to install MemVault, generate and retrieve your tokens, hand setup
                off to any coding agent, enable Telegram Guard, or deploy free to Cloudflare
                Workers.
              </p>
            </div>

            {/* Quick section jump filter */}
            <div className="relative z-30 w-full max-w-[340px]">
              <label htmlFor="docs-filter" className="sr-only">
                Filter documentation sections
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]"
                aria-hidden="true"
              />
              <input
                id="docs-filter"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to topic (e.g. codex, relay, oauth)…"
                className="min-h-[42px] w-full rounded-none border border-[var(--border-hi)] bg-[var(--bg)] pl-9 pr-3 text-[13.5px] text-[var(--fg)] focus:border-[var(--acc)] focus:outline-none"
              />
              {query.trim() && (
                <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 border border-[var(--border-hi)] bg-[var(--bg)] shadow-xl">
                  {matches.length ? (
                    matches.map((m) => (
                      <a
                        key={m.id}
                        href={`#${m.id}`}
                        onClick={() => setQuery('')}
                        className="block border-b border-[var(--border)] px-3.5 py-2.5 text-[13.5px] text-[var(--fg)] no-underline last:border-b-0 hover:bg-[var(--surface)]"
                      >
                        {m.label}
                      </a>
                    ))
                  ) : (
                    <div className="px-3.5 py-2.5 text-[13px] text-[var(--subtle)]">
                      No matching sections for “{query}”.
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      <div className="mv-wrap grid grid-cols-1 items-start gap-6 pb-20 pt-10 md:grid-cols-[230px_minmax(0,1fr)] md:gap-12 md:pb-24 md:pt-12">
        <ScrollSpyNav items={TOC} layoutGroup="docs-toc" />

        <article className="mv-docs-body min-w-0">
          <MobileToc items={TOC} />

          <section id="first-time" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                First-time setup (60 seconds)
              </h2>
              <p>
                Requires Node.js 22.5 or newer (uses the built-in <code>node:sqlite</code> module —
                no native builds or compiler needed).
              </p>
              <ol>
                <li>
                  <strong>Install and start MemVault</strong> in the background (or run{' '}
                  <code>agent-memvault</code> in foreground):
                  <div className="my-3">
                    <CodePanel
                      beam
                      title="Install & auto-start on login"
                      copyText={'npm install -g agent-memvault\nagent-memvault service install'}
                      code={'npm install -g agent-memvault\nagent-memvault service install'}
                    />
                  </div>
                  MemVault automatically generates a random Owner Token (<code>mv_...</code>) in{' '}
                  <code>~/.memvault/config.json</code> (mode <code>0600</code>) and creates{' '}
                  <code>~/.memvault/memvault.db</code>. Prefer no background service? Use{' '}
                  <code>agent-memvault connect all --via-stdio</code> so each coding agent wakes
                  MemVault on demand.
                </li>
                <li>
                  <strong>Retrieve your Owner Token</strong> (also printed on startup) and open{' '}
                  <code>http://127.0.0.1:3131/app</code>:
                  <div className="my-3">
                    <CodePanel
                      title="Print Owner Token & URL"
                      copyText="agent-memvault token"
                      code="agent-memvault token"
                    />
                  </div>
                </li>
                <li>
                  <strong>(Recommended) Mint scoped keys:</strong> unlock the dashboard, open{' '}
                  <strong>Access → New key</strong>, and create one least-privilege{' '}
                  <code>amk_</code> key per tool (or skip for now and use your local Owner Token
                  automatically).
                </li>
                <li>
                  <strong>Connect all detected AI tools in one line:</strong>
                  <div className="my-3">
                    <CodePanel
                      title="Zero manual file edits"
                      copyText="agent-memvault connect all"
                      code="agent-memvault connect all"
                    />
                  </div>
                </li>
                <li>
                  <strong>Verify it works:</strong> run <code>agent-memvault doctor</code>, restart
                  your open AI tool, and ask:
                  <blockquote>
                    “Call <code>whoami</code> and <code>get_context</code> for this project.”
                  </blockquote>
                </li>
              </ol>
            </KineticReveal>
          </section>

          <section id="tokens" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                Getting <code>YOUR_TOKEN</code>
              </h2>
              <p>
                MemVault uses three authentication modes. Here is the exact source of{' '}
                <code>YOUR_TOKEN</code> for each setup:
              </p>
              <div className="mv-table-wrap my-4">
                <table className="mv-table">
                  <thead>
                    <tr>
                      <th>Setup</th>
                      <th>Token prefix</th>
                      <th>Where you get it</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Localhost Owner Token</strong></td>
                      <td><code>mv_...</code></td>
                      <td>Auto-generated on first run in <code>~/.memvault/config.json</code>. Print anytime with <code>agent-memvault token</code> (or <code>agent-memvault token --raw</code> for scripts).</td>
                    </tr>
                    <tr>
                      <td><strong>Scoped Agent Key</strong> <em>(recommended)</em></td>
                      <td><code>amk_...</code></td>
                      <td>Open <code>/app</code> → <strong>Access → New key</strong>, select per-project grants (<code>read</code>, <code>propose</code>, or <code>write</code>), and copy immediately (shown once).</td>
                    </tr>
                    <tr>
                      <td><strong>Cloudflare Workers / Docker</strong></td>
                      <td><code>mv_...</code> (≥ 16 chars)</td>
                      <td>Generate your own random token and save it as <code>MEMORY_TOKEN</code> via <code>npx wrangler secret put MEMORY_TOKEN</code> or Docker env.</td>
                    </tr>
                    <tr>
                      <td><strong>Claude.ai / ChatGPT / Lovable</strong></td>
                      <td>OAuth 2.1</td>
                      <td>No token needed. Connect via HTTPS and approve the sign-in request inside your dashboard or Telegram.</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <h3 className="mv-h3 mt-6">Generate a fresh Owner Token (Cloudflare or Docker)</h3>
              <CodePanel
                title="Cross-platform Node.js generator"
                copyText={`node -e "console.log('mv_'+require('crypto').randomBytes(24).toString('base64url'))"`}
                code={`# Works on macOS, Linux, and Windows (Node.js built-in)
node -e "console.log('mv_'+require('crypto').randomBytes(24).toString('base64url'))"

# Store as Cloudflare Worker secret:
npx wrangler secret put MEMORY_TOKEN

# Or pass directly to Docker Compose:
MEMORY_TOKEN=<paste-generated-token> docker compose up -d`}
              />
              <div className="mv-note">
                <strong>Windows PowerShell tip:</strong> Use{' '}
                <code>$tok = agent-memvault token --raw</code> to capture your local token in a
                variable without printing it.
              </div>
            </KineticReveal>
          </section>

          <section id="agent-prompts" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                Coding-agent setup prompts
              </h2>
              <p>
                Paste any of these prompts directly into Claude Code, Antigravity, Codex, OpenCode,
                Cursor, or Gemini CLI so the agent installs, configures, and verifies MemVault for
                you.
              </p>
              <div className="space-y-6">
                {PROMPTS.map((p) => (
                  <div key={p.id}>
                    <h3 className="mv-h3">{PROMPT_TITLES[p.id]}</h3>
                    <CodePanel
                      title={p.label}
                      copyText={p.text}
                      copyLabel={p.copyLabel}
                      wrap="text"
                      code={p.text}
                    />
                  </div>
                ))}
              </div>
            </KineticReveal>
          </section>

          <section id="one-liners" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                One-line auto-connect (recommended)
              </h2>
              <p>
                Run any command below to connect a tool automatically — <code>agent-memvault</code>{' '}
                either invokes the tool’s native CLI or safely merges MemVault into its config file
                without overwriting existing servers.
              </p>
              <CodePanel
                title="Auto-connect commands (local server)"
                copyText="agent-memvault connect all"
                copyLabel="Copy connect all"
                code={`agent-memvault connect all             # Every detected tool at once
agent-memvault connect claude          # Claude Code
agent-memvault connect agy             # Antigravity CLI & App/IDE
agent-memvault connect opencode        # OpenCode
agent-memvault connect codex           # OpenAI Codex CLI & App
agent-memvault connect gemini          # Gemini CLI
agent-memvault connect vscode          # VS Code (GitHub Copilot)
agent-memvault connect cursor          # Cursor IDE
agent-memvault connect windsurf        # Windsurf IDE
agent-memvault connect claude-desktop  # Claude Desktop (stdio bridge)`}
              />
              <p className="mt-4">
                <strong>Using a Cloudflare Worker URL or scoped <code>amk_</code> key?</strong> Pass{' '}
                <code>--url</code> and <code>--token</code> (bare origins automatically append{' '}
                <code>/mcp</code>):
              </p>
              <CodePanel
                title="Connect to a remote MemVault URL"
                copyText="agent-memvault connect claude --url https://YOUR-WORKER.workers.dev/mcp --token amk_YOUR_KEY"
                code={`agent-memvault connect claude --url https://YOUR-WORKER.workers.dev/mcp --token amk_YOUR_KEY
agent-memvault connect agy    --url https://YOUR-WORKER.workers.dev/mcp --token amk_YOUR_KEY`}
              />
            </KineticReveal>
          </section>

          <section id="native" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                Native one-line CLI commands
              </h2>
              <p>
                Prefer calling each tool’s own CLI directly? Replace <code>YOUR_URL</code> (default:{' '}
                <code>http://127.0.0.1:3131/mcp</code>) and <code>YOUR_TOKEN</code> (from{' '}
                <a href="#tokens">Getting YOUR_TOKEN</a>) — or run{' '}
                <code>agent-memvault configure all</code> to print every command pre-filled with
                your real local token.
              </p>
              <div className="mv-table-wrap my-4">
                <table className="mv-table">
                  <thead>
                    <tr>
                      <th>Tool</th>
                      <th>One-line command</th>
                      <th>Verify</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Claude Code</strong></td>
                      <td><code>claude mcp add --transport http memvault YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"</code></td>
                      <td><code>claude mcp list</code></td>
                    </tr>
                    <tr>
                      <td><strong>Antigravity CLI (<code>agy</code>)</strong></td>
                      <td><code>agy mcp add --type http --header "Authorization: Bearer YOUR_TOKEN" memvault YOUR_URL</code><br /><span className="text-[13px]">(Flags must come <strong>before</strong> <code>memvault</code>.)</span></td>
                      <td><code>agy mcp list</code> or <code>/mcp</code></td>
                    </tr>
                    <tr>
                      <td><strong>Gemini CLI</strong></td>
                      <td><code>gemini mcp add --transport http memvault YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"</code></td>
                      <td><code>gemini mcp list</code></td>
                    </tr>
                    <tr>
                      <td><strong>OpenCode</strong></td>
                      <td><code>opencode mcp add memvault --url YOUR_URL --header "Authorization: Bearer YOUR_TOKEN"</code></td>
                      <td><code>opencode mcp list</code></td>
                    </tr>
                    <tr>
                      <td><strong>OpenAI Codex CLI</strong></td>
                      <td><code>codex mcp add memvault --url YOUR_URL --bearer-token-env-var MEMVAULT_TOKEN</code><br /><span className="text-[13px]">Export <code>MEMVAULT_TOKEN</code> first, or run <code>agent-memvault connect codex</code> to write <code>~/.codex/config.toml</code> directly.</span></td>
                      <td><code>codex mcp list</code></td>
                    </tr>
                    <tr>
                      <td><strong>VS Code (Copilot)</strong></td>
                      <td><code>{'code --add-mcp \'{"name":"memvault","type":"http","url":"YOUR_URL","headers":{"Authorization":"Bearer YOUR_TOKEN"}}\''}</code><br /><span className="text-[13px]">(Windows CMD: wrap JSON in double quotes with <code>\"</code> escapes.)</span></td>
                      <td>Command Palette → <code>MCP: List Servers</code></td>
                    </tr>
                    <tr>
                      <td><strong>Cursor IDE</strong></td>
                      <td>Run <code>agent-memvault configure cursor</code> for a one-click <code>cursor://</code> link, or <code>agent-memvault connect cursor</code>.</td>
                      <td>Cursor Settings → MCP</td>
                    </tr>
                    <tr>
                      <td><strong>Windsurf IDE</strong></td>
                      <td>Run <code>agent-memvault connect windsurf</code> (merges into <code>~/.codeium/windsurf/mcp_config.json</code>).</td>
                      <td>Settings → Cascade → MCP Servers</td>
                    </tr>
                    <tr>
                      <td><strong>Claude Desktop</strong></td>
                      <td>Run <code>agent-memvault connect claude-desktop</code> (adds the stdio bridge on Windows, macOS, and Linux).</td>
                      <td>Restart app → Settings → Developer → MCP</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </KineticReveal>
          </section>

          <section id="web-apps" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                Web apps: Claude.ai, ChatGPT &amp; Lovable
              </h2>
              <p>
                Cloud web apps require a public <strong>HTTPS</strong> URL — they cannot reach{' '}
                <code>127.0.0.1:3131</code> on your laptop.
              </p>
              <ol>
                <li>Deploy MemVault to your own free Cloudflare Workers account (see <a href="#cloudflare">Deploy to Cloudflare</a> below).</li>
                <li>In Claude.ai, ChatGPT, or Lovable, add a new remote MCP connector using URL: <code>https://YOUR-WORKER.workers.dev/mcp</code>.</li>
                <li>Select <strong>OAuth</strong> authentication (OAuth 2.1 + PKCE + Dynamic Client Registration is automatic).</li>
                <li>Approve the sign-in request inside your dashboard or straight from Telegram — no Owner Token pasting needed.</li>
              </ol>
            </KineticReveal>
          </section>

          <section id="cli" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">CLI reference</h2>
              <div className="mv-table-wrap my-4">
                <table className="mv-table">
                  <thead>
                    <tr>
                      <th>Command</th>
                      <th>What it does</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td><code>agent-memvault</code></td><td>Starts the local server, dashboard, and Telegram poller on port 3131 (<code>-d</code> / <code>--daemon</code> runs detached, <code>--tools=core</code> exposes 11 essential tools).</td></tr>
                    <tr><td><code>agent-memvault token [--raw]</code></td><td>Prints your local Owner Token (<code>mv_...</code>), MCP URL, Dashboard URL, and config file path. Use <code>--raw</code> inside scripts or agent prompts.</td></tr>
                    <tr><td><code>agent-memvault service &lt;action&gt;</code></td><td>Manages background daemon &amp; silent login auto-start (<code>install</code>, <code>uninstall</code>, <code>status</code>, <code>start</code>, <code>stop</code>, <code>restart</code>, <code>logs</code>).</td></tr>
                    <tr><td><code>agent-memvault update [--check]</code></td><td>Checks npm for the latest release, installs globally, and restarts the background daemon.</td></tr>
                    <tr><td><code>agent-memvault doctor [--write-test]</code></td><td>Runs a 30-second self-check across health, DB, MCP tools, resources, prompts, secret scanner, and Telegram Guard.</td></tr>
                    <tr><td><code>agent-memvault connect &lt;tool&gt;</code></td><td>Auto-connects a client (<code>claude</code>, <code>agy</code>, <code>opencode</code>, <code>codex</code>, <code>gemini</code>, <code>vscode</code>, <code>cursor</code>, <code>windsurf</code>, <code>claude-desktop</code>, or <code>all</code>). Add <code>--via-stdio</code> for wake-on-agent-start.</td></tr>
                    <tr><td><code>agent-memvault configure &lt;tool&gt;</code></td><td>Prints the pre-filled one-line command (or <code>all</code>) without modifying anything. Add <code>--apply</code> to run it.</td></tr>
                    <tr><td><code>agent-memvault deploy</code></td><td>Walks through deploying MemVault into your own free Cloudflare account.</td></tr>
                    <tr><td><code>agent-memvault stdio --url U --token T</code></td><td>Bridges stdio-only MCP desktop clients to an HTTP MemVault endpoint.</td></tr>
                    <tr><td><code>agent-memvault export --out backup.json</code></td><td>Saves a complete JSON v3 backup of your vault (including graph links &amp; version history).</td></tr>
                  </tbody>
                </table>
              </div>
            </KineticReveal>
          </section>

          <section id="telegram" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                Telegram approvals
              </h2>
              <p>
                Open <strong>Access → Telegram bot approvals</strong> in your dashboard and choose
                one of two options:
              </p>
              <h3 className="mv-h3 mt-5">Option A: Shared bot relay (easiest)</h3>
              <ol>
                <li>Open <a href="https://t.me/TheMemVault_bot">@TheMemVault_bot</a> in Telegram and send <code>/id</code> to receive your numeric Chat ID.</li>
                <li>Paste relay URL <code>https://memvault-telegram-relay.denver-bim.workers.dev</code> and your numeric Chat ID in the dashboard, then click <strong>Save</strong> and <strong>Send test</strong>.</li>
                <li>Approve or reject pending memories, new OAuth apps, and deletes right from Telegram. Bonus commands: <code>/status</code>, <code>/health</code>, <code>/version</code>, <code>/mute</code>, <code>/unmute</code>, <code>/help</code>.</li>
              </ol>
              <h3 className="mv-h3 mt-5">Option B: Your own private bot (zero relay)</h3>
              <ol>
                <li>Message <code>@BotFather</code> in Telegram, send <code>/newbot</code>, and copy the bot token.</li>
                <li><strong>On localhost:</strong> paste the bot token directly in your dashboard. MemVault uses Telegram long polling automatically (no webhook or tunnel required).</li>
                <li><strong>On Cloudflare Workers:</strong> run <code>npx wrangler secret put TELEGRAM_BOT_TOKEN</code>, then click <strong>Register webhook</strong> in the dashboard.</li>
              </ol>
            </KineticReveal>
          </section>

          <section id="relay" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                Host your own shared Telegram relay bot
              </h2>
              <p>
                Deploy the lightweight worker inside <code>telegram-relay/</code> to Cloudflare
                Workers Free if you want multiple users to share one bot:
              </p>
              <div className="my-3">
                <CodePanel
                  title="Relay deploy"
                  copyText={`npm run build\ncd telegram-relay\ncp wrangler.toml.example wrangler.toml\nnpx wrangler kv namespace create RELAY_KV\n# Paste the returned KV id into telegram-relay/wrangler.toml\nnpx wrangler secret put TELEGRAM_BOT_TOKEN\nnpx wrangler secret put ADMIN_SECRET\nnpx wrangler deploy\ncurl -X POST https://<your-relay>.workers.dev/api/setup \\\n  -H "Authorization: Bearer YOUR_ADMIN_SECRET"`}
                  code={`npm run build
cd telegram-relay
cp wrangler.toml.example wrangler.toml
npx wrangler kv namespace create RELAY_KV
# Paste the returned KV id into telegram-relay/wrangler.toml
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put ADMIN_SECRET
npx wrangler deploy
curl -X POST https://<your-relay>.workers.dev/api/setup \\
  -H "Authorization: Bearer YOUR_ADMIN_SECRET"`}
                />
              </div>
              <p>
                Memory text is forwarded to Telegram in transit only and never stored permanently.
                Ephemeral button decisions live in <code>RELAY_KV</code> for up to 15 minutes.
              </p>
            </KineticReveal>
          </section>

          <section id="cloudflare" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                Deploy to your own free Cloudflare account
              </h2>
              <p>
                Cloudflare Workers Free gives you 24/7 uptime, persistent D1 SQLite with FTS5, and
                optional Workers AI semantic search, Vectorize, and daily R2 backups.
              </p>
              <CodePanel
                dark
                beam
                title="Cloudflare Workers"
                copyText={`cp wrangler.toml.example wrangler.toml\nnpx wrangler login\nnpx wrangler d1 create agent-memvault-db\n# Paste database_id into wrangler.toml\nnpm run build\nnpx wrangler d1 migrations apply agent-memvault-db --remote\nnpx wrangler secret put MEMORY_TOKEN\nnpx wrangler deploy`}
                code={`cp wrangler.toml.example wrangler.toml
npx wrangler login
npx wrangler d1 create agent-memvault-db
# Paste database_id into wrangler.toml
npm run build
npx wrangler d1 migrations apply agent-memvault-db --remote
npx wrangler secret put MEMORY_TOKEN
npx wrangler deploy`}
              />
            </KineticReveal>
          </section>

          <section id="docker" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">Run with Docker</h2>
              <div className="my-3">
                <CodePanel
                  title="docker-compose.yml"
                  copyText="MEMORY_TOKEN=your-strong-random-token-here docker compose up -d"
                  code="MEMORY_TOKEN=your-strong-random-token-here docker compose up -d"
                />
              </div>
              <p>
                Data persists inside the <code>memvault_data</code> volume mounted at{' '}
                <code>/data/memvault.db</code>. Set <code>PUBLIC_URL</code> when placing Docker
                behind a reverse proxy or HTTPS domain.
              </p>
            </KineticReveal>
          </section>

          <section id="security" className="scroll-mt-[84px]">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">Security notes</h2>
              <ul>
                <li>Never commit <code>wrangler.toml</code>, <code>.env</code>, <code>.dev.vars</code>, or <code>*.db</code> files. All are listed in <code>.gitignore</code>.</li>
                <li>Keep your Owner Token (<code>mv_...</code>) private and mint a scoped <code>amk_</code> key per AI tool instead.</li>
                <li>Prefer <code>propose</code> access for untrusted or newly connected agents so writes pause inside your Review queue.</li>
                <li>Sixteen built-in secret regex patterns block API keys, private keys, JWTs, DB passwords, and tokens before they ever reach SQLite or D1.</li>
              </ul>
            </KineticReveal>
          </section>
        </article>
      </div>
    </Layout>
  );
}
