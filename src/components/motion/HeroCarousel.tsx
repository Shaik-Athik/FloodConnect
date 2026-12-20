import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { MOTION_DURATIONS, MOTION_EASING } from '../../config/motionConfig';
import { useAppReducedMotion } from './MotionPrimitives';

export type HeroSlideTheme = 'navy' | 'teal' | 'amber' | 'red' | 'slate';

export interface HeroCarouselSlide {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  theme: HeroSlideTheme;
  illustration: ReactNode;
  ctaLabel?: string;
  ctaTo?: string;
  meta?: string;
}

export interface HeroActionItem {
  label: string;
  description?: string;
  to: string;
  icon: ReactNode;
  variant?: 'sos' | 'primary' | 'secondary';
}

const THEME_STYLES: Record<
  HeroSlideTheme,
  { bg: string; accent: string; badge: string; text: string; sub: string; bar: string }
> = {
  navy: {
    bg: 'bg-[#0B2545]',
    accent: 'text-[#13A89E]',
    badge: 'border-[#13A89E]/45 bg-[#13A89E]/15 text-[#7CE5DD]',
    text: 'text-white',
    sub: 'text-slate-200',
    bar: 'bg-[#13A89E]',
  },
  teal: {
    bg: 'bg-[#0E5C57]',
    accent: 'text-[#A7F3EC]',
    badge: 'border-white/30 bg-white/10 text-white',
    text: 'text-white',
    sub: 'text-teal-50/90',
    bar: 'bg-[#F28C28]',
  },
  amber: {
    bg: 'bg-[#FEF5EC]',
    accent: 'text-[#B45309]',
    badge: 'border-[#D97706]/40 bg-[#F28C28]/15 text-[#9A4D09]',
    text: 'text-[#0B2545]',
    sub: 'text-slate-700',
    bar: 'bg-[#D97706]',
  },
  red: {
    bg: 'bg-[#450A0A]',
    accent: 'text-[#FCA5A5]',
    badge: 'border-[#DC2626]/60 bg-[#DC2626]/25 text-white',
    text: 'text-white',
    sub: 'text-red-100/90',
    bar: 'bg-[#F28C28]',
  },
  slate: {
    bg: 'bg-[#13315C]',
    accent: 'text-[#F28C28]',
    badge: 'border-white/25 bg-white/10 text-slate-100',
    text: 'text-white',
    sub: 'text-slate-200',
    bar: 'bg-[#13A89E]',
  },
};

