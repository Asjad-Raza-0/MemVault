import { useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRightLeft,
  Cloud,
  Database,
  GitBranch,
  Lock,
  ShieldCheck,
  Smartphone,
  TerminalSquare,
} from 'lucide-react';
import { CopyButton } from '../CopyButton';

interface AgentNode {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  transport: string;
  cmd: string;
  handoff: string;
}

const LEFT_AGENTS: AgentNode[] = [
  {
    id: 'claude',
    label: 'Claude Code',
    sub: 'CLI agent',
    x: 108,
    y: 52,
    transport: 'HTTP /mcp + Bearer',
    cmd: 'agent-memvault connect claude',
    handoff: 'Saved decision #19: "Store dedupe keys for 72h" & session handoff.',
  },
  {
    id: 'agy',
    label: 'Antigravity',
    sub: 'CLI & IDE',
    x: 108,
    y: 128,
    transport: 'HTTP /mcp + Bearer',
    cmd: 'agent-memvault connect agy',
    handoff: 'Called get_context("checkout-api") -> loaded constraints in ~420 tokens.',
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    sub: 'Terminal',
    x: 108,
    y: 204,
    transport: 'HTTP /mcp + Bearer',
    cmd: 'agent-memvault connect opencode',
    handoff: 'Proposed gotcha #14: "Never retry 4xx webhook payloads."',
  },
  {
    id: 'codex',
    label: 'Codex',
    sub: 'CLI & App',
    x: 108,
    y: 280,
    transport: '~/.codex/config.toml',
    cmd: 'agent-memvault connect codex',
    handoff: 'Picked up next_steps and verified idempotency tests before DNS cutover.',
  },
];

const RIGHT_TARGETS = [
  {
    id: 'cursor',
    label: 'Cursor & Windsurf',
    sub: 'IDE MCP',
    x: 692,
    y: 52,
    icon: TerminalSquare,
    detail: 'Safely merges ~/.cursor/mcp.json & Windsurf mcp_config.json without touching existing servers.',
  },
  {
    id: 'cloud',
    label: 'Claude.ai & ChatGPT',
    sub: 'OAuth 2.1',
    x: 692,
    y: 128,
    icon: Cloud,
    detail: 'Remote HTTPS connector on your own free Cloudflare Worker with PKCE + Dynamic Registration.',
  },
  {
    id: 'secrets',
    label: '16 Secret Blockers',
    sub: 'Pre-write gate',
    x: 692,
    y: 204,
    icon: ShieldCheck,
    detail: 'Rejects private keys, tokens, JWTs, and DB URLs with passwords before reaching disk.',
  },
  {
    id: 'telegram',
    label: 'Telegram Guard',
    sub: 'Approvals',
    x: 692,
    y: 280,
    icon: Smartphone,
    detail: 'Approve proposed notes, OAuth links, and bulk deletes straight from your phone.',
  },
];

const HUB_X = 400;
const HUB_Y = 166;

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const cx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
}

/**
 * 21st.dev Animated Beam Integration Hub (centerpiece showcase section):
 * Connects local CLIs/IDEs into the central MemVault vault and radiates out
 * to IDEs, OAuth web apps, secret blockers, and Telegram Guard via live beams.
 */
