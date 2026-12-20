import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { animate, AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Sparkles, X } from 'lucide-react';
import { MOTION_DURATIONS, MOTION_EASING, MOTION_SPRINGS } from '../../config/motionConfig';
import { useAuth } from '../../hooks/useAuth';
import { useReducedMotion } from '../../hooks/useReducedMotion';

/**
 * Global Framer Motion wrapper synced to OS reduced motion and the
 * authenticated user's Profile / Header "Reduce motion" setting.
 * Never disables motion for battery saver or low-data mode.
 */
export function FloodMotionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = (user as { id?: string } | null)?.id ?? null;
  const { shouldReduceMotion } = useReducedMotion({ userId });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-motion', shouldReduceMotion ? 'off' : 'on');
    }
  }, [shouldReduceMotion]);

  return (
    <MotionConfig reducedMotion={shouldReduceMotion ? 'always' : 'user'}>
      {children}
    </MotionConfig>
  );
}

/**
 * Hook helper returning current user-aware reduced motion flag & controls.
 */
export function useAppReducedMotion() {
  const { user } = useAuth();
  const userId = (user as { id?: string } | null)?.id ?? null;
  return useReducedMotion({ userId });
}

/**
 * Visible header toggle for turning animations On/Off anytime.
 */
export function MotionToggleButton({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const { shouldReduceMotion, toggleMotion } = useAppReducedMotion();
  const isOn = !shouldReduceMotion;

  return (
    <button
      type="button"
      onClick={toggleMotion}
      aria-pressed={isOn}
      title={
        isOn
          ? t('motion.toggleTooltipOn', { defaultValue: 'Animations are on. Click to reduce motion.' })
          : t('motion.toggleTooltipOff', { defaultValue: 'Animations are off. Click to enable animations.' })
      }
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13A89E] ${
        isOn
          ? 'border-[#13A89E]/45 bg-[#EBF7F6] text-[#0B2545] hover:bg-[#d8efec]'
          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
      } ${className}`}
    >
      <Sparkles
        className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
          isOn ? 'text-[#0E857D]' : 'text-slate-400'
        }`}
        aria-hidden="true"
      />
      {!compact ? (
        <span className="whitespace-nowrap">
          {isOn
            ? t('motion.headerOn', { defaultValue: 'Motion: On' })
            : t('motion.headerOff', { defaultValue: 'Motion: Off' })}
        </span>
      ) : null}
    </button>
  );
}

/**
 * Small dismissible notice shown when animations are disabled (via OS or user toggle)
 * explaining why and offering a one-click "Enable animations" action.
 */
