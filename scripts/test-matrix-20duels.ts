/**
 * Matriz Completa de Validação do Motor — 15 Duelos Únicos (Zero Repetição):
 * - 5× 1v1 (Mono-cor, Bicolor, Tricolor, Incolor · Standard 20 HP & Commander 40 HP · 1★ a 5★)
 * - 5× 2v2 (Duplas Padrão, Two-Headed Giant 810.8a, Commander 40 HP · 2★ a 5★)
 * - 5× 1v1v1v1 (FFA 4 Jogadores · Mono, Guildas, Tricolores, Incolor, 5-Cores · 2★ a 5★)
 *
 * Gera:
 * - DUEL_MATRIX_SUMMARY.md (tabela consolidada + auditoria de regras)
 * - DUEL_MATRIX_LOGS.md (logs completos dos 15 combates)
 */
import fs from 'fs';
import path from 'path';
import { ALL_LOCATIONS, CARDS_BY_ID, SEED_NPCS } from '../src/engine/catalog';
import {
  createArenaDuel,
  arenaResolveTopOfStack,
  type ArenaDuelState,
  type ArenaFormat,
  type DuelDifficulty,
  type SeatId,
} from '../src/engine/arenaDuel';
import {
  arenaExecuteSingleAiStep,
  type AiTurnStage,
} from '../src/engine/arenaAutomation';
import type { StoryCharacterDef } from '../src/engine/storyCampaign';

function expand(entries: Array<[string, number]>): string[] {
  const out: string[] = [];
  for (const [id, qty] of entries) {
    if (!CARDS_BY_ID.has(id)) {
      throw new Error(`Carta inválida na matriz: ${id}`);
    }
    for (let i = 0; i < qty; i += 1) out.push(id);
  }
  if (out.length !== 40) {
    throw new Error(`Deck deve ter 40 cartas oficiais, encontrado: ${out.length}`);
  }
  return out;
}

interface DeckTemplate {
  id: string;
  name: string;
  colorTag: string;
  aiProfile: 'AGGRO' | 'CONTROL' | 'RAMP' | 'COMBO';
  commanderId: string;
  cards: string[];
}

