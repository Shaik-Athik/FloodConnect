import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, LifeBuoy, Radio, ShieldCheck, Stethoscope, Waves } from 'lucide-react';
import { useAppReducedMotion } from './MotionPrimitives';

interface PartnerOrg {
  id: string;
  name: string;
  tag: string;
  icon: 'shield' | 'rescue' | 'health' | 'civic' | 'hydro' | 'radio';
}

const PARTNER_ROW_A: PartnerOrg[] = [
  { id: 'sdrf', name: 'SDRF AP Unit', tag: 'Rescue', icon: 'rescue' },
  { id: 'ndrf', name: 'NDRF 10th Battalion', tag: 'Swiftwater', icon: 'shield' },
  { id: 'redcross', name: 'Indian Red Cross · East Godavari', tag: 'Relief', icon: 'health' },
  { id: 'collectorate', name: 'District Collectorate Desk', tag: 'Command', icon: 'civic' },
  { id: 'rmc', name: 'Municipal Corp. Rajamahendravaram', tag: 'Shelter', icon: 'civic' },
];

const PARTNER_ROW_B: PartnerOrg[] = [
  { id: 'fire', name: 'AP Fire & Emergency Services', tag: 'Response', icon: 'shield' },
  { id: 'irrigation', name: 'Irrigation Dept. Dowleswaram', tag: 'Hydrology', icon: 'hydro' },
  { id: 'civildef', name: 'Civil Defence Volunteers', tag: 'Field', icon: 'rescue' },
  { id: 'health', name: 'Health & Family Welfare EG', tag: 'Medical', icon: 'health' },
  { id: 'coastal', name: 'Coastal Security Wing', tag: 'Comms', icon: 'radio' },
];

function PartnerIcon({ kind }: { kind: PartnerOrg['icon'] }) {
  const cls = 'h-4 w-4 shrink-0 text-[#0E857D]';
  switch (kind) {
    case 'shield':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'rescue':
      return <LifeBuoy className={cls} aria-hidden="true" />;
    case 'health':
      return <Stethoscope className={cls} aria-hidden="true" />;
    case 'hydro':
      return <Waves className={cls} aria-hidden="true" />;
    case 'radio':
      return <Radio className={cls} aria-hidden="true" />;
    default:
      return <Building2 className={cls} aria-hidden="true" />;
  }
}

function PartnerChip({ org }: { org: PartnerOrg }) {
  return (
    <div className="inline-flex shrink-0 items-center gap-2.5 rounded-lg border-2 border-[#0B2545] bg-white px-4 py-2.5 shadow-[3px_3px_0_0_#13A89E] whitespace-nowrap">
      <PartnerIcon kind={org.icon} />
      <span className="text-sm font-bold text-[#0B2545]">{org.name}</span>
      <span className="rounded border border-[#0B2545]/20 bg-[#F4F6F8] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
        {org.tag}
      </span>
    </div>
  );
}

/**
 * Two-row opposite-direction marquee of relief partners and coordination agencies.
 * Explicitly labeled "Demonstration data". Pauses on hover, focus, or hidden tab.
 * Falls back to a wrapped static grid when reduced motion is active.
 */
export function PartnerMarquee({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { shouldReduceMotion } = useAppReducedMotion();
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const pausedClass = tabHidden ? 'fc-anim-paused' : '';

  return (
    <section
      aria-label={t('marquee.title', { defaultValue: 'Relief Partners & Coordinating Agencies' })}
      className={`overflow-hidden rounded-xl border-2 border-[#0B2545] bg-[#F4F6F8] p-5 shadow-[5px_5px_0_0_#0B2545] sm:p-6 ${className}`}
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="fc-eyebrow">
            {t('eyebrows.partners', { defaultValue: '// COORDINATION NETWORK' })}
          </p>
          <h2 className="mt-1 font-display text-lg font-bold text-[#0B2545] sm:text-xl">
            {t('marquee.title', { defaultValue: 'Relief Partners & Coordinating Agencies' })}
          </h2>
        </div>
        <span className="inline-flex items-center rounded border-2 border-[#0B2545] bg-[#F28C28] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0B2545]">
          {t('marquee.demoBadge', { defaultValue: 'Demonstration data' })}
        </span>
      </div>

      {shouldReduceMotion ? (
        <div className="flex flex-wrap gap-3">
          {[...PARTNER_ROW_A, ...PARTNER_ROW_B].map((org) => (
            <PartnerChip key={org.id} org={org} />
          ))}
        </div>
      ) : (
        <div className="fc-marquee-wrap space-y-3.5 overflow-hidden py-1">
          <div className={`fc-marquee-left gap-4 ${pausedClass}`}>
            {[0, 1].map((dup) => (
              <div
                key={`a-${dup}`}
                aria-hidden={dup === 1 ? 'true' : undefined}
                className="flex shrink-0 items-center gap-4 pr-4"
              >
                {PARTNER_ROW_A.map((org) => (
                  <PartnerChip key={`a-${dup}-${org.id}`} org={org} />
                ))}
              </div>
            ))}
          </div>

          <div className={`fc-marquee-right gap-4 ${pausedClass}`}>
            {[0, 1].map((dup) => (
              <div
                key={`b-${dup}`}
                aria-hidden={dup === 1 ? 'true' : undefined}
                className="flex shrink-0 items-center gap-4 pr-4"
              >
                {PARTNER_ROW_B.map((org) => (
                  <PartnerChip key={`b-${dup}-${org.id}`} org={org} />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 text-xs text-slate-600">
        {t('marquee.disclaimer', {
          defaultValue:
            'Partner organization directory shown for coordination interface demonstration. Live agency dispatch requires official district integration.',
        })}
      </p>
    </section>
  );
}
