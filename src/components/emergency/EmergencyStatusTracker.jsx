import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Check, XCircle } from 'lucide-react';
import { getEmergencyTrackerSteps } from '../../utils/constants';
import { MOTION_DURATIONS, MOTION_EASING } from '../../config/motionConfig';
import { useAppReducedMotion } from '../motion/MotionPrimitives';
import { WorkflowStepCards } from '../motion/WorkflowStepCards';

/**
 * Displays the 6-status lifecycle of an Emergency Assistance Request:
 * pending -> verified -> assigned -> rescue_in_progress -> resolved -> closed
 * Also handles the 'cancelled' state transparently.
 */
export function EmergencyStatusTracker({ status = 'pending', compact = false }) {
  const { t } = useTranslation();
  const { shouldReduceMotion } = useAppReducedMotion();
  const steps = getEmergencyTrackerSteps();

  if (status === 'cancelled') {
    return (
      <div className="flex items-center gap-2 rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
        <XCircle className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span>{t('status.cancelled')}</span>
      </div>
    );
  }

  const currentIdx = Math.max(
    0,
    steps.findIndex((step) => step.key === status)
  );
  const progressRatio = (currentIdx + 1) / Math.max(steps.length, 1);

  return (
    <div aria-label={t('emergency.trackerTitle')} className="w-full space-y-3">
      <WorkflowStepCards status={status} calm compact />

      {/* Smooth progress fill line (compositor transform scaleX only) */}
      <div
        className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
        aria-hidden="true"
      >
        <motion.div
          className="h-full w-full origin-left rounded-full bg-[#13A89E]"
          initial={shouldReduceMotion ? { scaleX: progressRatio } : { scaleX: 0 }}
          animate={{ scaleX: progressRatio }}
          transition={{
            duration: shouldReduceMotion ? 0 : MOTION_DURATIONS.slow,
            ease: MOTION_EASING.easeOut,
          }}
        />
      </div>

      <ol className={`grid grid-cols-2 gap-2 ${compact ? 'sm:grid-cols-6' : 'sm:grid-cols-3 lg:grid-cols-6'}`}>
        {steps.map((step, idx) => {
          const isCompleted = idx < currentIdx || (idx === currentIdx && (status === 'resolved' || status === 'closed'));
          const isCurrent = idx === currentIdx;

          return (
            <li
              key={step.key}
              className={`rounded-md border px-2.5 py-2 transition-colors ${
                isCurrent
                  ? 'border-[#0B2545] bg-[#0B2545] text-white'
                  : isCompleted
                  ? 'border-emerald-600/35 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-[#F4F6F8] text-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[11px] font-semibold tabular-nums">
                  {idx + 1}/6
                </span>
                {isCompleted ? (
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${isCurrent ? 'text-[#13A89E]' : 'text-emerald-700'}`}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
              <p className="mt-1 text-xs font-bold leading-snug">{step.label}</p>
              {!compact ? (
                <p
                  className={`mt-0.5 text-[11px] leading-snug ${
                    isCurrent ? 'text-slate-200' : isCompleted ? 'text-emerald-800/90' : 'text-slate-500'
                  }`}
                >
                  {step.description}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
