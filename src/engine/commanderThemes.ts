import { getCardRulesText } from './cardRules';
import type { CardDef } from './types';

type Test = (card: CardDef, text: string) => boolean;
const isSpell: Test = (c) => c.type === 'INSTANT' || c.type === 'SORCERY';
const says = (pattern: RegExp): Test => (c, text) => pattern.test(text) || c.keywords.some((k) => pattern.test(k));

/** What a commander cares about (its text) and the cards that help it. */
const THEMES: ReadonlyArray<[RegExp, Test]> = [
  [/instant or sorcery|second spell|noncreature spell|cast a spell that targets/i, isSpell],
  [/whenever you (?:draw|scry)|draw (?:a|two) cards?/i, says(/\bdraw|scry|surveil/i)],
  [/whenever .*(?:attacks?|deals combat damage)|attacking|can't be blocked/i, (c, t) => c.type === 'CREATURE' && (c.cmc <= 2 || /flying|haste|menace|trample/i.test(`${t} ${c.keywords.join()}`))],
  [/\bdies\b|sacrifice/i, (c, t) => /\bdies\b|sacrifice|create .*token/i.test(t) || (c.type === 'CREATURE' && c.cmc <= 2)],
  [/creature token|populate|each other creature|creatures you control get/i, says(/create .*token|creatures you control/i)],
  [/gain (?:\d+ |that much )?life|life equal|lifelink/i, says(/gains? .*life|lifelink/i)],
  [/\+1\/\+1 counter|bolster/i, says(/\+1\/\+1 counter/i)],
  [/exile target|destroy target|-1\/-1 counter|divided as you choose|gain control/i, says(/(?:destroy|exile) (?:up to one )?target|damage to (?:any target|target creature)|gain control/i)],
  [/artifact/i, (c, t) => c.type === 'ARTIFACT' || /artifact/i.test(t)],
  [/\bflying\b/i, says(/\bflying\b/i)],
  [/\btrample\b/i, says(/\btrample\b/i)],
  [/discard/i, says(/discard/i)],
  [/land card|eight or more lands/i, says(/\blands?\b/i)],
  [/your hand|graveyard/i, says(/graveyard|return .* hand/i)],
];

const hash = (word: string): number => {
  let h = 2166136261;
  for (let i = 0; i < word.length; i += 1) h = Math.imul(h ^ word.charCodeAt(i), 16777619) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
};

/**
 * How much a card suits a commander, 0 to about 55. Two decks of the same colours choose from the
 * same cards; this is what makes each one follow its own leader.
 */
export function commanderFit(commander: CardDef): (card: CardDef) => number {
  const wants = getCardRulesText(commander) ?? '';
  const themes = THEMES.filter(([about]) => about.test(wants)).map(([, helps]) => helps);
  const heavy = (commander.power ?? 0) >= 6 || commander.cmc >= 6;
  return (card) => {
    const text = getCardRulesText(card) ?? '';
    const hits = themes.filter((helps) => helps(card, text)).length + (heavy && card.cmc >= 4 ? 1 : 0);
    return Math.min(2, hits) * 16 + (hash(`${commander.id}:${card.id}`) % 24);
  };
}
