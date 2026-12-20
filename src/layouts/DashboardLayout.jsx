import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Building2,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  ShieldCheck,
  Siren,
  UserCircle2,
  Users,
  Waves,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { ConfigStatusBanner } from '../components/common/ConfigStatusBanner';
import { DemoDataBadge } from '../components/common/Badges';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { LanguageSwitcher } from '../components/common/LanguageSwitcher';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { NotificationBellMenu } from '../components/notifications/NotificationBellMenu';
import {
  MotionDisabledBanner,
  MotionToggleButton,
  PageTransition,
  useAppReducedMotion,
} from '../components/motion/MotionPrimitives';
import { AlertTicker } from '../components/motion/AlertTicker';
import { BackToTopButton, ScrollProgressBar } from '../components/motion/ScrollFeedback';
import { EventMegaMenu } from '../components/motion/EventMegaMenu';
import { MOTION_DURATIONS, MOTION_EASING, MOTION_SPRINGS } from '../config/motionConfig';
import { useAuth } from '../hooks/useAuth';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useToast } from '../hooks/useToast';
import { getDashboardPathForRole, getRoleMeta, ROLES } from '../utils/constants';

export function DashboardLayout({ navItems = [], pageTitle, children }) {
  const { t } = useTranslation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const { profile, role, isDemoMode, isFirebaseMode, signOut } = useAuth();
  const { shouldReduceMotion } = useAppReducedMotion();
  const { isOnline } = useOnlineStatus();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const resolvedTitle = pageTitle || t('nav.dashboard');
  const roleInfo = getRoleMeta(role);

  const adminMegaGroups =
    role === ROLES.ADMIN
      ? [
          {
            id: 'operations',
            label: t('megaMenu.operations', { defaultValue: 'Operations' }),
            items: [
              {
                to: '/dashboard/admin/incidents',
                label: t('nav.incidents'),
                desc: t('megaMenu.incidentsDesc', { defaultValue: 'Review and verify citizen reports' }),
                icon: ClipboardCheck,
              },
              {
                to: '/dashboard/admin/emergencies',
                label: t('nav.emergencyRequests'),
                desc: t('megaMenu.dispatchDesc', { defaultValue: 'Assign rescue units to SOS requests' }),
                icon: Siren,
              },
              {
                to: '/dashboard/admin/rescue-teams',
                label: t('nav.rescueTeams'),
                desc: t('megaMenu.fleetDesc', { defaultValue: 'Monitor unit readiness and boats' }),
                icon: LifeBuoy,
              },
              {
                to: '/dashboard/admin/analytics',
                label: t('nav.analytics'),
                desc: t('megaMenu.analyticsDesc', { defaultValue: 'District trends and response metrics' }),
                icon: BarChart3,
              },
            ],
          },
          {
            id: 'people',
            label: t('megaMenu.people', { defaultValue: 'People' }),
            items: [
              {
                to: '/dashboard/admin/volunteers',
                label: t('nav.volunteers'),
                desc: t('megaMenu.volunteersDesc', { defaultValue: 'Approve and assign field volunteers' }),
                icon: ShieldCheck,
              },
              {
                to: '/dashboard/admin/users',
                label: t('nav.usersRoles'),
                desc: t('megaMenu.usersDesc', { defaultValue: 'Manage accounts and role access' }),
                icon: Users,
              },
              {
                to: '/dashboard/admin/audit',
                label: t('nav.auditLog'),
                desc: t('megaMenu.auditDesc', { defaultValue: 'Inspect verification and dispatch history' }),
                icon: AlertTriangle,
              },
            ],
          },
          {
            id: 'information',
            label: t('megaMenu.information', { defaultValue: 'Information' }),
            items: [
              {
                to: '/dashboard/admin/alerts',
                label: t('nav.alerts'),
                desc: t('megaMenu.alertsDesc', { defaultValue: 'Publish official district advisories' }),
                icon: Megaphone,
              },
              {
                to: '/dashboard/admin/official-info',
                label: t('nav.officialUpdates'),
                desc: t('megaMenu.hydroDesc', { defaultValue: 'Update hydrology and weather notices' }),
                icon: Waves,
              },
              {
                to: '/dashboard/admin/shelters',
                label: t('nav.shelters'),
                desc: t('megaMenu.sheltersDesc', { defaultValue: 'Update shelter status and capacity' }),
                icon: Building2,
              },
            ],
          },
        ]
      : [];

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-motion', shouldReduceMotion ? 'off' : 'on');
    }
  }, [shouldReduceMotion]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setSignOutDialogOpen(false);
      showToast({
        title: t('common.signedOutTitle'),
        message: t('common.signedOutMessage'),
        type: 'info',
      });
      navigate('/auth', { replace: true });
    } catch (err) {
      showToast({
        title: t('errors.genericTitle'),
        message: err?.message || t('errors.genericMessage'),
        type: 'error',
      });
    } finally {
      setSigningOut(false);
    }
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#0B2545] text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link to={getDashboardPathForRole(role)} onClick={() => setSidebarOpen(false)}>
          <BrandLogo inverted size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label={t('nav.closeMenu')}
          className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role Context Block */}
      <div className="border-b border-white/10 px-5 py-4">
        <p className="text-xs font-medium text-slate-400">{t('nav.dashboard')}</p>
        <p className="mt-0.5 text-sm font-semibold text-white">
          {t('nav.portalSubtitle', { role: roleInfo.label })}
        </p>
        <p className="mt-0.5 text-xs text-slate-300 truncate">
          {profile?.district || 'East Godavari'}
          {profile?.locality ? ` · ${profile.locality}` : ''}
        </p>
      </div>

      {/* Navigation List with Sliding Active Indicator & Icon Micro-Animation */}
      <nav aria-label={t('nav.dashboardNav')} className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const IconComp = item.icon;
          const activeCheck = item.end
            ? location.pathname === item.to
            : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={Boolean(item.end)}
              onClick={() => setSidebarOpen(false)}
              className={`group relative flex items-center justify-between gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                activeCheck ? 'text-white' : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              {activeCheck ? (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : isMobile ? 'fc-sidebar-active-mobile' : 'fc-sidebar-active'}
                  transition={MOTION_SPRINGS.soft}
                  className="absolute inset-0 rounded-md bg-[#13A89E] shadow-sm"
                  aria-hidden="true"
                />
              ) : null}
              <span className="relative z-10 flex items-center gap-3 min-w-0">
                {IconComp ? (
                  <motion.span
                    animate={
                      !shouldReduceMotion && activeCheck
                        ? { scale: [1, 1.16, 1] }
                        : { scale: 1 }
                    }
                    transition={{ duration: MOTION_DURATIONS.medium, ease: MOTION_EASING.easeOut }}
                    className="inline-flex shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                  >
                    <IconComp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </motion.span>
                ) : null}
                <span className="leading-snug">{item.label}</span>
              </span>
              {item.badge ? (
                <span className="relative z-10 font-mono text-[11px] font-semibold opacity-90 tabular-nums shrink-0">
                  {item.badge}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>

      {/* Account Footer Actions */}
      <div className="border-t border-white/10 p-3 space-y-1">
        <NavLink
          to="/profile"
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-white/15 text-white'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`
          }
        >
          <UserCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium leading-tight">
              {profile?.full_name || t('nav.profile')}
            </p>
            <p className="truncate text-[11px] text-slate-400">{profile?.email}</p>
          </div>
        </NavLink>

        <button
          type="button"
          onClick={() => setSignOutDialogOpen(true)}
          className="fc-btn-press flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-red-500/20 hover:text-white transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('common.signOut')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F8]">
      <a href="#main-content" className="skip-link">
        {t('common.skipToContent')}
      </a>
      <ConfigStatusBanner />
      <MotionDisabledBanner />

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:w-64 lg:shrink-0">{renderSidebarContent(false)}</aside>

        {/* Animated Mobile Drawer Overlay */}
        <AnimatePresence>
          {sidebarOpen ? (
            <div key="mobile-sidebar-wrapper" className="fixed inset-0 z-40 flex lg:hidden">
              <motion.div
                key="mobile-sidebar-backdrop"
                initial={shouldReduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                transition={{ duration: MOTION_DURATIONS.normal, ease: MOTION_EASING.easeOut }}
                className="fixed inset-0 bg-[#0B2545]/50 backdrop-blur-[1px]"
                onClick={() => setSidebarOpen(false)}
                aria-hidden="true"
              />
              <motion.div
                key="mobile-sidebar-panel"
                initial={shouldReduceMotion ? false : { x: '-100%' }}
                animate={{ x: 0 }}
                exit={shouldReduceMotion ? undefined : { x: '-100%' }}
                transition={{ duration: MOTION_DURATIONS.medium, ease: MOTION_EASING.easeOut }}
                className="relative z-10 w-72 max-w-[85vw] shadow-2xl"
              >
                {renderSidebarContent(true)}
              </motion.div>
            </div>
          ) : null}
        </AnimatePresence>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <AlertTicker />
          <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 py-2 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label={t('nav.openMenu')}
                aria-expanded={sidebarOpen}
                className="fc-btn-press inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-slate-300 p-2 text-[#0B2545] hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                  {roleInfo.label}
                </span>
                <ChevronRight
                  className="hidden sm:inline h-4 w-4 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
                <motion.h1
                  key={resolvedTitle}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: MOTION_DURATIONS.normal, ease: MOTION_EASING.easeOut }}
                  className="truncate font-display text-base font-bold text-[#0B2545] sm:text-lg"
                >
                  {resolvedTitle}
                </motion.h1>
              </div>
              {role === ROLES.ADMIN ? <EventMegaMenu groups={adminMegaGroups} /> : null}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Animated Connectivity Indicator */}
              <motion.span
                key={isOnline ? 'online' : 'offline'}
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: MOTION_DURATIONS.fast }}
                className={`hidden md:inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  isOnline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  {!shouldReduceMotion && isOnline ? (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                  ) : null}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      isOnline ? 'bg-emerald-600' : 'bg-[#D97706]'
                    }`}
                  />
                </span>
                {isOnline ? (
                  <Wifi className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3 w-3 text-[#D97706]" aria-hidden="true" />
                )}
                <span>{isOnline ? t('common.live', { defaultValue: 'Online' }) : t('pwa.offlineTitle', { defaultValue: 'Offline' })}</span>
              </motion.span>

              {isFirebaseMode ? (
                <span className="hidden xl:inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
                  <Cloud className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>{t('common.cloudSync', { defaultValue: 'Firestore Live' })}</span>
                </span>
              ) : isDemoMode ? (
                <span className="hidden xl:inline-flex">
                  <DemoDataBadge compact />
                </span>
              ) : null}

              <MotionToggleButton className="hidden sm:inline-flex" />
              <MotionToggleButton className="inline-flex sm:hidden" compact />

              <Link
                to="/assistant"
                className="fc-btn-press inline-flex items-center gap-1.5 rounded-md border border-[#13A89E]/40 bg-[#13A89E]/10 px-2.5 py-1.5 text-xs font-semibold text-[#0B2545] hover:bg-[#13A89E]/20 transition-colors whitespace-nowrap shrink-0"
              >
                <Bot className="h-3.5 w-3.5 text-[#0E857D]" aria-hidden="true" />
                <span className="hidden md:inline">{t('nav.aiAssistant', { defaultValue: 'AI & Live Voice' })}</span>
              </Link>
              <PWAInstallButton variant="light" />
              <LanguageSwitcher id="dashboard-lang" variant="light" />
              <NotificationBellMenu />
              <Link
                to="/profile"
                className="fc-btn-press inline-flex items-center gap-2 rounded-md border border-slate-200 bg-[#F4F6F8] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#0B2545] hover:bg-slate-200/70 transition-colors whitespace-nowrap shrink-0"
              >
                <UserCircle2 className="h-4 w-4 text-[#13A89E]" aria-hidden="true" />
                <span className="hidden sm:inline max-w-[130px] truncate">
                  {profile?.full_name || t('nav.profile')}
                </span>
              </Link>
            </div>
            <ScrollProgressBar />
          </header>

          <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-6 sm:px-6 lg:px-8 focus:outline-none">
            <div className="mx-auto max-w-6xl">
              <ErrorBoundary sectionName={resolvedTitle} compact>
                <PageTransition routeKey={location.pathname}>{children}</PageTransition>
              </ErrorBoundary>
            </div>
          </main>
        </div>
      </div>

      <ConfirmDialog
        open={signOutDialogOpen}
        title={t('common.signOutConfirmTitle')}
        description={t('common.signOutConfirmMessage')}
        confirmLabel={t('common.signOut')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        busy={signingOut}
        onConfirm={handleConfirmSignOut}
        onCancel={() => setSignOutDialogOpen(false)}
      />
      <BackToTopButton />
    </div>
  );
}