export function MotionDisabledBanner({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { shouldReduceMotion, disableReason, enableAnimations } = useAppReducedMotion();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!shouldReduceMotion) {
      setDismissed(false);
    }
  }, [shouldReduceMotion]);

  if (!shouldReduceMotion || dismissed) return null;

  const message =
    disableReason === 'os'
      ? t('motion.disabledByOs', {
          defaultValue: 'Animations are paused because your device prefers reduced motion.',
        })
      : t('motion.disabledByUser', {
          defaultValue: 'Animations are turned off in your preferences.',
        });

  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F4F6F8] px-4 py-1.5 text-xs text-slate-700 ${className}`}
    >
      <span className="flex items-center gap-1.5">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
        <span>{message}</span>
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={enableAnimations}
          className="rounded bg-[#0B2545] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#13315C] transition-colors"
        >
          {t('motion.enableAnimations', { defaultValue: 'Enable animations' })}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t('common.close', { defaultValue: 'Dismiss' })}
          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/**
 * Page transition wrapper for DashboardLayout (fade + slight vertical slide, 250ms).
 */
export function PageTransition({
  routeKey,
  children,
}: {
  routeKey: string;
  children: ReactNode;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();

  if (shouldReduceMotion) {
    return <div>{children}</div>;
  }

  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_DURATIONS.page, ease: MOTION_EASING.easeOut }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scroll-triggered reveal for sections below the fold.
 */
export function ScrollReveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{
        duration: MOTION_DURATIONS.page,
        delay,
        ease: MOTION_EASING.easeOut,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Animated horizontal progress bar using compositor-friendly scaleX.
 */
export function AnimatedProgressBar({
  value,
  max = 100,
  barClassName = 'bg-[#13A89E]',
  trackClassName = 'bg-slate-200',
  heightClassName = 'h-2',
  className = '',
  label,
}: {
  value: number;
  max?: number;
  barClassName?: string;
  trackClassName?: string;
  heightClassName?: string;
  className?: string;
  label?: string;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(1, Number(value || 0) / safeMax));

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={`w-full overflow-hidden rounded-full ${trackClassName} ${heightClassName} ${className}`}
    >
      <motion.div
        className={`h-full w-full origin-left rounded-full ${barClassName}`}
        initial={shouldReduceMotion ? false : { scaleX: 0 }}
        animate={{ scaleX: pct }}
        transition={{ duration: shouldReduceMotion ? 0 : MOTION_DURATIONS.slow, ease: MOTION_EASING.easeOut }}
      />
    </div>
  );
}

/**
 * Animated SVG capacity ring (for shelters & water level gauges).
 */
export function CapacityRing({
  value,
  max = 100,
  size = 56,
  strokeWidth = 6,
  color = '#13A89E',
  trackColor = '#E2E8F0',
  className = '',
  centerText,
}: {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  className?: string;
  centerText?: ReactNode;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, (max > 0 ? value / max : 0) || 0));
  const targetOffset = circumference * (1 - ratio);

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={shouldReduceMotion ? { strokeDashoffset: targetOffset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: shouldReduceMotion ? 0 : MOTION_DURATIONS.countUp, ease: MOTION_EASING.easeOut }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums text-[#0B2545]">
        {centerText ?? `${Math.round(ratio * 100)}%`}
      </span>
    </div>
  );
}

/**
 * Reusable animated tabs with sliding layoutId indicator.
 */
export function AnimatedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  layoutId = 'fc-animated-tabs',
  className = '',
  ariaLabel,
}: {
  tabs: Array<{ id: T; label: ReactNode; count?: number }>;
  activeId: T;
  onChange: (id: T) => void;
  layoutId?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13A89E] ${
              active ? 'text-white' : 'text-slate-700 hover:text-[#0B2545]'
            }`}
          >
            {active ? (
              <motion.span
                layoutId={shouldReduceMotion ? undefined : layoutId}
                transition={MOTION_SPRINGS.soft}
                className="absolute inset-0 -z-10 rounded-md bg-[#0B2545] shadow-sm"
              />
            ) : null}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Reusable animated accordion panel.
 */
