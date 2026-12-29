import type { CardDef } from './types';
import { getCardRulesText } from './cardRules';
import { getDynamicCardRecord } from './dynamicCards';

export type PermanentSubtype =
  | 'SAGA'
  | 'VEHICLE'
  | 'CLASS'
  | 'AURA'
  | 'BATTLE'
  | 'EQUIPMENT'
  | 'PLANESWALKER'
  | 'NONE';

export type ChapterEffectKind =
  | 'CREATE_TOKEN'
  | 'DRAW_CARD'
  | 'DEAL_DAMAGE'
  | 'DESTROY_OR_EXILE'
  | 'ADD_PLUS_ONE'
  | 'GRANT_ETB_PLUS_ONE_HASTE_TURN'
  | 'GAIN_LIFE'
  | 'DISCARD_OPPONENT'
  | 'RETURN_FROM_GY'
  | 'SEARCH_LAND'
  | 'SEARCH_LAND_TO_BATTLEFIELD'
  | 'SACRIFICE_OWN_LAND'
  | 'GENERIC';

export interface SagaChapterDef {
  chapter: number;
  text: string;
  effectKind: ChapterEffectKind;
  amount: number;
  tapped?: boolean;
  landSubtype?: string;
}

export interface ClassLevelDef {
  level: number;
  manaCost: string;
  text: string;
  effectKind: ChapterEffectKind;
  amount: number;
}

const ROMAN_TO_NUM: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
};

export function getPermanentSubtype(card: CardDef): PermanentSubtype {
  const dyn = getDynamicCardRecord(card.id);
  // Only the side being played: a creature whose back is an Aura is not an Aura.
  const tl = (dyn?.typeLine ?? '').split(' // ')[0].toLowerCase();
  const oracle = (dyn?.oracleText ?? getCardRulesText(card) ?? '').split('\n//\n')[0].toLowerCase();

  if (tl.includes('saga') || (tl.includes('enchantment') && /\b(?:chapter\s+)?I\s*[—–-]\s*/i.test(oracle))) {
    return 'SAGA';
  }
  if (tl.includes('vehicle') || /\bcrew\s+\d+/i.test(oracle)) return 'VEHICLE';
  if (tl.includes('class') && /\blevel\s+\d+/i.test(oracle)) return 'CLASS';
  if (tl.includes('aura') || oracle.startsWith('enchant ')) return 'AURA';
  if (tl.includes('battle')) return 'BATTLE';
  if (
    tl.includes('equipment') ||
    card.rulesId === 'EQUIPPED_PLUS_X_0_PER_ARTIFACT' ||
    /\bequip\b[\s—–-]*\{/i.test(oracle)
  ) {
    return 'EQUIPMENT';
  }
  if (
    tl.includes('planeswalker') ||
    card.keywords.some((k) => k.toLowerCase() === 'planeswalker')
  ) {
    return 'PLANESWALKER';
  }
  return 'NONE';
}

export function classifyOracleEffectSimple(text: string): {
  effectKind: ChapterEffectKind;
  amount: number;
  tapped?: boolean;
  landSubtype?: string;
} {
  const low = text.toLowerCase();

  if (
    /search your library for a.*?(?:land|plains|island|swamp|mountain|forest)/i.test(low)
  ) {
    const subMatch = low.match(/\b(plains|island|swamp|mountain|forest)\b/i);
    const landSubtype = subMatch ? subMatch[1].toLowerCase() : undefined;
    if (low.includes('onto the battlefield')) {
      return {
        effectKind: 'SEARCH_LAND_TO_BATTLEFIELD',
        amount: 1,
        tapped: low.includes('tapped'),
        landSubtype,
      };
    }
    return { effectKind: 'SEARCH_LAND', amount: 1, landSubtype };
  }
  if (/sacrifice a land|sacrifique um terreno/i.test(low)) {
    return { effectKind: 'SACRIFICE_OWN_LAND', amount: 1 };
  }
  if (
    low.includes('whenever a creature you control enters this turn') &&
    low.includes('+1/+1 counter')
  ) {
    return { effectKind: 'GRANT_ETB_PLUS_ONE_HASTE_TURN', amount: 1 };
  }
  if (/create\s+(?:a|an|one|two|three|four|\d+)\b.*?\btoken/i.test(low)) {
    const cm = low.match(/create\s+(a|an|one|two|three|four|\d+)\b/i);
    const tok = (cm?.[1] ?? '1').toLowerCase();
    const amount =
      tok === 'four'
        ? 4
        : tok === 'three'
          ? 3
          : tok === 'two'
            ? 2
            : tok === 'a' || tok === 'an' || tok === 'one'
              ? 1
              : Math.min(8, Math.max(1, Number.parseInt(tok, 10) || 1));
    return { effectKind: 'CREATE_TOKEN', amount };
  }
  if (low.includes('exile target') || low.includes('destroy target') || low.includes('sacrifices a creature')) {
    return { effectKind: 'DESTROY_OR_EXILE', amount: 1 };
  }
  const dmgMatch = low.match(/deals?\s+(\d+)\s+damage/);
  if (dmgMatch) {
    return { effectKind: 'DEAL_DAMAGE', amount: Number.parseInt(dmgMatch[1], 10) || 2 };
  }
  if (low.includes('+1/+1 counter')) {
    const two = low.includes('two');
    return { effectKind: 'ADD_PLUS_ONE', amount: two ? 2 : 1 };
  }
  if (low.includes('discards a card') || low.includes('discard a card')) {
    return { effectKind: 'DISCARD_OPPONENT', amount: 1 };
  }
  if (low.includes('return') && low.includes('graveyard')) {
    return { effectKind: 'RETURN_FROM_GY', amount: 1 };
  }
  if (low.includes('draw')) {
    const two = low.includes('two') || low.includes('draw 2');
    return { effectKind: 'DRAW_CARD', amount: two ? 2 : 1 };
  }
  const healMatch = low.match(/gain\s+(\d+)\s+life/);
  if (healMatch) {
    return { effectKind: 'GAIN_LIFE', amount: Number.parseInt(healMatch[1], 10) || 2 };
  }
  return { effectKind: 'GENERIC', amount: 1 };
}

/**
 * Parses Saga chapters (I, II, III, IV, including combined "I, II — ...") from Oracle text.
 */
export function parseSagaChapters(card: CardDef): SagaChapterDef[] {
  const dyn = getDynamicCardRecord(card.id);
  const oracle = dyn?.oracleText ?? getCardRulesText(card) ?? '';
  const chapters: SagaChapterDef[] = [];

  const lines = oracle.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^((?:I|II|III|IV|V)(?:\s*,\s*(?:I|II|III|IV|V))*)\s*[—–-]\s*(.+)$/);
    if (!m) continue;
    const romans = m[1].split(',').map((s) => s.trim().toUpperCase());
    const text = m[2].trim();
    const classified = classifyOracleEffectSimple(text);
    for (const r of romans) {
      const num = ROMAN_TO_NUM[r];
      if (num) {
        chapters.push({
          chapter: num,
          text,
          effectKind: classified.effectKind,
          amount: classified.amount,
          tapped: classified.tapped,
          landSubtype: classified.landSubtype,
        });
      }
    }
  }

  if (chapters.length === 0 && getPermanentSubtype(card) === 'SAGA') {
    return [
      { chapter: 1, text: 'Capítulo I: cria ficha 1/1.', effectKind: 'CREATE_TOKEN', amount: 1 },
      { chapter: 2, text: 'Capítulo II: compra 1 carta.', effectKind: 'DRAW_CARD', amount: 1 },
      { chapter: 3, text: 'Capítulo III: +1/+1 em uma criatura.', effectKind: 'ADD_PLUS_ONE', amount: 1 },
    ];
  }

  return chapters.sort((a, b) => a.chapter - b.chapter);
}

