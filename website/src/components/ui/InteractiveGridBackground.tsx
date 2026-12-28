import { useId, useRef, useState, type CSSProperties, type MouseEvent } from 'react';

interface InteractiveGridBackgroundProps {
  variant?: 'light' | 'ink';
  particles?: boolean;
  className?: string;
}

const PARTICLES = [
  { left: '6%', top: '18%', size: 2.5, dx: '16px', dy: '-20px', dur: '12s', delay: '0s' },
  { left: '10%', top: '78%', size: 2.5, dx: '-12px', dy: '-14px', dur: '14s', delay: '1.2s' },
  { left: '49%', top: '14%', size: 2, dx: '12px', dy: '16px', dur: '10s', delay: '0.5s' },
  { left: '53%', top: '86%', size: 3, dx: '-18px', dy: '-20px', dur: '15s', delay: '2.1s' },
  { left: '72%', top: '14%', size: 2.5, dx: '14px', dy: '12px', dur: '13s', delay: '0.8s' },
  { left: '88%', top: '74%', size: 3, dx: '-16px', dy: '-16px', dur: '11s', delay: '1.7s' },
  { left: '94%', top: '20%', size: 2, dx: '-12px', dy: '18px', dur: '14s', delay: '3s' },
  { left: '91%', top: '52%', size: 2, dx: '10px', dy: '-14px', dur: '13s', delay: '0.4s' },
];

/**
 * 21st.dev Interactive Grid + Ambient Dust Particles: subtle architectural
 * graph-paper grid that illuminates warmly under the cursor with drifting
 * terracotta dust motes (GPU transform/opacity only).
 */
export function InteractiveGridBackground({
  variant = 'light',
  particles = true,
  className = '',
}: InteractiveGridBackgroundProps) {
  const uid = useId().replace(/:/g, '');
  const ref = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState({ x: 50, y: 38, active: false });

  function handleMove(e: MouseEvent<HTMLDivElement>) {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setCursor({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  }

  const stroke = variant === 'ink' ? 'var(--grid-line-ink)' : 'var(--grid-line)';
  const accentGlow =
    variant === 'ink' ? 'rgba(217, 119, 87, 0.14)' : 'rgba(180, 83, 56, 0.085)';

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setCursor((c) => ({ ...c, active: false }))}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Subtle architectural SVG grid masked cleanly toward outer edges */}
      <svg
        className="h-full w-full"
        style={{
          maskImage: 'radial-gradient(ellipse 80% 72% at 50% 42%, #000 35%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 72% at 50% 42%, #000 35%, transparent 100%)',
        }}
      >
        <defs>
          <pattern id={`mv-grid-${uid}`} width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M 44 0 L 0 0 0 44" fill="none" stroke={stroke} strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#mv-grid-${uid})`} />
      </svg>

      {/* Warm cursor / focal radial wash */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: cursor.active ? 1 : 0.72,
          background: `radial-gradient(560px circle at ${cursor.x}% ${cursor.y}%, ${accentGlow}, transparent 70%)`,
        }}
      />

      {/* Ambient terracotta particles */}
      {particles &&
        PARTICLES.map((p, i) => (
          <span
            key={i}
            className="mv-particle absolute rounded-full"
            style={
              {
                left: p.left,
                top: p.top,
                width: p.size,
                height: p.size,
                backgroundColor: variant === 'ink' ? 'var(--ink-acc)' : 'var(--acc)',
                '--dx': p.dx,
                '--dy': p.dy,
                '--dur': p.dur,
                '--delay': p.delay,
              } as CSSProperties
            }
          />
        ))}
    </div>
  );
}
