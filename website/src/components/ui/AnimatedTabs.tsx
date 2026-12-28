import { useRef, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';

export interface TabItem {
  id: string;
  label: string;
}

interface AnimatedTabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  layoutGroup: string;
  ariaLabel: string;
  variant?: 'underline' | 'pill';
  dark?: boolean;
  className?: string;
}

/**
 * Shared-element Framer Motion `layoutId` tab bar with full roving-keyboard
 * ArrowLeft / ArrowRight / Home / End navigation.
 */
export function AnimatedTabs({
  items,
  activeId,
  onChange,
  layoutGroup,
  ariaLabel,
  variant = 'underline',
  dark = false,
  className = '',
}: AnimatedTabsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    if (next >= 0) {
      e.preventDefault();
      refs.current[next]?.focus();
      onChange(items[next].id);
    }
  }

  if (variant === 'pill') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`inline-flex flex-wrap items-center gap-0.5 rounded-[var(--r)] border p-1 ${
          dark
            ? 'border-[var(--ink-border)] bg-[var(--ink-bg)]'
            : 'border-[var(--border-hi)] bg-[var(--surface-2)]'
        } ${className}`}
      >
        {items.map((item, idx) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              ref={(el) => {
                refs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`relative z-[1] cursor-pointer whitespace-nowrap px-3 py-1.5 text-[13px] leading-tight font-medium transition-colors ${
                active
                  ? dark
                    ? 'text-[var(--ink-fg)]'
                    : 'text-[var(--fg)]'
                  : dark
                    ? 'text-[var(--ink-muted)] hover:text-[var(--ink-fg)]'
                    : 'text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`${layoutGroup}-pill`}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className={`absolute inset-0 -z-[1] rounded-[var(--r)] border ${
                    dark
                      ? 'border-[var(--ink-border)] bg-[var(--ink-surface-2)]'
                      : 'border-[var(--border)] bg-[var(--bg)] shadow-sm'
                  }`}
                />
              )}
              {item.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`mb-4 flex max-w-full flex-wrap gap-0 border-b ${
        dark ? 'border-[var(--ink-border)]' : 'border-[var(--border)]'
      } ${className}`}
    >
      {items.map((item, idx) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative min-h-[40px] cursor-pointer whitespace-nowrap border-0 bg-transparent px-3.5 py-2 text-[13.5px] leading-tight transition-colors ${
              active
                ? dark
                  ? 'font-semibold text-[var(--ink-fg)]'
                  : 'font-semibold text-[var(--fg)]'
                : dark
                  ? 'font-medium text-[var(--ink-muted)] hover:text-[var(--ink-fg)]'
                  : 'font-medium text-[var(--muted)] hover:text-[var(--fg)]'
            }`}
          >
            {item.label}
            {active && (
              <motion.span
                layoutId={`${layoutGroup}-indicator`}
                transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-[var(--acc)]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
