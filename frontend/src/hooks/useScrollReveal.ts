import { useEffect, type RefObject } from 'react';
import { animate, stagger } from 'animejs';

interface ScrollRevealOptions {
  selector: string;
  translateY?: number;
  translateX?: number;
  scaleFrom?: number;
  staggerMs?: number;
  duration?: number;
  threshold?: number;
}

/**
 * Triggers a smooth staggered Anime.js entrance once when a container scrolls into view.
 */
export function useScrollReveal(
  containerRef: RefObject<HTMLElement | null>,
  {
    selector,
    translateY = 24,
    translateX = 0,
    scaleFrom = 1,
    staggerMs = 75,
    duration = 650,
    threshold = 0.12,
  }: ScrollRevealOptions
) {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const targets = el.querySelectorAll(selector);
    if (targets.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return;

    targets.forEach((node) => {
      const htmlNode = node as HTMLElement;
      htmlNode.style.opacity = '0';
      htmlNode.style.willChange = 'transform, opacity';
    });

    let triggered = false;
    const play = () => {
      if (triggered) return;
      triggered = true;
      animate(targets, {
        translateY: [translateY, 0],
        translateX: [translateX, 0],
        scale: [scaleFrom, 1],
        opacity: [0, 1],
        delay: stagger(staggerMs),
        duration,
        ease: 'outExpo',
        onComplete: () => {
          targets.forEach((node) => {
            (node as HTMLElement).style.willChange = 'auto';
          });
        },
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          play();
          observer.disconnect();
        }
      },
      { threshold }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef, selector, translateY, translateX, scaleFrom, staggerMs, duration, threshold]);
}
