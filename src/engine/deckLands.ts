import { getDynamicCardRecord } from './dynamicCards';
import { getCardColorIdentity } from './officialMtgRules';
import type { CardDef, ManaColor } from './types';

type LandColor = Exclude<ManaColor, 'C'>;
const ORDER: ReadonlyArray<LandColor> = ['W', 'U', 'B', 'R', 'G'];
const BASIC_TYPE: Record<LandColor, string> = {
  W: 'plains',
  U: 'island',
  B: 'swamp',
  R: 'mountain',
  G: 'forest',
};

/** Colours a land can produce, for deck advice (the duel engine keeps its own exact rules). */
export function getCareerLandColors(card: CardDef): LandColor[] {
  const found = new Set<ManaColor>(getCardColorIdentity(card));
  const record = getDynamicCardRecord(card.id);
  if (record) {
    const type = (record.typeLine ?? '').toLowerCase();
    const text = (record.oracleText ?? '').toLowerCase();
    if (/any (?:one )?color/.test(text)) return [...ORDER];
    for (const color of ORDER) {
      if (type.includes(BASIC_TYPE[color]) || new RegExp(`add[^.\\n]*\\{${color.toLowerCase()}\\}`).test(text)) {
        found.add(color);
      }
    }
  }
  return ORDER.filter((c) => found.has(c));
}
