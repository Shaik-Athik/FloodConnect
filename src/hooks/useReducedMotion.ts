import { useCallback, useEffect, useState } from 'react';
import {
  MOTION_PREF_EVENT,
  MotionUserOverride,
  readUserMotionOverride,
  writeUserMotionOverride,
} from '../config/motionConfig';

interface UseReducedMotionOptions {
  userId?: string | null;
}

export interface ReducedMotionState {
  shouldReduceMotion: boolean;
  prefersReducedMotion: boolean;
  /** Kept for compatibility; always false since low-data/battery-saver never disables motion. */
  lowDataMode: boolean;
  userReduceMotion: boolean;
  motionOverride: MotionUserOverride;
  disableReason: 'os' | 'user' | null;
  setUserReduceMotion: (next: boolean) => void;
  setMotionOverride: (next: MotionUserOverride) => void;
  enableAnimations: () => void;
  toggleMotion: () => void;
}

/**
 * Shared reduced-motion hook:
 * - Motion is ON by default.
 * - Disabled ONLY when OS `prefers-reduced-motion: reduce` is active (and not overridden)
 *   OR the user turns on "Reduce motion" in Profile or via the header toggle.
 * - Never disables motion for battery saver or low-data connections.
 */
export function useReducedMotion(options: UseReducedMotionOptions = {}): ReducedMotionState {
  const userId = options.userId ?? null;

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [motionOverride, setMotionOverrideState] = useState<MotionUserOverride>(() =>
    readUserMotionOverride(userId)
  );

  // Sync whenever signed-in user changes
  useEffect(() => {
    setMotionOverrideState(readUserMotionOverride(userId));
  }, [userId]);

  // Listen to OS media query changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    setPrefersReducedMotion(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  // Sync across tabs/components when user toggles motion
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handlePrefEvent = () => {
      setMotionOverrideState(readUserMotionOverride(userId));
    };
    window.addEventListener(MOTION_PREF_EVENT, handlePrefEvent);
    window.addEventListener('storage', handlePrefEvent);
    return () => {
      window.removeEventListener(MOTION_PREF_EVENT, handlePrefEvent);
      window.removeEventListener('storage', handlePrefEvent);
    };
  }, [userId]);

  const setMotionOverride = useCallback(
    (next: MotionUserOverride) => {
      setMotionOverrideState(next);
      writeUserMotionOverride(next, userId);
    },
    [userId]
  );

  const setUserReduceMotion = useCallback(
    (next: boolean) => {
      setMotionOverride(next ? 'reduce' : 'enable');
    },
    [setMotionOverride]
  );

  const shouldReduceMotion =
    motionOverride === 'reduce' || (motionOverride === 'auto' && prefersReducedMotion);

  const disableReason: 'os' | 'user' | null =
    motionOverride === 'reduce'
      ? 'user'
      : motionOverride === 'auto' && prefersReducedMotion
      ? 'os'
      : null;

  const enableAnimations = useCallback(() => {
    setMotionOverride('enable');
  }, [setMotionOverride]);

  const toggleMotion = useCallback(() => {
    setMotionOverride(shouldReduceMotion ? 'enable' : 'reduce');
  }, [shouldReduceMotion, setMotionOverride]);

  return {
    shouldReduceMotion,
    prefersReducedMotion,
    lowDataMode: false,
    userReduceMotion: shouldReduceMotion,
    motionOverride,
    disableReason,
    setUserReduceMotion,
    setMotionOverride,
    enableAnimations,
    toggleMotion,
  };
}
