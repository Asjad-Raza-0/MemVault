import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Cpu,
  KeyRound,
  Network,
  ShieldCheck,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { CodePanel } from '../components/CodePanel';
import { InteractiveGridBackground } from '../components/ui/InteractiveGridBackground';
import { MagneticButton } from '../components/ui/MagneticButton';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { InteractiveTerminal } from '../components/ui/InteractiveTerminal';
import { AnimatedBeamHub } from '../components/ui/AnimatedBeamHub';
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import {
  JOURNAL_EASE,
  KineticReveal,
  NumberTicker,
  ParallaxFrame,
} from '../components/ui/KineticReveal';
import { DemoShowcase } from '../components/sections/DemoShowcase';
import { VaultBentoShowcase } from '../components/sections/VaultBentoShowcase';
import { TelegramMock } from '../components/sections/TelegramMock';
import { CLIENTS, isLocalUrl, normalizeUrl } from '../data/clients';
import { PROMPTS } from '../data/prompts';

const SAMPLE_BRIEFING = `# Project: checkout-api [active]
Goal: Move webhook handlers off Express onto edge workers.

## Last session (2h ago, claude-code)
Completed: Ported signature verifier and retry queue.
Next steps: Run idempotency tests before switching DNS.

## Constraints & things to avoid
- [#14] Never retry 4xx webhook payloads (pinned)
  Upstream marks bad payloads terminal immediately.

## Decisions
- [#19] Store dedupe keys for 72 hours (opencode)
  Matches provider retry window without extra storage.`;

const SECURITY_RULES = [
  {
    title: 'Zero telemetry',
    body: 'MemVault sends no analytics, usage metrics, or error reports anywhere.',
  },
  {
    title: '16 secret blockers',
    body: (
      <>
        Rejects private keys, <code>sk-</code>, Stripe live keys, <code>amk_/amo_</code> tokens,
        GitHub/npm/HuggingFace/SendGrid tokens, AWS <code>AKIA</code>, Google <code>AIza</code>,
        Slack <code>xox</code>, JWTs, Telegram tokens, DB URLs with passwords, Bearer tokens, and
        credential assignments before saving.
      </>
    ),
  },
  {
    title: 'PII review queue',
    body: 'Non-owner writes containing email addresses, phone numbers, SSN-like numbers, or Luhn-valid card numbers pause in Review until approved.',
  },
  {
    title: 'OAuth 2.1 + PKCE',
    body: 'Remote connectors authenticate with Dynamic Client Registration, Client ID Metadata Documents, PKCE, and rotating refresh tokens.',
  },
  {
    title: 'Update alerts & backups',
    body: (
      <>
        Dashboard, CLI, and Telegram notify you when a newer release ships — update via{' '}
        <code>agent-memvault update</code>. Local SQLite auto-saves daily JSON backups (14 kept)
        with graph links and full version history.
      </>
    ),
  },
];

