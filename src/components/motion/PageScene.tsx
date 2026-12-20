import { useEffect, useState } from 'react';
import { useAppReducedMotion } from './MotionPrimitives';

export type PageSceneVariant =
  | 'water'
  | 'radar'
  | 'signal'
  | 'shelter'
  | 'teal_pulse'
  | 'analytics'
  | 'calm';

/**
 * Lightweight, low-contrast themed animated background sitting behind page content.
 * - Uses compositor-friendly CSS/SVG transforms & opacity only (60fps on mid-range phones).
 * - Automatically pauses when the browser tab is hidden (`visibilitychange`).
 * - Renders statically when reduced motion is active.
 */
export function PageScene({
  variant = 'calm',
  subtle = false,
  className = '',
}: {
  variant?: PageSceneVariant;
  subtle?: boolean;
  className?: string;
}) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const [tabVisible, setTabVisible] = useState(
    () => (typeof document === 'undefined' ? true : !document.hidden)
  );

  useEffect(() => {
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const paused = shouldReduceMotion || !tabVisible;
  const playStateClass = paused ? 'fc-anim-paused' : '';
  const opacityScale = subtle ? 'opacity-45' : 'opacity-100';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-xl ${opacityScale} ${className}`}
    >
      {variant === 'water' && (
        <div className="absolute inset-0">
          {/* Slow layered SVG water waves anchored cleanly at the bottom */}
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#13A89E]/[0.07] via-[#0B2545]/[0.02] to-transparent" />
          <svg
            viewBox="0 0 1200 180"
            preserveAspectRatio="none"
            className={`absolute bottom-0 left-0 h-40 w-[200%] text-[#13A89E]/[0.11] fc-scene-wave-slow ${playStateClass}`}
          >
            <path
              fill="currentColor"
              d="M0,90 C150,40 300,140 450,90 C600,40 750,140 900,90 C1050,40 1200,140 1200,90 L1200,180 L0,180 Z"
            />
          </svg>
          <svg
            viewBox="0 0 1200 180"
            preserveAspectRatio="none"
            className={`absolute bottom-0 left-0 h-32 w-[200%] text-[#0B2545]/[0.08] fc-scene-wave-mid ${playStateClass}`}
          >
            <path
              fill="currentColor"
              d="M0,108 C180,62 360,152 540,104 C720,56 900,146 1080,104 C1140,88 1200,96 1200,108 L1200,180 L0,180 Z"
            />
          </svg>
          <svg
            viewBox="0 0 1200 180"
            preserveAspectRatio="none"
            className={`absolute bottom-0 left-0 h-24 w-[200%] text-[#0E857D]/[0.12] fc-scene-wave-fast ${playStateClass}`}
          >
            <path
              fill="currentColor"
              d="M0,118 C150,86 300,150 450,118 C600,86 750,150 900,118 C1050,86 1200,150 1200,118 L1200,180 L0,180 Z"
            />
          </svg>
        </div>
      )}

      {variant === 'radar' && (
        <div className="absolute inset-0">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full border border-[#13A89E]/20">
            <div className="absolute inset-8 rounded-full border border-[#13A89E]/15" />
            <div className="absolute inset-16 rounded-full border border-[#0B2545]/10" />
            <div
              className={`absolute inset-0 rounded-full fc-scene-radar-sweep ${playStateClass}`}
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(19,168,158,0.18) 0deg, rgba(19,168,158,0.03) 55deg, transparent 85deg)',
              }}
            />
          </div>
          <div className="absolute inset-0 bg-[radial-gradient(#0B2545_0.7px,transparent_0.7px)] [background-size:28px_28px] opacity-[0.045]" />
          <span
            className={`absolute right-20 top-20 h-3 w-3 rounded-full bg-[#13A89E]/45 fc-scene-ping-dot ${playStateClass}`}
          />
          <span
            className={`absolute left-12 bottom-16 h-2.5 w-2.5 rounded-full bg-[#F28C28]/45 fc-scene-ping-dot-delayed ${playStateClass}`}
          />
        </div>
      )}

      {variant === 'signal' && (
        <div className="absolute inset-0">
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#F28C28]/[0.06] to-transparent" />
          <svg
            viewBox="0 0 800 160"
            preserveAspectRatio="none"
            className={`absolute right-0 top-0 h-40 w-full text-[#13A89E]/[0.16] fc-scene-signal-line ${playStateClass}`}
          >
            <path
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              d="M0,110 Q100,90 180,108 T360,96 T520,60 T660,98 T800,82"
            />
          </svg>
          <div className="absolute right-10 top-10 flex items-center justify-center">
            <span
              className={`absolute h-20 w-20 rounded-full border border-[#F28C28]/25 fc-scene-ring-a ${playStateClass}`}
            />
            <span
              className={`absolute h-36 w-36 rounded-full border border-[#13A89E]/20 fc-scene-ring-b ${playStateClass}`}
            />
          </div>
        </div>
      )}

      {(variant === 'shelter' || variant === 'teal_pulse') && (
        <div className="absolute inset-0">
          <div
            className={`absolute -left-20 -top-20 h-72 w-72 rounded-full bg-[#13A89E]/[0.12] blur-2xl fc-scene-breathe ${playStateClass}`}
          />
          <div
            className={`absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-[#0E857D]/[0.10] blur-2xl fc-scene-breathe-delayed ${playStateClass}`}
          />
          <div className="absolute inset-0 bg-[radial-gradient(#0E857D_0.8px,transparent_0.8px)] [background-size:26px_26px] opacity-[0.06]" />
        </div>
      )}

      {variant === 'analytics' && (
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(11,37,69,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(11,37,69,0.04)_1px,transparent_1px)] [background-size:32px_32px]" />
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0B2545]/[0.05] to-transparent" />
          <div
            className={`absolute right-6 top-4 flex h-24 items-end gap-2 opacity-[0.14] ${playStateClass}`}
          >
            <span className="h-10 w-3 rounded-t bg-[#0B2545] origin-bottom fc-scene-bar-1" />
            <span className="h-16 w-3 rounded-t bg-[#13A89E] origin-bottom fc-scene-bar-2" />
            <span className="h-12 w-3 rounded-t bg-[#0E857D] origin-bottom fc-scene-bar-3" />
            <span className="h-20 w-3 rounded-t bg-[#F28C28] origin-bottom fc-scene-bar-4" />
            <span className="h-14 w-3 rounded-t bg-[#0B2545] origin-bottom fc-scene-bar-1" />
          </div>
        </div>
      )}

      {variant === 'calm' && (
        <div className="absolute inset-0">
          <div
            className={`absolute -left-24 top-0 h-80 w-80 rounded-full bg-[#13A89E]/[0.09] blur-3xl fc-scene-float-a ${playStateClass}`}
          />
          <div
            className={`absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#0B2545]/[0.06] blur-3xl fc-scene-float-b ${playStateClass}`}
          />
        </div>
      )}
    </div>
  );
}
