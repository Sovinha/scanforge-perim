import type { CareerTourOutcome } from './careerTour';
import type { TableEffects } from '../towerModifiers';
import type { ArenaFormat, DuelDifficulty } from '../arenaDuel';
import type { MtgFormatId } from '../formats';
import type { CardTierCap, DeckEntry, SideboardEntry } from '../types';

export type CareerBasicDeckId = 'AGGRO' | 'MIDRANGE' | 'CONTROL';

export type CareerEventType =
  | 'SHOP_TABLE'
  | 'DUEL_1V1'
  | 'DUEL_2V2'
  | 'DUEL_FFA4'
  | 'RIVAL_BOSS'
  | 'CUP'
  | 'FRIENDLY'
  | 'STORY_BOSS'
  | 'RIFT'
  | 'WEEKEND'
  | 'PVP'
  | 'ROUND'
  | 'TOUR';

export type CareerPeriod = 'MORNING' | 'AFTERNOON' | 'NIGHT';
export type CareerHardness = 'EASY' | 'NORMAL' | 'HARD' | 'LEGEND';
export type CareerPlaceId = 'PLAZA' | 'ARENA' | 'TAVERN' | 'SHOP' | 'MARKET' | 'LIBRARY';

export interface CareerFestival {
  id: 'CIRCUIT' | 'TEAMS' | 'TRADES' | 'BOSSES' | 'FRIENDS';
  name: string;
  description: string;
}

/** Friendship with one person of the city. The marks hold `played` at the time. */
export interface CareerBond {
  points: number;
  talkedAt?: number;
  giftedAt?: number;
}

export type CareerWeeklyKind = CareerMissionKind | 'TALK' | 'TRADE' | 'CHALLENGE' | 'NEMESIS' | 'STORY_BOSS' | 'RIFT';