export function HomePage() {
  const [urlValue, setUrlValue] = useState('http://127.0.0.1:3131/mcp');
  const [activeClientId, setActiveClientId] = useState('auto');
  const [activePromptId, setActivePromptId] = useState('local');

  const normalizedUrl = normalizeUrl(urlValue);
  const local = isLocalUrl(normalizedUrl);
  const activeClient = CLIENTS.find((c) => c.id === activeClientId) ?? CLIENTS[0];
  const clientCode = activeClient.getCode(normalizedUrl, local);
  const activePrompt = PROMPTS.find((p) => p.id === activePromptId) ?? PROMPTS[0];

  return (
    <Layout
      navLinks={[
        { label: 'Demo', href: '#demo' },
        { label: 'Hub', href: '#hub' },
        { label: 'Tokens', href: '#tokens' },
        { label: 'Connect', href: '#setup' },
        { label: 'Prompts', href: '#prompts' },
        { label: 'Hosting', href: '#hosting' },
        { label: 'Docs', href: 'docs.html' },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
      ]}
      mobileLinks={[
        { label: 'Watch 24s / 30s demo', href: '#demo' },
        { label: 'Interactive integration hub', href: '#hub' },
        { label: 'Inside MemVault', href: '#inside' },
        { label: 'Where to get your token', href: '#tokens' },
        { label: 'Connect any client', href: '#setup' },
        { label: 'Coding-agent prompts', href: '#prompts' },
        { label: 'Local vs Cloudflare', href: '#hosting' },
        { label: 'Telegram approvals', href: '#telegram' },
        { label: 'Documentation', href: 'docs.html' },
        { label: 'Privacy', href: 'privacy.html' },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
      ]}
      footerLinks={[
        { label: 'Documentation', href: 'docs.html' },
        { label: 'Tokens', href: '#tokens' },
        { label: 'Agent prompts', href: '#prompts' },
        { label: 'Client setup', href: '#setup' },
        { label: 'Privacy', href: 'privacy.html' },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
        { label: 'npm: agent-memvault', href: 'https://www.npmjs.com/package/agent-memvault' },
      ]}
    >
      {/* 1. Opening Hero (Warm Ivory Parchment + Interactive Grid & Ambient Particles) */}
      <section className="mv-band mv-grain relative overflow-hidden py-16 lg:py-[86px]">
        <InteractiveGridBackground variant="light" particles />
        <div className="mv-wrap relative z-[1] grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
          <div className="min-w-0">
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.62, ease: JOURNAL_EASE }}
              className="mv-h1"
            >
              Shared memory for every AI coding agent, kept on your machine
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.62, delay: 0.08, ease: JOURNAL_EASE }}
              className="max-w-[54ch] text-[clamp(1rem,1.45vw,1.15rem)] leading-[1.58] text-[var(--muted)]"
            >
              Run one Model Context Protocol server locally with built-in SQLite, or deploy free to
              your own Cloudflare account. Claude Code, Antigravity, OpenCode, Cursor, Codex, and
              Gemini CLI pick up exactly where the last tool stopped.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.56, delay: 0.16, ease: JOURNAL_EASE }}
              className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap"
            >
              <MagneticButton href="#prompts" className="mv-btn mv-btn-primary">
                <span>Copy agent setup prompt</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </MagneticButton>
              <a className="mv-btn w-full sm:w-auto" href="docs.html">
                Read full guide
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.58, delay: 0.24, ease: JOURNAL_EASE }}
              className="mt-7 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--border)] pt-5 text-[13.5px] text-[var(--subtle)]"
            >
              <span>
                <strong className="font-semibold text-[var(--fg)]">
                  <NumberTicker value={0} prefix="$" />
                </strong>{' '}
                free &amp; MIT
              </span>
              <span>
                <strong className="font-semibold text-[var(--fg)]">
                  <NumberTicker value={40} />
                </strong>{' '}
                MCP tools
              </span>
              <span>
                <strong className="font-semibold text-[var(--fg)]">
                  <NumberTicker value={16} />
                </strong>{' '}
                secret blockers
              </span>
              <span>
                <strong className="font-semibold text-[var(--fg)]">v3.5.1</strong> · Node ≥ 22.5
              </span>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.68, delay: 0.14, ease: JOURNAL_EASE }}
            className="min-w-0"
          >
            <InteractiveTerminal />
          </motion.div>
        </div>
      </section>

      {/* 2. Demo Showcase (Warm Stone + Parallax TiltFrame + BorderBeam) */}
      <section id="demo" className="mv-band mv-band-stone py-12 lg:py-[60px]">
        <div className="mv-wrap">
          <ParallaxFrame offset={18}>
            <DemoShowcase />
          </ParallaxFrame>
        </div>
      </section>

      {/* 3. NEW Showcase Section: Animated Beam Integration Hub (Inverted Near-Black Slate) */}
      <section id="hub" className="mv-band mv-band-ink mv-grain relative overflow-hidden !py-14 lg:!py-16">
        <InteractiveGridBackground variant="ink" particles />
        <div className="mv-wrap relative z-[1]">
          <KineticReveal className="mb-7 max-w-[64ch]">
            <h2 className="mv-h2">One local vault wired to every coding tool you use</h2>
            <p className="!mb-0">
              Switch between terminals, editors, and cloud web apps mid-task. Every client reads the
              same structured briefing, respects the same permissions, and routes sensitive writes
              through one gate.
            </p>
          </KineticReveal>

          <KineticReveal delay={0.08}>
            <AnimatedBeamHub />
          </KineticReveal>
        </div>
      </section>

      {/* 4. How a session flows (Warm Ivory Parchment) */}
      <section className="mv-band">
        <div className="mv-wrap">
          <KineticReveal className="mb-8 max-w-[64ch]">
            <h2 className="mv-h2">Stop re-explaining your codebase every time you switch tools</h2>
            <p className="!mb-0">
              Every coding session resets to a blank slate. MemVault gives every agent a structured,
              token-budgeted research notebook that persists across chats, repositories, and tools.
            </p>
          </KineticReveal>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
            <KineticReveal className="min-w-0">
              <SpotlightCard className="rounded-[var(--r)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="p-6">
                  <h3 className="mv-h3 mb-3">The three-step loop</h3>
                  <ul className="m-0 list-none p-0">
                    <li className="border-b border-[var(--border)] pb-4">
                      <strong className="mb-1 block font-serif text-[1.08rem] font-medium text-[var(--fg)]">
                        Start with get_context
                      </strong>
                      <span className="text-[14.5px] text-[var(--muted)]">
                        Pass your repo slug and receive a compact briefing sized to a token budget:
                        constraints, decisions, gotchas, open todos, and the previous session
                        handoff.
                      </span>
                    </li>
                    <li className="border-b border-[var(--border)] py-4">
                      <strong className="mb-1 block font-serif text-[1.08rem] font-medium text-[var(--fg)]">
                        Record durable facts with remember
                      </strong>
                      <span className="text-[14.5px] text-[var(--muted)]">
                        Save decisions with rationale, platform traps, and user preferences. Sixteen
                        secret patterns are rejected outright before touching disk.
                      </span>
                    </li>
                    <li className="pt-4">
                      <strong className="mb-1 block font-serif text-[1.08rem] font-medium text-[var(--fg)]">
                        Hand off with save_session
                      </strong>
                      <span className="text-[14.5px] text-[var(--muted)]">
                        Summarize what finished, concrete next steps, and open questions so the next
                        tool starts informed — even on another IDE.
                      </span>
                    </li>
                  </ul>
                </div>
              </SpotlightCard>
            </KineticReveal>

            <KineticReveal delay={0.1} className="min-w-0">
              <CodePanel
                dark
                beam
                title="Sample briefing returned by get_context"
                meta="~420 tokens"
                code={SAMPLE_BRIEFING}
              />
            </KineticReveal>
          </div>
        </div>
      </section>

      {/* 5. NEW Interactive Bento Showcase (Warm Stone) */}
      <section id="inside" className="mv-band mv-band-stone">
        <div className="mv-wrap">
          <KineticReveal className="mb-8 max-w-[66ch]">
            <h2 className="mv-h2">Try the core guardrails right here</h2>
            <p className="!mb-0">
              Explore a live preview of MemVault’s star-universe knowledge graph, token-budget
              packing, 16-pattern secret scanner, and scoped <code>amk_</code> access matrix —
              running 100% in your browser.
            </p>
          </KineticReveal>
          <KineticReveal delay={0.08}>
            <VaultBentoShowcase />
          </KineticReveal>
        </div>
      </section>

      {/* 6. Where to get YOUR_TOKEN (Warm Ivory Parchment) */}
      <section id="tokens" className="mv-band">
        <div className="mv-wrap">
          <KineticReveal className="mb-8 max-w-[64ch]">
            <h2 className="mv-h2">
              Where to get <code>YOUR_TOKEN</code>
            </h2>
            <p className="!mb-0">
              Every command uses either your Owner Token (<code>mv_...</code>), a scoped agent key (
              <code>amk_...</code>), or OAuth 2.1 for cloud web apps. Pick your setup below.
            </p>
          </KineticReveal>

          <KineticReveal delay={0.06}>
            <div className="grid grid-cols-1 border border-[var(--border)] bg-[var(--bg)] md:grid-cols-2">
              <SpotlightCard className="border-b border-[var(--border)] md:border-r">
                <div className="p-6">
                  <h3 className="mv-h3">
                    Localhost owner token (<code>mv_...</code>)
                  </h3>
                  <p className="mb-3 text-[14.5px]">
                    Generated automatically on first run and stored in{' '}
                    <code>~/.memvault/config.json</code> (mode <code>0600</code>). Print it anytime,
                    or pass <code>--raw</code> inside scripts.
                  </p>
                  <CodePanel
                    title="Print your local token"
                    copyText="agent-memvault token"
                    code={`agent-memvault token\nagent-memvault token --raw   # bare token only`}
                  />
                </div>
              </SpotlightCard>

              <SpotlightCard className="border-b border-[var(--border)]">
                <div className="p-6">
                  <h3 className="mv-h3">
                    Scoped agent key (<code>amk_...</code>)
                  </h3>
                  <p className="mb-3 text-[14.5px]">
                    Recommended for daily use. Mint a least-privilege key per tool (
                    <code>read</code>, <code>propose</code>, or <code>write</code> per project) in
                    your dashboard under <strong>Access → New key</strong>.
                  </p>
                  <CodePanel
                    title="Open your dashboard"
                    copyText="http://127.0.0.1:3131/app"
                    copyLabel="Copy URL"
                    code={`http://127.0.0.1:3131/app\n→ Unlock with mv_... token\n→ Access → New key (shown once — copy immediately)`}
                  />
                </div>
              </SpotlightCard>

              <SpotlightCard className="border-b border-[var(--border)] md:border-b-0 md:border-r">
                <div className="p-6">
                  <h3 className="mv-h3">
                    Cloudflare &amp; Docker (<code>MEMORY_TOKEN</code>)
                  </h3>
                  <p className="mb-3 text-[14.5px]">
                    Generate any random string of 16+ characters (prefix with <code>mv_</code>) and
                    store it as your Worker secret or Docker environment variable.
                  </p>
                  <CodePanel
                    title="Generate a strong token"
                    copyText={`node -e "console.log('mv_'+require('crypto').randomBytes(24).toString('base64url'))"`}
                    wrap="cmd"
                    code={`node -e "console.log('mv_'+require('crypto')\n  .randomBytes(24).toString('base64url'))"\nnpx wrangler secret put MEMORY_TOKEN`}
                  />
                </div>
              </SpotlightCard>

              <SpotlightCard>
                <div className="p-6">
                  <h3 className="mv-h3">Cloud web apps (no token needed)</h3>
                  <p className="mb-3 text-[14.5px]">
                    <strong>Claude.ai, ChatGPT, and Lovable</strong> use built-in{' '}
                    <strong>OAuth 2.1 + PKCE</strong> over HTTPS. Deploy MemVault to your own free
                    Cloudflare Worker and approve sign-in from your dashboard or Telegram.
                  </p>
                  <CodePanel
                    title="Remote connector URL"
                    copyText="agent-memvault deploy"
                    copyLabel="Copy deploy"
                    code={`https://YOUR-WORKER.workers.dev/mcp\nAuth: OAuth 2.1 (Dynamic Registration + PKCE)`}
                  />
                </div>
              </SpotlightCard>
            </div>
          </KineticReveal>

          <div className="mv-note">
            <strong>Shortcut:</strong> Running locally? You rarely need to copy tokens by hand —{' '}
            <code>agent-memvault connect all</code> reads <code>~/.memvault/config.json</code>{' '}
            automatically, and <code>agent-memvault configure all</code> prints every command
            pre-filled with your real token.
          </div>
        </div>
      </section>

      {/* 7. Interactive Client Setup (Warm Stone) */}
      <section id="setup" className="mv-band mv-band-stone">
        <div className="mv-wrap">
          <KineticReveal className="mb-7 max-w-[64ch]">
            <h2 className="mv-h2">Connect any tool in one line</h2>
            <p className="!mb-0">
              Pick your client below. Paste a Cloudflare Worker URL to update every snippet live —
              bare origins automatically gain <code>/mcp</code>.
            </p>
          </KineticReveal>

          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label htmlFor="mcp-url-input" className="text-[13.5px] font-medium text-[var(--muted)]">
              Server URL
            </label>
            <input
              id="mcp-url-input"
              type="url"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              placeholder="http://127.0.0.1:3131/mcp"
              inputMode="url"
              autoComplete="off"
              className="min-h-[42px] w-full max-w-[460px] flex-1 basis-[240px] rounded-none border border-[var(--border-hi)] bg-[var(--bg)] px-3 py-2 font-mono text-[13.5px] leading-[1.3] text-[var(--fg)] focus:border-[var(--acc)] focus:outline-2 focus:outline-[var(--acc)]"
            />
            <span className="font-mono text-[12px] text-[var(--subtle)]">{activeClient.transport}</span>
          </div>

          <AnimatedTabs
            layoutGroup="client-tabs"
            ariaLabel="MCP client setup"
            activeId={activeClientId}
            onChange={setActiveClientId}
            items={CLIENTS.map((c) => ({ id: c.id, label: c.label }))}
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeClientId}-${normalizedUrl}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: JOURNAL_EASE }}
            >
              <CodePanel
                title={activeClient.descParts.map((part, i) =>
                  typeof part === 'string' ? part : <code key={i}>{part.code}</code>,
                )}
                code={clientCode}
                copyText={clientCode}
              />
            </motion.div>
          </AnimatePresence>

          <p className="mt-4 text-[14px]">
            First time connecting? Follow the <a href="docs.html#first-time">60-second setup guide</a>,
            add <code>--via-stdio</code> to auto-start MemVault on agent launch, or run{' '}
            <code>agent-memvault doctor</code> to verify.
          </p>
        </div>
      </section>

      {/* 8. Coding-Agent Setup Prompts (Warm Ivory Parchment) */}
      <section id="prompts" className="mv-band">
        <div className="mv-wrap">
          <KineticReveal className="mb-7 max-w-[64ch]">
            <h2 className="mv-h2">Let any coding agent set it up for you</h2>
            <p className="!mb-0">
              Copy one of these prompts directly into Claude Code, Antigravity, Codex, OpenCode,
              Cursor, or Gemini CLI. Each prompt handles setup, verification, and safe token
              handling without leaking credentials.
            </p>
          </KineticReveal>

          <AnimatedTabs
            layoutGroup="prompt-tabs"
            ariaLabel="Coding agent prompts"
            activeId={activePromptId}
            onChange={setActivePromptId}
            items={PROMPTS.map((p) => ({ id: p.id, label: p.label }))}
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={activePrompt.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: JOURNAL_EASE }}
            >
              <CodePanel
                title={activePrompt.desc}
                code={activePrompt.text}
                copyText={activePrompt.text}
                copyLabel={activePrompt.copyLabel}
                wrap="text"
              />
            </motion.div>
          </AnimatePresence>

          <div className="mt-6">
            <a className="mv-btn" href="docs.html#agent-prompts">
              Open all prompts in docs
            </a>
          </div>
        </div>
      </section>

      {/* 9. Free hosting comparison (Warm Stone) */}
      <section id="hosting" className="mv-band mv-band-stone">
        <div className="mv-wrap">
          <KineticReveal className="mb-8 max-w-[64ch]">
            <h2 className="mv-h2">Two free ways to run, zero central database</h2>
            <p className="!mb-0">
              Your notes never live on someone else’s server. Start locally for speed and
              simplicity, or deploy into your own free Cloudflare account when cloud web apps need
              an HTTPS URL.
            </p>
          </KineticReveal>

          <KineticReveal delay={0.06}>
            <div className="mv-table-wrap">
              <table className="mv-table">
                <thead>
                  <tr>
                    <th>Aspect</th>
                    <th>Localhost (agent-memvault)</th>
                    <th>Your own Cloudflare Workers</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Monthly cost</td>
                    <td className="good">$0</td>
                    <td className="good">$0 free tier</td>
                  </tr>
                  <tr>
                    <td>Where data lives</td>
                    <td>
                      <code>~/.memvault/memvault.db</code> on your computer
                    </td>
                    <td>Your own Cloudflare D1 database</td>
                  </tr>
                  <tr>
                    <td>Who can read it</td>
                    <td>Only you</td>
                    <td>Only your Cloudflare account</td>
                  </tr>
                  <tr>
                    <td>Best clients</td>
                    <td>Claude Code, OpenCode, Cursor, Codex, Antigravity, Gemini CLI</td>
                    <td>All local tools plus Claude.ai, ChatGPT, and Lovable</td>
                  </tr>
                  <tr>
                    <td>Telegram approvals</td>
                    <td>Shared relay (Chat ID only) or private bot long polling</td>
                    <td>Shared relay (Chat ID only) or private bot 24/7 webhook</td>
                  </tr>
                  <tr>
                    <td>Search &amp; backups</td>
                    <td>SQLite FTS5 + daily local JSON backups (14 kept)</td>
                    <td>FTS5 + optional Workers AI, Vectorize &amp; R2 daily backups</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </KineticReveal>
        </div>
      </section>

      {/* 10. Telegram Approvals (Inverted Near-Black Slate) */}
      <section id="telegram" className="mv-band mv-band-ink mv-grain relative overflow-hidden">
        <InteractiveGridBackground variant="ink" particles={false} />
        <div className="mv-wrap relative z-[1] grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-12">
          <KineticReveal className="min-w-0">
            <h2 className="mv-h2">Approve sensitive actions from Telegram</h2>
            <p>
              Enable Telegram Guard to review proposed notes, new OAuth connections, project
              creation, bulk and permanent deletes, and live <code>/status</code> from your phone —
              plus release alerts when a new version ships on npm (<code>/mute</code> anytime).
            </p>
            <p>
              Send <code>/id</code> to{' '}
              <a href="https://t.me/TheMemVault_bot">@TheMemVault_bot</a> and paste the public relay
              URL (<code>https://memvault-telegram-relay.denver-bim.workers.dev</code>) with your
              numeric Chat ID, or supply your own free <code>@BotFather</code> token for direct long
              polling with zero relay.
            </p>
            <p className="text-[14px]">
              Privacy note: notification text passes through the shared relay in transit only and is
              never stored. Only short-lived button decisions (15 min) and numeric chat IDs for
              release broadcasts stay in KV.
            </p>
            <div className="mt-7">
              <MagneticButton href="docs.html#telegram" className="mv-btn mv-btn-on-ink">
                Telegram setup steps
              </MagneticButton>
            </div>
          </KineticReveal>

          <KineticReveal delay={0.1} className="min-w-0 lg:justify-self-end w-full flex justify-start lg:justify-end">
            <TelegramMock />
          </KineticReveal>
        </div>
      </section>

      {/* 11. Dashboard & Security Guarantees (Warm Ivory Parchment) */}
      <section className="mv-band">
        <div className="mv-wrap">
          <KineticReveal className="mb-8 max-w-[64ch]">
            <h2 className="mv-h2">
              Inspect, audit, and govern everything at <code>/app</code>
            </h2>
            <p className="!mb-0">
              Every install ships with a warm, fast web console so you can browse notes, inspect
              access scopes, and run backups without touching raw SQL.
            </p>
          </KineticReveal>

          <KineticReveal delay={0.05}>
            <div className="grid grid-cols-1 border border-[var(--border)] bg-[var(--bg)] lg:grid-cols-3">
              <SpotlightCard className="border-b border-[var(--border)] lg:border-b-0 lg:border-r">
                <div className="p-6">
                  <Cpu className="mb-3 h-5 w-5 text-[var(--acc)]" aria-hidden="true" />
                  <h3 className="mv-h3">40 MCP tools &amp; resources</h3>
                  <p className="!mb-0 text-[14.5px]">
                    Full curation lifecycle (<code>remember_batch</code>, <code>revert_memory</code>,{' '}
                    <code>restore_memory</code>, <code>export_rules_md</code>,{' '}
                    <code>get_related</code>, <code>check_duplicates</code>, <code>list_tags</code>)
                    plus <code>--tools=core</code> for a lean 11-tool profile, MCP Resources, and
                    session prompts.
                  </p>
                </div>
              </SpotlightCard>

              <SpotlightCard className="border-b border-[var(--border)] lg:border-b-0 lg:border-r">
                <div className="p-6">
                  <Network className="mb-3 h-5 w-5 text-[var(--acc)]" aria-hidden="true" />
                  <h3 className="mv-h3">Interactive knowledge graph</h3>
                  <p className="!mb-0 text-[14.5px]">
                    Explore projects, decisions, and typed links across your vault. Switch between
                    dark and light themes and jump anywhere with <code>Ctrl+K</code> /{' '}
                    <code>Cmd+K</code>.
                  </p>
                </div>
              </SpotlightCard>

              <SpotlightCard>
                <div className="p-6">
                  <KeyRound className="mb-3 h-5 w-5 text-[var(--acc)]" aria-hidden="true" />
                  <h3 className="mv-h3">Scoped keys &amp; RBAC</h3>
                  <p className="!mb-0 text-[14.5px]">
                    Mint per-tool <code>amk_</code> keys with <code>none</code>, <code>read</code>,{' '}
                    <code>propose</code>, or <code>write</code> grants per project, token budget
                    packs, optional expiry dates, and instant revocation.
                  </p>
                </div>
              </SpotlightCard>
            </div>
          </KineticReveal>

          <ul className="m-0 mt-10 list-none border-t border-[var(--border)] p-0">
            {SECURITY_RULES.map((rule, i) => (
              <KineticReveal key={rule.title} delay={i * 0.04} y={14}>
                <li className="grid grid-cols-1 gap-1.5 border-b border-[var(--border)] py-4 md:grid-cols-[220px_1fr] md:gap-6">
                  <strong className="inline-flex items-center gap-2 font-serif text-[1.08rem] font-medium text-[var(--fg)]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--acc)]" aria-hidden="true" />
                    {rule.title}
                  </strong>
                  <span className="text-[var(--muted)]">{rule.body}</span>
                </li>
              </KineticReveal>
            ))}
          </ul>
        </div>
      </section>

      {/* 12. Deploy Options (Warm Stone) */}
      <section className="mv-band mv-band-stone">
        <div className="mv-wrap grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-12">
          <KineticReveal className="min-w-0">
            <h2 className="mv-h2">Deploy once, own your archive forever</h2>
            <p>
              Start on localhost now, move to your own free Cloudflare Worker in minutes, or
              self-host with Docker on any VPS. Every mode speaks the exact same MCP protocol and
              exports portable JSON v3 bundles.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <MagneticButton href="docs.html#cloudflare" className="mv-btn mv-btn-primary">
                Cloudflare deploy guide
              </MagneticButton>
              <a className="mv-btn w-full sm:w-auto" href="docs.html#docker">
                Docker setup
              </a>
              <a className="mv-btn w-full sm:w-auto" href="docs.html#relay">
                Host relay bot
              </a>
            </div>
          </KineticReveal>

          <KineticReveal delay={0.1} className="min-w-0">
            <CodePanel
              dark
              beam
              title="Guided Cloudflare deploy"
              copyText="agent-memvault deploy"
              code={`$ agent-memvault deploy\nStep 1: Verify Cloudflare login (your account)\nStep 2: Create your D1 database & apply migrations\nStep 3: Set MEMORY_TOKEN secret and deploy\n\nFree URL: https://agent-memvault.<you>.workers.dev`}
            />
          </KineticReveal>
        </div>
      </section>
    </Layout>
  );
}
