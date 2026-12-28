import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Network,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { SpotlightCard } from '../ui/SpotlightCard';
import { AnimatedTabs } from '../ui/AnimatedTabs';

/* ---------- 1. Mini Star-Universe Knowledge Graph ---------- */
interface GraphNode {
  id: number;
  label: string;
  kind: 'constraint' | 'decision' | 'gotcha' | 'session';
  agent: string;
  x: number;
  y: number;
  summary: string;
}

const GRAPH_NODES: GraphNode[] = [
  {
    id: 14,
    label: 'No 4xx retries',
    kind: 'constraint',
    agent: 'claude-code',
    x: 132,
    y: 86,
    summary: 'Never retry 4xx webhook payloads — upstream marks bad payloads terminal immediately.',
  },
  {
    id: 19,
    label: '72h dedupe TTL',
    kind: 'decision',
    agent: 'opencode',
    x: 318,
    y: 66,
    summary: 'Store idempotency dedupe keys for 72 hours to match provider retry window.',
  },
  {
    id: 23,
    label: 'Edge sig header',
    kind: 'gotcha',
    agent: 'cursor',
    x: 224,
    y: 162,
    summary: 'Raw body must be read before JSON parsing or HMAC webhook verification fails.',
  },
  {
    id: 27,
    label: 'D1 batch writes',
    kind: 'decision',
    agent: 'agy',
    x: 422,
    y: 152,
    summary: 'Batch retry queue flushes into one D1 transaction to stay inside free-tier limits.',
  },
  {
    id: 31,
    label: 'Handoff: DNS',
    kind: 'session',
    agent: 'codex',
    x: 312,
    y: 236,
    summary: 'Completed signature verifier & retry queue. Next: run idempotency tests before DNS switch.',
  },
  {
    id: 35,
    label: 'No PII logs',
    kind: 'constraint',
    agent: 'claude-code',
    x: 112,
    y: 226,
    summary: 'Scrub customer email headers before saving webhook failure context.',
  },
];

const GRAPH_EDGES: Array<[number, number, string]> = [
  [14, 23, 'related'],
  [14, 19, 'supports'],
  [19, 27, 'depends_on'],
  [23, 31, 'handoff'],
  [27, 31, 'next'],
  [35, 14, 'enforces'],
  [19, 31, 'context'],
];

const KIND_STYLE: Record<GraphNode['kind'], { color: string; label: string }> = {
  constraint: { color: '#D97757', label: 'constraint' },
  decision: { color: '#65B58B', label: 'decision' },
  gotcha: { color: '#E0A352', label: 'gotcha' },
  session: { color: '#C6C0B4', label: 'session' },
};

/* ---------- 2. Token-Budget Pack Data ---------- */
const BUDGET_ITEMS = [
  { id: 'c1', tokens: 95, tag: 'pinned', title: '[#14] Never retry 4xx webhook payloads', body: 'Upstream marks bad payloads terminal.' },
  { id: 's1', tokens: 120, tag: 'handoff', title: 'Last session (2h ago, claude-code)', body: 'Ported signature verifier; run idempotency tests next.' },
  { id: 'd1', tokens: 110, tag: 'decision', title: '[#19] Store dedupe keys for 72 hours', body: 'Matches provider retry window without extra storage.' },
  { id: 'g1', tokens: 135, tag: 'gotcha', title: '[#23] Read raw body before JSON parse', body: 'Required for HMAC signature check on edge workers.' },
  { id: 'd2', tokens: 140, tag: 'decision', title: '[#27] Batch queue flushes in D1', body: 'Keeps daily writes well inside the $0 free tier.' },
];

