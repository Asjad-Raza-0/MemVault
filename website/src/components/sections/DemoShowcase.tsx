import { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { AnimatedTabs } from '../ui/AnimatedTabs';
import { BorderBeam } from '../ui/BorderBeam';
import { TiltFrame } from '../ui/TiltFrame';

type VideoVariant = 'compare' | 'walkthrough';

const VIDEOS: Record<
  VideoVariant,
  {
    src: string;
    poster: string;
    title: string;
    caption: string;
    meta: string;
    aria: string;
  }
> = {
  compare: {
    src: 'assets/memvault-demo.mp4',
    poster: 'assets/memvault-demo.jpg',
    title: 'Without MemVault vs. with MemVault, in 24 seconds',
    caption:
      'Same repo (checkout-api), same switch from Claude Code to Cursor. Plays muted by default — turn sound on or expand fullscreen below.',
    meta: '1080p · 0:24 · Muted by default · Music: Sascha Ende, ende.app (CC BY 4.0)',
    aria: '24-second 1080p MemVault comparison video showing a coding agent session without MemVault followed by the same handoff with MemVault',
  },
  walkthrough: {
    src: 'assets/memvault-demo-30s.mp4',
    poster: 'assets/memvault-demo-30s.jpg',
    title: '30-second detailed product walkthrough',
    caption:
      'Full 1080p look across the dashboard, star-universe knowledge graph, scoped agent keys, and cross-tool handoff.',
    meta: '1080p · 0:30 · Muted by default · Music: Sascha Ende, ende.app (CC BY 4.0)',
    aria: '30-second 1080p MemVault walkthrough video showing the dashboard, knowledge graph, and cross-agent workflow',
  },
};

export function DemoShowcase() {
  const [variant, setVariant] = useState<VideoVariant>('compare');
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);

  const current = VIDEOS[variant];

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = isMuted;
    v.defaultMuted = true;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      v.pause();
      setIsPlaying(false);
    } else {
      v.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  }, [variant]);

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }

  function toggleMute() {
    const v = videoRef.current;
    if (!v) return;
    if (v.muted || v.volume === 0) {
      v.muted = false;
      if (v.volume === 0) v.volume = 1;
      if (v.paused) v.play().catch(() => {});
      setIsMuted(false);
    } else {
      v.muted = true;
      setIsMuted(true);
    }
  }

  function openFullscreen() {
    const v = videoRef.current as (HTMLVideoElement & {
      webkitRequestFullscreen?: () => void;
      webkitEnterFullscreen?: () => void;
    }) | null;
    if (!v) return;
    if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
    else if (v.webkitRequestFullscreen) v.webkitRequestFullscreen();
    else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="mv-h2 !max-w-none">{current.title}</h2>
          <p className="!mb-0 text-[15.5px] text-[var(--muted)]">{current.caption}</p>
        </div>
        <AnimatedTabs
          variant="pill"
          layoutGroup="demo-switcher"
          ariaLabel="Choose demo video"
          activeId={variant}
          onChange={(id) => setVariant(id as VideoVariant)}
          items={[
            { id: 'compare', label: '24s comparison' },
            { id: 'walkthrough', label: '30s walkthrough' },
          ]}
        />
      </div>

      <TiltFrame maxTilt={1.6}>
        <BorderBeam
          duration={9.5}
          color="var(--ink-acc)"
          className="shadow-[0_24px_64px_rgba(20,20,19,0.16)]"
        >
          <div className="overflow-hidden rounded-[var(--r)] bg-[var(--ink-bg)]">
            <div className="relative aspect-video w-full bg-[var(--ink-bg)]">
              <video
                ref={videoRef}
                key={variant}
                src={current.src}
                poster={current.poster}
                muted
                autoPlay
                loop
                playsInline
                controls
                preload="metadata"
                aria-label={current.aria}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onVolumeChange={(e) => {
                  const el = e.currentTarget;
                  setIsMuted(el.muted || el.volume === 0);
                }}
                className="block h-full w-full bg-[var(--ink-bg)] object-contain"
              >
                Your browser does not support embedded MP4 video.{' '}
                <a href={current.src}>Download the 1080p demo video</a>.
              </video>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ink-border)] bg-[var(--ink-surface)] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause demo video' : 'Play demo video'}
                  aria-pressed={isPlaying}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-none border border-[var(--ink-border)] bg-[var(--ink-bg)] px-3 text-[13px] font-medium leading-none text-[var(--ink-fg)] transition-colors hover:border-[var(--ink-muted)] hover:bg-[var(--ink-surface-2)]"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Turn sound on' : 'Mute sound'}
                  aria-pressed={isMuted}
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-none border px-3 text-[13px] font-medium leading-none transition-colors ${
                    isMuted
                      ? 'border-[var(--ink-acc)] bg-[var(--ink-bg)] text-[var(--ink-fg)] hover:bg-[var(--acc)] hover:text-[var(--acc-ink)]'
                      : 'border-[var(--ink-border)] bg-[var(--ink-bg)] text-[var(--ink-fg)] hover:border-[var(--ink-muted)] hover:bg-[var(--ink-surface-2)]'
                  }`}
                >
                  {isMuted ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{isMuted ? 'Turn sound on' : 'Mute sound'}</span>
                </button>
                <button
                  type="button"
                  onClick={openFullscreen}
                  aria-label="Open video fullscreen"
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-none border border-[var(--ink-border)] bg-[var(--ink-bg)] px-3 text-[13px] font-medium leading-none text-[var(--ink-fg)] transition-colors hover:border-[var(--ink-muted)] hover:bg-[var(--ink-surface-2)]"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Fullscreen</span>
                </button>
              </div>
              <div className="font-mono text-[12px] text-[var(--ink-subtle)]">{current.meta}</div>
            </div>
          </div>
        </BorderBeam>
      </TiltFrame>
    </div>
  );
}
