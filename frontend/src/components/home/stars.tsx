'use client';

import { useEffect, useRef } from 'react';

/** Gives the same numbers every time, so the stars stay where they are. */
function makeRandom(seed: number) {
  let value = seed;
  return () => (value = (value * 16807) % 2147483647) / 2147483647;
}

/** Stars in the upper part, with a denser band that falls from left to right. */
function drawStars(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const scale = Math.min(2, devicePixelRatio);
  const width = (canvas.width = canvas.clientWidth * scale);
  const height = (canvas.height = canvas.clientHeight * scale);
  const random = makeRandom(7);
  const count = Math.round((canvas.clientWidth * canvas.clientHeight) / 1500);

  for (let i = 0; i < count; i++) {
    const x = random() * width;
    const inBand = random() < 0.45;
    const spread = (random() + random() + random() - 1.5) * 0.13;
    const y = inBand
      ? Math.min(0.6, Math.max(0, 0.42 - (0.34 * x) / width + spread)) * height
      : random() * 0.62 * height;
    // Most stars are small and dim, and only a few are bright.
    const light = random() ** (inBand ? 9 : 6);
    const nearHorizon = Math.max(0, y / height - 0.35) * 2.6;
    context.globalAlpha = (0.25 + 0.75 * light) * (1 - nearHorizon);
    context.fillStyle = random() < 0.3 ? '#8fc0dc' : '#fff';
    context.beginPath();
    context.arc(x, y, (0.35 + light * 1.5) * scale, 0, Math.PI * 2);
    context.fill();
  }
}

export function Stars({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => drawStars(canvas));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return <canvas ref={ref} className={className} aria-hidden />;
}