// 18 Distinct Official 40-Card Decks (Mono, Colorless, Dual-Color, Tri-Color, 5-Color)
const DECKS: Record<string, DeckTemplate> = {
  monoWhite: {
    id: 'mono-w',
    name: 'Mono-White Angels',
    colorTag: 'W',
    aiProfile: 'RAMP',
    commanderId: 'lyra-dawnbringer',
    cards: expand([
      ['plains', 16],
      ['swords-to-plowshares', 4],
      ['path-to-exile', 2],
      ['thalia-guardian', 2],
      ['banisher-priest', 2],
      ['skyclave-apparition', 2],
      ['serra-angel', 4],
      ['baneslayer-angel', 4],
      ['gideon-blackblade', 2],
      ['sun-titan-warden', 2],
    ]),
  },
  monoBlue: {
    id: 'mono-u',
    name: 'Mono-Blue Tempo',
    colorTag: 'U',
    aiProfile: 'CONTROL',
    commanderId: 'god-eternal-kefnet',
    cards: expand([
      ['island', 16],
      ['brainstorm', 4],
      ['opt', 4],
      ['counterspell', 4],
      ['mana-leak', 2],
      ['negate', 2],
      ['ledger-shredder', 4],
      ['snapcaster-mage', 2],
      ['jace-wielder-of-mysteries', 2],
    ]),
  },
  monoBlack: {
    id: 'mono-b',
    name: 'Mono-Black Removal',
    colorTag: 'B',
    aiProfile: 'CONTROL',
    commanderId: 'sheoldred-apocalypse',
    cards: expand([
      ['swamp', 16],
      ['duress', 2],
      ['fatal-push', 2],
      ['bitter-triumph', 2],
      ['deadly-precision', 2],
      ['typhoid-rats', 4],
      ['gifted-aetherborn', 2],
      ['murderous-rider', 2],
      ['ravenous-chupacabra', 2],
      ['sheoldred-apocalypse', 2],
      ['grave-titan', 2],
      ['liliana-dreadhorde-general', 2],
    ]),
  },
  monoRed: {
    id: 'mono-r',
    name: 'Mono-Red Burn',
    colorTag: 'R',
    aiProfile: 'AGGRO',
    commanderId: 'ragavan-nimble-pilferer',
    cards: expand([
      ['mountain', 15],
      ['goblin-guide', 4],
      ['monastery-swiftspear', 4],
      ['lightning-bolt', 4],
      ['shock', 3],
      ['abrade', 2],
      ['torch-the-tower', 2],
      ['glorybringer', 2],
      ['shivan-dragon', 2],
      ['chandra-fire-artisan', 2],
    ]),
  },
  monoGreen: {
    id: 'mono-g',
    name: 'Mono-Green Ramp',
    colorTag: 'G',
    aiProfile: 'RAMP',
    commanderId: 'questing-beast-perim',
    cards: expand([
      ['forest', 16],
      ['llanowar-elves', 4],
      ['elvish-mystic', 4],
      ['rampant-growth', 2],
      ['cultivate', 2],
      ['tarmogoyf', 2],
      ['questing-beast-perim', 2],
      ['acidic-slime', 2],
      ['thragtusk', 2],
      ['primeval-titan', 2],
      ['pelakka-wurm', 2],
    ]),
  },
  colorless: {
    id: 'colorless',
    name: 'Colorless Affinity',
    colorTag: 'C',
    aiProfile: 'COMBO',
    commanderId: 'wurmcoil-engine-perim',
    cards: expand([
      ['plains', 7],
      ['island', 7],
      ['sol-ring', 4],
      ['mox-opal', 2],
      ['ornithopter', 4],
      ['cranial-plating', 4],
      ['steel-overseer-bot', 4],
      ['myr-enforcer-perim', 4],
      ['wurmcoil-engine-perim', 4],
    ]),
  },
  azorius: {
    id: 'azorius',
    name: 'Azorius Control',
    colorTag: 'WU',
    aiProfile: 'CONTROL',
    commanderId: 'azorius-sky-judge',
    cards: expand([
      ['plains', 8],
      ['island', 8],
      ['swords-to-plowshares', 4],
      ['counterspell', 4],
      ['brainstorm', 4],
      ['ledger-shredder', 2],
      ['banisher-priest', 2],
      ['serra-angel', 2],
      ['baneslayer-angel', 2],
      ['dovin-hand-of-control', 2],
      ['sun-titan-warden', 2],
    ]),
  },
  rakdos: {
    id: 'rakdos',
    name: 'Rakdos Aggro',
    colorTag: 'BR',
    aiProfile: 'AGGRO',
    commanderId: 'kroxa-flame-titan',
    cards: expand([
      ['swamp', 7],
      ['mountain', 7],
      ['blood-crypt', 2],
      ['lightning-bolt', 4],
      ['abrade', 2],
      ['fatal-push', 2],
      ['bitter-triumph', 2],
      ['dreadhorde-butcher', 4],
      ['goblin-guide', 4],
      ['murderous-rider', 2],
      ['glorybringer', 2],
      ['sheoldred-apocalypse', 2],
    ]),
  },
  gruul: {
    id: 'gruul',
    name: 'Gruul Stompy',
    colorTag: 'RG',
    aiProfile: 'AGGRO',
    commanderId: 'questing-beast-perim',
    cards: expand([
      ['forest', 8],
      ['mountain', 6],
      ['stomping-ground', 2],
      ['llanowar-elves', 4],
      ['rampant-growth', 2],
      ['cultivate', 2],
      ['lightning-bolt', 4],
      ['tarmogoyf', 2],
      ['questing-beast-perim', 2],
      ['domri-anarch-of-bolas', 2],
      ['glorybringer', 2],
      ['primeval-titan', 2],
      ['pelakka-wurm', 2],
    ]),
  },
  boros: {
    id: 'boros',
    name: 'Boros Burn',
    colorTag: 'WR',
    aiProfile: 'AGGRO',
    commanderId: 'boros-aurelia-vanguard',
    cards: expand([
      ['plains', 8],
      ['mountain', 8],
      ['goblin-guide', 4],
      ['monastery-swiftspear', 4],
      ['lightning-bolt', 4],
      ['boros-lightning-helix', 2],
      ['swords-to-plowshares', 2],
      ['abrade', 2],
      ['baneslayer-angel', 2],
      ['glorybringer', 2],
      ['gideon-blackblade', 2],
    ]),
  },
  dimir: {
    id: 'dimir',
    name: 'Dimir Control',
    colorTag: 'UB',
    aiProfile: 'CONTROL',
    commanderId: 'god-eternal-kefnet',
    cards: expand([
      ['island', 8],
      ['swamp', 8],
      ['brainstorm', 4],
      ['opt', 2],
      ['counterspell', 4],
      ['mana-leak', 2],
      ['duress', 2],
      ['bitter-triumph', 2],
      ['ledger-shredder', 4],
      ['murderous-rider', 2],
      ['sheoldred-apocalypse', 2],
    ]),
  },
  golgari: {
    id: 'golgari',
    name: 'Golgari Midrange',
    colorTag: 'BG',
    aiProfile: 'RAMP',
    commanderId: 'sheoldred-apocalypse',
    cards: expand([
      ['swamp', 6],
      ['forest', 6],
      ['overgrown-tomb', 2],
      ['blooming-marsh', 2],
      ['typhoid-rats', 4],
      ['scavenging-ooze', 2],
      ['gifted-aetherborn', 2],
      ['deadly-precision', 2],
      ['ravenous-chupacabra', 4],
      ['acidic-slime', 2],
      ['thragtusk', 2],
      ['sheoldred-apocalypse', 2],
      ['grave-titan', 2],
      ['liliana-dreadhorde-general', 2],
    ]),
  },
  simic: {
    id: 'simic',
    name: 'Simic Value',
    colorTag: 'UG',
    aiProfile: 'RAMP',
    commanderId: 'simic-bio-leviathan',
    cards: expand([
      ['island', 8],
      ['forest', 8],
      ['llanowar-elves', 4],
      ['brainstorm', 4],
      ['counterspell', 4],
      ['cultivate', 2],
      ['ledger-shredder', 2],
      ['tarmogoyf', 2],
      ['thragtusk', 2],
      ['primeval-titan', 2],
      ['pelakka-wurm', 2],
    ]),
  },
  orzhov: {
    id: 'orzhov',
    name: 'Orzhov Drain',
    colorTag: 'WB',
    aiProfile: 'RAMP',
    commanderId: 'orzhov-pontiff-knight',
    cards: expand([
      ['plains', 8],
      ['swamp', 8],
      ['swords-to-plowshares', 4],
      ['bitter-triumph', 2],
      ['gifted-aetherborn', 4],
      ['banisher-priest', 2],
      ['murderous-rider', 2],
      ['ravenous-chupacabra', 2],
      ['baneslayer-angel', 2],
      ['sheoldred-apocalypse', 2],
      ['grave-titan', 2],
      ['liliana-dreadhorde-general', 2],
    ]),
  },
  izzet: {
    id: 'izzet',
    name: 'Izzet Spells',
    colorTag: 'UR',
    aiProfile: 'COMBO',
    commanderId: 'god-eternal-kefnet',
    cards: expand([
      ['island', 8],
      ['mountain', 8],
      ['monastery-swiftspear', 4],
      ['brainstorm', 4],
      ['opt', 4],
      ['lightning-bolt', 4],
      ['counterspell', 4],
      ['ledger-shredder', 2],
      ['chandra-fire-artisan', 2],
    ]),
  },
  selesnya: {
    id: 'selesnya',
    name: 'Selesnya Midrange',
    colorTag: 'WG',
    aiProfile: 'RAMP',
    commanderId: 'thalia-guardian',
    cards: expand([
      ['plains', 8],
      ['forest', 8],
      ['llanowar-elves', 4],
      ['swords-to-plowshares', 4],
      ['rampant-growth', 2],
      ['thalia-guardian', 2],
      ['questing-beast-perim', 2],
      ['serra-angel', 2],
      ['thragtusk', 2],
      ['baneslayer-angel', 2],
      ['gideon-blackblade', 2],
      ['sun-titan-warden', 2],
    ]),
  },
  grixis: {
    id: 'grixis',
    name: 'Grixis Bolas',
    colorTag: 'UBR',
    aiProfile: 'CONTROL',
    commanderId: 'kroxa-flame-titan',
    cards: expand([
      ['island', 5],
      ['swamp', 5],
      ['mountain', 4],
      ['blood-crypt', 2],
      ['brainstorm', 4],
      ['counterspell', 4],
      ['lightning-bolt', 4],
      ['bitter-triumph', 2],
      ['ledger-shredder', 2],
      ['dreadhorde-butcher', 2],
      ['murderous-rider', 2],
      ['nicol-bolas-dragon-god', 2],
      ['sheoldred-apocalypse', 2],
    ]),
  },
  fiveColor: {
    id: 'five-color',
    name: '5-Color Goodstuff',
    colorTag: 'WUBRG',
    aiProfile: 'RAMP',
    commanderId: 'sheoldred-apocalypse',
    cards: expand([
      ['plains', 3],
      ['island', 3],
      ['swamp', 3],
      ['mountain', 3],
      ['forest', 3],
      ['sol-ring', 2],
      ['swords-to-plowshares', 2],
      ['lightning-bolt', 2],
      ['counterspell', 2],
      ['brainstorm', 2],
      ['llanowar-elves', 2],
      ['cultivate', 2],
      ['tarmogoyf', 2],
      ['ravenous-chupacabra', 2],
      ['baneslayer-angel', 2],
      ['sheoldred-apocalypse', 2],
      ['primeval-titan', 2],
      ['nicol-bolas-dragon-god', 1],
    ]),
  },
};

