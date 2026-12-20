import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { MOTION_DURATIONS, MOTION_EASING } from '../../config/motionConfig';
import { useAppReducedMotion } from '../motion/MotionPrimitives';

export function LoadingState({ message }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#13A89E]" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium text-slate-700">{message || t('common.loading')}</p>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction, icon: CustomIcon }) {
  const IconComp = CustomIcon || Inbox;
  const { shouldReduceMotion } = useAppReducedMotion();
  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_DURATIONS.normal, ease: MOTION_EASING.easeOut }}
      className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-12 text-center"
    >
      <div className="relative flex items-center justify-center">
        <svg
          width="116"
          height="64"
          viewBox="0 0 116 64"
          fill="none"
          aria-hidden="true"
          className="text-[#13A89E]"
        >
          <ellipse cx="58" cy="36" rx="44" ry="20" fill="#F4F6F8" />
          <motion.path
            d="M14 44c12-6 22 6 34 0s22-6 34 0 16 4 20 1"
            stroke="#13A89E"
            strokeWidth="1.75"
            strokeOpacity="0.45"
            strokeLinecap="round"
            animate={shouldReduceMotion ? undefined : { x: [-2, 2, -2] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.path
            d="M22 52c10-4 18 4 28 0s18-4 28 0 12 3 16 1"
            stroke="#0B2545"
            strokeWidth="1.5"
            strokeOpacity="0.2"
            strokeLinecap="round"
            animate={shouldReduceMotion ? undefined : { x: [2, -2, 2] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        </svg>
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, -3, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute rounded-lg border border-slate-200 bg-white p-2.5 text-[#0B2545] shadow-xs"
        >
          <IconComp className="h-5 w-5" aria-hidden="true" />
        </motion.div>
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#0B2545]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">{description}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="fc-btn-press mt-5 rounded-md bg-[#0B2545] px-4 py-2 text-sm font-semibold text-white hover:bg-[#13315C] transition-colors shrink-0"
        >
          {actionLabel}
        </button>
      ) : null}
    </motion.div>
  );
}

export function ErrorState({ title, message, onRetry }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50/60 px-6 py-10 text-center"
    >
      <AlertCircle className="h-7 w-7 text-red-700" aria-hidden="true" />
      <h3 className="mt-3 text-base font-semibold text-red-900">
        {title || t('errors.genericTitle')}
      </h3>
      <p className="mt-1 max-w-md text-sm text-red-800">{message || t('errors.loadFailed')}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          <span>{t('common.retry')}</span>
        </button>
      ) : null}
    </div>
  );
}
