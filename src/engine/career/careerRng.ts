/**
 * Deterministic-but-truly-random PRNG for the Career Mode.
 *
 * Each draw is derived from (seed, cursor) and the cursor is persisted with the
 * career save. Outcomes are genuine RNG (no hidden difficulty tinkering) while
 * still staying reproducible in automated tests.
 */
export function careerRandom(seed: number, cursor: number): number {
  let t = (seed + Math.imul(cursor + 1, 0x6d2b79f5) + 0x9e3779b9) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export interface CareerRngState {
  seed: number;
  cursor: number;
}

export function drawCareerRandom(state: CareerRngState): {
  value: number;
  next: CareerRngState;
} {
  const value = careerRandom(state.seed, state.cursor);
  return { value, next: { seed: state.seed, cursor: state.cursor + 1 } };
}

export function createCareerSeed(base: number): number {
  const mixed =
    (Math.imul((base >>> 0) ^ 0x9e3779b9, 0x85ebca6b) + 0xc2b2ae35) >>> 0;
  return mixed === 0 ? 1 : mixed;
}
