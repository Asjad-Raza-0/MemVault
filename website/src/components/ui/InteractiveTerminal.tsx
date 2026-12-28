import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Terminal } from 'lucide-react';
import { BorderBeam } from './BorderBeam';
import { CopyButton } from '../CopyButton';

type Mode = 'local' | 'cloudflare';

interface TermStep {
  kind: 'cmd' | 'out' | 'gap';
  text: string;
}

const SCRIPTS: Record<Mode, { label: string; copy: string; steps: TermStep[] }> = {
  local: {
    label: 'Localhost',
    copy: 'npm install -g agent-memvault\nagent-memvault service install\nagent-memvault token',
    steps: [
      { kind: 'cmd', text: 'npm install -g agent-memvault' },
      { kind: 'cmd', text: 'agent-memvault service install' },
      { kind: 'cmd', text: 'agent-memvault token' },
      { kind: 'gap', text: '' },
      { kind: 'out', text: 'Dashboard: http://127.0.0.1:3131/app' },
      { kind: 'out', text: 'MCP URL:   http://127.0.0.1:3131/mcp' },
      { kind: 'out', text: 'Token:     mv_... (saved in ~/.memvault/)' },
    ],
  },
  cloudflare: {
    label: 'Cloudflare',
    copy: 'agent-memvault deploy',
    steps: [
      { kind: 'cmd', text: 'agent-memvault deploy' },
      { kind: 'gap', text: '' },
      { kind: 'out', text: 'Step 1: Verify Cloudflare login (your account)' },
      { kind: 'out', text: 'Step 2: Create D1 database & apply migrations' },
      { kind: 'out', text: 'Step 3: Set MEMORY_TOKEN secret and deploy' },
      { kind: 'gap', text: '' },
      { kind: 'out', text: 'Free URL: https://agent-memvault.<you>.workers.dev' },
    ],
  },
};

/**
 * 21st.dev Interactive Terminal: staggered line reveal with replay control,
 * mode switcher (Localhost / Cloudflare), blinking cursor, and BorderBeam.
 */
export function InteractiveTerminal() {
  const [mode, setMode] = useState<Mode>('local');
  const [runKey, setRunKey] = useState(0);
  const [visibleLines, setVisibleLines] = useState<number>(SCRIPTS.local.steps.length);

  const script = SCRIPTS[mode];

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisibleLines(script.steps.length);
      return;
    }

    setVisibleLines(0);
    const timers: number[] = [];
    let delay = 140;
    script.steps.forEach((step, idx) => {
      delay += step.kind === 'cmd' ? 280 : step.kind === 'gap' ? 120 : 190;
      const t = window.setTimeout(() => setVisibleLines(idx + 1), delay);
      timers.push(t);
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [mode, runKey, script.steps]);

  return (
    <BorderBeam duration={8.5} color="var(--ink-acc)">
      <div
        aria-label="Quick start commands"
        className="overflow-hidden rounded-[var(--r)] bg-[var(--ink-bg)] text-[var(--ink-fg)]"
      >
        {/* Terminal chrome */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink-border)] bg-[var(--ink-surface)] px-3.5 py-2.5 text-[12.5px] text-[var(--ink-muted)]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D97757]/75" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#E0A352]/65" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#65B58B]/65" />
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
              <Terminal className="h-3.5 w-3.5 text-[var(--ink-acc)]" aria-hidden="true" />
              <span>Install &amp; start</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-bg)] p-0.5">
              {(['local', 'cloudflare'] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`relative z-[1] cursor-pointer px-2 py-1 text-[11.5px] font-medium leading-none transition-colors ${
                    mode === m ? 'text-[var(--ink-fg)]' : 'text-[var(--ink-subtle)] hover:text-[var(--ink-muted)]'
                  }`}
                >
                  {mode === m && (
                    <motion.span
                      layoutId="hero-term-tab"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 -z-[1] rounded-[1px] bg-[var(--ink-surface-2)]"
                    />
                  )}
                  {SCRIPTS[m].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRunKey((k) => k + 1)}
              aria-label="Replay terminal animation"
              title="Replay"
              className="inline-flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-none border border-[var(--ink-border)] bg-[var(--ink-bg)] text-[var(--ink-muted)] transition-colors hover:border-[var(--ink-muted)] hover:text-[var(--ink-fg)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <CopyButton text={script.copy} dark />
          </div>
        </div>

        {/* Terminal output body */}
        <div className="min-h-[218px] overflow-x-auto px-5 py-5 font-mono text-[13px] leading-[1.72]">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${mode}-${runKey}`}
              initial={{ opacity: 0.4 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {script.steps.slice(0, visibleLines).map((step, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className={
                    step.kind === 'cmd'
                      ? 'flex gap-2.5 whitespace-nowrap text-[var(--ink-fg)]'
                      : step.kind === 'gap'
                        ? 'h-3'
                        : 'whitespace-nowrap pl-[18px] text-[var(--ink-muted)]'
                  }
                >
                  {step.kind === 'cmd' && (
                    <span className="select-none text-[var(--ink-acc)]">$</span>
                  )}
                  <span>
                    {step.text}
                    {step.kind === 'out' && i === script.steps.length - 1 && (
                      <span className="mv-cursor" aria-hidden="true" />
                    )}
                  </span>
                </motion.div>
              ))}
              {visibleLines < script.steps.length && (
                <div className="flex gap-2.5 text-[var(--ink-acc)]">
                  <span className="select-none">$</span>
                  <span className="mv-cursor" aria-hidden="true" />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Status strip */}
        <div className="flex items-center justify-between border-t border-[var(--ink-border)] bg-[var(--ink-surface)]/70 px-4 py-2 font-mono text-[11.5px] text-[var(--ink-subtle)]">
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#65B58B]" aria-hidden="true" />
            <span>{mode === 'local' ? 'SQLite FTS5 · 127.0.0.1:3131' : 'Cloudflare D1 · OAuth 2.1 + PKCE'}</span>
          </span>
          <span>v3.5.1</span>
        </div>
      </div>
    </BorderBeam>
  );
}
