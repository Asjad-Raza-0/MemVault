import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, RotateCcw, Send, ShieldAlert, XCircle } from 'lucide-react';
import { BorderBeam } from '../ui/BorderBeam';

type Decision = 'pending' | 'approved' | 'rejected' | 'status';

export function TelegramMock() {
  const [state, setState] = useState<Decision>('pending');

  return (
    <BorderBeam duration={7.5} color="var(--ink-acc)" className="w-full max-w-[456px]">
      <div
        aria-label="Interactive approval card preview"
        className="rounded-[var(--r)] bg-[var(--ink-surface)] p-6 text-[var(--ink-fg)]"
      >
        {/* Top chrome */}
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--ink-border)] pb-3">
          <div className="flex items-center gap-2 text-[12.5px] font-mono text-[var(--ink-muted)]">
            <Send className="h-3.5 w-3.5 text-[var(--ink-acc)]" aria-hidden="true" />
            <span>@TheMemVault_bot</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setState(state === 'status' ? 'pending' : 'status')}
              className="cursor-pointer rounded-none border border-[var(--ink-border)] bg-[var(--ink-bg)] px-2 py-1 font-mono text-[11px] text-[var(--ink-muted)] transition-colors hover:border-[var(--ink-muted)] hover:text-[var(--ink-fg)]"
            >
              {state === 'status' ? '← Approval' : '/status'}
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {state === 'status' ? (
            <motion.div
              key="status"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              <div className="font-serif text-[1.16rem] font-medium text-[var(--ink-fg)]">
                MemVault Vault Status
              </div>
              <div className="space-y-1.5 rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-bg)] p-3.5 font-mono text-[12.5px] text-[var(--ink-muted)]">
                <div className="flex justify-between"><span>Version</span><span className="text-[var(--ink-fg)]">v3.5.1 (latest)</span></div>
                <div className="flex justify-between"><span>Mode</span><span className="text-[#65B58B]">Local SQLite FTS5</span></div>
                <div className="flex justify-between"><span>MCP Tools</span><span className="text-[var(--ink-fg)]">40 active</span></div>
                <div className="flex justify-between"><span>Pending Review</span><span className="text-[var(--ink-acc)]">1 item</span></div>
                <div className="flex justify-between"><span>Release Alerts</span><span className="text-[var(--ink-fg)]">On (/mute anytime)</span></div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="approval"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="font-serif text-[1.2rem] font-medium text-[var(--ink-fg)]">
                  Pending Memory #42
                </div>
                {state !== 'pending' && (
                  <button
                    type="button"
                    onClick={() => setState('pending')}
                    className="inline-flex cursor-pointer items-center gap-1 text-[12px] text-[var(--ink-subtle)] hover:text-[var(--ink-fg)]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>
              <div className="mb-3 font-mono text-[12px] text-[var(--ink-muted)]">
                Project: checkout-api · Kind: constraint · Agent: opencode
              </div>
              <p className="!mb-0 rounded-[var(--r)] border border-[var(--ink-border)] bg-[var(--ink-bg)] p-3.5 text-[14px] leading-[1.55] text-[var(--ink-fg)]">
                <ShieldAlert className="mr-1.5 inline h-4 w-4 align-[-2px] text-[var(--ink-acc)]" aria-hidden="true" />
                Flagged: possible email address found in note content. Approve to make visible to other agents.
              </p>

              <div className="mt-4 flex gap-2.5">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setState('approved')}
                  className={`flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-none border text-[13.5px] font-medium transition-colors ${
                    state === 'approved'
                      ? 'border-[#65B58B] bg-[#65B58B]/18 text-[#65B58B]'
                      : 'border-[#65B58B]/70 bg-[var(--ink-bg)] text-[#65B58B] hover:bg-[#65B58B]/15'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Approve
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setState('rejected')}
                  className={`flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-none border text-[13.5px] font-medium transition-colors ${
                    state === 'rejected'
                      ? 'border-[var(--ink-acc)] bg-[var(--ink-acc-soft)] text-[var(--ink-acc)]'
                      : 'border-[var(--ink-border)] bg-[var(--ink-bg)] text-[var(--ink-fg)] hover:bg-[var(--ink-surface-2)]'
                  }`}
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Reject
                </motion.button>
              </div>

              <div
                role="status"
                aria-live="polite"
                className="mt-3.5 min-h-[22px] text-[13.5px] text-[var(--ink-acc)]"
              >
                <AnimatePresence mode="wait">
                  <motion.span
                    key={state}
                    initial={{ opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 4 }}
                    transition={{ duration: 0.16 }}
                    className="block"
                  >
                    {state === 'approved'
                      ? 'Approved — note #42 is now active for your agents.'
                      : state === 'rejected'
                        ? 'Rejected — note #42 was held back from live memory.'
                        : 'Tap a button to preview how approvals update.'}
                  </motion.span>
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </BorderBeam>
  );
}