export function getSagaMaxChapter(card: CardDef): number {
  const chs = parseSagaChapters(card);
  return chs.length > 0 ? Math.max(...chs.map((c) => c.chapter)) : 3;
}

/**
 * Extracts Crew N cost for Vehicles (Rule 702.122).
 */
export function getVehicleCrewCost(card: CardDef): number {
  const dyn = getDynamicCardRecord(card.id);
  const oracle = dyn?.oracleText ?? getCardRulesText(card) ?? '';
  const m = oracle.match(/\bcrew\s+(\d+)/i);
  if (m) return Math.max(1, Number.parseInt(m[1], 10) || 1);
  return getPermanentSubtype(card) === 'VEHICLE' ? 2 : 0;
}

/**
 * Extracts Level 2 / Level 3 upgrade costs & effects for Enchantment — Class cards.
 */
export function parseClassLevels(card: CardDef): ClassLevelDef[] {
  const dyn = getDynamicCardRecord(card.id);
  const oracle = dyn?.oracleText ?? getCardRulesText(card) ?? '';
  const levels: ClassLevelDef[] = [];
  const lines = oracle.split('\n').map((l) => l.trim()).filter(Boolean);

  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(/^((?:\{[0-9WUBRGC]\})+)\s*:\s*Level\s+(\d+)/i);
    if (!m) continue;
    const manaCost = m[1].toUpperCase();
    const level = Number.parseInt(m[2], 10) || 2;
    const nextLine = lines[i + 1] ?? `Nível ${level} ativado.`;
    const classified = classifyOracleEffectSimple(nextLine);
    levels.push({
      level,
      manaCost,
      text: nextLine,
      effectKind: classified.effectKind,
      amount: classified.amount,
    });
  }

  return levels.sort((a, b) => a.level - b.level);
}

export function getBattleStartingDefense(card: CardDef): number {
  const dyn = getDynamicCardRecord(card.id);
  if (dyn?.startingLoyalty && dyn.startingLoyalty > 0) return dyn.startingLoyalty;
  return 4;
}

export function formatRomanChapter(n: number): string {
  const map: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };
  return map[n] ?? String(n);
}
