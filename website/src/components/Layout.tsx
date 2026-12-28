import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { ScrollProgressBar } from './ui/KineticReveal';

export interface NavLinkItem {
  label: string;
  href: string;
  current?: boolean;
}

export function BrandMark({ className = 'h-5 w-5 text-[var(--acc)] shrink-0' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z" />
      <path d="M4 7.5 12 12l8-4.5" />
      <path d="M12 12v9" />
    </svg>
  );
}

interface LayoutProps {
  children: ReactNode;
  navLinks: NavLinkItem[];
  mobileLinks: NavLinkItem[];
  footerLinks: NavLinkItem[];
}

export function Layout({ children, navLinks, mobileLinks, footerLinks }: LayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && drawerOpen) setDrawerOpen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--fg)]">
        <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md">
          <div className="mv-wrap flex h-[62px] items-center justify-between gap-4">
            <a
              className="group inline-flex shrink-0 items-center gap-2.5 font-serif text-[20px] font-semibold tracking-[-0.025em] text-[var(--fg)] no-underline hover:text-[var(--fg)] hover:no-underline"
              href="index.html"
            >
              <motion.span
                whileHover={{ rotate: 30, scale: 1.06 }}
                transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                className="inline-flex"
              >
                <BrandMark />
              </motion.span>
              <span>MemVault</span>
            </a>

            <nav className="hidden items-center gap-[22px] text-[14.5px] md:flex" aria-label="Primary navigation">
              {navLinks.map((link) => (
                <a
                  key={link.href + link.label}
                  href={link.href}
                  aria-current={link.current ? 'page' : undefined}
                  className={`whitespace-nowrap border-b py-1 no-underline transition-colors hover:no-underline ${
                    link.current
                      ? 'border-[var(--acc)] text-[var(--fg)] font-medium'
                      : 'border-transparent text-[var(--muted)] hover:border-[var(--acc)] hover:text-[var(--fg)]'
                  }`}
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                onClick={toggleTheme}
                whileTap={{ scale: 0.92 }}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[var(--r)] border border-[var(--border)] bg-transparent text-[var(--muted)] transition-colors hover:border-[var(--border-hi)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {theme === 'dark' ? (
                    <motion.span
                      key="sun"
                      initial={{ rotate: -60, opacity: 0, scale: 0.7 }}
                      animate={{ rotate: 0, opacity: 1, scale: 1 }}
                      exit={{ rotate: 60, opacity: 0, scale: 0.7 }}
                      transition={{ duration: 0.18 }}
                      className="inline-flex"
                    >
                      <Sun className="h-[17px] w-[17px]" aria-hidden="true" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="moon"
                      initial={{ rotate: 60, opacity: 0, scale: 0.7 }}
                      animate={{ rotate: 0, opacity: 1, scale: 1 }}
                      exit={{ rotate: -60, opacity: 0, scale: 0.7 }}
                      transition={{ duration: 0.18 }}
                      className="inline-flex"
                    >
                      <Moon className="h-[17px] w-[17px]" aria-hidden="true" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>

              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                aria-expanded={drawerOpen}
                aria-controls="mobile-drawer"
                className="inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[var(--r)] border border-[var(--border)] bg-transparent text-[var(--muted)] transition-colors hover:border-[var(--border-hi)] hover:bg-[var(--surface)] hover:text-[var(--fg)] md:hidden"
              >
                {drawerOpen ? <X className="h-[18px] w-[18px]" aria-hidden="true" /> : <Menu className="h-[18px] w-[18px]" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <ScrollProgressBar />

          <AnimatePresence>
            {drawerOpen && (
              <motion.div
                id="mobile-drawer"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden border-t border-[var(--border)] bg-[var(--bg)] md:hidden"
              >
                <nav className="flex flex-col px-5 pb-4 pt-2" aria-label="Mobile navigation">
                  {mobileLinks.map((link) => (
                    <a
                      key={link.href + link.label}
                      href={link.href}
                      onClick={() => setDrawerOpen(false)}
                      aria-current={link.current ? 'page' : undefined}
                      className={`block border-b border-[var(--border)] py-2.5 text-[15px] no-underline last:border-b-0 ${
                        link.current ? 'font-semibold text-[var(--acc-hi)]' : 'text-[var(--fg)]'
                      }`}
                    >
                      {link.label}
                    </a>
                  ))}
                </nav>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-10 text-[14px] text-[var(--subtle)]">
          <div className="mv-wrap flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-4 w-4 shrink-0 text-[var(--acc)]" />
              <span>MemVault v3.5.1 — MIT Licensed open-source project</span>
            </div>
            <div className="flex flex-wrap gap-5">
              {footerLinks.map((link) => (
                <a
                  key={link.href + link.label}
                  href={link.href}
                  className="text-[var(--muted)] no-underline hover:text-[var(--fg)] hover:underline"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