interface MatchSpec {
  id: string;
  title: string;
  format: ArenaFormat;
  startingLifeMode: 'STANDARD' | 'COMMANDER_40';
  twoHeadedGiant?: boolean;
  difficulty: DuelDifficulty;
  locationIdx: number;
  seats: DeckTemplate[]; // 2 for 1v1, 4 for 2v2 / FFA
}

// 15 Completely Distinct, Non-Repeated Matches (5× 1v1, 5× 2v2, 5× FFA)
const MATRIX: MatchSpec[] = [
  // ===== 5× 1v1 =====
  {
    id: '1V1-01',
    title: '1v1 #1 · Mono-Red Burn vs Mono-White Angels (Standard 20 HP · 1★)',
    format: '1V1',
    startingLifeMode: 'STANDARD',
    difficulty: 1,
    locationIdx: 0,
    seats: [DECKS.monoRed, DECKS.monoWhite],
  },
  {
    id: '1V1-02',
    title: '1v1 #2 · Mono-Blue Tempo vs Mono-Green Ramp (Standard 20 HP · 2★)',
    format: '1V1',
    startingLifeMode: 'STANDARD',
    difficulty: 2,
    locationIdx: 1,
    seats: [DECKS.monoBlue, DECKS.monoGreen],
  },
  {
    id: '1V1-03',
    title: '1v1 #3 · Mono-Black Removal vs Colorless Affinity (Standard 20 HP · 3★)',
    format: '1V1',
    startingLifeMode: 'STANDARD',
    difficulty: 3,
    locationIdx: 2,
    seats: [DECKS.monoBlack, DECKS.colorless],
  },
  {
    id: '1V1-04',
    title: '1v1 #4 · Azorius Control vs Rakdos Aggro (Commander 40 HP · 4★)',
    format: '1V1',
    startingLifeMode: 'COMMANDER_40',
    difficulty: 4,
    locationIdx: 3,
    seats: [DECKS.azorius, DECKS.rakdos],
  },
  {
    id: '1V1-05',
    title: '1v1 #5 · Grixis Bolas vs 5-Color Goodstuff (Commander 40 HP · 5★)',
    format: '1V1',
    startingLifeMode: 'COMMANDER_40',
    difficulty: 5,
    locationIdx: 4,
    seats: [DECKS.grixis, DECKS.fiveColor],
  },

  // ===== 5× 2v2 =====
  {
    id: '2V2-01',
    title: '2v2 #1 · Gruul + Boros vs Dimir + Golgari (Standard · 2★)',
    format: '2V2',
    startingLifeMode: 'STANDARD',
    difficulty: 2,
    locationIdx: 0,
    seats: [DECKS.gruul, DECKS.dimir, DECKS.boros, DECKS.golgari],
  },
  {
    id: '2V2-02',
    title: '2v2 #2 · Izzet + Golgari vs Boros + Selesnya (Standard · 3★)',
    format: '2V2',
    startingLifeMode: 'STANDARD',
    difficulty: 3,
    locationIdx: 1,
    seats: [DECKS.izzet, DECKS.boros, DECKS.golgari, DECKS.selesnya],
  },
  {
    id: '2V2-03',
    title: '2v2 #3 · Simic + Selesnya vs Orzhov + Izzet (Commander 40 HP · 4★)',
    format: '2V2',
    startingLifeMode: 'COMMANDER_40',
    difficulty: 4,
    locationIdx: 2,
    seats: [DECKS.simic, DECKS.orzhov, DECKS.selesnya, DECKS.izzet],
  },
  {
    id: '2V2-04',
    title: '2v2 #4 · Mono-Red + Mono-Green vs Mono-Blue + Mono-Black (Standard · 4★)',
    format: '2V2',
    startingLifeMode: 'STANDARD',
    difficulty: 4,
    locationIdx: 3,
    seats: [DECKS.monoRed, DECKS.monoBlue, DECKS.monoGreen, DECKS.monoBlack],
  },
  {
    id: '2V2-05',
    title: '2v2 #5 · Colorless + Mono-Green vs 5-Color + Dimir (Commander 40 HP · 5★)',
    format: '2V2',
    startingLifeMode: 'COMMANDER_40',
    difficulty: 5,
    locationIdx: 4,
    seats: [DECKS.colorless, DECKS.fiveColor, DECKS.monoGreen, DECKS.dimir],
  },

  // ===== 5× TWO-HEADED GIANT (2HG CR 810) =====
  {
    id: '2HG-01',
    title: '2HG #1 · Mono-White + Mono-Blue vs Mono-Black + Mono-Red (30 HP Compartilhado · 2★)',
    format: '2V2',
    startingLifeMode: 'STANDARD',
    twoHeadedGiant: true,
    difficulty: 2,
    locationIdx: 0,
    seats: [DECKS.monoWhite, DECKS.monoBlack, DECKS.monoBlue, DECKS.monoRed],
  },
  {
    id: '2HG-02',
    title: '2HG #2 · Azorius + Gruul vs Grixis + Rakdos (30 HP Compartilhado · 3★)',
    format: '2V2',
    startingLifeMode: 'STANDARD',
    twoHeadedGiant: true,
    difficulty: 3,
    locationIdx: 1,
    seats: [DECKS.azorius, DECKS.grixis, DECKS.gruul, DECKS.rakdos],
  },
  {
    id: '2HG-03',
    title: '2HG #3 · Simic + Boros vs Dimir + Orzhov (30 HP Compartilhado · 4★)',
    format: '2V2',
    startingLifeMode: 'STANDARD',
    twoHeadedGiant: true,
    difficulty: 4,
    locationIdx: 2,
    seats: [DECKS.simic, DECKS.dimir, DECKS.boros, DECKS.orzhov],
  },
  {
    id: '2HG-04',
    title: '2HG #4 · Colorless + Izzet vs Golgari + Selesnya (30 HP Compartilhado · 4★)',
    format: '2V2',
    startingLifeMode: 'STANDARD',
    twoHeadedGiant: true,
    difficulty: 4,
    locationIdx: 3,
    seats: [DECKS.colorless, DECKS.golgari, DECKS.izzet, DECKS.selesnya],
  },
  {
    id: '2HG-05',
    title: '2HG #5 · 5-Color + Mono-Green vs Grixis + Mono-White (30 HP Compartilhado · 5★)',
    format: '2V2',
    startingLifeMode: 'STANDARD',
    twoHeadedGiant: true,
    difficulty: 5,
    locationIdx: 4,
    seats: [DECKS.fiveColor, DECKS.grixis, DECKS.monoGreen, DECKS.monoWhite],
  },

  // ===== 5× 1v1v1v1 (FFA) =====
  {
    id: 'FFA-01',
    title: 'FFA #1 · Mono-White vs Mono-Blue vs Mono-Black vs Mono-Red (Standard · 2★)',
    format: 'FFA4',
    startingLifeMode: 'STANDARD',
    difficulty: 2,
    locationIdx: 0,
    seats: [DECKS.monoWhite, DECKS.monoBlue, DECKS.monoBlack, DECKS.monoRed],
  },
  {
    id: 'FFA-02',
    title: 'FFA #2 · Mono-Green vs Colorless vs Boros vs Dimir (Standard · 3★)',
    format: 'FFA4',
    startingLifeMode: 'STANDARD',
    difficulty: 3,
    locationIdx: 1,
    seats: [DECKS.monoGreen, DECKS.colorless, DECKS.boros, DECKS.dimir],
  },
  {
    id: 'FFA-03',
    title: 'FFA #3 · Azorius vs Rakdos vs Gruul vs Orzhov (Commander 40 HP · 4★)',
    format: 'FFA4',
    startingLifeMode: 'COMMANDER_40',
    difficulty: 4,
    locationIdx: 2,
    seats: [DECKS.azorius, DECKS.rakdos, DECKS.gruul, DECKS.orzhov],
  },
  {
    id: 'FFA-04',
    title: 'FFA #4 · Izzet vs Golgari vs Simic vs Selesnya (Commander 40 HP · 4★)',
    format: 'FFA4',
    startingLifeMode: 'COMMANDER_40',
    difficulty: 4,
    locationIdx: 3,
    seats: [DECKS.izzet, DECKS.golgari, DECKS.simic, DECKS.selesnya],
  },
  {
    id: 'FFA-05',
    title: 'FFA #5 · Grixis vs 5-Color vs Mono-Black vs Mono-Red (Commander 40 HP · 5★)',
    format: 'FFA4',
    startingLifeMode: 'COMMANDER_40',
    difficulty: 5,
    locationIdx: 4,
    seats: [DECKS.grixis, DECKS.fiveColor, DECKS.monoBlack, DECKS.monoRed],
  },
];

