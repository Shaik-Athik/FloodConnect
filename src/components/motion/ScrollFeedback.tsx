import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { ArrowUp } from 'lucide-react';
import { MOTION_DURATIONS, MOTION_EASING } from '../../config/motionConfig';
import { useAppReducedMotion } from './MotionPrimitives';

/**
 * Thin gradient scroll-progress line positioned under the sticky header.
 */
export function ScrollProgressBar() {
  const { shouldReduceMotion } = useAppReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none h-[3px] w-full bg-slate-200/70 overflow-hidden"
    >
      <motion.div
        className="h-full w-full origin-left bg-gradient-to-r from-[#0B2545] via-[#13A89E] to-[#F28C28]"
        style={{ scaleX: shouldReduceMotion ? scrollYProgress : smoothProgress }}
      />
    </div>
  );
}

/**
 * Floating "Back to top" button at bottom-right with a circular scroll-progress ring.
 * Positioned clear of the top sticky offline banner.
 */
export function BackToTopButton() {
  const { t } = useTranslation();
  const { shouldReduceMotion } = useAppReducedMotion();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        Math.max(
          document.documentElement.scrollHeight,
          document.body.scrollHeight
        ) - window.innerHeight;
      setVisible(scrollTop > 260);
      setProgress(docHeight > 0 ? Math.max(0, Math.min(1, scrollTop / docHeight)) : 0);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const r = 21;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - progress);

  const handleClick = () => {
    window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <AnimatePresence>
      {visible ? (
        <motion.button
          key="fc-back-to-top"
          type="button"
          onClick={handleClick}
          aria-label={t('scroll.backToTop', { defaultValue: 'Back to top' })}
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.8, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.8, y: 12 }}
          transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASING.easeOut }}
          className="fixed bottom-5 right-5 z-30 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#0B2545] bg-white text-[#0B2545] shadow-[3px_3px_0_0_#13A89E] hover:-translate-y-0.5 hover:bg-[#0B2545] hover:text-white active:translate-y-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13A89E]"
        >
          <svg
            viewBox="0 0 48 48"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="24"
              cy="24"
              r={r}
              fill="none"
              stroke="rgba(19, 168, 158, 0.25)"
              strokeWidth="3"
            />
            <circle
              cx="24"
              cy="24"
              r={r}
              fill="none"
              stroke="#13A89E"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <ArrowUp className="relative h-4 w-4" aria-hidden="true" />
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}