export function AnimatedAccordion({
  open,
  children,
  className = '',
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
          transition={{ duration: MOTION_DURATIONS.medium, ease: MOTION_EASING.easeOut }}
          className={`overflow-hidden ${className}`}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Wave-fill vertical/horizontal progress bar for the Report Flood Incident form.
 */
export function WaveStepProgress({
  progress,
  label,
  className = '',
}: {
  /** 0 to 100 */
  progress: number;
  label?: string;
  className?: string;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center justify-between text-xs font-semibold text-[#0B2545]">
        <span>{label}</span>
        <span className="font-mono tabular-nums text-[#0E857D]">{clamped}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="relative h-6 w-full overflow-hidden rounded-full border border-[#13A89E]/35 bg-[#EBF7F6]"
      >
        <motion.div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#0B2545] via-[#0E857D] to-[#13A89E]"
          initial={shouldReduceMotion ? false : { width: '0%' }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: shouldReduceMotion ? 0 : MOTION_DURATIONS.slow, ease: MOTION_EASING.easeOut }}
        >
          {!shouldReduceMotion && clamped > 0 && clamped < 100 ? (
            <span
              aria-hidden="true"
              className="fc-wave-fill-crest absolute -right-1 inset-y-0 w-3 bg-gradient-to-r from-transparent to-white/40"
            />
          ) : null}
        </motion.div>
      </div>
    </div>
  );
}

/**
 * Count-up animation for overview KPI integers/decimals on FIRST LOAD ONLY.
 * Subsequent prop updates render immediately without re-running the count-up.
 */
export function CountUpNumber({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
  className = '',
  formatter,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
  formatter?: (n: number) => string;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const numericValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  const hasAnimatedRef = useRef(false);
  const [display, setDisplay] = useState<number>(() =>
    shouldReduceMotion ? numericValue : 0
  );

  useEffect(() => {
    if (shouldReduceMotion || hasAnimatedRef.current) {
      setDisplay(numericValue);
      return undefined;
    }
    hasAnimatedRef.current = true;
    const controls = animate(0, numericValue, {
      duration: MOTION_DURATIONS.countUp,
      ease: MOTION_EASING.easeOut,
      onUpdate: (latest) => {
        setDisplay(decimals > 0 ? Number(latest.toFixed(decimals)) : Math.round(latest));
      },
      onComplete: () => {
        setDisplay(numericValue);
      },
    });
    return () => controls.stop();
  }, [numericValue, decimals, shouldReduceMotion]);

  const formatted = formatter ? formatter(display) : display.toLocaleString();

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * Soft ring pulse highlight for newly arrived incidents.
 * Automatically stops after 5 seconds so calm emergency scanning is preserved.
 */
export function NewIncidentPulse({
  isNew,
  children,
  className = '',
}: {
  isNew: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const [active, setActive] = useState<boolean>(isNew);

  useEffect(() => {
    if (!isNew) {
      setActive(false);
      return undefined;
    }
    setActive(true);
    const timer = window.setTimeout(() => {
      setActive(false);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [isNew]);

  const showPulse = active && !shouldReduceMotion;

  return (
    <div className={`relative ${className}`}>
      {showPulse ? (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px rounded-lg border-2 border-[#13A89E]"
          initial={{ opacity: 0.7 }}
          animate={{ opacity: [0.7, 0.2, 0.7] }}
          transition={{ duration: 1.6, repeat: 2, ease: MOTION_EASING.easeInOut }}
        />
      ) : null}
      {children}
    </div>
  );
}

/**
 * Single restrained success check icon animation that settles and stays still.
 */
export function SuccessCheck({ className = 'h-6 w-6 text-emerald-700' }: { className?: string }) {
  const { shouldReduceMotion } = useAppReducedMotion();

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" className="opacity-25" />
      <motion.path
        d="M7.5 12.5l3 3 6-6.5"
        initial={shouldReduceMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: shouldReduceMotion ? 0 : MOTION_DURATIONS.slow, ease: MOTION_EASING.easeOut }}
      />
    </svg>
  );
}

/**
 * Shimmer skeleton loaders for dashboard cards, incident lists, and analytics charts.
 */
export function SkeletonCards({ count = 4, columnsClass = 'sm:grid-cols-2 lg:grid-cols-4' }: { count?: number; columnsClass?: string }) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const shimmerClass = shouldReduceMotion ? 'bg-slate-200' : 'fc-skeleton-shimmer';

  return (
    <div className={`grid gap-4 ${columnsClass}`} aria-busy="true" aria-live="polite">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5"
        >
          <div className={`h-3 w-24 rounded ${shimmerClass}`} />
          <div className={`h-7 w-16 rounded ${shimmerClass}`} />
          <div className={`h-2.5 w-32 rounded ${shimmerClass}`} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const shimmerClass = shouldReduceMotion ? 'bg-slate-200' : 'fc-skeleton-shimmer';

  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-lg border border-slate-200 bg-white p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className={`h-4 w-28 rounded ${shimmerClass}`} />
              <div className={`h-4 w-20 rounded ${shimmerClass}`} />
            </div>
            <div className="flex items-center gap-2">
              <div className={`h-7 w-16 rounded ${shimmerClass}`} />
              <div className={`h-7 w-16 rounded ${shimmerClass}`} />
            </div>
          </div>
          <div className={`h-4 w-3/5 rounded ${shimmerClass}`} />
          <div className={`h-3 w-2/5 rounded ${shimmerClass}`} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCharts() {
  const { shouldReduceMotion } = useAppReducedMotion();
  const shimmerClass = shouldReduceMotion ? 'bg-slate-200' : 'fc-skeleton-shimmer';

  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <SkeletonCards count={4} />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className={`h-4 w-48 rounded ${shimmerClass}`} />
          <div className={`h-64 w-full rounded ${shimmerClass}`} />
        </div>
        <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className={`h-4 w-40 rounded ${shimmerClass}`} />
          <div className={`h-64 w-full rounded ${shimmerClass}`} />
        </div>
      </div>
    </div>
  );
}