export function HeroCarousel({
  slides,
  actions,
  actionsEyebrow,
  actionsTitle,
  intervalMs = 6500,
}: {
  slides: HeroCarouselSlide[];
  actions: HeroActionItem[];
  actionsEyebrow?: string;
  actionsTitle?: string;
  intervalMs?: number;
}) {
  const { t } = useTranslation();
  const { shouldReduceMotion } = useAppReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const dragStartX = useRef<number | null>(null);

  const count = slides.length;
  const safeIdx = count > 0 ? activeIdx % count : 0;
  const current = slides[safeIdx];

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const goTo = useCallback(
    (nextIdx: number, dir?: number) => {
      if (count <= 1) return;
      const normalized = ((nextIdx % count) + count) % count;
      setDirection(dir ?? (normalized >= safeIdx ? 1 : -1));
      setActiveIdx(normalized);
    },
    [count, safeIdx]
  );

  const goNext = useCallback(() => goTo(safeIdx + 1, 1), [goTo, safeIdx]);
  const goPrev = useCallback(() => goTo(safeIdx - 1, -1), [goTo, safeIdx]);

  const shouldAutoPlay = !shouldReduceMotion && !paused && !tabHidden && count > 1;

  useEffect(() => {
    if (!shouldAutoPlay) return undefined;
    const timer = window.setInterval(goNext, intervalMs);
    return () => window.clearInterval(timer);
  }, [shouldAutoPlay, goNext, intervalMs]);

  if (!current) return null;
  const theme = THEME_STYLES[current.theme] || THEME_STYLES.navy;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    dragStartX.current = e.clientX;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:items-stretch">
      {/* Carousel Card */}
      <section
        role="region"
        aria-roledescription="carousel"
        aria-label={t('carousel.ariaLabel', { defaultValue: 'Highlights carousel' })}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setPaused(false);
          }
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        className={`relative flex min-h-[290px] flex-col justify-between overflow-hidden rounded-xl border-2 border-[#0B2545] shadow-[6px_6px_0_0_#13A89E] lg:col-span-8 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13A89E] focus-visible:ring-offset-2 ${theme.bg} transition-colors duration-300`}
      >
        {/* Slide Content */}
        <div className="relative flex-1 p-6 sm:p-8">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={current.id}
              custom={direction}
              initial={shouldReduceMotion ? false : { opacity: 0, x: direction > 0 ? 28 : -28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, x: direction > 0 ? -28 : 28 }}
              transition={{ duration: MOTION_DURATIONS.medium, ease: MOTION_EASING.easeOut }}
              className="grid h-full items-center gap-6 sm:grid-cols-12"
            >
              <div className="space-y-3 sm:col-span-7">
                <span
                  className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider uppercase ${theme.badge}`}
                >
                  {current.eyebrow}
                </span>
                <h2
                  className={`font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl ${theme.text}`}
                >
                  {current.title}
                </h2>
                <p className={`max-w-lg text-sm leading-relaxed ${theme.sub}`}>
                  {current.description}
                </p>
                {current.meta ? (
                  <p className={`font-mono text-xs font-semibold tabular-nums ${theme.accent}`}>
                    {current.meta}
                  </p>
                ) : null}
                {current.ctaLabel && current.ctaTo ? (
                  <div className="pt-1">
                    <Link
                      to={current.ctaTo}
                      className="fc-btn-press inline-flex items-center gap-2 rounded-md border-2 border-[#0B2545] bg-[#F28C28] px-4 py-2 text-xs font-bold text-[#0B2545] shadow-[3px_3px_0_0_#0B2545] hover:bg-[#D97706] hover:text-white transition-colors"
                    >
                      <span>{current.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center justify-center sm:col-span-5">
                {current.illustration}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom Progress Bars & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 bg-black/15 px-5 py-3">
          <div className="flex flex-1 items-center gap-2" role="tablist" aria-label={t('carousel.slideDots', { defaultValue: 'Choose slide' })}>
            {slides.map((slide, idx) => {
              const isActive = idx === safeIdx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`${idx + 1}: ${slide.title}`}
                  onClick={() => goTo(idx)}
                  className="group relative h-2.5 flex-1 max-w-[68px] overflow-hidden rounded-full bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]"
                >
                  {isActive ? (
                    shouldAutoPlay ? (
                      <motion.span
                        key={`${current.id}-bar-${safeIdx}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: intervalMs / 1000, ease: 'linear' }}
                        className={`block h-full w-full origin-left rounded-full ${theme.bar}`}
                      />
                    ) : (
                      <span className={`block h-full w-full rounded-full ${theme.bar}`} />
                    )
                  ) : (
                    <span className="block h-full w-0 group-hover:w-full transition-all bg-white/40" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label={t('carousel.prev', { defaultValue: 'Previous slide' })}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/30 bg-white/10 text-white hover:bg-white/25 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={t('carousel.next', { defaultValue: 'Next slide' })}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/30 bg-white/10 text-white hover:bg-white/25 transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Bordered Primary Actions Card */}
      <aside className="flex flex-col justify-between rounded-xl border-2 border-[#0B2545] bg-white p-5 shadow-[6px_6px_0_0_#0B2545] lg:col-span-4">
        <div className="space-y-3">
          {actionsEyebrow ? <p className="fc-eyebrow">{actionsEyebrow}</p> : null}
          <h3 className="font-display text-base font-bold text-[#0B2545]">
            {actionsTitle || t('carousel.quickActions', { defaultValue: 'Primary actions' })}
          </h3>
          <div className="space-y-2.5 pt-1">
            {actions.map((action) => {
              const tone =
                action.variant === 'sos'
                  ? 'border-[#0B2545] bg-[#DC2626] text-white shadow-[3px_3px_0_0_#0B2545] hover:bg-[#B91C1C]'
                  : action.variant === 'primary'
                  ? 'border-[#0B2545] bg-[#F28C28] text-[#0B2545] shadow-[3px_3px_0_0_#0B2545] hover:bg-[#D97706] hover:text-white'
                  : 'border-[#0B2545] bg-[#F4F6F8] text-[#0B2545] shadow-[3px_3px_0_0_#13A89E] hover:bg-[#0B2545] hover:text-white';
              return (
                <Link
                  key={action.to + action.label}
                  to={action.to}
                  className={`fc-btn-press flex items-center justify-between gap-3 rounded-lg border-2 px-3.5 py-2.5 transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 ${tone}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0">{action.icon}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-snug truncate">{action.label}</p>
                      {action.description ? (
                        <p className="text-[11px] opacity-85 truncate">{action.description}</p>
                      ) : null}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </div>
        <p className="mt-4 border-t border-slate-200 pt-3 font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
          112 · 108 · 101 · 1077
        </p>
      </aside>
    </div>
  );
}

/* ============================================================================
 * Lightweight Animated SVG Illustrations for Carousel Slides
 * ============================================================================ */

export function GaugeSlideArt({ percent = 35, label = 'Risk' }: { percent?: number; label?: string }) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const clamped = Math.max(8, Math.min(100, percent));
  const r = 52;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);
  const strokeColor = clamped >= 72 ? '#DC2626' : clamped >= 46 ? '#F28C28' : '#13A89E';

  return (
    <div className="relative flex h-36 w-36 items-center justify-center rounded-2xl border-2 border-white/20 bg-white/10 p-3">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="12" />
        <motion.circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={shouldReduceMotion ? { strokeDashoffset: offset } : { strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.7, ease: MOTION_EASING.easeOut }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        <span className="font-mono text-2xl font-bold tabular-nums">{clamped}%</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-200">{label}</span>
      </div>
    </div>
  );
}

export function ShelterSlideArt({ openCount = 0 }: { openCount?: number }) {
  const { shouldReduceMotion } = useAppReducedMotion();
  return (
    <motion.div
      animate={shouldReduceMotion ? undefined : { y: [0, -5, 0] }}
      transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
      className="flex h-36 w-40 flex-col items-center justify-center rounded-2xl border-2 border-white/25 bg-white/10 p-4 text-white"
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 76" className="h-16 w-24">
        <path d="M12 36L60 8l48 28" fill="none" stroke="#F28C28" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="26" y="34" width="68" height="34" rx="4" fill="rgba(255,255,255,0.18)" stroke="#FFFFFF" strokeWidth="3" />
        <rect x="52" y="44" width="16" height="24" rx="2" fill="#13A89E" />
        <circle cx="40" cy="48" r="5" fill="#FFFFFF" opacity="0.85" />
        <circle cx="80" cy="48" r="5" fill="#FFFFFF" opacity="0.85" />
      </svg>
      <span className="mt-2 font-mono text-xs font-bold tabular-nums">{openCount} Open</span>
    </motion.div>
  );
}

export function ReportSlideArt() {
  const { shouldReduceMotion } = useAppReducedMotion();
  return (
    <div className="flex h-36 w-40 items-center justify-center rounded-2xl border-2 border-[#0B2545] bg-white p-4 shadow-[4px_4px_0_0_#0B2545]" aria-hidden="true">
      <svg viewBox="0 0 120 88" className="h-full w-full">
        <rect x="18" y="8" width="84" height="72" rx="6" fill="#F4F6F8" stroke="#0B2545" strokeWidth="3.5" />
        <motion.rect
          x="32"
          y="24"
          width="56"
          height="8"
          rx="4"
          fill="#13A89E"
          initial={shouldReduceMotion ? undefined : { scaleX: 0.2 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, ease: MOTION_EASING.easeOut }}
          style={{ originX: '32px' }}
        />
        <rect x="32" y="40" width="42" height="6" rx="3" fill="#0B2545" opacity="0.35" />
        <rect x="32" y="52" width="50" height="6" rx="3" fill="#0B2545" opacity="0.25" />
        <motion.circle
          cx="92"
          cy="66"
          r="12"
          fill="#F28C28"
          stroke="#0B2545"
          strokeWidth="3"
          animate={shouldReduceMotion ? undefined : { scale: [1, 1.12, 1] }}
          transition={{ duration: 2.2, repeat: Infinity }}
        />
        <path d="M92 60v12M86 66h12" stroke="#0B2545" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function HelplineSlideArt() {
  return (
    <div className="grid grid-cols-2 gap-2.5 w-44" aria-hidden="true">
      {['112', '108', '101', '1077'].map((num) => (
        <div
          key={num}
          className="rounded-lg border-2 border-white/30 bg-white/10 py-2.5 text-center font-mono text-base font-bold text-[#F28C28] tabular-nums"
        >
          {num}
        </div>
      ))}
    </div>
  );
}

export function OfflineSlideArt() {
  const { shouldReduceMotion } = useAppReducedMotion();
  return (
    <div className="flex h-36 w-40 flex-col items-center justify-center rounded-2xl border-2 border-white/25 bg-white/10 p-3 text-white" aria-hidden="true">
      <svg viewBox="0 0 110 76" className="h-16 w-24">
        <path d="M26 52h56a14 14 0 0 0 2-28 20 20 0 0 0-38-6 16 16 0 0 0-20 34z" fill="rgba(19,168,158,0.35)" stroke="#FFFFFF" strokeWidth="3" />
        <motion.path
          d="M55 24v26M45 40l10 10 10-10"
          fill="none"
          stroke="#F28C28"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          animate={shouldReduceMotion ? undefined : { y: [-2, 3, -2] }}
          transition={{ duration: 2.2, repeat: Infinity }}
        />
      </svg>
      <span className="mt-1 font-mono text-[10px] font-bold uppercase tracking-wider text-teal-200">IndexedDB Sync</span>
    </div>
  );
}

export function OpsBarsSlideArt({ values = [40, 75, 55, 90] }: { values?: number[] }) {
  const { shouldReduceMotion } = useAppReducedMotion();
  return (
    <div className="flex h-36 w-44 items-end justify-center gap-3 rounded-2xl border-2 border-white/25 bg-white/10 p-4" aria-hidden="true">
      {values.map((v, i) => (
        <motion.span
          key={i}
          className={`w-6 origin-bottom rounded-t ${i % 2 === 0 ? 'bg-[#13A89E]' : 'bg-[#F28C28]'}`}
          style={{ height: `${Math.max(18, Math.min(100, v))}%` }}
          initial={shouldReduceMotion ? undefined : { scaleY: 0.25 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.5, delay: i * 0.08, ease: MOTION_EASING.easeOut }}
        />
      ))}
    </div>
  );
}
