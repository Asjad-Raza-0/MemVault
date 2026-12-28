import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { Layout } from '../components/Layout';
import { MobileToc, ScrollSpyNav, type TocItem } from '../components/ScrollSpyNav';
import { InteractiveGridBackground } from '../components/ui/InteractiveGridBackground';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { JOURNAL_EASE, KineticReveal } from '../components/ui/KineticReveal';

const TOC: TocItem[] = [
  { id: 'storage', label: 'Where your data lives' },
  { id: 'credentials', label: 'Credentials & tokens' },
  { id: 'outbound', label: 'Outbound connections' },
  { id: 'clients', label: 'Third-party AI clients' },
  { id: 'controls', label: 'Retention & deletion' },
  { id: 'contact', label: 'Changes & contact' },
];

export function PrivacyPage() {
  return (
    <Layout
      navLinks={[
        { label: 'Overview', href: 'index.html' },
        { label: 'Docs', href: 'docs.html' },
        { label: 'Privacy', href: 'privacy.html', current: true },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
      ]}
      mobileLinks={[
        { label: 'Overview', href: 'index.html' },
        { label: 'Documentation', href: 'docs.html' },
        { label: 'Privacy', href: 'privacy.html', current: true },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
      ]}
      footerLinks={[
        { label: 'Home', href: 'index.html' },
        { label: 'Documentation', href: 'docs.html' },
        { label: 'Privacy', href: 'privacy.html' },
        { label: 'GitHub', href: 'https://github.com/Asjad-Raza-0/MemVault' },
        { label: 'npm: agent-memvault', href: 'https://www.npmjs.com/package/agent-memvault' },
      ]}
    >
      <div className="relative border-b border-[var(--border)] bg-[var(--surface)]">
        <InteractiveGridBackground variant="light" particles={false} />
        <div className="mv-wrap relative z-[1] py-11">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, ease: JOURNAL_EASE }}
          >
            <h1 className="mv-h1 !mb-3 !max-w-none !text-[clamp(2.1rem,4vw,3rem)]">
              Privacy policy
            </h1>
            <p className="!mb-0 max-w-[66ch] text-[15.5px]">
              <strong>Effective date:</strong> December 28, 2026. MemVault (
              <code>agent-memvault</code>) is an open-source, self-hosted, local-first MCP server.
              Project maintainers do <strong>not</strong> operate a central database for your
              memories and do <strong>not</strong> collect telemetry, analytics, or advertising
              identifiers.
            </p>
          </motion.div>
        </div>
      </div>

      <div className="mv-wrap grid grid-cols-1 items-start gap-6 pb-20 pt-10 md:grid-cols-[230px_minmax(0,1fr)] md:gap-12 md:pb-24 md:pt-12">
        <ScrollSpyNav items={TOC} layoutGroup="privacy-toc" />

        <article className="mv-docs-body min-w-0">
          <MobileToc items={TOC} />

          {/* Summary guarantee strip */}
          <KineticReveal>
            <SpotlightCard className="mb-10 rounded-[var(--r)] border border-[var(--border-hi)] bg-[var(--surface)]">
              <div className="flex items-start gap-3 p-5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--acc)]" aria-hidden="true" />
                <div className="text-[14.5px] leading-[1.58] text-[var(--muted)]">
                  <strong className="text-[var(--fg)]">Short version:</strong> Your vault lives on
                  your machine (SQLite), inside your Docker volume, or inside your own Cloudflare
                  account (D1). Zero telemetry, zero ads, and full local export/delete control.
                </div>
              </div>
            </SpotlightCard>
          </KineticReveal>

          <section id="storage" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                1. Where your data lives
              </h2>
              <p>
                Your memories, projects, sessions, links, version history, API key hashes, and audit
                logs live exclusively in storage you control:
              </p>
              <ul>
                <li><strong>Local mode (default):</strong> SQLite on your machine (<code>~/.memvault/memvault.db</code> or <code>DB_PATH</code>), plus optional daily backups in <code>~/.memvault/backups/</code>.</li>
                <li><strong>Cloudflare Workers mode (optional):</strong> A D1 SQLite database inside <strong>your own</strong> Cloudflare account, with optional Workers AI, Vectorize, and R2 backups in the same account.</li>
                <li><strong>Docker mode (optional):</strong> A SQLite file inside your own mounted volume (e.g. <code>/data/memvault.db</code>).</li>
              </ul>
              <p>MemVault maintainers have no access to any of those databases.</p>
            </KineticReveal>
          </section>

          <section id="credentials" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                2. Credentials and tokens
              </h2>
              <ul>
                <li>Owner tokens (<code>MEMORY_TOKEN</code>, <code>MEMORY_TOKEN_2</code>) and scoped agent keys (<code>amk_...</code>) are read from environment variables or stored locally in <code>~/.memvault/config.json</code> (mode <code>0600</code>). API keys in the database are stored as SHA-256 hashes.</li>
                <li>A built-in secret blocker (16 patterns) refuses to save API keys, private keys, JWTs, database URLs with passwords, and similar credentials.</li>
                <li>Possible personal data (emails, phone numbers, SSN-like numbers, and Luhn-valid cards) written by non-owner keys is flagged for owner review when PII policy enforcement is enabled.</li>
              </ul>
            </KineticReveal>
          </section>

          <section id="outbound" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                3. Outbound network connections
              </h2>
              <ul>
                <li><strong>npm update check (optional):</strong> Fetches public metadata from <code>https://registry.npmjs.org/agent-memvault/latest</code>. No memories, tokens, project names, or user identifiers are sent. Set <code>CI=1</code> to disable.</li>
                <li><strong>Telegram Guard — Direct mode (optional):</strong> If you supply your own <code>TELEGRAM_BOT_TOKEN</code> and <code>TELEGRAM_CHAT_ID</code>, requests go directly to <code>https://api.telegram.org</code>.</li>
                <li><strong>Telegram Guard — Shared Relay mode (optional):</strong> If you opt in to <code>TELEGRAM_RELAY_URL</code>, notification text is forwarded in transit only and is <strong>never stored</strong>. Only short-lived button decisions (up to 15 minutes, deleted once polled) and numeric chat IDs for release broadcasts (opt out anytime via <code>/mute</code>) stay in Cloudflare KV. Use your own <code>@BotFather</code> token for zero-relay operation.</li>
                <li><strong>Cloudflare bindings (optional):</strong> When deployed on your own Cloudflare account with Workers AI, Vectorize, or R2 enabled, note text is sent only to your own account bindings.</li>
                <li><strong>Dashboard fonts:</strong> The web dashboard (<code>/app</code>) may request fonts from <code>fonts.googleapis.com</code> in your browser.</li>
              </ul>
            </KineticReveal>
          </section>

          <section id="clients" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                4. MCP clients and third-party AI providers
              </h2>
              <p>
                When you connect an AI client (Claude Code, Claude Desktop, Claude.ai, ChatGPT,
                Codex, OpenCode, Gemini CLI, Antigravity CLI, VS Code, Cursor, or Windsurf) to your
                MemVault server, any notes returned by MCP tools are processed by that client under
                its own privacy policy and terms.
              </p>
            </KineticReveal>
          </section>

          <section id="controls" className="mb-11 scroll-mt-[84px] border-b border-[var(--border)] pb-11">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                5. Data retention, export, and deletion
              </h2>
              <ul>
                <li><strong>Export:</strong> Use <code>export_memory</code> or <code>agent-memvault export</code> (JSON format 3), or <code>export_rules_md</code> (Markdown).</li>
                <li><strong>Redact:</strong> Use <code>redact_memory</code> to scrub sensitive text from a note and its version history.</li>
                <li><strong>Delete:</strong> Use <code>forget_memory</code>, <code>bulk_forget</code>, <code>delete_session</code>, or <code>delete_project</code>, or remove your local SQLite file / D1 database directly.</li>
                <li><strong>Shared relay:</strong> Send <code>/mute</code> in Telegram to stop release alerts; pending approval decisions expire within 15 minutes.</li>
              </ul>
            </KineticReveal>
          </section>

          <section id="contact" className="scroll-mt-[84px]">
            <KineticReveal>
              <h2 className="mv-h2 !max-w-none !text-[clamp(1.5rem,2.6vw,2rem)]">
                6. Children’s privacy, changes, and contact
              </h2>
              <p>
                MemVault is a developer tool not directed at children under 13 and does not knowingly
                collect personal information from children.
              </p>
              <p>
                Policy updates are tracked in{' '}
                <a href="https://github.com/Asjad-Raza-0/MemVault/blob/main/PRIVACY.md">
                  PRIVACY.md on GitHub
                </a>
                . For questions or security reports, open an issue at{' '}
                <a href="https://github.com/Asjad-Raza-0/MemVault/issues">
                  github.com/Asjad-Raza-0/MemVault/issues
                </a>
                .
              </p>
            </KineticReveal>
          </section>
        </article>
      </div>
    </Layout>
  );
}
