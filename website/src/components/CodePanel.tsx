import type { ReactNode } from 'react';
import { CopyButton } from './CopyButton';
import { BorderBeam } from './ui/BorderBeam';

interface CodePanelProps {
  title: ReactNode;
  code: string;
  copyText?: string;
  copyLabel?: string;
  dark?: boolean;
  wrap?: 'none' | 'cmd' | 'text';
  meta?: string;
  beam?: boolean;
  className?: string;
}

export function CodePanel({
  title,
  code,
  copyText,
  copyLabel = 'Copy',
  dark = false,
  wrap = 'none',
  meta,
  beam = false,
  className = '',
}: CodePanelProps) {
  const wrapClass = wrap === 'text' ? 'wrap-text' : wrap === 'cmd' ? 'wrap-cmd' : '';
  const inner = (
    <div
      className={`overflow-hidden rounded-[var(--r)] border max-w-full ${
        dark
          ? 'border-[var(--ink-border)] bg-[var(--ink-surface)]'
          : 'border-[var(--border-hi)] bg-[var(--bg)]'
      } ${beam ? 'border-transparent' : ''} ${className}`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 text-[13px] ${
          dark
            ? 'border-[var(--ink-border)] bg-[var(--ink-bg)] text-[var(--ink-muted)]'
            : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]'
        }`}
      >
        <span className="min-w-0 flex-1">{title}</span>
        {meta ? (
          <span className="shrink-0 font-mono text-[12px] text-[var(--ink-subtle)]">{meta}</span>
        ) : copyText !== undefined ? (
          <CopyButton text={copyText} label={copyLabel} dark={dark} />
        ) : null}
      </div>
      <pre
        className={`mv-snippet ${wrapClass} ${dark ? 'text-[var(--ink-fg)]' : 'text-[var(--fg)]'}`}
      >
        {code}
      </pre>
    </div>
  );

  if (beam) {
    return (
      <BorderBeam duration={8} dark={dark} color={dark ? 'var(--ink-acc)' : 'var(--acc)'}>
        {inner}
      </BorderBeam>
    );
  }
  return inner;
}
