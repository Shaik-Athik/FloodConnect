import { Children } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { MOTION_DURATIONS, MOTION_EASING, MOTION_SPRINGS, MOTION_STAGGER } from '../../config/motionConfig';
import { PageScene, type PageSceneVariant } from './PageScene';
import { useAppReducedMotion } from './MotionPrimitives';

interface PageShellProps {
  /** Ambient visual theme matching the page content */
  variant?: PageSceneVariant;
  /** Subtle ambient intensity for restrained screens (e.g. Rescue / SOS) */
  subtleScene?: boolean;
  /** Optional animated header (title slides in, themed icon animates once) */
  title?: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * PageShell wraps every page with:
 * 1. Themed PageScene animated background behind content
 * 2. 250ms fade + slide page entrance
 * 3. Optional animated page header (icon animates once, title slides in)
 * 4. 60ms staggered entrance for direct child sections
 */
export function PageShell({
  variant = 'calm',
  subtleScene = false,
  title,
  subtitle,
  eyebrow,
  icon,
  actions,
  className = '',
  children,
}: PageShellProps) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const childArray = Children.toArray(children).filter(Boolean);

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_DURATIONS.page, ease: MOTION_EASING.easeOut }}
      className={`relative -m-2 p-2 sm:-m-3 sm:p-3 min-h-[calc(100vh-8rem)] ${className}`}
    >
      <PageScene variant={variant} subtle={subtleScene} />

      <div className="relative z-10 space-y-6">
        {(title || eyebrow || icon || actions) && (
          <motion.header
            initial={shouldReduceMotion ? false : { opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: MOTION_DURATIONS.page, ease: MOTION_EASING.easeOut }}
            className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-4"
          >
            <div className="flex items-start gap-3 min-w-0">
              {icon ? (
                <motion.div
                  initial={shouldReduceMotion ? false : { scale: 0.72, rotate: -10, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={MOTION_SPRINGS.pop}
                  className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B2545] text-[#13A89E] shadow-sm"
                >
                  {icon}
                </motion.div>
              ) : null}
              <div className="min-w-0">
                {eyebrow ? (
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0E857D]">
                    {eyebrow}
                  </p>
                ) : null}
                {title ? (
                  <h1 className="text-xl font-bold tracking-tight text-[#0B2545] sm:text-2xl">
                    {title}
                  </h1>
                ) : null}
                {subtitle ? (
                  <p className="mt-1 max-w-2xl text-sm text-slate-600">{subtitle}</p>
                ) : null}
              </div>
            </div>
            {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
          </motion.header>
        )}

        {childArray.map((child, idx) => (
          <motion.div
            key={idx}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: MOTION_DURATIONS.page,
              delay: shouldReduceMotion ? 0 : Math.min(idx * MOTION_STAGGER.section, 0.36),
              ease: MOTION_EASING.easeOut,
            }}
          >
            {child}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
