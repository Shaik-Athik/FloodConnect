import { useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  ClipboardCheck,
  History,
  Info,
  LifeBuoy,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Siren,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { DemoDataBadge, OriginBadge } from '../../components/common/Badges';
import { ErrorState } from '../../components/common/StateFeedback';
import { PageShell } from '../../components/motion/PageShell';
import {
  CountUpNumber,
  ScrollReveal,
  SkeletonCards,
} from '../../components/motion/MotionPrimitives';
import {
  GaugeSlideArt,
  HeroCarousel,
  OpsBarsSlideArt,
  ShelterSlideArt,
} from '../../components/motion/HeroCarousel';
import { PartnerMarquee } from '../../components/motion/PartnerMarquee';
import { useAuth } from '../../hooks/useAuth';
import { dataService } from '../../services/dataService';
import { getAiServiceStatus } from '../../services/aiService';
import { getNavItemsForRole } from '../../utils/dashboardNav';
import { ROLES, formatNumber } from '../../utils/constants';
import { AdminIncidentsPage } from '../admin/AdminIncidentsPage';
import { AdminEmergenciesPage } from '../admin/AdminEmergenciesPage';
import { AdminTeamsPage } from '../admin/AdminTeamsPage';
import { AdminVolunteersPage } from '../admin/AdminVolunteersPage';
import { AdminAlertsPage } from '../admin/AdminAlertsPage';
import { AdminSheltersPage } from '../admin/AdminSheltersPage';
import { AdminUsersPage } from '../admin/AdminUsersPage';
import { AdminAuditPage } from '../admin/AdminAuditPage';
import { AdminAnalyticsPage } from '../admin/AdminAnalyticsPage';
import { AdminOfficialInfoPage } from '../admin/AdminOfficialInfoPage';

function StatCard({ label, value, countValue, sublabel, valueTone = 'text-[#0B2545]', accent = 'teal', to }) {
  const cardCls =
    accent === 'red'
      ? 'fc-brutal-card-red'
      : accent === 'amber'
      ? 'fc-brutal-card-amber'
      : accent === 'navy'
      ? 'fc-brutal-card-navy'
      : 'fc-brutal-card';
  const inner = (
    <div className={`${cardCls} p-4 h-full`}>
      <p className="text-xs font-semibold text-slate-600">{label}</p>
      <p className={`mt-2 font-mono text-2xl font-bold tabular-nums ${valueTone}`}>
        {typeof countValue === 'number' ? (
          <CountUpNumber value={countValue} formatter={formatNumber} />
        ) : (
          value
        )}
      </p>
      <p className="mt-1 text-[11px] text-slate-500">{sublabel}</p>
    </div>
  );
  return to ? <Link to={to} className="block h-full">{inner}</Link> : inner;
}

function AdminOverview() {
  const { t } = useTranslation();
  const { profile, isDemoMode } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const aiStatus = getAiServiceStatus();

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await dataService.getAdminDashboardStats();
      setStats(data);
    } catch (err) {
      setError(err.message || t('errors.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <PageShell variant="analytics" className="space-y-6">
      {/* Admin Operations Hero Carousel */}
      <HeroCarousel
        actionsEyebrow={t('eyebrows.commandActions', { defaultValue: '// COMMAND DESK' })}
        actionsTitle={t('carousel.quickActions', { defaultValue: 'Primary actions' })}
        slides={[
          {
            id: 'admin-verify',
            eyebrow: t('eyebrows.verification', { defaultValue: '// VERIFICATION' }),
            title: t('carousel.adminVerifyTitle', { defaultValue: 'Pending incident verification' }),
            description: t('carousel.adminVerifyDesc', {
              defaultValue: 'Review citizen-submitted reports with source badges before publishing to the live map.',
            }),
            meta: stats ? `${formatNumber(stats.pendingIncidents)} ${t('dashboard.kpiPendingVerification')}` : undefined,
            theme: 'amber',
            illustration: (
              <OpsBarsSlideArt
                values={
                  stats
                    ? [
                        Math.min(100, Math.max(18, stats.pendingIncidents * 14)),
                        Math.min(100, Math.max(18, stats.verifiedIncidents * 10)),
                        Math.min(100, Math.max(18, stats.criticalIncidents * 20)),
                        Math.min(100, Math.max(18, stats.totalIncidents * 6)),
                      ]
                    : [40, 65, 50, 80]
                }
              />
            ),
            ctaLabel: t('nav.incidents'),
            ctaTo: '/dashboard/admin/incidents',
          },
          {
            id: 'admin-dispatch',
            eyebrow: t('eyebrows.dispatch', { defaultValue: '// DISPATCH' }),
            title: t('carousel.adminDispatchTitle', { defaultValue: 'Emergency dispatch queue' }),
            description: t('carousel.adminDispatchDesc', {
              defaultValue: 'Triage urgent SOS requests and assign available rescue teams in East Godavari.',
            }),
            meta: stats ? `${formatNumber(stats.pendingRequests)} ${t('dashboard.kpiPendingRequests')}` : undefined,
            theme: 'red',
            illustration: (
              <GaugeSlideArt
                percent={
                  stats && stats.totalRequests > 0
                    ? Math.round((stats.pendingRequests / stats.totalRequests) * 100)
                    : 20
                }
                label={t('carousel.pendingShort', { defaultValue: 'Queue' })}
              />
            ),
            ctaLabel: t('nav.emergencyRequests'),
            ctaTo: '/dashboard/admin/emergencies',
          },
          {
            id: 'admin-fleet',
            eyebrow: t('eyebrows.rescueFleet', { defaultValue: '// RESCUE FLEET' }),
            title: t('carousel.adminFleetTitle', { defaultValue: 'Rescue fleet readiness' }),
            description: t('carousel.adminFleetDesc', {
              defaultValue: 'Track available boats, team staging locations, and active deployments.',
            }),
            meta: stats ? `${formatNumber(stats.availableTeams)} / ${formatNumber(stats.totalTeams)} ${t('status.available')}` : undefined,
            theme: 'navy',
            illustration: <OpsBarsSlideArt values={[78, 60, 85, 45]} />,
            ctaLabel: t('nav.rescueTeams'),
            ctaTo: '/dashboard/admin/rescue-teams',
          },
          {
            id: 'admin-shelters',
            eyebrow: t('eyebrows.shelters', { defaultValue: '// SHELTERS' }),
            title: t('carousel.adminShelterTitle', { defaultValue: 'Shelter capacity & alerts' }),
            description: t('carousel.adminShelterDesc', {
              defaultValue: 'Publish official advisories and coordinate open camp capacity.',
            }),
            meta: stats ? `${formatNumber(stats.openShelters)} / ${formatNumber(stats.totalShelters)} ${t('status.shelter.open', { defaultValue: 'Open' })}` : undefined,
            theme: 'teal',
            illustration: <ShelterSlideArt openCount={stats?.openShelters || 0} />,
            ctaLabel: t('nav.shelters'),
            ctaTo: '/dashboard/admin/shelters',
          },
        ]}
        actions={[
          {
            label: t('nav.emergencyRequests'),
            description: t('carousel.adminActionDispatchDesc', { defaultValue: 'Assign rescue units' }),
            to: '/dashboard/admin/emergencies',
            icon: <Siren className="h-4 w-4" aria-hidden="true" />,
            variant: 'sos',
          },
          {
            label: t('nav.incidents'),
            description: t('carousel.adminActionVerifyDesc', { defaultValue: 'Verify flood reports' }),
            to: '/dashboard/admin/incidents',
            icon: <ClipboardCheck className="h-4 w-4" aria-hidden="true" />,
            variant: 'primary',
          },
          {
            label: t('nav.alerts'),
            description: t('carousel.adminActionAlertDesc', { defaultValue: 'Publish official alerts' }),
            to: '/dashboard/admin/alerts',
            icon: <Megaphone className="h-4 w-4" aria-hidden="true" />,
            variant: 'secondary',
          },
        ]}
      />

      <section className="fc-brutal-card-static p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0E857D]">
              {t('dashboard.adminEyebrow')}
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#0B2545]">
              {profile?.full_name || t('nav.roles.admin')}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{t('dashboard.adminSubtitle')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isDemoMode ? <DemoDataBadge /> : null}
            <button
              type="button"
              onClick={loadStats}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t('common.refresh')}</span>
            </button>
          </div>
        </div>
      </section>

      {loading ? (
        <SkeletonCards count={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadStats} />
      ) : stats ? (
        <>
          {/* Incident Metrics */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="fc-eyebrow">{t('eyebrows.verification', { defaultValue: '// VERIFICATION' })}</p>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  {t('nav.incidents')}
                </h3>
              </div>
              <Link
                to="/dashboard/admin/incidents"
                className="text-xs font-semibold text-[#0E857D] hover:underline"
              >
                {t('admin.incidentsTitle')} →
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label={t('dashboard.kpiTotalIncidents')}
                countValue={stats.totalIncidents}
                sublabel={t('dashboard.subAllReports')}
                accent="navy"
                to="/dashboard/admin/incidents"
              />
              <StatCard
                label={t('dashboard.kpiPendingVerification')}
                countValue={stats.pendingIncidents}
                sublabel={t('dashboard.subPendingReview')}
                valueTone="text-[#C06310]"
                accent="amber"
                to="/dashboard/admin/incidents"
              />
              <StatCard
                label={t('dashboard.kpiVerifiedIncidents')}
                countValue={stats.verifiedIncidents}
                sublabel={t('dashboard.subPublicMap')}
                valueTone="text-emerald-700"
                accent="teal"
                to="/dashboard/admin/incidents"
              />
              <StatCard
                label={t('dashboard.kpiCriticalIncidents')}
                countValue={stats.criticalIncidents}
                sublabel={t('dashboard.subCriticalUrgency')}
                valueTone="text-red-700"
                accent="red"
                to="/dashboard/admin/incidents"
              />
            </div>
          </section>

          {/* Emergency & Rescue Metrics */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="fc-eyebrow">{t('eyebrows.dispatch', { defaultValue: '// DISPATCH' })}</p>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  {t('nav.emergencyRequests')}
                </h3>
              </div>
              <Link
                to="/dashboard/admin/emergencies"
                className="text-xs font-semibold text-[#0E857D] hover:underline"
              >
                {t('admin.emergenciesTitle')} →
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label={t('dashboard.kpiTotalRequests')}
                countValue={stats.totalRequests}
                sublabel={t('dashboard.subPrivateRls')}
                accent="navy"
                to="/dashboard/admin/emergencies"
              />
              <StatCard
                label={t('dashboard.kpiPendingRequests')}
                countValue={stats.pendingRequests}
                sublabel={t('dashboard.subNeedsTriage')}
                valueTone="text-red-700"
                accent="red"
                to="/dashboard/admin/emergencies"
              />
              <StatCard
                label={t('dashboard.kpiActiveOperations')}
                countValue={stats.activeOperations}
                sublabel={t('dashboard.subActiveRescueOps')}
                valueTone="text-[#C06310]"
                accent="amber"
                to="/dashboard/admin/emergencies"
              />
              <StatCard
                label={t('dashboard.kpiResolvedRequests')}
                countValue={stats.resolvedRequests}
                sublabel={t('dashboard.subCompletedRescues')}
                valueTone="text-emerald-700"
                accent="teal"
                to="/dashboard/admin/emergencies"
              />
            </div>
          </section>

          {/* Workforce, Alerts & Shelters */}
          <section className="space-y-3">
            <div>
              <p className="fc-eyebrow">{t('eyebrows.liveStatus', { defaultValue: '// LIVE STATUS' })}</p>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {t('dashboard.responseCapacityHeading')}
              </h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label={t('dashboard.kpiAvailableTeams')}
                value={`${formatNumber(stats.availableTeams)} / ${formatNumber(stats.totalTeams)}`}
                sublabel={t('dashboard.subReadyDispatch')}
                valueTone="text-[#0E857D]"
                accent="teal"
                to="/dashboard/admin/rescue-teams"
              />
              <StatCard
                label={t('dashboard.kpiActiveVolunteers')}
                value={`${formatNumber(stats.approvedVolunteers)} / ${formatNumber(stats.pendingVolunteers)}`}
                sublabel={t('dashboard.subVolunteersRatio')}
                accent="navy"
                to="/dashboard/admin/volunteers"
              />
              <StatCard
                label={t('dashboard.activeAlerts')}
                value={formatNumber(stats.activeAlerts)}
                sublabel={
                  stats.activeAlerts === 0
                    ? t('alerts.liveOfficialUnavailable')
                    : t('landing.statPublishedWithSource')
                }
                accent="amber"
                to="/dashboard/admin/alerts"
              />
              <StatCard
                label={t('dashboard.kpiOpenShelters')}
                value={`${formatNumber(stats.openShelters)} / ${formatNumber(stats.totalShelters)}`}
                sublabel={t('common.regionTagline')}
                accent="teal"
                to="/dashboard/admin/shelters"
              />
            </div>
          </section>
        </>
      ) : null}

      {/* Official Telemetry & AI Status */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#0B2545]">
              {t('dashboard.officialTelemetryTitle')}
            </p>
            <OriginBadge origin="official_government" />
          </div>
          <p className="mt-2 text-sm text-slate-700">
            {stats?.activeAlerts > 0
              ? t('dashboard.officialAlertsCountNote', { count: formatNumber(stats.activeAlerts) })
              : t('alerts.liveOfficialUnavailable')}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            <Link to="/dashboard/admin/official-info" className="font-semibold text-[#0E857D] hover:underline">
              {t('nav.officialUpdates')}
            </Link>{' '}
            ·{' '}
            <Link to="/dashboard/admin/analytics" className="font-semibold text-[#0E857D] hover:underline">
              {t('nav.analytics')}
            </Link>
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#0B2545]">
              {t('dashboard.aiBoundaryTitle')}
            </p>
            <OriginBadge origin="ai_suggested" />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-700">
            {aiStatus.available
              ? t('dashboard.aiConfiguredNote', { mode: aiStatus.mode })
              : t('common.aiUnavailableMessage')}
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#13A89E]" />
            <span>{t('incident.aiReviewNotice')}</span>
          </p>
        </div>
      </section>

      {/* Quick Admin Modules */}
      <ScrollReveal>
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/dashboard/admin/incidents"
          className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#13A89E] transition-colors"
        >
          <ClipboardCheck className="h-5 w-5 text-[#13A89E]" aria-hidden="true" />
          <h3 className="mt-2.5 text-sm font-bold text-[#0B2545]">{t('nav.incidents')}</h3>
          <p className="mt-1 text-xs text-slate-600">{t('admin.incidentsSubtitle')}</p>
        </Link>
        <Link
          to="/dashboard/admin/emergencies"
          className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#13A89E] transition-colors"
        >
          <Siren className="h-5 w-5 text-[#F28C28]" aria-hidden="true" />
          <h3 className="mt-2.5 text-sm font-bold text-[#0B2545]">{t('nav.emergencyRequests')}</h3>
          <p className="mt-1 text-xs text-slate-600">{t('admin.emergenciesSubtitle')}</p>
        </Link>
        <Link
          to="/dashboard/admin/rescue-teams"
          className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#13A89E] transition-colors"
        >
          <LifeBuoy className="h-5 w-5 text-[#0B2545]" aria-hidden="true" />
          <h3 className="mt-2.5 text-sm font-bold text-[#0B2545]">{t('nav.rescueTeams')}</h3>
          <p className="mt-1 text-xs text-slate-600">{t('admin.teamsSubtitle')}</p>
        </Link>
        <Link
          to="/dashboard/admin/volunteers"
          className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#13A89E] transition-colors"
        >
          <ShieldCheck className="h-5 w-5 text-[#13A89E]" aria-hidden="true" />
          <h3 className="mt-2.5 text-sm font-bold text-[#0B2545]">{t('nav.volunteers')}</h3>
          <p className="mt-1 text-xs text-slate-600">{t('admin.volunteersSubtitle')}</p>
        </Link>
        <Link
          to="/dashboard/admin/alerts"
          className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#13A89E] transition-colors"
        >
          <Megaphone className="h-5 w-5 text-[#F28C28]" aria-hidden="true" />
          <h3 className="mt-2.5 text-sm font-bold text-[#0B2545]">{t('nav.alerts')}</h3>
          <p className="mt-1 text-xs text-slate-600">{t('admin.alertsSubtitle')}</p>
        </Link>
        <Link
          to="/dashboard/admin/shelters"
          className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#13A89E] transition-colors"
        >
          <Building2 className="h-5 w-5 text-[#13A89E]" aria-hidden="true" />
          <h3 className="mt-2.5 text-sm font-bold text-[#0B2545]">{t('nav.shelters')}</h3>
          <p className="mt-1 text-xs text-slate-600">{t('admin.sheltersSubtitle')}</p>
        </Link>
        <Link
          to="/dashboard/admin/users"
          className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#13A89E] transition-colors"
        >
          <Users className="h-5 w-5 text-[#0B2545]" aria-hidden="true" />
          <h3 className="mt-2.5 text-sm font-bold text-[#0B2545]">{t('nav.usersRoles')}</h3>
          <p className="mt-1 text-xs text-slate-600">{t('admin.usersSubtitle')}</p>
        </Link>
        <Link
          to="/dashboard/admin/audit"
          className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#13A89E] transition-colors"
        >
          <History className="h-5 w-5 text-[#0B2545]" aria-hidden="true" />
          <h3 className="mt-2.5 text-sm font-bold text-[#0B2545]">{t('nav.auditLog')}</h3>
          <p className="mt-1 text-xs text-slate-600">{t('admin.auditSubtitle')}</p>
        </Link>
        </section>
      </ScrollReveal>

      {/* Relief Partners Two-Row Marquee (Demonstration data) */}
      <PartnerMarquee />
    </PageShell>
  );
}

export function AdminDashboard() {
  const { t } = useTranslation();
  const navItems = getNavItemsForRole(ROLES.ADMIN);

  return (
    <Routes>
      <Route
        index
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('dashboard.adminTitle')}>
            <AdminOverview />
          </DashboardLayout>
        }
      />
      <Route
        path="incidents"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.incidentsTitle')}>
            <AdminIncidentsPage />
          </DashboardLayout>
        }
      />
      <Route
        path="emergencies"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.emergenciesTitle')}>
            <AdminEmergenciesPage />
          </DashboardLayout>
        }
      />
      <Route
        path="rescue-teams"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.teamsTitle')}>
            <AdminTeamsPage />
          </DashboardLayout>
        }
      />
      <Route
        path="volunteers"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.volunteersTitle')}>
            <AdminVolunteersPage />
          </DashboardLayout>
        }
      />
      <Route
        path="alerts"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.alertsTitle')}>
            <AdminAlertsPage />
          </DashboardLayout>
        }
      />
      <Route
        path="shelters"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.sheltersTitle')}>
            <AdminSheltersPage />
          </DashboardLayout>
        }
      />
      <Route
        path="users"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.usersTitle')}>
            <AdminUsersPage />
          </DashboardLayout>
        }
      />
      <Route
        path="analytics"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('analytics.pageTitle')}>
            <AdminAnalyticsPage />
          </DashboardLayout>
        }
      />
      <Route
        path="official-info"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.officialInfoTitle')}>
            <AdminOfficialInfoPage />
          </DashboardLayout>
        }
      />
      <Route
        path="audit"
        element={
          <DashboardLayout navItems={navItems} pageTitle={t('admin.auditTitle')}>
            <AdminAuditPage />
          </DashboardLayout>
        }
      />
    </Routes>
  );
}