export interface CareerWeeklyGoal {
  kind: CareerWeeklyKind;
  label: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface CareerWeekly {
  weekKey: string;
  goals: CareerWeeklyGoal[];
  bonusClaimed: boolean;
  /** Whole boards finished in the weeks right before this one. */
  streak?: number;
  /** The one swap of the week was used. */
  swapped?: boolean;
}

/** The tournament ladder: only the player's results are kept, the others follow from the seed. */
export interface CareerTour {
  /** Times the whole ladder was won. */
  cycle: number;
  /** Championship under way, from 0 (Bairro) to 4 (Mundial). */
  stage: number;
  /** Tries at this championship before the current one. */
  attempt: number;
  results: boolean[];
  /** Games of the best of three. */
  semi: boolean[];
  final: boolean[];
  /** Titles of each championship. */
  titles: number[];
  /** Highest championship reached. */
  best: number;
  /** How the last one ended. */
  last?: { stage: number; place: number; champion: string };
}

/** One run per weekend: ends at five wins or two losses. */
export interface CareerWeekendRun {
  key: string;
  wins: number;
  losses: number;
  entered?: boolean;
  paid?: boolean;
}

export interface CareerOccasionRun {
  key: string;
  goals: CareerWeeklyGoal[];
  prizeClaimed: boolean;
}

export type CareerGoalKind =
  | 'PLACE'
  | 'DECK_POWER'
  | 'NEW_CARDS'
  | 'CUP_WINS'
  | 'PAID_WINS'
  | 'CHALLENGES'
  | 'MULTI_WINS';

export interface CareerGoal {
  kind: CareerGoalKind;
  label: string;
  target: number;
  gold: number;
  boosters?: number;
  done: boolean;
}

export type CareerBoonKind = 'GOLD' | 'BOOSTERS' | 'XP' | 'FANS' | 'MYTHIC';

/** Bonus earned on a tower floor. GOLD and XP are percentages. */
export interface CareerBoon {
  floor: number;
  kind: CareerBoonKind;
  amount: number;
}

export type CareerSponsorId = 'SAFE' | 'WINS' | 'BOLD';

export interface CareerCupState {
  /** Next match: 0 quarter, 1 semi, 2 final, 3 cup won. */
  stage: number;
  status: 'ALIVE' | 'OUT' | 'CHAMPION';
}

export type CareerLedgerCategory =
  | 'DUELS'
  | 'REWARDS'
  | 'SPONSOR'
  | 'SALES'
  | 'FEES'
  | 'BOOSTERS'
  | 'MARKET';

/** Everything that starts over with a new season. */
export interface CareerClub {
  seasonIndex: number;
  goals: CareerGoal[];
  sponsor?: { id: CareerSponsorId; name: string; perWin: number; podium: number };
  cup: CareerCupState;
  counters: {
    wins: number;
    losses: number;
    cupWins: number;
    paidWins: number;
    multiWins: number;
    challenges: number;
  };
  ledger: {
    income: Partial<Record<CareerLedgerCategory, number>>;
    spend: Partial<Record<CareerLedgerCategory, number>>;
  };
  start: { power: number; gold: number; cards: number };
}

/** Season of 50 days against twenty NPCs. Everything else about the table is worked out from this. */
export interface CareerSeason {
  index: number;
  /** First day, in the calendar of the career. */
  startedOn: string;
  /** Duels the player already played: NPC id and whether it was won. */
  results: Record<string, boolean>;
}

export interface CareerSeasonRecap {
  index: number;
  /** From the short seasons of twelve duels. */
  old?: boolean;
  /** Too few duels played: the season paid nothing. */
  absent?: boolean;
  /** The first three, from the champion. */
  podium?: Array<{ name: string; wins: number; losses: number }>;
  place: number;
  leagueBefore: number;
  leagueAfter: number;
  wins: number;
  losses: number;
  powerStart: number;
  powerEnd: number;
  cardsStart: number;
  cardsEnd: number;
  goldStart: number;
  goldEnd: number;
  income: number;
  spend: number;
  goals: Array<{ label: string; done: boolean }>;
  cup: CareerCupState;
}

export interface CareerChallenge {
  kind: 'FAST' | 'LIFE' | 'LONG';
  label: string;
  target: number;
  gold: number;
}

export interface CareerStats {
  boostersOpened: number;
  mythicsPulled: number;
  bossesBeaten: number;
  championships: number;
  fastWins: number;
  stakesWon: number;
  multiWins: number;
  missionsDone: number;
}

export type CareerMissionKind =
  | 'PLAY'
  | 'WIN'
  | 'WIN_PAID'
  | 'WIN_FAST'
  | 'WIN_MULTI'
  | 'OPEN_BOOSTER';

export interface CareerDailyMission {
  kind: CareerMissionKind;
  label: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface CareerDaily {
  dayKey: string;
  missions: CareerDailyMission[];
  bonusClaimed: boolean;
}

export interface CareerEventDef {
  id: string;
  type: CareerEventType;
  label: string;
  description: string;
  arenaFormat: ArenaFormat;
  entryCost: number;
  rewardGold: number;
  difficulty: DuelDifficulty;
}

export interface CareerTrophy {
  id: string;
  eventId: string;
  label: string;
  earnedAt: string;
}

export interface CareerHistoryEntry {
  id: string;
  eventId: string;
  label: string;
  /** Match type played (1v1 / 2v2 / FFA4) — telemetry for trophy shelf & bug hunts. */
  arenaFormat?: ArenaFormat;
  won: boolean;
  goldGained: number;
  goldSpent: number;
  /** Daily first-win bonus folded into `goldGained` (0 when already claimed). */
  dailyBonus?: number;
  turns: number;
  finishedAt: string;
  /** Random post-match event rolled on resolution (label/impact/gold). */
  postMatchEvent?: {
    label: string;
    impact: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
    goldDelta: number;
  };
}

export interface CareerPendingMatch {
  eventId: string;
  /** Kept here because the board may change week before the duel ends. */
  type?: CareerEventType;
  /** Extra starting life of a story boss or tower guardian. */
  rivalLife?: number;
  /** Announced effects of a tower table. */
  tableEffects?: TableEffects;
  label: string;
  arenaFormat: ArenaFormat;
  mtgFormat: MtgFormatId;
  difficulty: DuelDifficulty;
  entryCost: number;
  rewardGold: number;
  deckCardIds: string[];
  sideboardIds: string[];
  startedAt: string;
  /** Random pre-match event rolled when entering the event. */
  preEvent?: {
    id: string;
    kind: 'GOLD_GIFT' | 'STAKE_CHOICE' | 'FLAVOR';
    label: string;
    description: string;
    goldDelta?: number;
    stakeAmount?: number;
  };
  /** Optional objective of this table, worth extra Gold on a win. */
  challenge?: CareerChallenge;
  /** Stake accepted from a pre-match choice event (charged up front). */
  stake?: number;
  stakeSettled?: boolean;
  /** Procedural opponent (from the 50-NPC career pool). */
  opponent?: {
    id: string;
    name: string;
    title: string;
    style: string;
    difficulty: number;
    seed: number;
    /** Exact card strength wanted, instead of the one of the level. */
    power?: number;
    colors?: Array<'W' | 'U' | 'B' | 'R' | 'G'>;
    /** Cards this opponent always brings. */
    signature?: string[];
    /** Card whose art is the face, for people without a fixed portrait. */
    portrait?: string;
    taste?: number;
    /** Who leads the deck in Commander. */
    commander?: string;
  };
}

export interface CareerDeckState {
  /** Given by the player; without one the deck is called by its place in the list. */
  name?: string;
  entries: DeckEntry[];
  sideboard: SideboardEntry[];
  commanderCardId?: string;
  tokenArts?: Record<string, string>;
}

export interface CareerMarketStock {
  cardId: string;
  price: number;
  /** Copies left. */
  stock: number;
  /** Rival who bought the last copy sold. */
  takenBy?: string;
}

export interface CareerAuctionLot {
  id: string;
  /** A card or a pile of boosters of one edition. */
  cardId?: string;
  setCode?: string;
  qty: number;
  start: number;
  /** Last bid, or the opening price while nobody bid. */
  price: number;
  status: 'WAITING' | 'LIVE' | 'DONE';
  /** Rival id, or AUCTION_PLAYER. With the lot done, who took it. */
  leader?: string;
  /** Settled when the lot opened; the screen shows the limits after the hammer. */
  bidders: Array<{ id: string; limit: number; purse: number }>;
  log: Array<{ who: string; amount: number }>;
}

/** Weekend auction. The Gold of each rival drops as they win. */
export interface CareerAuction {
  key: string;
  purses: Record<string, number>;
  lots: CareerAuctionLot[];
}

/** Duels against other people. The day is the real one: skipping career days must not refill the prizes. */
export interface CareerPvp {
  day: string;
  /** Duels of this day that already paid. */
  used: number;
  /** Real day of the last booster for a first win. */
  boosterDay?: string;
  wins: number;
  losses: number;
  /** Matches already settled, newest first. */
  settled: string[];
}

export interface CareerSave {
  schemaVersion: number;
  createdAt: string;
  /** Date in the career (YYYY-MM-DD). Only the player moves it, and only forward. */
  today?: string;
  /** `played` when this day began: the duels since then set morning, afternoon and night. */
  dayStart?: number;
  /** 2: the deck was already checked against the official card lists. */
  deckRules?: number;
  formatId: MtgFormatId;
  arenaFormat: ArenaFormat;
  basicDeckId: CareerBasicDeckId;
  gold: number;
  collection: Record<string, number>;
  /** The deck that plays. */
  deck: CareerDeckState;
  /** The other decks made from the same collection (careerDecks.ts). */
  otherDecks?: CareerDeckState[];
  /** Place of `deck` in the list of decks. */
  deckSlot?: number;
  streak: number;
  bestStreak: number;
  played: number;
  wins: number;
  losses: number;
  recycledGold: number;
  trophies: CareerTrophy[];
  history: CareerHistoryEntry[];
  weekKey: string;
  rngSeed: number;
  rngCursor: number;
  events: CareerEventDef[];
  pendingMatch: CareerPendingMatch | null;
  /** Rotation index for the career market offers (refreshed with Gold). */
  marketRotation?: number;
  /** What the market put on sale. Kept in the save so the shelves do not change when the deck does. */
  market?: {
    key: string;
    offers: CareerMarketStock[];
    daily?: CareerMarketStock & { key: string; fullPrice: number };
  };
  /** Cards the player is after, at most CAREER_WISH_MAX. */
  wishlist?: string[];
  /** Cards that are never sold nor handed over in a trade. */
  keep?: string[];
  /** UTC day key (YYYY-MM-DD) of the last claimed first-win bonus. */
  lastDailyBonusDate?: string;
  /** Free booster openings granted by post-match events. */
  freeBoosterCredits?: number;
  /** Bonus gold applied to the NEXT win (from pre-match events). */
  bonusNextWinGold?: number;
  season?: CareerSeason;
  /** Board of goals of the week. */
  weekly?: CareerWeekly;
  weekend?: CareerWeekendRun;
  pvp?: CareerPvp;
  auction?: CareerAuction;
  occasion?: CareerOccasionRun;
  hardness?: CareerHardness;
  /** Duels against the fixed rival, from the player's side. */
  nemesis?: { wins: number; losses: number };
  bonds?: Record<string, CareerBond>;
  /** Person of the city who sits beside the player in 2v2. */
  partner?: string;
  tradesDone?: string[];
  /** Story chapters whose villain was beaten in this career. */
  bossesBeaten?: string[];
  /** Current climb of the tower: floors beaten in it, the record, and how many times it was finished. */
  tower?: { floor: number; best: number; clears: number };
  tour?: CareerTour;
  /** Bonuses of the tower and of the tournaments waiting for a win outside the tower, oldest first. */
  boons?: CareerBoon[];
  /** League index (0 Bronze .. 5 Mítica); moves at the end of a season. */
  league?: number;
  xp?: number;
  /** Highest level whose reward was already collected. */
  claimedLevel?: number;
  daily?: CareerDaily;
  stats?: CareerStats;
  claimedAchievements?: string[];
  /** Distinct card ids pulled from each edition's boosters. */
  album?: Record<string, string[]>;
  /** "set:cards" milestones already collected. */
  claimedAlbum?: string[];
  /** Boosters opened since the last mythic. */
  mythicPity?: number;
  /** Week in which the rival challenge was last beaten. */
  bossClearedWeek?: string;
  /** Fan reputation 0-100 (50+ activates the sponsor bonus). */
  fans?: number;
  /** Free booster openings per edition (from the booster counter). */
  editionBoosterCredits?: Record<string, number>;
  /** Story chapters (and `era:` bonuses) already exchanged for boosters. */
  storyClaimed?: string[];
  /** Goals, sponsor, cup and books of the current season. */
  club?: CareerClub;
  /** Closed seasons, newest first. */
  recaps?: CareerSeasonRecap[];
  /** Last season whose report was already shown. */
  recapSeen?: number;
  /** Scout on the road: back when `played` reaches `returnsAt`. */
  scout?: { returnsAt: number; seed: number; wish?: string[] };
  /** Sponsor / league inbox. */
  /** Victories earned with each nonland card in the active deck (powers Signature Card). */
  cardWins?: Record<string, number>;
  inbox?: Array<{
    id: string;
    from: string;
    subject: string;
    body: string;
    at: string;
    read?: boolean;
    claimed?: boolean;
    rewardGold?: number;
    rewardBooster?: boolean;
    rewardBoosters?: number;
  }>;
}

export interface CareerBoosterPull {
  cardId: string;
  name: string;
  rarity: CardTierCap;
  foil: boolean;
  recycled: boolean;
  recycledGold: number;
  /** Art of the printing from the opened edition. */
  imageUrl?: string;
  /** First copy the player ever owned. */
  isNew?: boolean;
  /** False when the card came from the circuit filler pool (small editions). */
  fromEdition?: boolean;
}

export interface CareerBoosterOutcome {
  pulls: CareerBoosterPull[];
  collection: Record<string, number>;
  goldGained: number;
  recycledCount: number;
  rngSeed: number;
  rngCursor: number;
  /** Edition (set code/name) chosen when opening a set booster. */
  setCode?: string;
  setName?: string;
}

export interface CareerPostMatchEvent {
  id: string;
  label: string;
  description: string;
  impact: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  goldDelta: number;
  /** Grants one free career booster opening. */
  grantBooster?: boolean;
}

export interface CareerMatchResult {
  won: boolean;
  turns: number;
  /** Player's life when the duel ended. */
  life?: number;
}

export interface CareerEventStartResult {
  ok: boolean;
  error?: string;
  save?: CareerSave;
  pendingMatch?: CareerPendingMatch;
}

export interface CareerMatchResolveResult {
  save: CareerSave;
  won: boolean;
  eventType?: CareerEventType;
  goldGained: number;
  goldSpent: number;
  /** Extra Gold granted by the daily first-win bonus (0 when already claimed). */
  dailyBonus: number;
  trophy?: CareerTrophy;
  postMatchEvent?: CareerPostMatchEvent;
  xpGained?: number;
  xpBefore?: number;
  /** Weekly goals ready to collect because of this duel. */
  weeklyCompleted?: string[];
  /** Same, for the goals of the event on the calendar. */
  occasionCompleted?: string[];
  /** The weekend tournament after this duel, with the prize when it ended. */
  weekend?: { wins: number; losses: number; prize?: { gold: number; boosters: number } };
  /** Place in the season table before and after a duel that counts for it. */
  round?: { before: number; after: number };
  /** What the opponent says after the duel. */
  farewell?: { id: string; name: string; text: string };
  /** The championship of the ladder after this duel. */
  tour?: CareerTourOutcome;
  /** Floor of the tower beaten by this duel, and the bonus it left. */
  tower?: { floor: number; boon: CareerBoon };
  /** Tower bonuses this win spent, and the Gold (already in `goldGained`) that came from them. */
  boonsUsed?: CareerBoon[];
  boonGold?: number;
  /** Booster edition won from a story boss. */
  bossEdition?: string;
  /** Extra Gold (already in `goldGained`) from the table challenge. */
  challengeGold?: number;
  challenge?: CareerChallenge;
  goalsCompleted?: string[];
  cup?: CareerCupState;
  /** Extra Gold (already in `goldGained`) from a 3+ win streak. */
  streakBonusGold?: number;
  /** True when a 5-win streak milestone granted a free booster. */
  streakBooster?: boolean;
}

export interface CareerSetupParams {
  formatId: MtgFormatId;
  basicDeckId: CareerBasicDeckId;
  /** A ready deck instead of the one built for the style (Commander precons). */
  starter?: { deck: CareerDeckState; collection: Record<string, number> };
  hardness?: CareerHardness;
  now?: Date;
  seed?: number;
}
