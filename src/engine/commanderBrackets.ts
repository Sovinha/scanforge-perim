import DATA from '@/data/commanderBrackets.json';
import { getExactCardName } from './banlist';
import { CARDS_BY_ID } from './catalog';
import { DIFFICULTY_CONFIGS, type DuelDifficulty } from './arenaDuel';
import { getFullOracleText } from './oracleEffects';
import type { MtgFormatId } from './formats';

// The official Commander Brackets, as of the update of December 14, 2026 (address in the data file).
// Names, limits and the list of Game Changers are Wizards'; they only exist in Commander.

export type CommanderBracket = 1 | 2 | 3 | 4 | 5;

export interface BracketDef {
  bracket: CommanderBracket;
  /** Official name. */
  name: string;
  /** How strong it is, in plain words. */
  level: string;
  description: string;
  gameChangers: number;
  /** How many of them may be fast mana. */
  fastMana: number;
  /** "Do you intend to take more than one additional turn?" */
  extraTurns: number;
  landDenial: boolean;
}

export const COMMANDER_BRACKETS: ReadonlyArray<BracketDef> = [
  { bracket: 1, name: 'Exhibition', level: 'iniciante', description: 'Tema acima de força. Jogo tranquilo.', gameChangers: 0, fastMana: 0, extraTurns: 1, landDenial: false },
  { bracket: 2, name: 'Battlecruiser', level: 'intermediário', description: 'Decks diretos, sem otimização. As vitórias se constroem aos poucos.', gameChangers: 0, fastMana: 0, extraTurns: 1, landDenial: false },
  { bracket: 3, name: 'Clash', level: 'intermediário-alto', description: 'Mana consistente, mais respostas e até 3 cartas de alto impacto.', gameChangers: 3, fastMana: 0, extraTurns: 1, landDenial: false },
  { bracket: 4, name: 'High-Power', level: 'alto', description: 'Decks explosivos e afinados, com até 6 cartas de alto impacto e mana rápida.', gameChangers: 6, fastMana: 3, extraTurns: Infinity, landDenial: false },
  { bracket: 5, name: 'Unlimited', level: 'máximo', description: 'Sem restrições. O deck existe para vencer.', gameChangers: Infinity, fastMana: Infinity, extraTurns: Infinity, landDenial: true },
];

const GAME_CHANGERS: ReadonlySet<string> = new Set(DATA.gameChangers);
const FAST_MANA: ReadonlySet<string> = new Set(DATA.fastMana);

const frontName = (cardId: string) => getExactCardName(cardId).split(' // ')[0];
export const isGameChanger = (cardId: string): boolean => GAME_CHANGERS.has(frontName(cardId));
export const isFastManaChanger = (cardId: string): boolean => FAST_MANA.has(frontName(cardId));

export const toBracket = (level: number): CommanderBracket => Math.max(1, Math.min(5, Math.round(level))) as CommanderBracket;
export const getBracket = (level: number): BracketDef => COMMANDER_BRACKETS[toBracket(level) - 1];

const EXTRA_TURN = /\btakes? (?:an|two|three|that many|x) extra turns?\b/i;
const LAND_DENIAL = [
  /destroy (?:all|each) (?!non)[^.]*\blands?\b/i,
  /each (?:player|opponent) sacrifices [^.]*\blands\b/i,
  /\blands (?:don't|can't) untap\b|\blands [^.]*don't untap during/i,
  /nonbasic lands are (?:mountains|islands|plains|swamps|forests)/i,
];

export interface BracketFacts {
  gameChangers: string[];
  fastMana: number;
  extraTurns: number;
  landDenial: number;
  /** The lowest bracket whose limits this list respects. Below 3 the difference is the intent, which no list tells. */
  minimum: CommanderBracket;
}

/** What the list alone says. Combos of two cards are not looked for. */
export function readDeckBracket(cardIds: ReadonlyArray<string>): BracketFacts {
  const ids = [...new Set(cardIds)];
  const gameChangers = ids.filter(isGameChanger);
  const fastMana = gameChangers.filter(isFastManaChanger).length;
  const texts = ids.map((id) => {
    const card = CARDS_BY_ID.get(id);
    return card ? getFullOracleText(card) : '';
  });
  const extraTurns = texts.filter((t) => EXTRA_TURN.test(t)).length;
  const landDenial = texts.filter((t) => LAND_DENIAL.some((re) => re.test(t))).length;
  const fits = (b: BracketDef) =>
    gameChangers.length <= b.gameChangers && fastMana <= b.fastMana && extraTurns <= b.extraTurns && (b.landDenial || landDenial === 0);
  const minimum = COMMANDER_BRACKETS.find((b) => b.bracket >= 2 && fits(b))!.bracket;
  return { gameChangers, fastMana, extraTurns, landDenial, minimum };
}

export interface FightLevel {
  level: number;
  of: number;
  /** "Bracket 3, Clash" in Commander; the level of the duel in the other formats, where brackets do not exist. */
  label: string;
  description: string;
}

/** The level of a fight, to show before it starts. */
export function getFightLevel(level: number, formatId: MtgFormatId): FightLevel {
  if (formatId === 'COMMANDER') {
    const b = getBracket(level);
    return { level: b.bracket, of: 5, label: `Bracket ${b.bracket}, ${b.name}`, description: `Nível ${b.level}. ${b.description}` };
  }
  const stars = Math.max(1, Math.min(6, Math.round(level))) as DuelDifficulty;
  return { level: stars, of: 6, label: `Nível ${stars}, ${DIFFICULTY_CONFIGS[stars].label.replace(/^\d★ /, '').replace(' (SECRETO)', '')}`, description: PLAY[stars] };
}

/** How the rival plays at each level (arenaAutomation.ts). */
const PLAY: Record<DuelDifficulty, string> = {
  1: 'Joga devagar: uma mágica por turno e ataques com uma criatura.',
  2: 'Joga simples: usa habilidades, mas ataca com tudo.',
  3: 'Escolhe os ataques com cuidado e prepara a mana antes das cartas caras.',
  4: 'Faz várias jogadas por turno e guarda mana para anular suas mágicas.',
  5: 'Traz as melhores cartas que tem e joga para vencer.',
  6: 'O nível mais difícil do circuito.',
};
