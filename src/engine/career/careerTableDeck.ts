import DATA from '@/data/commanderBrackets.json';
import { getExactCardName } from '../banlist';
import { ALL_CARDS, CARDS_BY_ID } from '../catalog';
import { getBracket, isFastManaChanger, isGameChanger, readDeckBracket, type BracketDef } from '../commanderBrackets';
import { getCardPower } from '../deckRating';
import { getRivalOnlyCards } from '../dynamicCards';
import { buildLegalNpcDeckForFormat, fitsCommander, isCardLegalInFormat, type MtgFormatId } from '../formats';
import { isCardComplete } from '../cardIntake';
import { isBasicLandId } from '../collection';
import type { StoryCharacterDef } from '../storyCampaign';
import type { CardDef } from '../types';
import { buildCareerOpponentDeck, getCareerAiProfile, getCareerOpponent, OPPONENT_STYLES, type CareerOpponentDef } from './careerOpponents';

// The list a career rival really puts on the table. In Commander it follows the official bracket of the fight.

/** Cards that ask for a plan the rival doesn't have. */
/** They only find another card, or cost one: brought when nothing better fits the colours. */
const LAST_CHOICE = new Set(['Enlightened Tutor', 'Mystical Tutor', 'Worldly Tutor', 'Vampiric Tutor', 'Imperial Seal', 'Gamble', 'Crop Rotation', 'Natural Order', 'Chrome Mox', 'Mox Amber', 'Gemstone Caverns']);
const NOT_FOR_RIVALS = new Set(['Mox Opal', "Mishra's Workshop", 'Glacial Chasm', 'Field of the Dead', 'Underworld Breach', 'Survival of the Fittest', 'Entomb', 'Displacer Kitten', 'Grim Monolith', 'Mox Diamond', 'The Tabernacle at Pendrell Vale']);

/** Mana stones may take the place of lands down to this. */
const FEWEST_LANDS = 37;
/** Every deck gets its Sol Ring; the higher the bracket, the steadier the mana. */
const STONES_AT = [1, 2, 3, 4, 4];
/** Signets and talismans of its colours, good lands, and the most played cards of the format. */
const SIGNETS_AT = [0, 0, 1, 2, 2];
const LANDS_AT = [0, 0, 2, 4, 5];
// Two in the low brackets, so two rivals with the same leader never bring the same list.
const STAPLES_AT = [2, 2, 6, 20, 38];
/** Game Changers aimed for, and how many of them are fast mana. */
const CHANGERS_AT: ReadonlyArray<readonly [number, number]> = [[0, 0], [0, 0], [3, 0], [6, 2], [10, 5]];

const WANTED: ReadonlySet<string> = new Set([...DATA.stones, ...DATA.staples, ...DATA.signets, ...DATA.lands]);

let byName: Map<string, string> | undefined;
/** The copy of the catalogue comes first; the ones only rivals bring fill the rest. */
function idOf(name: string): string | undefined {
  if (!byName) {
    byName = new Map(getRivalOnlyCards().map((r) => [r.exactName.split(' // ')[0], r.card.id]));
    for (const card of ALL_CARDS) if (isGameChanger(card.id) || WANTED.has(getExactCardName(card.id))) byName.set(getExactCardName(card.id), card.id);
  }
  return byName.get(name);
}

let changers: { size: number; ids: string[] } | undefined;
/** Every Game Changer there is to choose from. */
function changerIds(): string[] {
  if (changers?.size !== ALL_CARDS.length) changers = { size: ALL_CARDS.length, ids: [...getRivalOnlyCards().map((r) => r.card.id), ...ALL_CARDS.map((c) => c.id)].filter(isGameChanger) };
  return changers.ids;
}

const usable = (id: string, commander: string) => {
  const card = CARDS_BY_ID.get(id);
  return Boolean(card && id !== commander && isCardLegalInFormat(id, 'COMMANDER') && isCardComplete(card) && fitsCommander(id, commander));
};

