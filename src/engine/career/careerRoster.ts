import type { ColorKey } from '../deckRating';
import type { MtgFormatId } from '../formats';

// Who plays the season and with what. This is the file to edit to set up a season:
// each person has one deck per season, and in a season nobody shares a deck.

/** Days a season lasts in the calendar of the career. */
export const CAREER_SEASON_DAYS = 50;
/** Seasons with their own set of decks. After the last one the sets start over. */
export const CAREER_SEASON_SETS = 3;

/** What each deck wants to do. Fast beats slow, slow beats middle, middle beats fast. */
export type CareerDeckPace = 'FAST' | 'MIDDLE' | 'SLOW';

export interface CareerSeasonDeck {
  id: string;
  name: string;
  /** One of OPPONENT_STYLES: decides creatures, answers and lands. */
  style: string;
  colors: ColorKey[];
  /** Card id of the leader, in Commander only. */
  commander?: string;
  pace: CareerDeckPace;
  seed: number;
}

const deck = (id: string, name: string, style: string, colors: string, pace: CareerDeckPace, seed: number): CareerSeasonDeck => ({
  id,
  name,
  style,
  colors: [...colors] as ColorKey[],
  pace,
  seed,
});

export const CAREER_SEASON_DECKS: ReadonlyArray<CareerSeasonDeck> = [
  deck('aggro-rw', 'Carga da Legião', 'Aggro', 'RW', 'FAST', 101),
  deck('aggro-rg', 'Investida Selvagem', 'Aggro', 'RG', 'FAST', 211),
  deck('burn-r', 'Chuva de Brasas', 'Burn', 'R', 'FAST', 307),
  deck('burn-ur', 'Faíscas Arcanas', 'Burn', 'UR', 'FAST', 401),
  deck('tokens-w', 'Muralha de Lanças', 'Tokens', 'W', 'FAST', 503),
  deck('tokens-gw', 'Assembleia do Bosque', 'Tokens', 'GW', 'FAST', 601),
  deck('fly-wu', 'Asas do Senado', 'Voadores', 'WU', 'MIDDLE', 701),
  deck('mid-bg', 'Raiz Profunda', 'Midrange', 'BG', 'MIDDLE', 809),
  deck('mid-rg', 'Fera Contra Fera', 'Midrange', 'RG', 'MIDDLE', 907),
  deck('mid-wb', 'Dízimo Sagrado', 'Midrange', 'WB', 'MIDDLE', 1009),
  deck('rean-b', 'Cova Aberta', 'Reanimar', 'B', 'MIDDLE', 1103),
  deck('rean-bg', 'Colheita dos Mortos', 'Reanimar', 'BG', 'MIDDLE', 1201),
  deck('ctrl-wu', 'Palavra Final', 'Controle', 'WU', 'SLOW', 1301),
  deck('ctrl-ub', 'Mil Respostas', 'Controle', 'UB', 'SLOW', 1409),
  deck('combo-ub', 'Ritual Secreto', 'Combo', 'UB', 'SLOW', 1511),
  deck('combo-ur', 'Mente em Espiral', 'Combo', 'UR', 'SLOW', 1601),
  deck('ramp-g', 'Jardim Gigante', 'Ramp', 'G', 'SLOW', 1709),
  deck('ramp-ug', 'Maré de Crescimento', 'Ramp', 'UG', 'SLOW', 1801),
  deck('mill-br', 'Mãos Vazias', 'Mill', 'BR', 'SLOW', 1901),
  deck('mill-bg', 'Olhar de Pedra', 'Mill', 'BG', 'SLOW', 2003),
];

/** Who leads each deck in Commander. One colour alone does not fill 99 cards, so those decks take the two of their leader. */
const COMMANDERS: Record<string, [string, string?]> = {
  'aggro-rw': ['sf_tori-d-avenant-fury-rider'],
  'aggro-rg': ['sf_stonebrow-krosan-hero'],
  'burn-r': ['sf_juri-master-of-the-revue', 'BR'],
  'burn-ur': ['sf_balmor-battlemage-captain'],
  'tokens-w': ['sf_elas-il-kor-sadistic-pilgrim', 'WB'],
  'tokens-gw': ['sf_emmara-soul-of-the-accord'],
  'fly-wu': ['sf_isperia-supreme-judge'],
  'mid-bg': ['sf_glissa-the-traitor'],
  'mid-rg': ['sf_halana-and-alena-partners'],
  'mid-wb': ['sf_karlov-of-the-ghost-council'],
  'rean-b': ['sf_the-scorpion-god', 'BR'],
  'rean-bg': ['sf_grismold-the-dreadsower'],
  'ctrl-wu': ['sf_raff-weatherlight-stalwart'],
  'ctrl-ub': ['sf_dragonlord-silumgar'],
  'combo-ub': ['sf_eloise-nephalia-sleuth'],
  'combo-ur': ['sf_niv-mizzet-the-firemind'],
  'ramp-g': ['sf_dragonlord-atarka', 'RG'],
  'ramp-ug': ['sf_edric-spymaster-of-trest'],
  'mill-br': ['sf_totentanz-swarm-piper'],
  'mill-bg': ['sf_nath-of-the-gilt-leaf'],
};
const COMMANDER_DECKS: ReadonlyMap<string, CareerSeasonDeck> = new Map(
  CAREER_SEASON_DECKS.map((d) => {
    const [commander, colors] = COMMANDERS[d.id];
    return [d.id, { ...d, commander, colors: colors ? ([...colors] as ColorKey[]) : d.colors }];
  })
);
const DECKS_BY_ID: ReadonlyMap<string, CareerSeasonDeck> = new Map(CAREER_SEASON_DECKS.map((d) => [d.id, d]));

