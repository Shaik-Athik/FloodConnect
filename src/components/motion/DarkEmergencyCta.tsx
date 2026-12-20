import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Phone, Siren } from 'lucide-react';
import { useAppReducedMotion } from './MotionPrimitives';

/**
 * Full-width dark navy call-to-action banner with a subtle drifting water-line
 * along the top edge, bold SOS button, and static plain-text emergency helplines.
 */
export function DarkEmergencyCta({
  ctaTo = '/dashboard/citizen/emergency',
  secondaryTo = '/map',
  className = '',
}: {
  ctaTo?: string;
  secondaryTo?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const { shouldReduceMotion } = useAppReducedMotion();
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const pauseWaterline = shouldReduceMotion || tabHidden;

  return (
    <section
      aria-label={t('darkCta.headline', { defaultValue: "Need help? Don't wait." })}
      className={`relative overflow-hidden border-t-2 border-[#0B2545] bg-[#0B2545] text-white ${className}`}
    >
      {/* Subtle animated water-line along the top edge */}
      <div className="pointer-events-none relative h-6 w-full overflow-hidden bg-[#13A89E]/20" aria-hidden="true">
        <svg
          viewBox="0 0 1440 32"
          preserveAspectRatio="none"
          className={`absolute inset-y-0 left-0 h-full w-[200%] max-w-none ${
            pauseWaterline ? '' : 'fc-waterline-drift'
          }`}
        >
          <path
            d="M0,18 C120,4 240,30 360,16 C480,2 600,28 720,16 C840,4 960,30 1080,16 C1200,2 1320,28 1440,16 L1440,32 L0,32 Z"
            fill="#0B2545"
          />
          <path
            d="M0,18 C120,4 240,30 360,16 C480,2 600,28 720,16 C840,4 960,30 1080,16 C1200,2 1320,28 1440,16"
            fill="none"
            stroke="#13A89E"
            strokeWidth="2.5"
            opacity="0.85"
          />
        </svg>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#13A89E]">
              {t('eyebrows.emergencyResponse', { defaultValue: '// EMERGENCY RESPONSE' })}
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {t('darkCta.headline', { defaultValue: "Need help? Don't wait." })}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
              {t('darkCta.description', {
                defaultValue:
                  'For immediate life-threatening emergencies, call national helplines first. You can also send a rescue request directly through FloodConnect.',
              })}
            </p>

            {/* Static plain-text emergency helplines */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2.5 text-sm text-slate-100">
              <Phone className="h-4 w-4 text-[#F28C28] shrink-0" aria-hidden="true" />
              <span className="font-medium">
                {t('landing.footerHelplines', { defaultValue: 'Emergency helplines' })}:
              </span>
              <span className="font-mono font-bold tracking-wide text-white tabular-nums">
                112 · 108 · 101 · 1077
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
            <Link
              to={ctaTo}
              className="fc-btn-press inline-flex items-center justify-center gap-2 rounded-lg border-2 border-white bg-[#DC2626] px-6 py-3.5 text-sm font-bold text-white shadow-[4px_4px_0_0_#F28C28] hover:bg-[#B91C1C] transition-colors"
            >
              <Siren className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t('darkCta.primaryBtn', { defaultValue: 'Request Emergency Rescue' })}</span>
            </Link>
            <Link
              to={secondaryTo}
              className="fc-btn-press inline-flex items-center justify-center gap-2 rounded-lg border-2 border-[#13A89E] bg-transparent px-5 py-3.5 text-sm font-bold text-white hover:bg-[#13A89E]/20 transition-colors"
            >
              <span>{t('darkCta.secondaryBtn', { defaultValue: 'View Live Map' })}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
