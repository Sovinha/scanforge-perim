'use client';

import { useEffect } from 'react';

/** Pieces that answer to the pointer, like a card tilted under a lamp. */
const LIT = 'a.art-tile, button.art-tile:not(:disabled), .art-tile.is-live, .card-lit';

/**
 * One listener for the whole site: it writes where the pointer is on the piece under it, and the
 * stylesheet does the light and the tilt. Nothing runs on touch screens or with reduced motion.
 */
export function PointerLight() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    let current: HTMLElement | null = null;
    let last: PointerEvent | null = null;
    let frame = 0;
    const clear = () => {
      if (!current) return;
      for (const name of ['--px', '--py']) current.style.removeProperty(name);
      delete current.dataset.lit;
      current = null;
    };
    const paint = () => {
      frame = 0;
      if (!last) return;
      const el = (last.target as Element | null)?.closest?.<HTMLElement>(LIT) ?? null;
      if (el !== current) clear();
      if (!el) return;
      current = el;
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      const at = (v: number) => Math.min(1, Math.max(0, v)).toFixed(3);
      el.dataset.lit = '';
      el.style.setProperty('--px', at((last.clientX - r.left) / r.width));
      el.style.setProperty('--py', at((last.clientY - r.top) / r.height));
    };
    const onMove = (e: PointerEvent) => {
      last = e;
      frame ||= requestAnimationFrame(paint);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', clear);
    return () => {
      cancelAnimationFrame(frame);
      clear();
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', clear);
    };
  }, []);
  return null;
}
