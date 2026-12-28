import { useRef, useState, type MouseEvent, type ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  dark?: boolean;
  spotlightColor?: string;
}

/**
 * 21st.dev Spotlight Card (inspired by @ibelick): pointer-tracking radial
 * illumination + specular border response tuned to MemVault terracotta.
 */
export function SpotlightCard({
  children,
  className = '',
  dark = false,
  spotlightColor,
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const glow = spotlightColor ?? (dark ? 'rgba(217, 119, 87, 0.16)' : 'rgba(180, 83, 56, 0.10)');

  function handleMove(e: MouseEvent<HTMLDivElement>) {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={`group relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity,
          background: `radial-gradient(420px circle at ${pos.x}px ${pos.y}px, ${glow}, transparent 68%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: opacity * 0.75,
          background: `radial-gradient(180px circle at ${pos.x}px ${pos.y}px, ${
            dark ? 'rgba(217, 119, 87, 0.24)' : 'rgba(180, 83, 56, 0.14)'
          }, transparent 75%)`,
          mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          maskComposite: 'exclude',
          WebkitMaskComposite: 'xor',
          padding: '1px',
        }}
      />
      <div className="relative z-[1] h-full">{children}</div>
    </div>
  );
}