function toStoryChar(d: DeckTemplate, idx: number): StoryCharacterDef {
  return {
    id: `${d.id}-${idx}`,
    name: `${d.name} [${d.colorTag}]`,
    title: d.aiProfile,
    scryfallPortraitName: 'Jace, the Mind Sculptor',
    aiProfile: d.aiProfile,
    avatarTint: '#d6a954',
    commanderCardId: d.commanderId,
    deckCardIds: d.cards,
  };
}

interface MatchAuditResult {
  id: string;
  title: string;
  format: ArenaFormat;
  turns: number;
  steps: number;
  winner: string;
  finished: boolean;
  stackPushes: number;
  counters: number;
  prowess: number;
  connive: number;
  loyalty: number;
  fastlandTapped: number;
  zombies: number;
  lifelinkLogs: number;
  friendlyFire: number;
  illegalAbradeFace: number;
  wastedRemovals: number;
  strictRuleViolations: string[];
  hpReconciled: boolean;
  finalHpSummary: string;
  log: string[];
}

function runSingleMatch(spec: MatchSpec): MatchAuditResult {
  const loc = ALL_LOCATIONS[spec.locationIdx % ALL_LOCATIONS.length] ?? null;
  const s0 = spec.seats[0];
  const s1 = spec.seats[1];
  const s2 = spec.seats[2];
  const s3 = spec.seats[3];

  let state: ArenaDuelState;
  if (spec.format === '1V1') {
    state = createArenaDuel({
      format: '1V1',
      difficulty: spec.difficulty,
      startingLifeMode: spec.startingLifeMode,
      rulesMode: 'OFFICIAL_MTG',
      playerCommanderId: s0.commanderId,
      playerDeckCardIds: s0.cards,
      primaryOpponent: { ...SEED_NPCS[0], name: `${s1.name} [${s1.colorTag}]`, aiProfile: s1.aiProfile },
      activeLocation: null,
      customOpponents: [toStoryChar(s1, 1)],
    });
    state.seats.PLAYER.name = `${s0.name} [${s0.colorTag}]`;
    state.seats.PLAYER.isHuman = false;
  } else if (spec.format === '2V2') {
    state = createArenaDuel({
      format: '2V2',
      difficulty: spec.difficulty,
      startingLifeMode: spec.startingLifeMode,
      rulesMode: 'OFFICIAL_MTG',
      twoHeadedGiant: Boolean(spec.twoHeadedGiant),
      playerCommanderId: s0.commanderId,
      playerDeckCardIds: s0.cards,
      primaryOpponent: { ...SEED_NPCS[0], name: `${s1.name} [${s1.colorTag}]`, aiProfile: s1.aiProfile },
      activeLocation: null,
      customAlly: toStoryChar(s2, 2),
      customOpponents: [toStoryChar(s1, 1), toStoryChar(s3, 3)],
    });
    state.seats.PLAYER.name = `${s0.name} [${s0.colorTag}] (Time A)`;
    state.seats.PLAYER.isHuman = false;
    state.seats.AI_1.name = `${s1.name} [${s1.colorTag}] (Time B)`;
    if (state.seats.ALLY) {
      state.seats.ALLY.name = `${s2.name} [${s2.colorTag}] (Time A)`;
    }
    if (state.seats.AI_2) {
      state.seats.AI_2.name = `${s3.name} [${s3.colorTag}] (Time B)`;
    }
  } else {
    state = createArenaDuel({
      format: 'FFA4',
      difficulty: spec.difficulty,
      startingLifeMode: spec.startingLifeMode,
      rulesMode: 'OFFICIAL_MTG',
      playerCommanderId: s0.commanderId,
      playerDeckCardIds: s0.cards,
      primaryOpponent: { ...SEED_NPCS[0], name: `${s1.name} [${s1.colorTag}]`, aiProfile: s1.aiProfile },
      activeLocation: null,
      customOpponents: [toStoryChar(s1, 1), toStoryChar(s2, 2), toStoryChar(s3, 3)],
    });
    state.seats.PLAYER.name = `${s0.name} [${s0.colorTag}]`;
    state.seats.PLAYER.isHuman = false;
    state.seats.AI_1.name = `${s1.name} [${s1.colorTag}]`;
    if (state.seats.AI_2) state.seats.AI_2.name = `${s2.name} [${s2.colorTag}]`;
    if (state.seats.AI_3) state.seats.AI_3.name = `${s3.name} [${s3.colorTag}]`;
  }
  void loc;

  state.phase = 'MAIN_1';
  state.activeSeatId = state.seatOrder[0];

  let stage: AiTurnStage = 'LAND';
  let castsDone = 0;
  let steps = 0;
  const MAX_STEPS = 1400;
  const MAX_TURNS = 35;

  while (!state.winnerTeam && steps < MAX_STEPS && state.turn <= MAX_TURNS) {
    steps += 1;
    if (state.stack.length > 0) {
      state = arenaResolveTopOfStack(state);
      continue;
    }
    const res = arenaExecuteSingleAiStep(state, stage, castsDone, 'TURBO', false);
    state = res.nextState;
    stage = res.nextStage;
    castsDone = res.castsDone;
    while (state.stack.length > 0 && !state.winnerTeam) {
      state = arenaResolveTopOfStack(state);
    }
  }

  const log = state.log;
  const stackPushes = log.filter((l) => l.includes('📚 [Pilha]')).length;
  const counters = log.filter((l) => l.includes('anulou ')).length;
  const prowess = log.filter((l) => l.includes('Destreza:')).length;
  const connive = log.filter((l) => l.includes('Acobertar (Connive)')).length;
  const loyalty = log.filter((l) => l.includes('ativou Lealdade')).length;
  const fastlandTapped = log.filter((l) => l.includes('entrou virada — 3+')).length;
  const zombies = log.filter((l) => l.includes('fichas de Zumbi')).length;
  const lifelinkLogs = log.filter((l) => l.includes('[Vínculo com a Vida]')).length;
  const wastedRemovals = log.filter((l) => l.includes('não encontrou criatura')).length;

  // Audit: Abrade should NEVER deal damage to a player (only creatures/artifacts)
  const seatNames = state.seatOrder.map((sid) => state.seats[sid].name);
  const illegalAbradeFace = log.filter(
    (l) => l.includes('🔥 Abrade causou') && seatNames.some((n) => l.includes(`em ${n}!`))
  ).length;

  // Audit: Friendly fire in 2v2 (attacker AND defender on the same team)
  let friendlyFire = 0;
  if (spec.format === '2V2') {
    for (const l of log) {
      if (!l.includes('atacou')) continue;
      const [attackerPart, defenderPart = ''] = l.split('atacou');
      if (attackerPart.includes('(Time A)') && defenderPart.includes('(Time A)')) {
        friendlyFire += 1;
      }
      if (attackerPart.includes('(Time B)') && defenderPart.includes('(Time B)')) {
        friendlyFire += 1;
      }
    }
  }

  const winnerName = state.winnerTeam
    ? spec.format === '2V2'
      ? `Time ${state.winnerTeam}`
      : state.seatOrder
          .filter((sid) => state.seats[sid].teamId === state.winnerTeam)
          .map((sid) => state.seats[sid].name)
          .join(', ')
    : 'Empate/Limite';

  const finalHpSummary = state.seatOrder
    .map((sid: SeatId) => `${state.seats[sid].name}: ${state.seats[sid].life} HP`)
    .join(' | ');

  // Strict 10-Invariant MTG 2026 Auditor
  const strictRuleViolations: string[] = [];

  // Invariant 1: HP_START declared in log
  if (!log.some((l) => l.includes('[HP_START]'))) {
    strictRuleViolations.push('HP_START ausente no cabeçalho do log');
  }

  // Invariant 2: Zero Mugic or Chaotic Location effects in OFFICIAL_MTG
  if (log.some((l) => l.includes('[Mugic'))) {
    strictRuleViolations.push('Mugic acionado em modo OFFICIAL_MTG');
  }

  // Invariant 3: No illegal Abrade or Torch the Tower damage to players
  const illegalTorchFace = log.filter(
    (l) => l.includes('🔥 Torch the Tower causou') && seatNames.some((n) => l.includes(`em ${n}!`))
  ).length;
  if (illegalAbradeFace > 0) strictRuleViolations.push(`Abrade ilegal em jogador (${illegalAbradeFace}x)`);
  if (illegalTorchFace > 0) strictRuleViolations.push(`Torch the Tower ilegal em jogador (${illegalTorchFace}x)`);

  // Invariant 4: No fake Lifelink on Sheoldred or Titã de Sol
  if (log.some((l) => l.includes('[Vínculo com a Vida]') && (l.includes('Sheoldred') || l.includes('Titã de Sol')))) {
    strictRuleViolations.push('Lifelink indevido em Sheoldred ou Titã de Sol');
  }

  // Invariant 5: No commander cast bypassing the stack
  if (log.some((l) => l.includes('conjurou seu Comandante') && l.includes('direto da Zona de Comando'))) {
    strictRuleViolations.push('Comandante conjurado fora da Pilha');
  }

  // Invariant 6: Zero duplicate Legendaries remaining on any battlefield (704.5j)
  for (const sid of state.seatOrder) {
    const legCounts = new Map<string, number>();
    for (const p of state.seats[sid].battlefield) {
      if (p.isToken) continue;
      if (p.cardId === 'sheoldred-apocalypse' || p.cardId === 'questing-beast-perim' || p.cardId === 'jace-wielder-of-mysteries' || p.cardId === 'nicol-bolas-dragon-god' || p.cardId === 'gideon-blackblade' || p.cardId === 'liliana-dreadhorde-general' || p.cardId === 'chandra-fire-artisan' || p.cardId === 'dovin-hand-of-control' || p.cardId === 'domri-anarch-of-bolas' || p.cardId === 'mox-opal' || p.cardId === 'thalia-guardian') {
        legCounts.set(p.cardId, (legCounts.get(p.cardId) ?? 0) + 1);
      }
    }
    for (const [cid, cnt] of legCounts.entries()) {
      if (cnt > 1) strictRuleViolations.push(`Regra das Lendas 704.5j violada: ${cnt}x ${cid} em ${state.seats[sid].name}`);
    }
  }

  // Invariant 7: Zero token displayName collisions (tokens must use token-* cardIds)
  for (const sid of state.seatOrder) {
    for (const p of state.seats[sid].battlefield) {
      if (p.isToken && !p.cardId.startsWith('token-')) {
        strictRuleViolations.push(`Token com cardId de carta real: ${p.cardId}`);
      }
    }
  }

  // Invariant 8: Zero Friendly Fire in 2v2 / 2HG
  if (friendlyFire > 0) strictRuleViolations.push(`Fogo amigo em 2v2 (${friendlyFire}x)`);

  // Invariant 9: Zero-tolerance HP Delta Reconciliation
  let hpReconciled = true;
  if (state.twoHeadedGiant) {
    for (const teamId of ['A', 'B'] as const) {
      const teamSeats = state.seatOrder.filter((sid) => state.seats[sid].teamId === teamId);
      const startHp = state.startingHpBySeat?.[teamSeats[0]] ?? 30;
      const sumDelta = state.hpHistory
        .filter((h) => teamSeats.includes(h.targetSeatId as SeatId))
        .reduce((acc, h) => acc + h.delta, 0);
      const expected = Math.max(0, startHp + sumDelta);
      const actual = state.seats[teamSeats[0]].life;
      if (actual !== expected) {
        hpReconciled = false;
        strictRuleViolations.push(`HP divergente Time ${teamId}: esperado ${expected}, real ${actual}`);
      }
    }
  } else {
    for (const sid of state.seatOrder) {
      const startHp = state.startingHpBySeat?.[sid] ?? 20;
      const sumDelta = state.hpHistory
        .filter((h) => h.targetSeatId === sid)
        .reduce((acc, h) => acc + h.delta, 0);
      const expected = Math.max(0, startHp + sumDelta);
      const actual = state.seats[sid].life;
      if (actual !== expected) {
        hpReconciled = false;
        strictRuleViolations.push(`HP divergente ${state.seats[sid].name}: esperado ${expected}, real ${actual}`);
      }
    }
  }

  return {
    id: spec.id,
    title: spec.title,
    format: spec.format,
    turns: state.turn,
    steps,
    winner: winnerName,
    finished: Boolean(state.winnerTeam),
    stackPushes,
    counters,
    prowess,
    connive,
    loyalty,
    fastlandTapped,
    zombies,
    lifelinkLogs,
    friendlyFire,
    illegalAbradeFace,
    wastedRemovals,
    strictRuleViolations,
    hpReconciled,
    finalHpSummary,
    log,
  };
}

