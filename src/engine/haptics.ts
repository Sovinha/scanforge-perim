'use client';

const HAPTICS_KEY = 'scanforge_haptics_v1';

export type HapticKind = 'scrub' | 'tap' | 'play' | 'attack' | 'heavy' | 'victory';

const PATTERNS: Record<HapticKind, number | number[]> = {
  scrub: 6,
  tap: 10,
  play: 16,
  attack: 22,
  heavy: [20, 28, 38],
  victory: [18, 40, 24, 40, 45],
};

let cachedEnabled: boolean | null = null;

export function isHapticsEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (cachedEnabled !== null) return cachedEnabled;
  try {
    const raw = window.localStorage.getItem(HAPTICS_KEY);
    cachedEnabled = raw === null ? true : raw === '1';
  } catch {
    cachedEnabled = true;
  }
  return cachedEnabled;
}

export function setHapticsEnabled(enabled: boolean): void {
  cachedEnabled = enabled;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HAPTICS_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage failures
  }
}

/** Lightweight tactile vibration on supported mobile devices; safe no-op on desktop/iOS/reduced-motion. */
export function triggerHaptic(kind: HapticKind): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;
  if (!isHapticsEnabled()) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // ignore browser restrictions before user gesture
  }
}