export interface CareerSeasonNpc {
  id: string;
  name: string;
  /** 1 to 5: how well they pilot any deck. */
  skill: 1 | 2 | 3 | 4 | 5;
  /** Deck of seasons 1, 2 and 3. */
  decks: readonly [string, string, string];
}

const npc = (id: string, name: string, skill: CareerSeasonNpc['skill'], ...decks: [string, string, string]): CareerSeasonNpc => ({ id, name, skill, decks });

/** The fixed rival, the people of the city and nine planeswalkers passing through. */
export const CAREER_SEASON_NPCS: ReadonlyArray<CareerSeasonNpc> = [
  npc('career-rival-0', 'Kaelen, o Fúria', 5, 'aggro-rw', 'mid-bg', 'burn-ur'),
  npc('career-cast-mara', 'Mara Quebra-Lança', 4, 'aggro-rg', 'ctrl-wu', 'mid-wb'),
  npc('career-cast-teodoro', 'Teodoro Vasc', 3, 'ctrl-wu', 'tokens-w', 'ramp-ug'),
  npc('career-cast-ivo', 'Ivo Raiz-Funda', 2, 'mid-bg', 'ramp-g', 'aggro-rg'),
  npc('career-cast-lis', 'Lis Sem-Sombra', 3, 'combo-ub', 'burn-r', 'tokens-gw'),
  npc('career-cast-pipa', 'Pipa Fagulha', 2, 'burn-r', 'fly-wu', 'combo-ur'),
  npc('career-cast-odete', 'Capitã Odete', 3, 'tokens-w', 'rean-b', 'ctrl-wu'),
  npc('career-cast-zelia', 'Zélia das Raízes', 2, 'ramp-g', 'mill-br', 'fly-wu'),
  npc('career-cast-crispim', 'Crispim', 2, 'rean-b', 'combo-ub', 'burn-r'),
  npc('career-cast-quill', 'Quill das Alturas', 1, 'fly-wu', 'mid-rg', 'rean-bg'),
  npc('career-cast-vesper', 'Vesper', 1, 'mill-br', 'tokens-gw', 'mid-bg'),
  npc('career-pw-jace', 'Jace Beleren', 5, 'ctrl-ub', 'aggro-rg', 'ramp-g'),
  npc('career-pw-chandra', 'Chandra Nalaar', 4, 'burn-ur', 'ramp-ug', 'mill-bg'),
  npc('career-pw-liliana', 'Liliana Vess', 4, 'rean-bg', 'burn-ur', 'ctrl-ub'),
  npc('career-pw-nissa', 'Nissa Revane', 3, 'ramp-ug', 'combo-ur', 'mid-rg'),
  npc('career-pw-ajani', 'Ajani Juba d’Ouro', 3, 'tokens-gw', 'ctrl-ub', 'aggro-rw'),
  npc('career-pw-teferi', 'Teferi', 4, 'combo-ur', 'mid-wb', 'rean-b'),
  npc('career-pw-vraska', 'Vraska', 3, 'mill-bg', 'aggro-rw', 'combo-ub'),
  npc('career-pw-garruk', 'Garruk Fala-Fera', 3, 'mid-rg', 'mill-bg', 'tokens-w'),
  npc('career-pw-sorin', 'Sorin Markov', 4, 'mid-wb', 'rean-bg', 'mill-br'),
];

const NPCS_BY_ID: ReadonlyMap<string, CareerSeasonNpc> = new Map(CAREER_SEASON_NPCS.map((n) => [n.id, n]));
export const getCareerSeasonNpc = (id: string | undefined): CareerSeasonNpc | undefined => NPCS_BY_ID.get(id ?? '');

/** Which of the configured seasons this one uses, from 0. */
export const getCareerSeasonSet = (index: number): number => (Math.max(1, index) - 1) % CAREER_SEASON_SETS;

export const getCareerDeck = (id: string, formatId?: MtgFormatId): CareerSeasonDeck | undefined => (formatId === 'COMMANDER' ? COMMANDER_DECKS : DECKS_BY_ID).get(id);

/** The deck this person plays all season long. */
export function getCareerSeasonDeck(npcId: string, seasonIndex: number, formatId?: MtgFormatId): CareerSeasonDeck | undefined {
  return getCareerDeck(NPCS_BY_ID.get(npcId)?.decks[getCareerSeasonSet(seasonIndex)] ?? '', formatId);
}