const results: MatchAuditResult[] = [];
for (const spec of MATRIX) {
  const res = runSingleMatch(spec);
  results.push(res);
  console.log(
    `${res.strictRuleViolations.length === 0 ? '✔' : '❌'} [${res.id}] T${res.turns} | Vencedor: ${res.winner} | Pilha=${res.stackPushes} Anul=${res.counters} Prow=${res.prowess} Conn=${res.connive} PW=${res.loyalty} HP_OK=${res.hpReconciled} Erros=${res.strictRuleViolations.length}${res.strictRuleViolations.length > 0 ? ' -> ' + res.strictRuleViolations.join('; ') : ''}`
  );
}

const totalFinished = results.filter((r) => r.finished).length;
const totalFF = results.reduce((a, r) => a + r.friendlyFire, 0);
const totalAbradeErr = results.reduce((a, r) => a + r.illegalAbradeFace, 0);
const totalWasted = results.reduce((a, r) => a + r.wastedRemovals, 0);
const totalPilha = results.reduce((a, r) => a + r.stackPushes, 0);
const totalCounters = results.reduce((a, r) => a + r.counters, 0);
const totalProwess = results.reduce((a, r) => a + r.prowess, 0);
const totalConnive = results.reduce((a, r) => a + r.connive, 0);
const totalLoyalty = results.reduce((a, r) => a + r.loyalty, 0);
const totalZombies = results.reduce((a, r) => a + r.zombies, 0);
const totalLifelink = results.reduce((a, r) => a + r.lifelinkLogs, 0);
const totalFastlands = results.reduce((a, r) => a + r.fastlandTapped, 0);

