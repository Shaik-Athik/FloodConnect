/**
 * Shared Motion Configuration for FloodConnect.
 *
 * Design principles:
 * - Interface feedback durations stay strictly between 150ms and 400ms.
 * - Compositor-friendly properties only (transform, opacity).
 * - Ambient scene animations are slow, subtle, and pause when the tab is hidden.
 * - Motion is clearly visible by default unless OS prefers-reduced-motion is on
 *   or the user turns on "Reduce motion".
 */

export const MOTION_DURATIONS = Object.freeze({
  /** Snappy feedback (press, badge swap, language cross-fade) — 160ms */
  fast: 0.16,
  /** Standard UI transition (inline error, modal fade, toggle) — 200ms */
  normal: 0.2,
  /** Page enter transition (fade + slide) — 250ms */
  page: 0.25,
  /** Panel/drawer slide or card reveal — 260ms */
  medium: 0.26,
  /** Tracker fill, progress bar, or map fly/zoom settle — 340ms */
  slow: 0.34,
  /** KPI count-up on initial view — 400ms */
  countUp: 0.4,
});

export const MOTION_STAGGER = Object.freeze({
  section: 0.06,
  row: 0.035,
  chip: 0.03,
});

export const MOTION_EASING = Object.freeze({
  easeOut: [0.16, 1, 0.3, 1] as [number, number, number, number],
  easeInOut: [0.4, 0, 0.2, 1] as [number, number, number, number],
  springSettle: [0.22, 1, 0.36, 1] as [number, number, number, number],
});

export const MOTION_SPRINGS = Object.freeze({
  /** Crisp spring for draggable chip snapping on release */
  snap: {
    type: 'spring' as const,
    stiffness: 420,
    damping: 32,
    mass: 0.85,
  },
  /** Soft spring for layout reordering, sidebar & active tab indicators */
  soft: {
    type: 'spring' as const,
    stiffness: 340,
    damping: 30,
    mass: 0.9,
  },
  /** Tactile spring for icon micro-interactions & card lift */
  pop: {
    type: 'spring' as const,
    stiffness: 460,
    damping: 26,
    mass: 0.7,
  },
});

export type MotionUserOverride = 'auto' | 'reduce' | 'enable';

export const MOTION_PREF_EVENT = 'fc-motion-pref-changed';
const STORAGE_PREFIX = 'fc_reduce_motion_pref_';

export function getMotionPrefKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}${userId || 'anon'}`;
}

/**
 * Reads user preference:
 * - 'reduce' (legacy 'true'): user explicitly disabled animations
 * - 'enable' (legacy 'false'): user explicitly enabled animations (overrides OS)
 * - 'auto' (unset): follows OS prefers-reduced-motion
 */
export function readUserMotionOverride(userId?: string | null): MotionUserOverride {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(getMotionPrefKey(userId));
    if (raw === 'true' || raw === 'reduce') return 'reduce';
    if (raw === 'false' || raw === 'enable') return 'enable';
    return 'auto';
  } catch {
    return 'auto';
  }
}

export function readUserReduceMotion(userId?: string | null): boolean {
  return readUserMotionOverride(userId) === 'reduce';
}

export function writeUserMotionOverride(override: MotionUserOverride, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const key = getMotionPrefKey(userId);
    if (override === 'auto') {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, override);
    }
    window.dispatchEvent(
      new CustomEvent(MOTION_PREF_EVENT, {
        detail: { userId: userId || 'anon', override, reduceMotion: override === 'reduce' },
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function writeUserReduceMotion(value: boolean, userId?: string | null): void {
  writeUserMotionOverride(value ? 'reduce' : 'enable', userId);
}
