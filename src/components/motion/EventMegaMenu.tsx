import { useEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { MOTION_DURATIONS, MOTION_EASING, MOTION_SPRINGS } from '../../config/motionConfig';
import { useAppReducedMotion } from './MotionPrimitives';

export interface MegaMenuItem {
  to: string;
  label: string;
  desc?: string;
  icon?: ComponentType<{ className?: string }>;
}

export interface MegaMenuGroup {
  id: string;
  label: string;
  items: MegaMenuItem[];
}

/**
 * Accessible header mega-menu dropdowns with fade+slide open/close,
 * Escape / click-outside dismissal, arrow-key focus movement, and
 * animated sliding underline on the active nav group.
 */
export function EventMegaMenu({ groups }: { groups: MegaMenuGroup[] }) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const location = useLocation();
  const [openId, setOpenId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpenId(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!openId) return undefined;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenId(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openId]);

  const activeGroupId = groups.find((group) =>
    group.items.some(
      (item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
    )
  )?.id;

  return (
    <nav
      ref={containerRef}
      aria-label="Quick section menus"
      className="relative hidden xl:flex items-center gap-1"
    >
      {groups.map((group) => {
        const isOpen = openId === group.id;
        const isActive = activeGroupId === group.id;
        return (
          <div key={group.id} className="relative">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-haspopup="menu"
              onClick={() => setOpenId((prev) => (prev === group.id ? null : group.id))}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && !isOpen) {
                  e.preventDefault();
                  setOpenId(group.id);
                }
              }}
              className={`relative inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                isActive || isOpen
                  ? 'text-[#0B2545]'
                  : 'text-slate-600 hover:text-[#0B2545] hover:bg-slate-100'
              }`}
            >
              <span>{group.label}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  isOpen ? 'rotate-180 text-[#0E857D]' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              {isActive ? (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : 'fc-mega-underline'}
                  transition={MOTION_SPRINGS.soft}
                  className="absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full bg-[#13A89E]"
                  aria-hidden="true"
                />
              ) : null}
            </button>

            <AnimatePresence>
              {isOpen ? (
                <motion.div
                  role="menu"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: 6 }}
                  transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASING.easeOut }}
                  className="absolute left-0 top-full z-40 mt-2 w-72 rounded-xl border-2 border-[#0B2545] bg-white p-2 shadow-[5px_5px_0_0_#13A89E]"
                >
                  {group.items.map((item) => {
                    const IconComp = item.icon;
                    const itemActive =
                      location.pathname === item.to ||
                      location.pathname.startsWith(`${item.to}/`);
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        role="menuitem"
                        onClick={() => setOpenId(null)}
                        className={`flex items-start gap-2.5 rounded-lg px-3 py-2.5 transition-colors ${
                          itemActive
                            ? 'bg-[#13A89E]/12 text-[#0B2545]'
                            : 'text-slate-700 hover:bg-[#F4F6F8] hover:text-[#0B2545]'
                        }`}
                      >
                        {IconComp ? (
                          <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#0B2545]/15 bg-white text-[#0E857D]">
                            <IconComp className="h-3.5 w-3.5" />
                          </span>
                        ) : null}
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold leading-snug">{item.label}</span>
                          {item.desc ? (
                            <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                              {item.desc}
                            </span>
                          ) : null}
                        </span>
                      </Link>
                    );
                  })}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </nav>
  );
}

/**
 * Navigation link with an animated sliding underline indicator for the active route.
 */
export function ActiveUnderlineNavLink({
  to,
  label,
  layoutId = 'fc-public-nav-underline',
}: {
  to: string;
  label: string;
  layoutId?: string;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const location = useLocation();
  const isActive =
    to === '/' ? location.pathname === '/' : location.pathname === to || location.pathname.startsWith(`${to}/`);

  return (
    <Link
      to={to}
      className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
        isActive ? 'text-[#0B2545] font-semibold' : 'text-slate-600 hover:text-[#0B2545]'
      }`}
    >
      <span>{label}</span>
      {isActive ? (
        <motion.span
          layoutId={shouldReduceMotion ? undefined : layoutId}
          transition={MOTION_SPRINGS.soft}
          className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#13A89E]"
          aria-hidden="true"
        />
      ) : null}
    </Link>
  );
}
