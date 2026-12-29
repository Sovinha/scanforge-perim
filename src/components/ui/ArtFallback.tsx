'use client';

import { useEffect } from 'react';
import { ART_ORIGIN, artCopyUrl } from '@/engine/artPath';

const DOWN_KEY = 'sf-art-down-until';
const DOWN_MS = 10 * 60_000;
/** With no picture arriving for this long, one still loading counts as failed. */
const STUCK_MS = 7000;
/** Pace of requests to the copy; the server refuses more than 30 a second. */
const STEP_MS = 45;
const RETRIES = 3;
/** Browsers start fetching a lazy picture about this far from the screen. */
const LAZY_PX = 1500;

interface Swap {
  original: string;
  copy: string;
  tries: number;
  /** Scryfall was already tried for this picture. */
  tried: boolean;
  /** The copy failed too. */
  gaveUp: boolean;
}

const isDown = (): boolean => {
  try {
    return Number(sessionStorage.getItem(DOWN_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
};

/** A picture made in code (canvas, preload) is outside the page, so it asks for the copy itself. */
export function loadWithArtCopy(img: HTMLImageElement, url: string): void {
  const copy = artCopyUrl(url);
  if (copy && isDown()) {
    img.src = copy;
    return;
  }
  if (copy) {
    img.addEventListener('error', (e) => {
      e.stopImmediatePropagation();
      img.src = copy;
    }, { once: true });
  }
  img.src = url;
}

/**
 * Shows the site's own copy of a card picture when Scryfall's image server fails.
 * Listens on the window, so every `<img>` of the site is covered, and components only
 * hear about an error when the copy failed too.
 */
export function ArtFallback() {
  useEffect(() => {
    const swaps = new WeakMap<HTMLImageElement, Swap>();
    const since = new WeakMap<HTMLImageElement, { src: string; at: number }>();
    let line: HTMLImageElement[] = [];
    let feeding = 0;
    let failures = 0;
    let lastLoad = Date.now();
    let watcher: MutationObserver | null = null;

    const feed = () => {
      // The component may have moved on to another card meanwhile.
      const waiting = line.filter((img) => img.isConnected && img.src === swaps.get(img)?.original);
      // Lazy pictures far from the screen make no request yet, so only the near ones wait their turn.
      const near = waiting.filter((img) => {
        if (img.loading !== 'lazy') return true;
        const box = img.getBoundingClientRect();
        return box.bottom > -LAZY_PX && box.top < innerHeight + LAZY_PX;
      });
      const nearSet = new Set(near);
      const onScreen = near.findIndex((img) => {
        const box = img.getBoundingClientRect();
        return box.width > 0 && box.bottom > 0 && box.top < innerHeight;
      });
      const next = near.splice(Math.max(onScreen, 0), 1);
      line = near;
      for (const img of [...waiting.filter((i) => !nearSet.has(i)), ...next]) img.src = swaps.get(img)!.copy;
      if (!line.length) {
        window.clearInterval(feeding);
        feeding = 0;
      }
    };

    const toCopy = (img: HTMLImageElement, tried: boolean): boolean => {
      const original = img.src;
      const known = swaps.get(img);
      const same = known?.original === original ? known : null;
      if (same?.gaveUp) return false;
      const copy = artCopyUrl(original);
      if (!copy) return false;
      // React may put the original address back on a picture already changed, so the same one can return here.
      swaps.set(img, { original, copy, tries: 0, tried: tried || Boolean(same?.tried), gaveUp: false });
      if (!line.includes(img)) line.push(img);
      if (!feeding) feeding = window.setInterval(feed, STEP_MS);
      return true;
    };

    const scan = (root: ParentNode) => {
      if (root instanceof HTMLImageElement) toCopy(root, false);
      root.querySelectorAll?.<HTMLImageElement>(`img[src^="${ART_ORIGIN}"]`).forEach((img) => {
        if (!(img.complete && img.naturalWidth > 0)) toCopy(img, false);
      });
    };

    const watch = () => {
      if (watcher) return;
      scan(document);
      watcher = new MutationObserver((changes) => {
        if (!isDown()) {
          watcher?.disconnect();
          watcher = null;
          failures = 0;
          return;
        }
        for (const c of changes) {
          if (c.type === 'attributes') scan(c.target as Element);
          else c.addedNodes.forEach((n) => n instanceof Element && scan(n));
        }
      });
      watcher.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    };

    const fail = () => {
      failures += 1;
      if (failures < 2) return;
      try {
        sessionStorage.setItem(DOWN_KEY, String(Date.now() + DOWN_MS));
      } catch {
        return;
      }
      watch();
    };

    const onError = (e: Event) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement)) return;
      const swap = swaps.get(img);
      if (swap && img.src === new URL(swap.copy, location.href).href) {
        if (swap.tries < RETRIES) {
          swap.tries += 1;
          e.stopImmediatePropagation();
          window.setTimeout(() => {
            if (img.src !== new URL(swap.copy, location.href).href) return;
            img.removeAttribute('src');
            img.src = swap.copy;
          }, 500 * 2 ** swap.tries * (0.7 + Math.random() * 0.6));
        } else {
          swap.gaveUp = true;
          if (swap.tried) return;
          // Scryfall may be fine for this one.
          e.stopImmediatePropagation();
          img.src = swap.original;
        }
        return;
      }
      if (!img.src.startsWith(ART_ORIGIN) || !navigator.onLine) return;
      if (toCopy(img, true)) {
        e.stopImmediatePropagation();
        fail();
      }
    };

    const onLoad = (e: Event) => {
      if (e.target instanceof HTMLImageElement && e.target.src.startsWith(ART_ORIGIN)) {
        lastLoad = Date.now();
        failures = 0;
      }
    };

    // A server that accepts and never answers raises no error.
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      document.querySelectorAll<HTMLImageElement>(`img[src^="${ART_ORIGIN}"]`).forEach((img) => {
        if (img.complete) return;
        const box = img.getBoundingClientRect();
        // Pictures off the screen are lazy, not stuck.
        if (!box.width || box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) return;
        const seen = since.get(img);
        if (seen?.src !== img.src) since.set(img, { src: img.src, at: now });
        else if (now - seen.at >= STUCK_MS && now - lastLoad >= STUCK_MS && toCopy(img, true)) fail();
      });
    }, 1500);

    window.addEventListener('error', onError, true);
    window.addEventListener('load', onLoad, true);
    if (isDown()) watch();
    // Pictures that failed before this code arrived.
    document.querySelectorAll<HTMLImageElement>(`img[src^="${ART_ORIGIN}"]`).forEach((img) => {
      if (img.complete && img.currentSrc && img.naturalWidth === 0 && toCopy(img, true)) fail();
    });

    return () => {
      window.removeEventListener('error', onError, true);
      window.removeEventListener('load', onLoad, true);
      window.clearInterval(timer);
      window.clearInterval(feeding);
      watcher?.disconnect();
    };
  }, []);

  return null;
}