/* ---------- 3. Safe Synthetic Secret Scanner (mirrors src/utils.js 16 rules) ---------- */
const SECRET_CHECKS: Array<[string, RegExp]> = [
  ['Private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['API key (sk-...)', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['Stripe live key', /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/],
  ['MemVault key/token (amk_/amo_/amr_/amc_)', /\bam[kocr]_[A-Za-z0-9_-]{20,}/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ['npm token', /\bnpm_[A-Za-z0-9]{30,}/],
  ['HuggingFace token', /\bhf_[A-Za-z0-9]{30,}/],
  ['SendGrid API key', /\bSG\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{30,}/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['JWT token', /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['Telegram bot token', /\b\d{8,10}:[A-Za-z0-9_-]{30,}/],
  ['Database URL with password', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s/]+:[^@\s]{8,}@/i],
  ['Bearer token', /\bBearer\s+[A-Za-z0-9._~+/-]{24,}/i],
  ['Credential assignment', /\b(?:api[_-]?key|secret|token|passw(?:or)?d|pwd)\b["']?\s*[:=]\s*["']?[A-Za-z0-9/+_.~-]{16,}/i],
];

// Build synthetic demo strings at runtime so no literal key-shaped tokens sit in source.
function getSyntheticDemo(kind: 'safe' | 'sk' | 'aws' | 'db' | 'pem'): string {
  if (kind === 'safe') return 'API key is stored in .env as STRIPE_KEY (never saved in memory).';
  if (kind === 'sk') return ['s', 'k', '-', 'DEMO', '0'.repeat(20)].join('');
  if (kind === 'aws') return ['AK', 'IA', '0000', 'EXAMPLE', '00000'].join('');
  if (kind === 'db') return ['post', 'gres://user:', 'demo_pass_1234', '@localhost/app'].join('');
  return ['-----BEGIN ', 'PRIVATE ', 'KEY-----\n(synthetic test)'].join('');
}

/* ---------- 4. RBAC Matrix ---------- */
type RoleLevel = 'none' | 'read' | 'propose' | 'write';
const RBAC_DETAILS: Record<
  RoleLevel,
  { summary: string; grants: Array<{ cap: string; ok: boolean; note: string }> }
> = {
  none: {
    summary: 'Project is completely hidden from this key — zero leakage across unrelated repos.',
    grants: [
      { cap: 'get_context / search', ok: false, note: 'Blocked' },
      { cap: 'remember / remember_batch', ok: false, note: 'Blocked' },
      { cap: 'Direct active writes', ok: false, note: 'Blocked' },
      { cap: 'Delete / purge memory', ok: false, note: 'Blocked' },
    ],
  },
  read: {
    summary: 'Ideal for code-review or planning assistants that should recall facts without changing them.',
    grants: [
      { cap: 'get_context / search', ok: true, note: 'Allowed' },
      { cap: 'remember / remember_batch', ok: false, note: 'Blocked' },
      { cap: 'Direct active writes', ok: false, note: 'Blocked' },
      { cap: 'Delete / purge memory', ok: false, note: 'Blocked' },
    ],
  },
  propose: {
    summary: 'Safest daily mode for untrusted or new agents: writes pause in your Review queue / Telegram.',
    grants: [
      { cap: 'get_context / search', ok: true, note: 'Allowed' },
      { cap: 'remember / remember_batch', ok: true, note: 'Queued' },
      { cap: 'Direct active writes', ok: false, note: 'Needs approval' },
      { cap: 'Delete / purge memory', ok: false, note: 'Blocked' },
    ],
  },
  write: {
    summary: 'Trusted primary agent key. Writes go live immediately while 16 secret blockers stay enforced.',
    grants: [
      { cap: 'get_context / search', ok: true, note: 'Allowed' },
      { cap: 'remember / remember_batch', ok: true, note: 'Allowed' },
      { cap: 'Direct active writes', ok: true, note: 'Active' },
      { cap: 'Delete / purge memory', ok: false, note: 'Owner / gated' },
    ],
  },
};

export function VaultBentoShowcase() {
  const [selectedNodeId, setSelectedNodeId] = useState<number>(19);
  const [budget, setBudget] = useState<number>(420);
  const [sampleInput, setSampleInput] = useState<string>(getSyntheticDemo('safe'));
  const [role, setRole] = useState<RoleLevel>('propose');

  const selectedNode = GRAPH_NODES.find((n) => n.id === selectedNodeId) ?? GRAPH_NODES[0];

  const includedIds = useMemo(() => {
    let used = 0;
    const set = new Set<string>();
    for (const item of BUDGET_ITEMS) {
      if (used + item.tokens <= budget) {
        used += item.tokens;
        set.add(item.id);
      }
    }
    return { set, used };
  }, [budget]);

  const secretHit = useMemo(() => {
    for (const [label, regex] of SECRET_CHECKS) {
      if (regex.test(sampleInput)) return label;
    }
    return null;
  }, [sampleInput]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* A. Star-Universe Knowledge Graph (2 cols) */}
      <SpotlightCard
        dark
        className="rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-bg)] lg:col-span-2"
      >
        <div className="flex h-full flex-col p-5 sm:p-6 text-[var(--ink-fg)]">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="mb-1 inline-flex items-center gap-2 font-mono text-[11.5px] text-[var(--ink-acc)]">
                <Network className="h-3.5 w-3.5" aria-hidden="true" />
                <span>v3.5 star-universe graph</span>
              </div>
              <h3 className="mv-h3 !m-0 text-[var(--ink-fg)]">Explore linked decisions across agents</h3>
            </div>
            <div className="flex flex-wrap gap-3 text-[11.5px] font-mono text-[var(--ink-muted)]">
              {Object.entries(KIND_STYLE).map(([k, v]) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: v.color }} />
                  {v.label}
                </span>
              ))}
            </div>
          </div>

          <div className="relative flex-1 overflow-hidden rounded-[var(--r)] border border-[var(--ink-border)] bg-[#0F0F0E]">
            <svg
              viewBox="0 0 540 318"
              className="h-auto w-full"
              role="img"
              aria-label="Interactive miniature knowledge graph for checkout-api showing linked decisions, constraints, gotchas, and handoffs"
            >
              <defs>
                <radialGradient id="mv-star-aura" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(217, 119, 87, 0.25)" />
                  <stop offset="100%" stopColor="rgba(217, 119, 87, 0)" />
                </radialGradient>
              </defs>
              {/* Faint background stars */}
              {[
                [42, 34], [96, 154], [190, 48], [268, 122], [380, 44], [492, 86],
                [468, 224], [218, 258], [64, 260], [392, 262], [494, 178], [156, 200],
              ].map(([sx, sy], i) => (
                <circle key={i} cx={sx} cy={sy} r={i % 3 === 0 ? 1.4 : 0.9} fill="rgba(242, 239, 233, 0.34)" />
              ))}

              {/* Edges */}
              {GRAPH_EDGES.map(([fromId, toId]) => {
                const a = GRAPH_NODES.find((n) => n.id === fromId)!;
                const b = GRAPH_NODES.find((n) => n.id === toId)!;
                const hi = selectedNodeId === fromId || selectedNodeId === toId;
                return (
                  <line
                    key={`${fromId}-${toId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={hi ? 'rgba(217, 119, 87, 0.72)' : 'rgba(198, 192, 180, 0.18)'}
                    strokeWidth={hi ? 1.7 : 1}
                    strokeDasharray={hi ? undefined : '3 4'}
                  />
                );
              })}

              {/* Selected node soft halo */}
              <circle cx={selectedNode.x} cy={selectedNode.y} r="44" fill="url(#mv-star-aura)" />

              {/* Nodes */}
              {GRAPH_NODES.map((n) => {
                const active = n.id === selectedNodeId;
                const color = KIND_STYLE[n.kind].color;
                return (
                  <g
                    key={n.id}
                    onClick={() => setSelectedNodeId(n.id)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Inspect note ${n.id}: ${n.label}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedNodeId(n.id);
                      }
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={active ? 10.5 : 7}
                      fill={color}
                      fillOpacity={active ? 0.28 : 0.14}
                    />
                    <circle cx={n.x} cy={n.y} r={active ? 5.5 : 4} fill={color} />
                    <text
                      x={n.x}
                      y={n.y - 14}
                      textAnchor="middle"
                      fill={active ? '#FAF9F6' : '#BDB7AC'}
                      fontFamily="DM Sans, sans-serif"
                      fontSize={active ? '12' : '11'}
                      fontWeight={active ? '600' : '500'}
                    >
                      {n.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Floating content card */}
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedNode.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="border-t border-[var(--ink-border)] bg-[var(--ink-surface)] px-4 py-3 sm:absolute sm:bottom-3 sm:left-3 sm:right-3 sm:rounded-[var(--r)] sm:border sm:bg-[var(--ink-bg)]/92 sm:backdrop-blur-sm"
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono">
                  <span className="text-[var(--ink-fg)]">
                    <span style={{ color: KIND_STYLE[selectedNode.kind].color }}>●</span>{' '}
                    #{selectedNode.id} · {selectedNode.label}
                  </span>
                  <span className="text-[var(--ink-subtle)]">{selectedNode.agent}</span>
                </div>
                <p className="!m-0 text-[13px] leading-[1.48] text-[var(--ink-muted)]">
                  {selectedNode.summary}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </SpotlightCard>

      {/* B. Token-Budget Pack Simulator (1 col) */}
      <SpotlightCard className="rounded-[var(--r)] border border-[var(--border)] bg-[var(--bg)]">
        <div className="flex h-full flex-col p-5 sm:p-6">
          <div className="mb-1 inline-flex items-center gap-2 font-mono text-[11.5px] text-[var(--acc)]">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>get_context budget</span>
          </div>
          <h3 className="mv-h3">Compact briefing packs</h3>
          <p className="mb-4 text-[13.5px] leading-[1.5]">
            Slide the token budget to see how MemVault prioritizes pinned constraints and handoffs first.
          </p>

          <div className="mb-4 space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[12px]">
              <label htmlFor="budget-slider" className="text-[var(--muted)]">Budget cap</label>
              <span className="tabular-nums font-semibold text-[var(--fg)]">
                {includedIds.used} / {budget} tokens
              </span>
            </div>
            <input
              id="budget-slider"
              type="range"
              min={150}
              max={620}
              step={20}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-none bg-[var(--surface-3)] accent-[var(--acc)]"
            />
          </div>

          <div className="flex flex-1 flex-col gap-2">
            {BUDGET_ITEMS.map((item) => {
              const active = includedIds.set.has(item.id);
              return (
                <motion.div
                  key={item.id}
                  layout
                  animate={{ opacity: active ? 1 : 0.4 }}
                  transition={{ duration: 0.22 }}
                  className={`rounded-[var(--r)] border px-3 py-2 text-[12.5px] transition-colors ${
                    active
                      ? 'border-[var(--border-hi)] bg-[var(--surface)]'
                      : 'border-dashed border-[var(--border)] bg-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-medium ${active ? 'text-[var(--fg)]' : 'text-[var(--subtle)] line-through'}`}>
                      {item.title}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--subtle)]">
                      {item.tokens}t
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </SpotlightCard>

      {/* C. Live 16-Pattern Secret Guard Tester (1 col) */}
      <SpotlightCard className="rounded-[var(--r)] border border-[var(--border)] bg-[var(--bg)]">
        <div className="flex h-full flex-col p-5 sm:p-6">
          <div className="mb-1 inline-flex items-center gap-2 font-mono text-[11.5px] text-[var(--acc)]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pre-write secret guard</span>
          </div>
          <h3 className="mv-h3">16 blockers run client-side too</h3>
          <p className="mb-3 text-[13.5px] leading-[1.5]">
            Test a synthetic sample against the exact regex rules from <code>src/utils.js</code>.
          </p>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ['safe', 'Safe ref'],
                ['sk', 'sk-...'],
                ['aws', 'AKIA...'],
                ['db', 'DB URL'],
                ['pem', 'Private key'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSampleInput(getSyntheticDemo(k))}
                className="cursor-pointer rounded-none border border-[var(--border-hi)] bg-[var(--surface)] px-2.5 py-1 text-[12px] font-medium text-[var(--fg)] transition-colors hover:border-[var(--acc)] hover:text-[var(--acc-hi)]"
              >
                {label}
              </button>
            ))}
          </div>

          <textarea
            aria-label="Test text for secret blocker demo"
            rows={2}
            value={sampleInput}
            onChange={(e) => setSampleInput(e.target.value)}
            className="mb-3 w-full resize-none rounded-none border border-[var(--border-hi)] bg-[var(--surface)] px-3 py-2 font-mono text-[12px] leading-[1.5] text-[var(--fg)] focus:border-[var(--acc)] focus:outline-none"
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={secretHit ?? 'clean'}
              initial={{ opacity: 0, x: secretHit ? -5 : 0, y: 3 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className={`mt-auto flex items-start gap-2.5 rounded-[var(--r)] border p-3 text-[13px] ${
                secretHit
                  ? 'border-[var(--acc)] bg-[var(--acc-soft)] text-[var(--fg)]'
                  : 'border-[var(--ok)]/45 bg-[var(--ok-soft)] text-[var(--fg)]'
              }`}
            >
              {secretHit ? (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--acc)]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" aria-hidden="true" />
              )}
              <span>
                {secretHit ? (
                  <>
                    <strong>Blocked before disk:</strong> matched <em>{secretHit}</em>.
                  </>
                ) : (
                  <>
                    <strong>Safe to save:</strong> no secret patterns detected across 16 rules.
                  </>
                )}
              </span>
            </motion.div>
          </AnimatePresence>
        </div>
      </SpotlightCard>

      {/* D. Scoped RBAC Matrix (2 cols) */}
      <SpotlightCard className="rounded-[var(--r)] border border-[var(--border)] bg-[var(--bg)] lg:col-span-2">
        <div className="flex h-full flex-col p-5 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-1 inline-flex items-center gap-2 font-mono text-[11.5px] text-[var(--acc)]">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>amk_ scoped agent keys</span>
              </div>
              <h3 className="mv-h3 !m-0">Least-privilege access per project</h3>
            </div>
            <AnimatedTabs
              variant="pill"
              layoutGroup="rbac-level"
              ariaLabel="Select scoped key permission level"
              activeId={role}
              onChange={(id) => setRole(id as RoleLevel)}
              items={[
                { id: 'none', label: 'none' },
                { id: 'read', label: 'read' },
                { id: 'propose', label: 'propose' },
                { id: 'write', label: 'write' },
              ]}
            />
          </div>

          <p className="mb-4 text-[14px] text-[var(--muted)]">{RBAC_DETAILS[role].summary}</p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {RBAC_DETAILS[role].grants.map((g) => (
              <div
                key={g.cap}
                className="flex items-center justify-between gap-3 rounded-[var(--r)] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[13px]"
              >
                <code className="!bg-transparent !p-0 text-[12px] text-[var(--fg)]">{g.cap}</code>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 font-mono text-[11.5px] font-medium ${
                    g.ok ? 'text-[var(--ok)]' : 'text-[var(--subtle)]'
                  }`}
                >
                  {g.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {g.note}
                </span>
              </div>
            ))}
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
}
