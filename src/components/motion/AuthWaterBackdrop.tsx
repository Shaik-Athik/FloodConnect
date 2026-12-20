import { useEffect, useRef } from 'react';
import { useAppReducedMotion } from './MotionPrimitives';

/**
 * Strengthened layered parallax water waves + falling rain backdrop for the Auth screen.
 * - Three distinct parallax wave layers (navy, deep teal, slate-mist highlight).
 * - Automatically pauses when the browser tab is hidden (`visibilitychange`).
 * - Renders a single static frame when reduced motion is active.
 */
export function AuthWaterBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { shouldReduceMotion } = useAppReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let phase = 0;
    let isHidden = typeof document !== 'undefined' ? document.hidden : false;

    const rainCount = 54;
    const drops = Array.from({ length: rainCount }, (_, idx) => ({
      x: (idx * 73.1) % 100,
      y: (idx * 41.7) % 100,
      len: 12 + (idx % 4) * 5,
      speed: 0.55 + (idx % 5) * 0.16,
      opacity: 0.08 + (idx % 3) * 0.045,
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = parent.clientWidth || window.innerWidth;
      height = Math.max(parent.clientHeight || 360, 360);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawWave = (
      baseY: number,
      amplitude: number,
      wavelength: number,
      speedOffset: number,
      fillStyle: string,
      crestStroke?: string
    ) => {
      ctx.beginPath();
      ctx.moveTo(0, height);
      const step = 14;
      for (let x = 0; x <= width + step; x += step) {
        const y =
          baseY +
          Math.sin(x / wavelength + phase * speedOffset) * amplitude +
          Math.cos(x / (wavelength * 1.65) - phase * speedOffset * 0.55) * (amplitude * 0.45);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();

      if (crestStroke) {
        ctx.beginPath();
        for (let x = 0; x <= width + step; x += step) {
          const y =
            baseY +
            Math.sin(x / wavelength + phase * speedOffset) * amplitude +
            Math.cos(x / (wavelength * 1.65) - phase * speedOffset * 0.55) * (amplitude * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = crestStroke;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    };

    const renderFrame = (dt: number) => {
      ctx.clearRect(0, 0, width, height);

      // Rich deep navy gradient wash
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#071A31');
      grad.addColorStop(0.55, '#0B2545');
      grad.addColorStop(1, '#113A66');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Falling rain streaks (two depth planes)
      ctx.lineWidth = 1;
      for (let i = 0; i < drops.length; i += 1) {
        const d = drops[i];
        if (!shouldReduceMotion && dt > 0) {
          d.y += d.speed * dt * 32;
          d.x -= d.speed * dt * 5;
          if (d.y > 110) d.y = -10;
          if (d.x < -6) d.x = 106;
        }
        const px = (d.x / 100) * width;
        const py = (d.y / 100) * height;
        ctx.strokeStyle = `rgba(190, 232, 230, ${d.opacity})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 3, py + d.len);
        ctx.stroke();
      }

      // Three distinct parallax wave layers (back -> front)
      drawWave(
        height * 0.62,
        16,
        210,
        0.48,
        'rgba(19, 168, 158, 0.16)',
        'rgba(19, 168, 158, 0.28)'
      );
      drawWave(
        height * 0.74,
        13,
        160,
        -0.68,
        'rgba(14, 133, 125, 0.24)',
        'rgba(190, 232, 230, 0.22)'
      );
      drawWave(
        height * 0.85,
        9,
        125,
        0.92,
        'rgba(244, 246, 248, 0.16)',
        'rgba(255, 255, 255, 0.26)'
      );
    };

    resize();
    renderFrame(0);

    let last = performance.now();
    const tick = (now: number) => {
      if (isHidden || shouldReduceMotion) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      phase += dt * 1.25;
      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      isHidden = document.hidden;
      if (!isHidden && !shouldReduceMotion) {
        last = performance.now();
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(tick);
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };

    const handleResize = () => {
      resize();
      renderFrame(0);
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);

    if (!shouldReduceMotion && !isHidden) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [shouldReduceMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-96 overflow-hidden bg-[#0B2545]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-[#F4F6F8]" />
    </div>
  );
}
