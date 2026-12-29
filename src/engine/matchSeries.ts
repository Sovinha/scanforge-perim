import { CARDS_BY_ID } from './catalog';
import { isCardLegalInFormat, type MtgFormatId } from './formats';
import { extractCardId } from './duelTypes';
import type { CardDef, DeckArchetype, SideboardEntry } from './types';

export type MatchSeriesFormat = 'BO1' | 'BO3' | 'BO5';

export const MAX_SIDEBOARD_CARDS = 15;

export interface MatchSeriesState {
  format: MatchSeriesFormat;
  winsNeeded: number;
  currentGame: number;
  playerWins: number;
  opponentWins: number;
  playerMainIds: string[];
  playerSideboardIds: string[];
  opponentMainIds: string[];
  opponentSideboardIds: string[];
  aiSideboardNote: string | null;
}

export function getWinsNeeded(format: MatchSeriesFormat): number {
  if (format === 'BO5') return 3;
  if (format === 'BO3') return 2;
  return 1;
}

export function getSeriesLabel(format: MatchSeriesFormat): string {
  if (format === 'BO5') return 'MD5 (Melhor de 5)';
  if (format === 'BO3') return 'MD3 (Melhor de 3)';
  return 'MD1 (Jogo Único)';
}

/**
 * Recommends MD1 / MD3 / MD5 automatically based on NPC difficulty / boss tier:
 * - 1★–2★: MD1 (quick skirmish)
 * - 3★–4★: MD3 (official tournament match with Sideboard)
 * - 5★–6★: MD5 (epic championship / boss series with Sideboard)
 */
export function getRecommendedSeriesForDifficulty(
  difficulty: number
): MatchSeriesFormat {
  if (difficulty >= 5) return 'BO5';
  if (difficulty >= 3) return 'BO3';
  return 'BO1';
}

export function expandSideboardEntries(
  sideboard?: SideboardEntry[]
): string[] {
  if (!Array.isArray(sideboard)) return [];
  const out: string[] = [];
  for (const entry of sideboard) {
    const cid = entry.cardId ? extractCardId(entry.cardId) : '';
    if (!cid || !CARDS_BY_ID.has(cid)) continue;
    for (let i = 0; i < entry.qty && out.length < MAX_SIDEBOARD_CARDS; i += 1) {
      out.push(cid);
    }
  }
  return out;
}

export function expandMainDeckIds(deck: DeckArchetype | null | undefined): string[] {
  if (!deck) return [];
  const out: string[] = [];
  for (const e of deck.entries) {
    const cid = extractCardId(e.cardId);
    if (!CARDS_BY_ID.has(cid)) continue;
    for (let i = 0; i < e.qty; i += 1) out.push(cid);
  }
  return out;
}

/**
 * Builds a legal 15-card color-matched Sideboard for an AI NPC automatically
 * so NPCs can genuinely sideboard between Games 1–5 in MD3 / MD5!
 */
export function buildAiSideboardForDeck(deckCardIds: string[], formatId: MtgFormatId = 'LEGACY'): string[] {
  // Commander has no sideboard, and draft decks only have what came in the packs.
  if (formatId === 'COMMANDER' || formatId === 'CASUAL') return [];
  const colors = new Set<string>();
  for (const id of deckCardIds) {
    const c = CARDS_BY_ID.get(extractCardId(id));
    if (!c) continue;
    for (const col of c.colors) {
      if (col !== 'C') colors.add(col);
    }
  }

  const candidates: string[] = [];
  if (colors.has('W')) {
    candidates.push(
      'swords-to-plowshares',
      'swords-to-plowshares',
      'path-to-exile',
      'banisher-priest',
      'thalia-guardian',
      'baneslayer-angel'
    );
  }
  if (colors.has('U')) {
    candidates.push(
      'negate',
      'negate',
      'counterspell',
      'mana-leak',
      'brainstorm',
      'opt'
    );
  }
  if (colors.has('B')) {
    candidates.push(
      'duress',
      'duress',
      'fatal-push',
      'fatal-push',
      'bitter-triumph',
      'ravenous-chupacabra'
    );
  }
  if (colors.has('R')) {
    candidates.push(
      'abrade',
      'abrade',
      'torch-the-tower',
      'lightning-bolt',
      'shock',
      'glorybringer'
    );
  }
  if (colors.has('G')) {
    candidates.push(
      'acidic-slime',
      'acidic-slime',
      'thragtusk',
      'thragtusk',
      'scavenging-ooze',
      'rampant-growth'
    );
  }
  if (candidates.length === 0) {
    candidates.push('cranial-plating', 'wurmcoil-engine-perim');
  }

  const copies = new Map<string, number>();
  for (const id of deckCardIds) copies.set(extractCardId(id), (copies.get(extractCardId(id)) ?? 0) + 1);
  return candidates
    .filter((id) => {
      const next = (copies.get(id) ?? 0) + 1;
      copies.set(id, next);
      return next <= 4 && CARDS_BY_ID.has(id) && isCardLegalInFormat(id, formatId);
    })
    .slice(0, MAX_SIDEBOARD_CARDS);
}