const summaryLines: string[] = [
  '# Relatório da Matriz de 20 Duelos Únicos — ScanForge: Planeswalker\'s Perim',
  '',
  `- **Total de Duelos**: ${results.length} (5× 1v1 · 5× 2v2 · 5× 2HG · 5× 1v1v1v1 FFA — **zero repetições**)`,
  `- **Partidas Concluídas com Vencedor**: **${totalFinished}/${results.length}**`,
  `- **Auditoria de Integridade**: Fogo Amigo = **${totalFF}** · Abrade Ilegal = **${totalAbradeErr}** · Remoções sem Alvo = **${totalWasted}**`,
  `- **Amplitude de Regras Acionadas**: Pilha LIFO = **${totalPilha}** · Anulações = **${totalCounters}** · Prowess = **${totalProwess}** · Connive = **${totalConnive}** · Lealdade PW = **${totalLoyalty}** · Zumbis Grave Titan = **${totalZombies}** · Lifelink = **${totalLifelink}** · Fastlands Viradas = **${totalFastlands}**`,
  '',
  '## Tabela Consolidada dos 15 Combates',
  '| ID | Formato & Confronto | Turnos | Vencedor | Pilha | Anul. | Prowess | Connive | PW | Erros |',
  '|---|---|---:|---|---:|---:|---:|---:|---:|---:|',
  ...results.map(
    (r) =>
      `| ${r.id} | ${r.title} | ${r.turns} | ${r.winner} | ${r.stackPushes} | ${r.counters} | ${r.prowess} | ${r.connive} | ${r.loyalty} | ${r.friendlyFire + r.illegalAbradeFace + r.wastedRemovals} |`
  ),
  '',
  '## Placares Finais por Duelo',
  ...results.map((r) => `- **${r.id}**: ${r.finalHpSummary}`),
  '',
];

