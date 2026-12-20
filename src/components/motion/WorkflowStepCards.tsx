import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Check, ClipboardCheck, FilePlus2, LifeBuoy, Radio } from 'lucide-react';
import { MOTION_DURATIONS, MOTION_EASING } from '../../config/motionConfig';
import { useAppReducedMotion } from './MotionPrimitives';

/**
 * Maps FloodConnect's 6 emergency request statuses onto the 4 workflow steps.
 */
export function mapStatusToWorkflowStep(status?: string): number {
  switch (status) {
    case 'pending':
      return 0;
    case 'verified':
      return 1;
    case 'assigned':
      return 2;
    case 'rescue_in_progress':
    case 'resolved':
    case 'closed':
      return 3;
    default:
      return 0;
  }
}

/**
 * Reusable 4-step workflow cards: STEP 01 Report, STEP 02 Verify, STEP 03 Assign, STEP 04 Respond.
 * Draws a connecting progress line between steps as status advances.
 * When `calm` is true (Rescue / SOS screens), uses static bordered styling with no hover lift.
 */
export function WorkflowStepCards({
  activeStepIndex = 0,
  status,
  calm = false,
  compact = false,
}: {
  activeStepIndex?: number;
  status?: string;
  calm?: boolean;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const { shouldReduceMotion } = useAppReducedMotion();

  const resolvedIndex =
    typeof status === 'string'
      ? mapStatusToWorkflowStep(status)
      : Math.max(0, Math.min(3, activeStepIndex));

  const steps = [
    {
      tag: 'STEP 01',
      title: t('workflow.step1Title', { defaultValue: 'Report' }),
      desc: t('workflow.step1Desc', { defaultValue: 'Submit location, flood level, or SOS need.' }),
      icon: FilePlus2,
    },
    {
      tag: 'STEP 02',
      title: t('workflow.step2Title', { defaultValue: 'Verify' }),
      desc: t('workflow.step2Desc', { defaultValue: 'District admins review evidence and priority.' }),
      icon: ClipboardCheck,
    },
    {
      tag: 'STEP 03',
      title: t('workflow.step3Title', { defaultValue: 'Assign' }),
      desc: t('workflow.step3Desc', { defaultValue: 'Nearest available rescue unit is dispatched.' }),
      icon: Radio,
    },
    {
      tag: 'STEP 04',
      title: t('workflow.step4Title', { defaultValue: 'Respond' }),
      desc: t('workflow.step4Desc', { defaultValue: 'Team executes rescue and tracks resolution.' }),
      icon: LifeBuoy,
    },
  ];

  const lineProgress = (resolvedIndex + 1) / steps.length;
  const isCompletedAll = status === 'resolved' || status === 'closed';

  return (
    <div className="relative space-y-3" aria-label={t('workflow.ariaLabel', { defaultValue: 'Rescue workflow steps' })}>
      {/* Connecting horizontal line behind step cards on desktop */}
      <div className="relative hidden lg:block h-2 w-full overflow-hidden rounded-full border border-[#0B2545] bg-slate-200" aria-hidden="true">
        <motion.div
          className="h-full w-full origin-left bg-gradient-to-r from-[#0B2545] via-[#13A89E] to-[#F28C28]"
          initial={shouldReduceMotion ? { scaleX: lineProgress } : { scaleX: 0 }}
          animate={{ scaleX: lineProgress }}
          transition={{ duration: shouldReduceMotion ? 0 : MOTION_DURATIONS.slow, ease: MOTION_EASING.easeOut }}
        />
      </div>

      <ol className={`grid gap-3 ${compact ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isCompleted = idx < resolvedIndex || isCompletedAll;
          const isActive = idx === resolvedIndex && !isCompletedAll;

          const cardClass = calm
            ? 'fc-brutal-card-static'
            : isActive
            ? 'fc-brutal-card-amber'
            : 'fc-brutal-card';

          const surfaceClass = isActive
            ? 'bg-[#0B2545] text-white'
            : isCompleted
            ? 'bg-[#ECFAF8] text-[#0B2545]'
            : 'bg-white text-[#0B2545]';

          return (
            <motion.li
              key={step.tag}
              initial={shouldReduceMotion || calm ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: MOTION_DURATIONS.page,
                delay: shouldReduceMotion || calm ? 0 : idx * 0.06,
                ease: MOTION_EASING.easeOut,
              }}
              className={`rounded-xl p-4 ${cardClass} ${surfaceClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[11px] font-bold tracking-widest ${
                    isActive ? 'text-[#F28C28]' : isCompleted ? 'text-[#0E857D]' : 'text-slate-500'
                  }`}
                >
                  {step.tag}
                </span>
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md border ${
                    isActive
                      ? 'border-[#F28C28]/60 bg-[#F28C28]/20 text-[#F28C28]'
                      : isCompleted
                      ? 'border-[#0E857D]/40 bg-[#13A89E]/20 text-[#0E857D]'
                      : 'border-slate-300 bg-[#F4F6F8] text-slate-600'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </span>
              </div>
              <h4 className={`mt-2.5 font-display text-sm font-bold ${isActive ? 'text-white' : 'text-[#0B2545]'}`}>
                {step.title}
              </h4>
              {!compact ? (
                <p className={`mt-1 text-xs leading-relaxed ${isActive ? 'text-slate-200' : 'text-slate-600'}`}>
                  {step.desc}
                </p>
              ) : null}
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
