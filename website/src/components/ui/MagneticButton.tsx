import { useRef, type MouseEvent, type ReactNode } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

interface MagneticButtonProps {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
  strength?: number;
  type?: 'button' | 'submit' | 'reset';
  ariaLabel?: string;
}

/**
 * 21st.dev Magnetic Button: spring-physics cursor attraction keeping
 * MemVault's signature flat-top / rounded-bottom architectural silhouette.
 */
export function MagneticButton({
  children,
  href,
  onClick,
  className = 'mv-btn mv-btn-primary',
  strength = 0.26,
  type = 'button',
  ariaLabel,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 18, mass: 0.45 });
  const y = useSpring(rawY, { stiffness: 260, damping: 18, mass: 0.45 });

  function handleMove(e: MouseEvent<HTMLDivElement>) {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    rawX.set(dx * strength);
    rawY.set(dy * strength);
  }

  function handleLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ x, y }}
      whileTap={{ scale: 0.96 }}
      className="inline-block w-full sm:w-auto"
    >
      {href ? (
        <a href={href} onClick={onClick} aria-label={ariaLabel} className={`${className} w-full sm:w-auto`}>
          {children}
        </a>
      ) : (
        <button type={type} onClick={onClick} aria-label={ariaLabel} className={`${className} w-full sm:w-auto`}>
          {children}
        </button>
      )}
    </motion.div>
  );
}
