import type { CSSProperties, ReactNode } from 'react';

interface BorderBeamProps {
  children: ReactNode;
  duration?: number;
  color?: string;
  radius?: string;
  className?: string;
  active?: boolean;
  dark?: boolean;
}

/**
 * 21st.dev-inspired BorderBeam: smooth rotating conic-gradient comet beam
 * travelling along the outer 1px edge of a focal surface.
 */
export function BorderBeam({
  children,
  duration = 7,
  color = 'var(--ink-acc)',
  radius = 'var(--r)',
  className = '',
  active = true,
  dark = true,
}: BorderBeamProps) {
  const style = {
    '--beam-duration': `${duration}s`,
    '--beam-color': color,
    borderRadius: radius,
  } as CSSProperties;

  return (
    <div
      className={`relative p-[1px] overflow-hidden ${
        dark ? 'bg-[var(--ink-border)]' : 'bg-[var(--border-hi)]'
      } ${className}`}
      style={style}
    >
      {active && (
        <span
          aria-hidden="true"
          className="mv-beam-runner pointer-events-none absolute left-1/2 top-1/2 h-[220%] w-[220%] -translate-x-1/2 -translate-y-1/2"
        />
      )}
      <div className="relative z-[1] h-full w-full" style={{ borderRadius: `calc(${radius} - 1px)` }}>
        {children}
      </div>
    </div>
  );
}