const fullLogsLines: string[] = [
  '# Logs Completos dos 15 Combates — Matriz de Validação do Motor',
  '',
];
for (const r of results) {
  fullLogsLines.push(`## ${r.id} — ${r.title}`);
  fullLogsLines.push(
    `- **Turnos**: ${r.turns} | **Vencedor**: ${r.winner} | **Placar Final**: ${r.finalHpSummary}`
  );
  fullLogsLines.push('');
  r.log.forEach((line, idx) => {
    fullLogsLines.push(`${idx + 1}. ${line}`);
  });
  fullLogsLines.push('');
}

const summaryPath = path.join(process.cwd(), 'DUEL_MATRIX_SUMMARY.md');
const logsPath = path.join(process.cwd(), 'DUEL_MATRIX_LOGS.md');
fs.writeFileSync(summaryPath, summaryLines.join('\n'), 'utf8');
fs.writeFileSync(logsPath, fullLogsLines.join('\n'), 'utf8');

console.log('\n=== AUDITORIA FINAL DA MATRIZ (20 DUELOS) ===');
console.log(
  `Concluídos: ${totalFinished}/15 | Pilha: ${totalPilha} | Anulações: ${totalCounters} | Prowess: ${totalProwess} | Connive: ${totalConnive} | PW: ${totalLoyalty} | Zumbis: ${totalZombies} | Lifelink: ${totalLifelink} | Fastlands: ${totalFastlands}`
);
console.log(
  `Erros Críticos -> Fogo Amigo: ${totalFF} | Abrade Face Ilegal: ${totalAbradeErr} | Sem Alvo: ${totalWasted}`
);
console.log(`Resumo salvo em: ${summaryPath}`);
console.log(`Logs completos salvos em: ${logsPath}`);
