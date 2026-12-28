import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export interface TocItem {
  id: string;
  label: string;
}

interface ScrollSpyNavProps {
  items: TocItem[];
  layoutGroup: string;
}

export function ScrollSpyNav({ items, layoutGroup }: ScrollSpyNavProps) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '');

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-84px 0px -60% 0px', threshold: [0, 0.25, 0.5] },
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [items]);

  return (
    <aside
      aria-label="Table of contents"
      className="sticky top-[84px] hidden flex-col gap-0.5 border-r border-[var(--border)] pr-4 md:flex"
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={() => setActiveId(item.id)}
            className={`relative px-3 py-1.5 text-[14px] no-underline transition-colors hover:no-underline ${
              active
                ? 'font-medium text-[var(--fg)]'
                : 'text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`${layoutGroup}-rail`}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute bottom-0 right-[-17px] top-0 w-[2px] bg-[var(--acc)]"
              />
            )}
            {item.label}
          </a>
        );
      })}
    </aside>
  );
}

export function MobileToc({ items }: { items: TocItem[] }) {
  const [open, setOpen] = useState(false);

  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
      className="mb-6 border border-[var(--border-hi)] bg-[var(--surface)] md:hidden"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[14.5px] font-semibold">
        <span>Jump to section</span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </summary>
      <nav aria-label="Mobile table of contents" className="flex flex-col border-t border-[var(--border)] px-4 pb-3 pt-1">
        {items.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={() => setOpen(false)}
            className="border-b border-[var(--border)] py-2 text-[14.5px] text-[var(--muted)] no-underline last:border-b-0"
          >
            {item.label}
          </a>
        ))}
      </nav>
    </details>
  );
}
