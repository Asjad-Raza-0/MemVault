import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  animate,
  motion,
  useInView,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

export const JOURNAL_EASE = [0.22, 1, 0.36, 1] as const;

interface KineticRevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

/**
 * Staggered entrance reveal. Uses amount: "some" so tall blocks on narrow
 * viewports never stall invisible. GPU transform/opacity only.
 */
export function KineticReveal({
  children,
  delay = 0,
  y = 22,
  className = '',
}: KineticRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.58, delay, ease: JOURNAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Razor-thin terracotta scroll progress bar pinned beneath the sticky header.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none h-[2px] w-full bg-[var(--acc)]"
    />
  );
}

interface ParallaxFrameProps {
  children: ReactNode;
  offset?: number;
  className?: string;
}

/**
 * Subtle continuous scroll-linked depth translation for focal media frames.
 */
export function ParallaxFrame({ children, offset = 28, className = '' }: ParallaxFrameProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

interface NumberTickerProps {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}

/**
 * Smooth spring count-up numeral with tabular-nums alignment.
 */
export function NumberTicker({
  value,
  prefix = '',
  suffix = '',
  duration = 1.05,
  className = '',
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 'some' });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    const controls = animate(0, value, {
      duration,
      ease: JOURNAL_EASE,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, value, duration]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
