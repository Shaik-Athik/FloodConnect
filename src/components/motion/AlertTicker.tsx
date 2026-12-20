import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Megaphone } from 'lucide-react';
import { OriginBadge } from '../common/Badges';
import { useAuth } from '../../hooks/useAuth';
import { dataService } from '../../services/dataService';
import { useAppReducedMotion } from './MotionPrimitives';

interface TickerAlert {
  id: string;
  title?: string;
  message?: string;
  severity?: string;
  info_origin?: string;
  source_agency?: string;
}

/**
 * Horizontally scrolling announcement ticker rendered above the sticky header.
 * Uses real platform alerts from dataService only — never fabricates flood readings.
 * Pauses on hover, focus, or when the browser tab is hidden.
 */
export function AlertTicker() {
  const { t } = useTranslation();
  const { isDemoMode } = useAuth();
  const { shouldReduceMotion } = useAppReducedMotion();
  const [alerts, setAlerts] = useState<TickerAlert[]>([]);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    let active = true;
    dataService
      .getActiveAlerts()
      .then((rows) => {
        if (active && Array.isArray(rows)) setAlerts(rows.slice(0, 8));
      })
      .catch(() => {
        if (active) setAlerts([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const hasAlerts = alerts.length > 0;
  const displayItems = hasAlerts
    ? alerts
    : [
        {
          id: 'fallback-official-unavailable',
          title: t('alerts.liveOfficialUnavailable'),
          info_origin: 'official_government',
        },
        {
          id: 'fallback-helplines',
          title: `${t('landing.footerHelplines')}: 112 · 108 · 101 · 1077`,
          info_origin: 'official_government',
        },
      ];

  const isPaused = shouldReduceMotion || tabHidden;

  return (
    <div
      role="region"
      aria-label={t('ticker.ariaLabel', { defaultValue: 'Latest official alerts ticker' })}
      className="fc-ticker-wrap flex h-9 items-center overflow-hidden border-b-2 border-[#0B2545] bg-[#0B2545] text-white"
    >
      <div className="flex h-full shrink-0 items-center gap-1.5 border-r border-white/15 bg-[#071930] px-3 font-mono text-[11px] font-bold uppercase tracking-wider text-[#13A89E]">
        {hasAlerts ? (
          <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#F28C28]" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {t('ticker.prefix', { defaultValue: '// ALERTS' })}
        </span>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {shouldReduceMotion ? (
          <div className="flex items-center gap-4 overflow-x-auto px-4 text-xs whitespace-nowrap">
            {displayItems.map((item) => (
              <Link
                key={item.id}
                to="/official-info"
                className="inline-flex items-center gap-2 hover:text-[#F28C28] transition-colors"
              >
                <OriginBadge origin={item.info_origin || 'official_government'} />
                <span className="font-semibold">{item.title}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className={`fc-ticker-track items-center text-xs ${isPaused ? 'fc-anim-paused' : ''}`}>
            {[0, 1].map((dup) => (
              <div
                key={dup}
                aria-hidden={dup === 1 ? 'true' : undefined}
                className="flex shrink-0 items-center gap-8 px-4"
              >
                {displayItems.map((item) => (
                  <Link
                    key={`${dup}-${item.id}`}
                    to="/official-info"
                    tabIndex={dup === 1 ? -1 : undefined}
                    className="inline-flex items-center gap-2 whitespace-nowrap hover:text-[#F28C28] transition-colors"
                  >
                    <OriginBadge origin={item.info_origin || 'official_government'} />
                    <span className="font-semibold">{item.title}</span>
                    {item.source_agency ? (
                      <span className="font-mono text-[10px] text-slate-300">
                        · {item.source_agency}
                      </span>
                    ) : null}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <span
        className={`flex h-full shrink-0 items-center border-l border-white/15 px-3 font-mono text-[10px] font-bold uppercase tracking-widest ${
          isDemoMode ? 'bg-[#F28C28] text-[#0B2545]' : 'bg-[#DC2626] text-white'
        }`}
      >
        {isDemoMode
          ? t('ticker.demoTag', { defaultValue: 'DEMO DATA' })
          : t('ticker.liveTag', { defaultValue: 'LIVE ALERTS' })}
      </span>
    </div>
  );
}
