'use client';

import { useEffect, useRef } from 'react';
import { TentArt } from '@/components/home/art';
import { Stars } from '@/components/home/stars';
import { Button } from '@/components/ui/button';
import styles from './night-hero.module.css';

/**
 * From the far peaks to the near trees. At night the scene stays in place, and near layers move down
 * and grow more. By day the page scrolls on, and `day` is how much of the scroll a layer follows.
 */
const layers = [
  { image: styles.layer0, speed: 0.03, zoom: 0.05, day: 0.1 },
  { image: styles.layer1, speed: 0.08, zoom: 0.12, day: 0.22 },
  { image: styles.layer2, speed: 0.16, zoom: 0.24, day: 0.42 },
  { image: styles.layer3, speed: 0.3, zoom: 0.5, day: 0.62 },
  { image: styles.layer4, speed: 0.55, zoom: 1, day: 0.84 },
  { image: styles.layer5, speed: 0.95, zoom: 1.9, day: 1.12 },
];
const mouseShift = 26;

/** Moves everything with `data-speed` while the page scrolls, and a little with the mouse. */
function useDepth() {
  const track = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!track.current || !scene.current) return;
    const trackEl = track.current;
    const sceneEl = scene.current;
    const items = [...sceneEl.querySelectorAll<HTMLElement>('[data-speed]')].map((el) => ({
      el,
      speed: Number(el.dataset.speed),
      zoom: Number(el.dataset.zoom),
      day: Number(el.dataset.day),
    }));
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let position: number | undefined;
    let side = 0;
    let sideTarget = 0;
    let request = 0;

    const draw = () => {
      request = 0;
      const height = sceneEl.offsetHeight;
      const room = trackEl.offsetHeight - height;
      const scrolled = -trackEl.getBoundingClientRect().top;
      // The dark theme makes the track taller than the scene, which keeps the scene in place.
      const pinned = room > 0;
      const end = pinned ? room : height;
      const target = calm.matches ? 0 : Math.min(end, Math.max(0, scrolled));
      if (calm.matches) sideTarget = 0;
      // Follows the scroll softly, but starts in the right place.
      position = position === undefined ? target : position + (target - position) * 0.22;
      side += (sideTarget - side) * 0.08;
      if (Math.abs(target - position) < 0.3) position = target;
      if (Math.abs(sideTarget - side) < 0.002) side = sideTarget;
      const progress = pinned ? position / room : 0;

      for (const { el, speed, zoom, day } of items) {
        const x = side * speed * -mouseShift;
        const y = pinned ? progress * height * speed : position * (1 - day);
        el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${1 + progress * zoom})`;
      }
      trackEl.style.setProperty('--progress', progress.toFixed(4));
      trackEl.toggleAttribute('data-moving', progress > 0.2);
      if (position !== target || side !== sideTarget) ask();
    };
    const ask = () => {
      request ||= requestAnimationFrame(draw);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (calm.matches || event.pointerType !== 'mouse') return;
      sideTarget = event.clientX / innerWidth - 0.5;
      ask();
    };

    draw();
    addEventListener('scroll', ask, { passive: true });
    // Also runs when the theme changes the height of the track.
    const resized = new ResizeObserver(ask);
    resized.observe(trackEl);
    resized.observe(sceneEl);
    addEventListener('pointermove', onPointerMove, { passive: true });
    calm.addEventListener('change', ask);
    return () => {
      cancelAnimationFrame(request);
      removeEventListener('scroll', ask);
      resized.disconnect();
      removeEventListener('pointermove', onPointerMove);
      calm.removeEventListener('change', ask);
    };
  }, []);

  return { track, scene };
}

export function NightHero() {
  const { track, scene } = useDepth();
  const mountains = layers.map(({ image, speed, zoom, day }) => (
    <div
      key={speed}
      className={`${styles.layer} ${image}`}
      data-speed={speed}
      data-zoom={zoom}
      data-day={day}
      aria-hidden
    />
  ));

  return (
    <div ref={track} className={styles.track}>
      <section ref={scene} className={styles.scene}>
        <Stars className="absolute inset-0 hidden size-full dark:block" />
        <h1 className={`poster ${styles.title}`} data-speed="-0.1" data-zoom="0" data-day="0.16">
          Star <br />
          Night<span className="sr-only"> Camping</span>
        </h1>
        <h2 className={`poster ${styles.next}`}>Everything for one night outside</h2>
        {mountains.slice(0, -1)}
        <div className={styles.camp} data-speed="0.72" data-zoom="1.5" data-day="1">
          <TentArt className="relative w-full" />
        </div>
        {mountains.at(-1)}
        <div className={styles.fade} aria-hidden />
        <div className={`dark text-foreground ${styles.intro}`}>
          <div className="wrap flex flex-col items-center gap-3.5 text-center lg:flex-row lg:justify-between lg:gap-5 lg:text-left">
            <p className="text-lg leading-tight font-medium text-balance lg:max-w-[26ch] lg:text-[clamp(1.2rem,2vw,1.75rem)]">
              Camping gear, tuk tuk safaris and full nights out with a bonfire.
            </p>
            <Button asChild size="lg" className="w-full lg:w-auto">
              <a href="#offers">Plan your night</a>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