/** Same rival, same cards; another rival, others. */
function taste(seed: number, id: string): number {
  let h = (seed ^ 2166136261) >>> 0;
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return Math.imul(h ^ (h >>> 13), 1540483477) >>> 0;
}

/** Fits a legal list of 99 to the bracket: out goes what it forbids, in come its mana and its Game Changers. */
function fitToBracket(list: ReadonlyArray<string>, commander: string, rule: BracketDef, opponent: CareerOpponentDef): string[] {
  const deck = [...list];
  const keep = new Set(opponent.signature);
  const swapIn = (id: string, out: (cardId: string) => boolean) => {
    if (deck.includes(id)) return;
    const at = deck
      .map((cardId, i) => ({ cardId, i, power: getCardPower(CARDS_BY_ID.get(cardId)!) }))
      .filter(({ cardId }) => out(cardId))
      .sort((a, b) => a.power - b.power || a.cardId.localeCompare(b.cardId))[0]?.i;
    if (at !== undefined) deck[at] = id;
  };
  const added = new Set<string>();
  const isSpell = (id: string) => CARDS_BY_ID.get(id)!.type !== 'LAND' && !added.has(id) && !keep.has(id) && !isGameChanger(id);
  // The commonest basic makes room for a land, so no colour is left without a source.
  const spareBasic = () => {
    const count = new Map<string, number>();
    for (const id of deck) if (isBasicLandId(id)) count.set(id, (count.get(id) ?? 0) + 1);
    const most = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
    return (id: string) => id === most;
  };
  const lands = () => deck.filter((id) => CARDS_BY_ID.get(id)!.type === 'LAND').length;
  const add = (id: string) => {
    // Mana stones take the place of lands, down to the count real decks play.
    const isMana = DATA.stones.includes(getExactCardName(id)) || DATA.signets.includes(getExactCardName(id)) || isFastManaChanger(id);
    swapIn(id, CARDS_BY_ID.get(id)!.type === 'LAND' || (isMana && lands() > FEWEST_LANDS) ? spareBasic() : isSpell);
    added.add(id);
  };

  const [most, wantedFast] = CHANGERS_AT[rule.bracket - 1];
  // The commander counts too when it is one of them.
  const wanted = Math.max(0, most - Number(isGameChanger(commander)));
  const own = deck.filter(isGameChanger);
  const offers = [...new Set([...own, ...changerIds()])]
    .filter((id) => usable(id, commander) && !NOT_FOR_RIVALS.has(getExactCardName(id)))
    .sort((a, b) => Number(LAST_CHOICE.has(getExactCardName(a))) - Number(LAST_CHOICE.has(getExactCardName(b))) || taste(opponent.seed, a) - taste(opponent.seed, b));
  const fast = offers.filter(isFastManaChanger).slice(0, wantedFast);
  const chosen = new Set([...fast, ...offers.filter((id) => !isFastManaChanger(id)).slice(0, wanted - fast.length)]);

  const basic = deck.find(isBasicLandId);
  // Only a list that broke a limit needs it.
  let spare: string[] | undefined;
  const filler = () => (spare ??= ALL_CARDS.filter((c) => c.type !== 'LAND' && !isGameChanger(c.id) && usable(c.id, commander) && !deck.includes(c.id) && readDeckBracket([c.id]).minimum === 2)
    .sort((a, b) => Math.abs(getCardPower(a) - 62) - Math.abs(getCardPower(b) - 62) || taste(opponent.seed, a.id) - taste(opponent.seed, b.id)).map((c) => c.id)).shift();
  let turns = 0;
  deck.forEach((id, i) => {
    if (chosen.has(id)) return;
    const facts = readDeckBracket([id]);
    turns += facts.extraTurns;
    if (!isGameChanger(id) && (rule.landDenial || facts.landDenial === 0) && (facts.extraTurns === 0 || turns <= rule.extraTurns)) return;
    deck[i] = filler() ?? basic ?? id;
  });

  const bring = (names: ReadonlyArray<string>, amount: number) =>
    names.map(idOf).filter((id): id is string => id !== undefined && usable(id, commander) && !isGameChanger(id)).slice(0, amount).forEach(add);
  const shuffled = (names: ReadonlyArray<string>) => [...names].sort((a, b) => taste(opponent.seed, a) - taste(opponent.seed, b));
  // The mana of the bracket first: whatever comes later replaces weaker cards, never these.
  bring(DATA.stones, STONES_AT[rule.bracket - 1]);
  bring(shuffled(DATA.signets), SIGNETS_AT[rule.bracket - 1]);
  bring(DATA.lands, LANDS_AT[rule.bracket - 1]);
  bring(shuffled(DATA.staples), STAPLES_AT[rule.bracket - 1]);
  for (const id of chosen) add(id);
  return deck;
}

