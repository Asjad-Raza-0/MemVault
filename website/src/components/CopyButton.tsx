import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, X } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label?: string;
  dark?: boolean;
  className?: string;
}

export function CopyButton({ text, label = 'Copy', dark = false, className = '' }: CopyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | null>(null);

  async function handleCopy() {
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {
        ok = false;
      }
    }
    setStatus(ok ? 'copied' : 'failed');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setStatus('idle'), 1800);
  }

  return (
    <motion.button
      type="button"
      onClick={handleCopy}
      whileTap={{ scale: 0.94 }}
      transition={{ duration: 0.12 }}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-none border px-2.5 py-1.5 text-[12.5px] leading-none font-medium transition-colors ${
        dark
          ? 'border-[var(--ink-border)] bg-[var(--ink-bg)] text-[var(--ink-fg)] hover:border-[var(--ink-muted)] hover:bg-[var(--ink-surface-2)]'
          : 'border-[var(--border-hi)] bg-[var(--bg)] text-[var(--fg)] hover:bg-[var(--surface-2)]'
      } ${status === 'copied' ? '!border-[var(--ok)] !text-[var(--ok)]' : ''} ${className}`}
      aria-live="polite"
    >
      <AnimatePresence mode="wait" initial={false}>
        {status === 'copied' ? (
          <motion.span
            key="copied"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-1"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Copied
          </motion.span>
        ) : status === 'failed' ? (
          <motion.span
            key="failed"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-1"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Copy failed
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-1.5"
          >
            <Copy className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
