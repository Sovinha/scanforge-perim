import { extractCardId } from './duelTypes';
import type { ScanInstance } from './types';

/** Basic lands are always unlimited — they are the only starting cards. */
export const BASIC_LAND_IDS: ReadonlySet<string> = new Set([
  'plains',
  'island',
  'swamp',
  'mountain',
  'forest',
]);

export function isBasicLandId(cardId: string): boolean {
  return BASIC_LAND_IDS.has(extractCardId(cardId));
}

/**
 * Counts how many copies of each card the player owns (collection scans).
 * Everything outside basic lands must be pulled from boosters to be playable.
 */
export function countOwnedCards(
  scans: readonly ScanInstance[]
): Map<string, number> {
  const map = new Map<string, number>();
  for (const scan of scans) {
    map.set(scan.cardId, (map.get(scan.cardId) ?? 0) + 1);
  }
  return map;
}

export interface DeckOwnershipIssue {
  cardId: string;
  missing: number;
}

/**
 * Lists deck entries whose quantity exceeds the player's owned copies.
 * Basic lands are exempt (freely available).
 */
export function getDeckOwnershipIssues(
  entries: ReadonlyArray<{ cardId: string; qty: number }>,
  ownedCounts: ReadonlyMap<string, number>
): DeckOwnershipIssue[] {
  const issues: DeckOwnershipIssue[] = [];
  for (const entry of entries) {
    const cardId = extractCardId(entry.cardId);
    if (BASIC_LAND_IDS.has(cardId)) continue;
    const owned = ownedCounts.get(cardId) ?? 0;
    if (entry.qty > owned) {
      issues.push({ cardId, missing: entry.qty - owned });
    }
  }
  return issues;
}