export interface CareerTableDeck {
  deckCardIds: string[];
  commanderCardId?: string;
  gameChangers: string[];
}

const DECKS = new Map<string, CareerTableDeck>();

export function buildCareerTableDeck(opponent: CareerOpponentDef, formatId: MtgFormatId): CareerTableDeck {
  if (formatId !== 'COMMANDER') return { deckCardIds: buildCareerOpponentDeck(opponent, formatId), commanderCardId: opponent.commander, gameChangers: [] };
  const key = [opponent.id, opponent.style, opponent.difficulty, opponent.seed, opponent.power ?? '', opponent.colors?.join('') ?? '', opponent.commander ?? '', opponent.signature?.join() ?? '', ALL_CARDS.length].join(':');
  let ready = DECKS.get(key);
  if (!ready) {
    const rule = getBracket(opponent.difficulty);
    // Where no Game Changer is allowed, none of them may be picked to lead either.
    const legal = buildLegalNpcDeckForFormat(buildCareerOpponentDeck(opponent, formatId), formatId, opponent.commander, undefined, false, rule.gameChangers > 0 ? undefined : isGameChanger);
    const deckCardIds = legal.commanderCardId ? fitToBracket(legal.deckCardIds, legal.commanderCardId, rule, opponent) : legal.deckCardIds;
    ready = { deckCardIds, commanderCardId: legal.commanderCardId, gameChangers: deckCardIds.filter(isGameChanger) };
    DECKS.set(key, ready);
  }
  return ready;
}

/** Who fills the other seats of a team or four player table: same level, other styles. */
export function getCareerTableMates(
  opponent: CareerOpponentDef,
  formatId: MtgFormatId,
  partner?: CareerOpponentDef
): { ally: StoryCharacterDef; rivals: StoryCharacterDef[] } {
  const tier = Math.max(1, Math.min(5, Math.round(opponent.difficulty)));
  const own = Math.max(0, OPPONENT_STYLES.indexOf(opponent.style as (typeof OPPONENT_STYLES)[number]));
  const stranger = (offset: number) => getCareerOpponent((tier - 1) * 10 + ((own + offset) % 10));
  const seat = (mate: CareerOpponentDef, avatarTint: string): StoryCharacterDef => {
    const { deckCardIds, commanderCardId } = buildCareerTableDeck({ ...mate, difficulty: tier }, formatId);
    return {
      id: mate.id,
      name: mate.name,
      title: mate.title,
      scryfallPortraitName: '',
      aiProfile: getCareerAiProfile(mate.style),
      avatarTint,
      commanderCardId: commanderCardId ?? '',
      deckCardIds,
    };
  };
  return {
    ally: seat(partner ?? stranger(5), '#34d399'),
    rivals: [seat(stranger(3), '#f97316'), seat(stranger(7), '#facc15')],
  };
}

/** The strongest card of the deck: what the player should be ready for. */
export function getCareerOpponentAce(opponent: CareerOpponentDef, formatId: MtgFormatId): CardDef | undefined {
  return [...new Set(buildCareerTableDeck(opponent, formatId).deckCardIds)]
    .map((id) => CARDS_BY_ID.get(id)!)
    .filter((c) => c.type !== 'LAND')
    .sort((a, b) => getCardPower(b) - getCardPower(a) || b.cmc - a.cmc || a.id.localeCompare(b.id))[0];
}