/**
 * Smart AI Sideboarding between games in MD3 / MD5:
 * Analyzes the player's deck composition (creatures, artifacts, spells) and swaps
 * up to 4 hate/answer cards from the NPC's sideboard for lower-impact maindeck cards.
 */
export function computeAiSideboardSwap(
  aiMainIds: string[],
  aiSideboardIds: string[],
  playerDeckIds: string[],
  aiWonPreviousGame: boolean
): {
  nextMainIds: string[];
  nextSideboardIds: string[];
  swapsCount: number;
  summaryPt: string;
} {
  if (aiSideboardIds.length === 0) {
    return {
      nextMainIds: aiMainIds,
      nextSideboardIds: aiSideboardIds,
      swapsCount: 0,
      summaryPt: 'Oponente manteve o deck principal sem alterações.',
    };
  }

  // Analyze player's deck profile
  let playerCreatures = 0;
  let playerSpells = 0;
  let playerArtifacts = 0;
  for (const id of playerDeckIds) {
    const c = CARDS_BY_ID.get(extractCardId(id));
    if (!c) continue;
    if (c.type === 'CREATURE') playerCreatures += 1;
    if (c.type === 'INSTANT' || c.type === 'SORCERY') playerSpells += 1;
    if (c.type === 'ARTIFACT') playerArtifacts += 1;
  }

  const scoreSideboardCard = (card: CardDef): number => {
    let score = 0;
    if (playerArtifacts >= 4 && (card.id === 'abrade' || card.id === 'acidic-slime')) {
      score += 30;
    }
    if (playerSpells >= 10 && (card.id === 'duress' || card.id === 'negate' || card.id === 'thalia-guardian')) {
      score += 25;
    }
    if (playerCreatures >= 14 && (card.id === 'fatal-push' || card.id === 'swords-to-plowshares' || card.id === 'bitter-triumph' || card.id === 'ravenous-chupacabra' || card.id === 'thragtusk')) {
      score += 24;
    }
    if (card.id === 'counterspell' || card.id === 'lightning-bolt') {
      score += 12;
    }
    return score;
  };

  const maxSwaps = aiWonPreviousGame ? 2 : 4;
  const sbCopy = [...aiSideboardIds];
  const mainCopy = [...aiMainIds];
  const broughtIn: string[] = [];

  for (let i = 0; i < maxSwaps; i += 1) {
    let bestSbIdx = -1;
    let bestScore = 10;
    for (let j = 0; j < sbCopy.length; j += 1) {
      const c = CARDS_BY_ID.get(extractCardId(sbCopy[j]));
      if (!c) continue;
      const sc = scoreSideboardCard(c);
      if (sc > bestScore) {
        bestScore = sc;
        bestSbIdx = j;
      }
    }
    if (bestSbIdx < 0) break;

    // Pick a non-land maindeck card to cut (avoid cutting lands!)
    const cutIdx = mainCopy.findIndex((id) => {
      const c = CARDS_BY_ID.get(extractCardId(id));
      return c && c.type !== 'LAND' && c.id !== sbCopy[bestSbIdx];
    });
    if (cutIdx < 0) break;

    const incoming = sbCopy.splice(bestSbIdx, 1)[0];
    const outgoing = mainCopy.splice(cutIdx, 1)[0];
    mainCopy.push(incoming);
    sbCopy.push(outgoing);
    broughtIn.push(incoming);
  }

  const swapsCount = broughtIn.length;
  return {
    nextMainIds: mainCopy,
    nextSideboardIds: sbCopy,
    swapsCount,
    summaryPt:
      swapsCount > 0
        ? `IA ajustou o Sideboard: trocou ${swapsCount} carta(s) para o próximo jogo!`
        : 'IA manteve a configuração principal do deck.',
  };
}