export function AnimatedBeamHub() {
  const [selectedId, setSelectedId] = useState<string>('claude');
  const [pulseCount, setPulseCount] = useState(0);

  const activeAgent = LEFT_AGENTS.find((a) => a.id === selectedId);
  const activeRight = RIGHT_TARGETS.find((r) => r.id === selectedId);

  function triggerHandoff() {
    const idx = LEFT_AGENTS.findIndex((a) => a.id === selectedId);
    const next = LEFT_AGENTS[(idx + 1) % LEFT_AGENTS.length];
    setSelectedId(next.id);
    setPulseCount((c) => c + 1);
  }

  return (
    <div className="space-y-5">
      {/* Main interactive canvas */}
      <div className="relative overflow-hidden rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-surface)] p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-[13px] leading-[1.45] text-[var(--ink-muted)] sm:items-center">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--ink-acc)] sm:mt-0" aria-hidden="true" />
            <span>Click any node to trace its connection and simulated memory handoff</span>
          </div>
          <button
            type="button"
            onClick={triggerHandoff}
            className="inline-flex cursor-pointer items-center gap-2 rounded-none border border-[var(--ink-border)] bg-[var(--ink-bg)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--ink-fg)] transition-colors hover:border-[var(--ink-acc)] hover:text-[var(--ink-acc)]"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Simulate handoff
          </button>
        </div>

        {/* Desktop / tablet interactive SVG beam diagram */}
        <div className="hidden md:block">
          <svg
            viewBox="0 0 800 332"
            className="h-auto w-full"
            role="img"
            aria-label="Animated integration hub showing AI coding agents connecting to MemVault SQLite or Cloudflare D1 vault and radiating out to IDEs, cloud web apps, secret blockers, and Telegram Guard"
          >
            <defs>
              <radialGradient id="mv-hub-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(217, 119, 87, 0.34)" />
                <stop offset="100%" stopColor="rgba(217, 119, 87, 0)" />
              </radialGradient>
            </defs>

            {/* Ambient hub glow */}
            <circle cx={HUB_X} cy={HUB_Y} r="108" fill="url(#mv-hub-glow)" />

            {/* Left beams: Agents -> Vault */}
            {LEFT_AGENTS.map((a, i) => {
              const d = bezierPath(a.x + 86, a.y, HUB_X - 72, HUB_Y);
              const isSelected = selectedId === a.id;
              return (
                <g key={a.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={isSelected ? 'rgba(217, 119, 87, 0.48)' : 'rgba(198, 192, 180, 0.16)'}
                    strokeWidth={isSelected ? 2 : 1.2}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={isSelected ? '#D97757' : 'rgba(217, 119, 87, 0.55)'}
                    strokeWidth={isSelected ? 2.6 : 1.4}
                    strokeLinecap="round"
                    pathLength={100}
                    className="mv-beam-dash"
                    style={{ '--flow-duration': `${isSelected ? 1.55 : 2.9 + i * 0.35}s` } as CSSProperties}
                  />
                </g>
              );
            })}

            {/* Right beams: Vault -> Outputs & Guardrails */}
            {RIGHT_TARGETS.map((r, i) => {
              const d = bezierPath(HUB_X + 72, HUB_Y, r.x - 86, r.y);
              const isSelected = selectedId === r.id || Boolean(activeAgent);
              return (
                <g key={r.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={selectedId === r.id ? 'rgba(217, 119, 87, 0.52)' : 'rgba(198, 192, 180, 0.16)'}
                    strokeWidth={selectedId === r.id ? 2 : 1.2}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={selectedId === r.id ? '#D97757' : isSelected ? 'rgba(101, 181, 139, 0.48)' : 'rgba(198, 192, 180, 0.28)'}
                    strokeWidth={selectedId === r.id ? 2.6 : 1.3}
                    strokeLinecap="round"
                    pathLength={100}
                    className="mv-beam-dash"
                    style={{ '--flow-duration': `${selectedId === r.id ? 1.6 : 3.2 + i * 0.3}s` } as CSSProperties}
                  />
                </g>
              );
            })}

            {/* Center hub pulse ring */}
            <circle
              cx={HUB_X}
              cy={HUB_Y}
              r="64"
              fill="none"
              stroke="rgba(217, 119, 87, 0.42)"
              strokeWidth="1"
              className="mv-pulse-ring"
              style={{ transformOrigin: `${HUB_X}px ${HUB_Y}px` }}
            />

            {/* Center MemVault node */}
            <g>
              <rect
                x={HUB_X - 72}
                y={HUB_Y - 46}
                width="144"
                height="92"
                rx="3"
                fill="#141413"
                stroke="#D97757"
                strokeWidth="1.5"
              />
              {/* Isometric cube logo */}
              <g transform={`translate(${HUB_X - 13}, ${HUB_Y - 34})`} fill="none" stroke="#D97757" strokeWidth="1.7" strokeLinejoin="round">
                <path d="M13 2 3 7.2v10.6L13 23l10-5.2V7.2L13 2z" />
                <path d="M3 7.2 13 12.5l10-5.3M13 12.5V23" />
              </g>
              <text x={HUB_X} y={HUB_Y + 12} textAnchor="middle" fill="#FAF9F6" fontFamily="Newsreader, Georgia, serif" fontSize="16.5" fontWeight="600">
                MemVault
              </text>
              <text x={HUB_X} y={HUB_Y + 30} textAnchor="middle" fill="#9A9387" fontFamily="JetBrains Mono, monospace" fontSize="10.2">
                SQLite / D1 · 40 tools
              </text>
            </g>

            {/* Left agent nodes */}
            {LEFT_AGENTS.map((a) => {
              const active = selectedId === a.id;
              return (
                <g
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${a.label}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(a.id);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={a.x - 86}
                    y={a.y - 25}
                    width="172"
                    height="50"
                    rx="2"
                    fill={active ? '#24211D' : '#141413'}
                    stroke={active ? '#D97757' : '#34312C'}
                    strokeWidth={active ? 1.5 : 1}
                  />
                  <circle cx={a.x - 66} cy={a.y} r="4" fill={active ? '#D97757' : '#65B58B'} />
                  <text x={a.x - 53} y={a.y - 2} fill="#FAF9F6" fontFamily="DM Sans, sans-serif" fontSize="13.5" fontWeight="600">
                    {a.label}
                  </text>
                  <text x={a.x - 53} y={a.y + 14} fill="#9A9387" fontFamily="JetBrains Mono, monospace" fontSize="10">
                    {a.sub}
                  </text>
                </g>
              );
            })}

            {/* Right target nodes */}
            {RIGHT_TARGETS.map((r) => {
              const active = selectedId === r.id;
              return (
                <g
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${r.label}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(r.id);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={r.x - 86}
                    y={r.y - 25}
                    width="172"
                    height="50"
                    rx="2"
                    fill={active ? '#24211D' : '#141413'}
                    stroke={active ? '#D97757' : '#34312C'}
                    strokeWidth={active ? 1.5 : 1}
                  />
                  <text x={r.x - 68} y={r.y - 2} fill="#FAF9F6" fontFamily="DM Sans, sans-serif" fontSize="13" fontWeight="600">
                    {r.label}
                  </text>
                  <text x={r.x - 68} y={r.y + 14} fill="#9A9387" fontFamily="JetBrains Mono, monospace" fontSize="10">
                    {r.sub}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Mobile compact stacked hub */}
        <div className="space-y-3 md:hidden">
          <div className="grid grid-cols-2 gap-2">
            {LEFT_AGENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedId(a.id)}
                className={`cursor-pointer rounded-[var(--r)] border px-3 py-2.5 text-left transition-colors ${
                  selectedId === a.id
                    ? 'border-[var(--ink-acc)] bg-[var(--ink-surface-2)] text-[var(--ink-fg)]'
                    : 'border-[var(--ink-border)] bg-[var(--ink-bg)] text-[var(--ink-muted)]'
                }`}
              >
                <div className="text-[13px] font-semibold text-[var(--ink-fg)]">{a.label}</div>
                <div className="font-mono text-[10.5px] text-[var(--ink-subtle)]">{a.sub}</div>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-center gap-2.5 rounded-[var(--r)] border border-[var(--ink-acc)] bg-[var(--ink-bg)] py-3 text-[var(--ink-fg)]">
            <Database className="h-4 w-4 text-[var(--ink-acc)]" aria-hidden="true" />
            <span className="font-serif text-[16px] font-semibold">MemVault</span>
            <span className="font-mono text-[11px] text-[var(--ink-subtle)]">SQLite / D1</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {RIGHT_TARGETS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`cursor-pointer rounded-[var(--r)] border px-3 py-2.5 text-left transition-colors ${
                  selectedId === r.id
                    ? 'border-[var(--ink-acc)] bg-[var(--ink-surface-2)] text-[var(--ink-fg)]'
                    : 'border-[var(--ink-border)] bg-[var(--ink-bg)] text-[var(--ink-muted)]'
                }`}
              >
                <div className="text-[12.5px] font-semibold text-[var(--ink-fg)]">{r.label}</div>
                <div className="font-mono text-[10.5px] text-[var(--ink-subtle)]">{r.sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Live inspector readout */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${selectedId}-${pulseCount}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 flex flex-col gap-3 rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-bg)] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            {activeAgent ? (
              <>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="font-serif text-[16px] font-medium text-[var(--ink-fg)]">
                      {activeAgent.label}
                    </span>
                    <span className="font-mono text-[11.5px] text-[var(--ink-acc)]">
                      {activeAgent.transport}
                    </span>
                  </div>
                  <p className="!m-0 text-[13.5px] text-[var(--ink-muted)]">{activeAgent.handoff}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <code className="!border-[var(--ink-border)] !bg-[var(--ink-surface)] !px-2.5 !py-1.5 text-[12px] text-[var(--ink-fg)]">
                    {activeAgent.cmd}
                  </code>
                  <CopyButton text={activeAgent.cmd} dark />
                </div>
              </>
            ) : activeRight ? (
              <div className="flex items-start gap-3">
                <activeRight.icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ink-acc)]" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-[16px] font-medium text-[var(--ink-fg)]">
                      {activeRight.label}
                    </span>
                    <span className="font-mono text-[11.5px] text-[var(--ink-subtle)]">{activeRight.sub}</span>
                  </div>
                  <p className="!m-0 text-[13.5px] text-[var(--ink-muted)]">{activeRight.detail}</p>
                </div>
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Compact transport guarantee strip */}
      <div className="grid grid-cols-1 gap-3 text-[13px] text-[var(--ink-muted)] sm:grid-cols-3">
        <div className="flex items-center gap-2.5 rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-surface)] px-4 py-2.5">
          <Lock className="h-4 w-4 shrink-0 text-[var(--ink-acc)]" aria-hidden="true" />
          <span>Zero central DB — your laptop or D1</span>
        </div>
        <div className="flex items-center gap-2.5 rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-surface)] px-4 py-2.5">
          <GitBranch className="h-4 w-4 shrink-0 text-[var(--ink-acc)]" aria-hidden="true" />
          <span>Typed memory links &amp; version history</span>
        </div>
        <div className="flex items-center gap-2.5 rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-surface)] px-4 py-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--ink-acc)]" aria-hidden="true" />
          <span>Scoped per-tool <code>amk_</code> keys + RBAC</span>
        </div>
      </div>
    </div>
  );
}
