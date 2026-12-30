/**
 * Station (Spacecraft and Planets). What is printed after "N+ |" works only while the permanent has N
 * charge counters, and a Spacecraft is a creature only from the number its reminder text gives.
 */
export interface StationLevel {
  at: number;
  /** Lines of this level, without the "N+ |" of the first one. */
  lines: string[];
}

export interface StationText {
  /** Everything that works with no counters at all. */
  base: string;
  levels: StationLevel[];
  /** Counters that make it a creature; null when it never becomes one. */
  creatureAt: number | null;
}

export const STATION_LEVEL = /^(\d+)\+ \| /;
const CACHE = new Map<string, StationText | null>();

/** Null for a card without Station. */
export function readStation(oracle: string, hasPower = false): StationText | null {
  const key = `${hasPower ? 1 : 0}${oracle}`;
  const known = CACHE.get(key);
  if (known !== undefined) return known;
  let out: StationText | null = null;
  if (/^station(?: \(|$)/im.test(oracle)) {
    const [front, ...others] = oracle.split('\n//\n');
    const base: string[] = [];
    const levels: StationLevel[] = [];
    for (const line of front.split('\n')) {
      const at = line.match(STATION_LEVEL);
      if (at) levels.push({ at: Number(at[1]), lines: [line.slice(at[0].length)] });
      else (levels.at(-1)?.lines ?? base).push(line);
    }
    const printed = front.match(/\bcreature at (\d+)\+/i)?.[1];
    // Some printings leave the reminder out: there the power is printed beside the last level.
    const silent = !/^station \(/im.test(front) && hasPower ? levels.at(-1)?.at : undefined;
    out = { base: [base.join('\n'), ...others].join('\n//\n'), levels, creatureAt: printed ? Number(printed) : silent ?? null };
  }
  CACHE.set(key, out);
  return out;
}

/** Text of the levels already reached. */
export const reachedText = (oracle: string, charge: number): string =>
  (readStation(oracle)?.levels ?? []).filter((l) => l.at <= charge).flatMap((l) => l.lines).join('\n');
