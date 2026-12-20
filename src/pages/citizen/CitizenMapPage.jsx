import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FilePlus2, Radar, Siren } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { dataService } from '../../services/dataService';
import { FloodIncidentMap } from '../../components/map/FloodIncidentMap';
import { ErrorState } from '../../components/common/StateFeedback';
import { PageShell } from '../../components/motion/PageShell';
import { SkeletonCards } from '../../components/motion/MotionPrimitives';

export function CitizenMapPage() {
  const { t } = useTranslation();
  const { user, role, isDemoMode } = useAuth();
  const [searchParams] = useSearchParams();

  const [incidents, setIncidents] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const focusLat = Number(searchParams.get('lat'));
  const focusLng = Number(searchParams.get('lng'));
  const initialFocus =
    Number.isFinite(focusLat) && Number.isFinite(focusLng) && focusLat !== 0 && focusLng !== 0
      ? { lat: focusLat, lng: focusLng, zoom: 14 }
      : null;

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [mapIncidents, shelterList] = await Promise.all([
        dataService.getMapIncidents({ userId: user?.id, role }),
        dataService.getShelters(),
      ]);
      setIncidents(mapIncidents);
      setShelters(shelterList);
    } catch (err) {
      setError(err?.message || t('errors.loadMapFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id, role]);

  return (
    <PageShell
      variant="radar"
      icon={<Radar className="h-5 w-5" aria-hidden="true" />}
      title={t('map.citizenMapTitle')}
      subtitle={t('map.citizenMapSubtitle')}
      actions={
        <>
          <Link
            to="/dashboard/citizen/report"
            className="fc-btn-press inline-flex items-center gap-1.5 rounded-md bg-[#0B2545] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#13315C] transition-colors shrink-0"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>{t('nav.reportIncident')}</span>
          </Link>
          <Link
            to="/dashboard/citizen/emergency"
            className="fc-btn-press inline-flex items-center gap-1.5 rounded-md bg-[#F28C28] px-3.5 py-2 text-xs font-bold text-[#0B2545] hover:bg-[#D97316] hover:text-white transition-colors shrink-0"
          >
            <Siren className="h-3.5 w-3.5" />
            <span>{t('nav.emergencyHelp')}</span>
          </Link>
        </>
      }
    >
      {loading ? (
        <SkeletonCards count={3} columnsClass="sm:grid-cols-3" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white/90 p-2 shadow-sm">
          <FloodIncidentMap
            incidents={incidents}
            shelters={shelters}
            isAuthenticated
            isDemoMode={isDemoMode}
            initialFocus={initialFocus}
            heightClass="h-[540px]"
          />
        </div>
      )}
    </PageShell>
  );
}
