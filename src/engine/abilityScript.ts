/**
 * Strict reader for effects and costs in official English text ("Create X 1/1 red Goblin creature
 * tokens, where X is ..."). Every word has to be understood: a sentence that is only partly known
 * gives `null`, so a card never does something its text doesn't say. Spells, activated and
 * triggered abilities and loyalty abilities all use it.
 */
import type { SeatId } from './arenaDuel';
import { HAS } from './grants';
import { readShields, type Shield } from './preventionText';


export type Color = 'W' | 'U' | 'B' | 'R' | 'G';

export interface PermFilter {
  /** Any of these card types; empty = any permanent. */
  types: string[];
  /** Any of these subtypes. */
  subtypes: string[];
  controller?: 'YOU' | 'OPPONENT' | /** The player chosen by the source, or the one it is attached to. */ 'CHOSEN';
  other?: boolean;
  tapped?: boolean;
  attacking?: boolean;
  blocking?: boolean;
  nonland?: boolean;
  noncreature?: boolean;
  nonartifact?: boolean;
  nontoken?: boolean;
  token?: boolean;
  legendary?: boolean;
  nonlegendary?: boolean;
  basic?: boolean;
  nonbasic?: boolean;
  /** All of these types at once ("artifact creature"). */
  allTypes?: string[];
  /** Any of these colors. */
  colors?: Color[];
  notColors?: Color[];
  colorless?: boolean;
  multicolored?: boolean;
  notSubtypes?: string[];
  maxPower?: number;
  minPower?: number;
  maxToughness?: number;
  minToughness?: number;
  /** Power and toughness added together. */
  maxTotal?: number;
  maxMv?: number | 'X';
  minMv?: number;
  mv?: number | 'X';
  withKeyword?: string;
  withoutKeyword?: string;
  /** Has at least one counter of this kind. */
  counter?: ScriptCounter | 'ANY';
  equipped?: boolean;
  enchanted?: boolean;
  enteredThisTurn?: boolean;
  snow?: boolean;
  /** Has a counter, an Equipment, or an Aura its controller controls (CR 700.9). */
  modified?: boolean;
  faceDown?: boolean;
  /** Its power next to the source's; `OUTGROWS`: greater power or greater toughness. */
  than?: 'LESSER' | 'GREATER' | 'OUTGROWS';
  attackedThisTurn?: boolean;
  /** Has no counters at all. */
  noCounters?: boolean;
  dealtDamage?: boolean;
  /** Power greater than its base power. */
  aboveBase?: boolean;
  /** Of the creature type chosen for the source; false: of any other type. */
  chosen?: boolean;
  /** Of the color chosen for the source. */
  chosenColor?: boolean;
  /** Also has this creature type. */
  ofType?: string;
  /** "Your Ring-bearer". */
  bearer?: boolean;
  /** A commander its player owns ("commander creatures you own"). */
  commander?: boolean;
  /** Fits any of these ("artifact, enchantment, or nonbasic land"). */
  anyOf?: PermFilter[];
  /** What it was before counters and bonuses ("with base power 0"). */
  basePower?: number;
  parity?: 'ODD' | 'EVEN';
  /** Its controller was dealt combat damage by the source this turn. */
  hitBySource?: boolean;
  /** Has toxic, whatever the number. */
  toxic?: boolean;
}

export interface CardFilter {
  types: string[];
  subtypes: string[];
  basic?: boolean;
  maxMv?: number | 'X';
  minMv?: number;
  mv?: number | 'X';
  permanent?: boolean;
  /** Of the color chosen for whoever asks (see ofChosenType). */
  chosenColor?: boolean;
  noncreature?: boolean;
  nonland?: boolean;
  legendary?: boolean;
  colors?: Color[];
  allTypes?: string[];
  maxPower?: number;
  minPower?: number;
  /** Printed English name. */
  name?: string;
  multicolored?: boolean;
  colorless?: boolean;
  /** Artifact, legendary or Saga. */
  historic?: boolean;
  /** {X} in its mana cost. */
  withX?: boolean;
  /** Fits any of these ("a basic land card or a Gate card"). */
  anyOf?: CardFilter[];
  notSubtypes?: string[];
  nonartifact?: boolean;
  /** Has this keyword printed on it. */
  withKeyword?: string;
  /** Printed mana cost is one of these. */
  costs?: string[];
  /** Of the creature type chosen for the source. */
  chosen?: boolean;
  /** Of this creature type, once it was chosen. */
  ofType?: string;
}

export type ScriptCounter = 'plusOne' | 'minusOne' | 'charge' | 'stun' | 'loyalty' | 'shield';

export type AmountKind =
  | 'COUNT'
  | 'YOUR_TURNS'
  | 'LIBRARY'
  | 'EXPERIENCE'
  | 'HAND'
  | 'GRAVEYARD'
  | 'SOURCE_POWER'
  | 'X'
  /** "That much": what the event was worth (damage dealt, life gained, cards drawn...). */
  | 'EVENT'
  | 'POWER'
  | 'TOUGHNESS'
  | 'MANA_VALUE'
  | 'SACRIFICED_POWER'
  | 'SACRIFICED_TOUGHNESS'
  | 'SACRIFICED_MV'
  | 'GREATEST_POWER'
  | 'GREATEST_TOUGHNESS'
  | 'TOTAL_POWER'
  | 'GREATEST_MV'
  | 'LIFE'
  | 'COUNTERS'
  | 'OPPONENTS'
  | 'DEVOTION'
  | 'DOMAIN'
  /** What was paid for this permanent: different colors, and mana in all. */
  | 'COLORS_SPENT'
  /** What this permanent ate as it entered (Devour). */
  | 'DEVOURED'
  | 'MANA_SPENT'
  /** Mana spent on the spell the trigger is about. */
  | 'SPELL_MANA'
  /** The X chosen for the spell the trigger is about. */
  | 'SPELL_X'
  /** Opponents with no cards in hand; opponents who lost life this turn. */
  | 'EMPTY_HANDS'
  | 'HURT_OPPONENTS'
  /** Other attacking creatures that share a creature type with `ref`. */
  | 'ATTACKING_KIN'
  | 'TOTAL_TOUGHNESS'
  | 'SPELLS_CAST'
  /** Spells cast by anybody this turn (Storm). */
  | 'TABLE_SPELLS'
  /** How many times the replicate cost of the spell being cast was paid. */
  | 'REPLICATED'
  | 'CARDS_DRAWN'
  | 'CREATURES_DIED'
  | 'LIFE_GAINED'
  | 'LIFE_LOST'
  | 'SPEED'
  /** Worked out for each creature: how many times it attacked this turn. */
  | 'ATTACKS_MADE'
  | 'OPPONENT_HAND'
  | 'OPPONENT_POISON'
  | 'OPPONENT_LIFE'
  | 'MIN_PLAYER_LIFE'
  | 'DIFFERENT_POWERS'
  | 'GRAVEYARD_TYPES'
  | 'COLORS'
  /** Mana value of the card this effect revealed. */
  | 'CARD_MV'
  | 'COUNTERED_MV'
  /** Creatures you attacked with this turn. */
  | 'ATTACKED_WITH'
  /** Unlocked doors among Rooms you control, and how many different names they have. */
  | 'DOORS'
  | 'DOOR_NAMES'
  /** The card this same effect just returned, exiled or made someone discard. */
  | 'MOVED_POWER'
  | 'MOVED_TOUGHNESS'
  | 'MOVED_MV'
  | 'BEARER_POWER'
  /** Different names among the permanents of `filter`. */
  | 'DIFFERENT_NAMES'
  | 'START_LIFE'
  /** Spells of `cards` you cast this turn. */
  | 'CAST_MATCHING'
  /** Counters of any kind on `ref`. */
  | 'ALL_COUNTERS'
  /** Creatures in your party (CR 700.8). */
  | 'PARTY'
  | 'ALL_HANDS'
  /** Hand and graveyard of the opponent who has the most cards there. */
  | 'FULLEST_HAND'
  | 'FULLEST_YARD'
  /** Times you cast your commander from the command zone. */
  | 'COMMANDER_CASTS'
  /** Auras and Equipment (`filter`) attached to `ref`. */
  | 'ATTACHMENTS'
  /** Cards with the name of the source, in your graveyard or in all of them. */
  | 'NAMESAKES'
  /** Different and greatest mana values among cards in your graveyard. */
  | 'YARD_MVS'
  | 'YARD_GREATEST_MV'
  /** Different colors of the spell the trigger is about. */
  | 'SPELL_COLORS'
  /** The most creatures you control that share a creature type. */
  | 'LARGEST_KIN'
  /** For a bonus: the other creatures on the table that share a type with whoever gets it. */
  | 'KIN'
  /** Creatures blocking `ref`. */
  | 'BLOCKERS'
  /** What an earlier part of the same effect did ("for each creature destroyed this way"). */
  | 'DONE'
  /** Permanents of `filter` this effect destroyed, exiled or sacrificed, and their power together. */
  | 'GONE'
  | 'GONE_POWER'
  /** Combat damage of all the creatures the trigger was about. */
  | 'EVENT_DAMAGE'
  /** Card types among the cards this effect just had discarded. */
  | 'MOVED_TYPES'
  | 'EXILED_NONLAND'
  | 'MILLED_MV'
  /** Mana in your pool. */
  | 'UNSPENT_MANA'
  | 'EMPTIEST_HAND';

export type ScriptAmount =
  | number
  | {
      of: AmountKind;
      times: number;
      plus?: number;
      /** BLOCKERS "beyond the first". */
      beyond?: number;
      half?: 'UP' | 'DOWN';
      /** Added to it: "the number of Elves you control plus the number of Elf cards in your graveyard". */
      also?: ScriptAmount;
      filter?: PermFilter;
      cards?: CardFilter;
      ref?: ScriptRef;
      counter?: ScriptCounter;
      colors?: Color[];
      /** GRAVEYARD of every player. */
      all?: boolean;
      /** GRAVEYARD of the opponents. */
      theirs?: boolean;
      /** GRAVEYARD of the player this part of the effect is about. */
      that?: boolean;
      /** GRAVEYARD of a player named before ("that player's graveyard"). */
      whose?: ScriptPlayers;
    };

export type ScriptRef =
  | { ref: 'SELF' }
  /** Chosen targets, by their place in `AbilityScript.targets`; none = the first one. */
  | { ref: 'TARGET'; slots?: number[] }
  | { ref: 'EACH'; filter: PermFilter; of?: ScriptPlayers; upTo?: ScriptAmount }
  /** The other permanent the trigger was about. */
  | { ref: 'EVENT' }
  /** The creature on the other side: blocked, blocking or dealt combat damage. */
  | { ref: 'OTHER' }
  /** What this Aura or Equipment is attached to. */
  | { ref: 'ATTACHED' }
  /** What an earlier part of the effect put onto the battlefield. */
  | { ref: 'CREATED' }
  /** Everything a "one or more" trigger was about. */
  | { ref: 'EVENTS' };

export type ScriptPlayers =
  | 'YOU'
  | 'EACH_OPPONENT'
  | 'EACH_OTHER_OPPONENT'
  | 'EACH_PLAYER'
  /** The player the trigger was about: attacked, damaged, whose turn it is, who cast the spell. */
  | 'EVENT'
  /** Whoever cast the spell this effect just countered. */
  | 'COUNTERED'
  /** The player chosen as this permanent entered. */
  | 'CHOSEN'
  /** Whose turn it is: whoever is attacking. */
  | 'ACTIVE'
  /** Whoever a gift was promised to. */
  | 'GIFTED'
  | { slot: number }
  | { controllerOf: ScriptRef };

export interface ScriptToken {
  power: number;
  toughness: number;
  /** Takes the place of the printed numbers ("X/X"). */
  size?: ScriptAmount;
  subtype: string;
  keywords: string[];
  colors?: Color[];
  artifact?: boolean;
  enchantment?: boolean;
  noncreature?: boolean;
  /** Abilities of its own, in quotes on the card. */
  text?: string;
}

export type ScriptZone = 'LIBRARY' | 'GRAVEYARD' | 'HAND' | 'ANY_GRAVEYARD' | 'OPPONENT_GRAVEYARD';
export type ScriptDestination =
  | 'HAND'
  | 'BATTLEFIELD'
  | 'BATTLEFIELD_TAPPED'
  | 'EXILE'
  | 'LIBRARY_BOTTOM'
  | 'LIBRARY_TOP'
  | 'LIBRARY_SHUFFLE'
  | 'GRAVEYARD'
  /** Exiled, and its new holder may play it: this turn, or until the end of their next one. */
  | 'PLAY_TURN'
  | 'PLAY_NEXT_TURN'
  /** Playable from the graveyard this turn; it stays there when it isn't played. */
  | 'PLAY_YARD';

export type RevealTo = 'HAND' | 'BATTLEFIELD' | 'BATTLEFIELD_TAPPED' | 'GRAVEYARD' | 'BOTTOM' | 'TOP';

/** What a copy keeps or gains besides the copied values ("except it has flying"). */
export interface CopyChanges {
  keywords?: string[];
  nonlegendary?: boolean;
  /** Types and subtypes in addition to its other types. */
  types?: string[];
  /** Counters it enters with, only when the copied card has this type. */
  counters?: Array<{ counter: 'plusOne' | 'loyalty' | 'shield'; if?: string; /** As many as the X that was paid. */ x?: boolean }>;
  /** Colors it has instead of its own, and its size: only for tokens. */
  colors?: Color[];
  size?: [number, number];
  /** "And it has this ability." */
  keeps?: boolean;
  /** "Except its name is ~": the legend rule goes by its own name. */
  ownName?: boolean;
  /** Enters tapped when it copies something. */
  tapped?: boolean;
  until?: 'TURN';
}

export type AbilitySort = 'ACTIVATED' | 'TRIGGERED';

export type ScriptOp =
  | { op: 'TOKEN'; amount: ScriptAmount; token: ScriptToken; tapped?: boolean; attacking?: boolean; who?: ScriptPlayers }
  | { op: 'ARTIFACT_TOKEN'; amount: ScriptAmount; kind: string; tapped?: boolean; who?: ScriptPlayers }
  | { op: 'COPY_TOKEN'; amount: ScriptAmount; on: ScriptRef; keywords: string[]; tapped?: boolean; attacking?: boolean; nonlegendary?: boolean; /** "Except it's 1/1". */ size?: [number, number]; colors?: Color[] }
  /** `who` becomes a copy of a permanent, or of a card in your graveyard. */
  | { op: 'BECOME_COPY'; who: ScriptRef; of: ScriptRef | { yard: CardFilter } | { seen: CardFilter }; as: CopyChanges }
  /** "You may have ~ enter as a copy of ...": see `entersAsCopy` in cardScripts.ts. */
  | { op: 'ENTER_COPY'; filter: PermFilter; as: CopyChanges }
  /** Devour, before the permanent counts as entered. `eaten`: what was chosen so far. */
  | { op: 'DEVOUR'; filter: PermFilter; times: number | 'EACH'; eaten: string[] }
  /** Its controller decides whether this blocked creature hits what it attacked instead of the blockers. */
  | { op: 'AS_UNBLOCKED' }
  | { op: 'COUNTERS'; amount: ScriptAmount; counter: ScriptCounter; on: ScriptRef }
  | { op: 'REMOVE_COUNTERS'; amount: ScriptAmount | 'ALL'; counter: ScriptCounter; on: ScriptRef }
  | { op: 'DOUBLE_COUNTERS'; /** Of every kind. */ all?: boolean; on: ScriptRef }
  | { op: 'KEYWORD_COUNTER'; keyword: string; on: ScriptRef }
  | { op: 'PUMP'; power: ScriptAmount; toughness: ScriptAmount; keywords: string[]; on: ScriptRef; forever?: boolean }
  | { op: 'SWITCH_PT'; on: ScriptRef }
  | { op: 'DOUBLE_POWER'; on: ScriptRef; toughness?: boolean }
  | { op: 'SET_BASE'; power: ScriptAmount; toughness: ScriptAmount; on: ScriptRef; keywords: string[] }
  | { op: 'LOSE_KEYWORDS'; keywords: string[] | 'ALL'; on: ScriptRef; /** While the source stays; absent: until end of turn. */ until?: 'SOURCE' }
  | { op: 'RESTRICT'; what: string; on: ScriptRef }
  | { op: 'DRAW' | 'DISCARD' | 'MILL' | 'GAIN_LIFE' | 'LOSE_LIFE'; amount: ScriptAmount; who: ScriptPlayers; random?: boolean }
  | { op: 'DISCARD_HAND'; who: ScriptPlayers }
  | { op: 'SET_LIFE'; amount: ScriptAmount; who: ScriptPlayers }
  | { op: 'POISON' | 'ENERGY'; amount: ScriptAmount; who: ScriptPlayers }
  /** Look at a hand and take a card from it. */
  | { op: 'TAKE_FROM_HAND'; who: ScriptPlayers; filter: CardFilter; to: 'GRAVEYARD' | 'EXILE' | 'NOWHERE'; optional?: boolean }
  | { op: 'DAMAGE'; amount: ScriptAmount; to: ScriptPlayers | ScriptRef | 'ANY'; slots?: number[]; by?: ScriptRef; exileIfDies?: boolean; /** "The damage can't be prevented." */ sure?: boolean }
  | { op: 'DESTROY' | 'EXILE' | 'BOUNCE' | 'TAP' | 'UNTAP' | 'SACRIFICE' | 'REGENERATE' | 'GOAD' | 'PHASE_OUT' | 'REMOVE_FROM_COMBAT'; on: ScriptRef; noRegen?: boolean }
  | { op: 'TUCK'; to: 'TOP' | 'BOTTOM' | 'SHUFFLE' | 'SECOND' | 'SEVENTH'; on: ScriptRef; /** Its owner may put it on the bottom instead. */ orBottom?: boolean }
  | { op: 'BLINK'; on: ScriptRef; later?: boolean; tapped?: boolean; yours?: boolean }
  | { op: 'EXILE_UNTIL_LEAVES'; on: ScriptRef }
  | { op: 'LEAVE_AT_END'; to: 'SACRIFICE' | 'EXILE' | 'HAND'; on: ScriptRef }
  | { op: 'GAIN_CONTROL'; who?: ScriptPlayers; on: ScriptRef; until: 'TURN' | 'FOREVER' | 'SOURCE' }
  | { op: 'FIGHT'; on: ScriptRef; by?: ScriptRef; biteOnly?: boolean }
  | { op: 'ATTACH'; on: ScriptRef; what?: ScriptRef }
  /** Gives up permanents of their choice: sacrificed, or returned to hand. */
  /** Keeps what each slot asks for among their permanents and sacrifices the rest. */
  | { op: 'KEEP_ONLY'; who: ScriptPlayers; pool: PermFilter; keep: Array<{ filter: PermFilter; amount: number }>; /** You choose what everybody keeps. */ yours?: boolean }
  /** What follows is done by each of these players, as themselves. */
  | { op: 'EACH_SEAT'; who: ScriptPlayers; ops: ScriptOp[] }
  | { op: 'STRIP_COUNTERS'; on: ScriptRef }
  /** Taps any number of these; `then` counts them as X. */
  | { op: 'TAP_ANY'; filter: PermFilter; then: ScriptOp[]; done?: number }
  /** Damage to the player or planeswalker the source is attacking. */
  | { op: 'HIT_ATTACKED'; amount: ScriptAmount }
  /** An attacking creature goes for another target of the same player. */
  | { op: 'REAIM'; on: ScriptRef }
  | { op: 'INCUBATE'; amount: ScriptAmount }
  /** Loyalty counters on a Jace token, made first when there is none. */
  | { op: 'EMPOWER'; amount: number }
  /** Exiles from your graveyard cards the trigger was about, or one like these; the source remembers it, or it may be played this turn. */
  | { op: 'EXILE_WITH'; cards?: CardFilter; play?: boolean }
  /** One card the source exiled: cast for free, or put into its owner's graveyard. */
  | { op: 'USE_EXILED'; cast?: boolean; land?: ScriptOp[]; other?: ScriptOp[] }
  /** Each player votes; `then` of each ballot counts its votes as X. */
  | { op: 'VOTE'; ballots: Array<{ label: string; then: ScriptOp[] }>; left?: SeatId[]; tally?: number[] }
  /** Fact or Fiction: an opponent makes two piles, you take one. */
  | { op: 'PILES'; amount: number; first?: number[]; at?: number }
  /** Any number of the top cards, with this much mana value together, go to the battlefield. */
  | { op: 'TAKE_TOTAL'; among: number; total: number; filter: CardFilter; took?: number[] }
  /** One of the top cards stays there and the others go to the bottom. */
  | { op: 'KEEP_TOP'; amount: ScriptAmount }
  /** Sacrifices one of what the trigger was about and digs for a creature card that shares a type with it. */
  | { op: 'DIG_KIN' }
  /** Duplicant: the size and the creature types of the card just exiled. */
  | { op: 'TAKE_SHAPE' }
  /** Each opponent takes one of what was just created, goaded for good. */
  | { op: 'HAND_OUT'; at?: number }
  /** One of the cards each player just milled may be cast for free. */
  | { op: 'CAST_MILLED'; left?: SeatId[] }
  /** You choose up to so many cards of a graveyard to be shuffled away. */
  | { op: 'SHUFFLE_YARD'; who: ScriptPlayers; amount: number; took?: string[] }
  /** Hofri: what died is exiled and a token copies it; the token gives the card back. */
  | { op: 'MAKE_GHOST' }
  | { op: 'GHOST_BACK' }
  /** Unbound Flourishing, for the spell just cast. */
  | { op: 'DOUBLE_X' }
  /** Channel: life for colorless mana, as much as you like. */
  | { op: 'CHANNEL' }
  | { op: 'EDICT'; who: ScriptPlayers; filter: PermFilter; amount: ScriptAmount; to?: 'HAND'; /** May stop before that many. */ upTo?: boolean; /** Half of what each player has, rounded up. */ half?: boolean }
  | { op: 'SCRY' | 'SURVEIL'; amount: ScriptAmount; who?: ScriptPlayers }
  /** Takes one of the top cards of your library and puts it somewhere. */
  | { op: 'PICK_TOP'; among: number; to: 'HAND' | 'BOTTOM' }
  /** Mills cards that may be played from the graveyard this turn. */
  | { op: 'MILL_PLAY'; amount: ScriptAmount }
  /** "Reveal cards from the top of your library until you reveal ...". */
  | { op: 'DIG_UNTIL'; /** Whose library; what is found is still yours. */ of?: ScriptPlayers; filter: CardFilter; count: ScriptAmount; /** No more than one for each player. */ perPlayer?: boolean; to: 'HAND' | 'BATTLEFIELD'; tapped?: boolean; attacking?: boolean; rest: 'BOTTOM' | 'GRAVEYARD' | 'SHUFFLE' }
  /** The cards the trigger was about go from the graveyard to the battlefield. */
  | { op: 'YARD_TO_FIELD'; tapped?: boolean; one?: boolean }
  /** What just died goes back to the battlefield. */
  | { op: 'RETURN_DEAD'; yours: boolean; tapped?: boolean; counters?: number }
  | { op: 'MILL_UNTIL'; who: ScriptPlayers; filter: CardFilter }
  /** Everyone's creatures change places with the creature cards of their graveyards. */
  | { op: 'SWAP_WITH_YARDS'; other?: boolean }
  | { op: 'CHOOSE_KEYWORD'; keywords: string[]; on: ScriptRef }
  | { op: 'ROLL'; sides: number }
  /** Exiles from the top of these libraries (one card, or up to the first nonland) and may cast what is there. */
  | { op: 'CAST_FROM_TOPS'; who: ScriptPlayers; until?: 'NONLAND'; pay?: 'ENERGY' }
  /** Imprint: exiles a card from your hand that the source remembers; and gives it back. */
  | { op: 'IMPRINT'; filter: CardFilter }
  | { op: 'TAKE_IMPRINTED' }
  /** You have protection from everything, or your life total can't change. */
  | { op: 'UNTOUCHABLE'; who?: ScriptPlayers; protection?: boolean; life?: boolean; hexproof?: boolean; until: 'TURN' | 'NEXT_TURN' }
  /** `then` reads this number as X. */
  | { op: 'SET_X'; amount: ScriptAmount; then: ScriptOp[] }
  /** Casts from the graveyard the card just discarded (Madness), or from the hand the one just drawn (Miracle). */
  | { op: 'CAST_DISCARDED'; drawn?: boolean }
  | { op: 'SWAP_HAND_YARD' }
  /** Exiles a card from a graveyard and makes a token that copies it. */
  | { op: 'COPY_CARD'; filter: CardFilter; anyYard?: boolean; optional?: boolean; keywords: string[]; nonlegendary?: boolean; size?: [number, number]; colors?: Color[]; tapped?: boolean; attacking?: boolean }
  /** What just entered attacks with the others. */
  | { op: 'JOIN_ATTACK'; on: ScriptRef }
  | { op: 'COMMANDER_TO_HAND'; /** From the graveyard too. */ yard?: boolean }
  /** One counter at a time, from the source onto other creatures, until its controller stops. */
  | { op: 'SPREAD_COUNTERS' }
  /** Puts cards onto the battlefield face down; `dread` looks at two cards and manifests one. */
  | { op: 'MANIFEST'; amount: ScriptAmount; who: ScriptPlayers; /** Whose library. */ of?: ScriptPlayers; hand?: boolean; dread?: boolean; cloak?: boolean }
  | { op: 'TURN_UP' | 'TURN_DOWN'; on: ScriptRef }
  /** The card in exile may be cast for nothing on a later turn (Plot). */
  | { op: 'PLOTTED'; since: string }
  /** Every creature tapped to help pay for this spell connives. */
  | { op: 'CONVOKERS_CONNIVE' }
  | { op: 'EXPERIENCE' }
  /** A card of your graveyard goes to the battlefield when its mana value is at most this, to the hand otherwise. */
  | { op: 'YARD_BY_VALUE'; filter: CardFilter; max: ScriptAmount }
  | { op: 'GRANT_FLASHBACK' }
  | { op: 'CHOOSE_LAND_TYPE' | 'CHOOSE_NAME' }
  /** As it enters; `not`: "a color other than blue". */
  | { op: 'CHOOSE_COLOR'; not?: Color }
  /** "As ~ enters, choose artifact, creature, enchantment, instant, or sorcery." */
  | { op: 'CHOOSE_KIND'; kinds: string[] }
  /** "Any number of target creature cards that each have a different mana value X or less": one for each value, from the top. */
  | { op: 'RAISE_BY_VALUE'; filter: CardFilter; value: ScriptAmount }
  /** "You may pay any amount of {E}": `then` counts what was paid as X. */
  | { op: 'SWAP_CONTROL'; a: ScriptRef; b: ScriptRef }
  /** Loses all abilities and becomes this creature for good (Oko). */
  | { op: 'RESHAPE'; on: ScriptRef; power: number; toughness: number; subtype: string }
  | { op: 'PAY_ENERGY'; then: ScriptOp[] }
  | { op: 'IMPULSE'; amount: ScriptAmount; until?: 'NEXT_TURN'; /** Only cards like this can be cast; the others stay exiled. */ filter?: CardFilter; /** From these players' libraries; lands can't be played. */ from?: ScriptPlayers }
  | { op: 'LOOK'; amount: ScriptAmount; rest: 'BOTTOM' | 'GRAVEYARD'; take?: number; filter?: CardFilter; to?: 'HAND' | 'BATTLEFIELD' | 'BATTLEFIELD_TAPPED'; all?: boolean; /** One card for each card type. */ perType?: boolean; /** Only when nothing was taken. */ else?: ScriptOp[] }
  | {
      op: 'MOVE_CARD';
      from: ScriptZone;
      to: ScriptDestination;
      filter: CardFilter;
      amount: ScriptAmount;
      optional?: boolean;
      /** "Search your library and/or graveyard". */
      orGraveyard?: boolean;
      /** Everything that fits, without choosing. */
      all?: boolean;
      /** Not the creature sacrificed earlier in this effect. */
      skipPaid?: boolean;
      /** The one on top of the graveyard, without choosing. */
      top?: boolean;
      random?: boolean;
      /** Shares a basic land type with what this effect already put into play. */
      like?: boolean;
      /** No permanent of yours that fits the filter has its name. */
      newName?: boolean;
      who?: ScriptPlayers;
      keywords?: string[];
    }
  | { op: 'RETURN_SELF'; to: 'HAND' | 'BATTLEFIELD' | 'BATTLEFIELD_TAPPED' | 'ENCHANTMENT'; counters?: number; counter?: ScriptCounter }
  | { op: 'EXILE_GRAVEYARD'; who: ScriptPlayers }
  | { op: 'EXILE_TOP'; amount: ScriptAmount; who: ScriptPlayers }
  | { op: 'SHUFFLE'; who: ScriptPlayers }
  | { op: 'WHEEL'; who: ScriptPlayers; into: 'LIBRARY' | 'GRAVEYARD'; draw: ScriptAmount }
  | { op: 'ANIMATE'; power?: ScriptAmount; toughness?: ScriptAmount; keywords: string[]; on?: ScriptRef; forever?: boolean; /** For as long as you control the source, with these types too. */ hold?: { types: string[] } }
  | { op: 'ADD_TYPE'; types: string[]; on: ScriptRef }
  /** "When it dies or is exiled, return it to the battlefield tapped under your control." */
  | { op: 'COMES_BACK'; on: ScriptRef }
  /** "The Ring tempts you" (CR 701.54). */
  | { op: 'TEMPT' }
  | { op: 'ADAPT' | 'MONSTROSITY' | 'BOLSTER' | 'AMASS' | 'DISCOVER' | 'CASCADE'; amount: ScriptAmount; orcs?: boolean }
  | { op: 'EXTRA_TURN'; who?: ScriptPlayers; loseAtEnd?: boolean }
  | { op: 'PROLIFERATE'; doubled?: boolean; times?: ScriptAmount }
  /** Their whole graveyard goes under their library, in a random order. */
  | { op: 'YARD_TO_BOTTOM'; who: ScriptPlayers }
  | { op: 'POPULATE' | 'EXTRA_COMBAT' | 'FOG' | 'WIN' | 'EXTRA_LAND' }
  | { op: 'EXPLORE' | 'CONNIVE'; on: ScriptRef; amount?: ScriptAmount; /** This one, whatever `on` says. */ permId?: string }
  | { op: 'NO_GAIN'; who: ScriptPlayers }
  /** Damage prevention that starts now: see prevention.ts. */
  | { op: 'PREVENTION'; shields: Shield[]; until: 'TURN' | 'NEXT_TURN' }
  /** The spell printed on it can be cast as a copy, once (or no longer can). */
  | { op: 'PREPARE'; on: ScriptRef; off?: boolean }
  | { op: 'ADD_MANA'; mana: string; amount: ScriptAmount; choose?: number; perColor?: 'DEVOTION' | 'EACH'; /** Any combination of these two. */ pair?: Color[]; /** "Spend this mana only to ..." */ only?: string }
  /** "Each opponent attacking that player does the same". */
  | { op: 'ATTACKER_TOO'; then: ScriptOp[] }
  /** Hideaway N (CR 702.75): one of the top cards goes face down to exile under this permanent. */
  | { op: 'HIDEAWAY'; amount: number }
  /** "You may play the exiled card without paying its mana cost." */
  | { op: 'PLAY_HIDDEN'; cast?: boolean; then?: ScriptOp[] }
  /** "Put the exiled card into its owner's hand." */
  | { op: 'HIDDEN_TO_HAND' }
  /** "If ~ was cast from your hand and you've cast another spell named ~ this game" is a condition; this keeps the count. */
  | { op: 'MOVE_COUNTERS'; from: ScriptRef; to: ScriptRef }
  /** The creatures left on the table can't attack who cast this. */
  | { op: 'VOW' }
  /** "For each player, choose a creature or planeswalker card in that player's graveyard. Put those cards onto the battlefield under your control." */
  | { op: 'RAISE_EACH'; filter: CardFilter; left?: SeatId[] }
  /** "Tempting offer": each opponent may do the same, and you do it again for each one who does. */
  | { op: 'OFFER'; ops: ScriptOp[]; left?: SeatId[] }
  /** Runs the rest as another player. */
  | { op: 'AS_SEAT'; seatId: SeatId }
  /** "Reveal the top card ... you may cast it without paying its mana cost. If you don't, put it on the bottom." */
  | { op: 'CAST_KIN_TOP' }
  /** "Put a card from among those cards into your hand": the ones this effect just milled. */
  | { op: 'TAKE_MILLED'; filter: CardFilter }
  /** "Until end of turn, whenever a player taps an Island for mana, that player adds an additional {U}." */
  | { op: 'MANA_BONUS'; line: string }
  /** Reconfigure: what it is comes off the creature it was on. */
  | { op: 'UNATTACH' }
  /** "Choose a creature you control": no target; what follows talks about it. */
  | { op: 'PICK_ONE'; filter: PermFilter }
  /** "Tap or untap target permanent." */
  | { op: 'TAP_OR_UNTAP'; on: ScriptRef }
  /** Moraug: `EXTRA_COMBAT` after this phase, with creatures untapping as it begins. */
  | { op: 'LAND_COMBAT' }
  /** Animate Dead: goes on the creature it just raised, or to the graveyard. */
  | { op: 'BIND_RAISED' }
  /** Conduit of Worlds: one card of the graveyard may be cast, if it is the only spell of the turn. */
  | { op: 'LEND_CARD'; filter: CardFilter }
  /** Braids: every opponent gives up something of the same type as what was just sacrificed, or pays for it. */
  | { op: 'MATCH_SACRIFICE' }
  /** Gemstone Caverns: begins on the table for a card of the hand. */
  | { op: 'CAVERNS'; handId: string }
  /** Copies of the source attacking every other opponent. */
  | { op: 'MYRIAD' }
  /** What has to be given up for this to enter at all. */
  | { op: 'ENTRY_TOLL'; cost: AbilityCost; optional?: boolean }
  /** Blight (a -1/-1 counter on a creature they control). */
  | { op: 'BLIGHT'; who: ScriptPlayers; amount: ScriptAmount }
  | { op: 'LOSE_GAME'; who: ScriptPlayers }
  /** Waits for a step that comes later. */
  | { op: 'DELAY'; at: 'UPKEEP' | 'YOUR_UPKEEP' | 'YOUR_MAIN' | 'YOUR_END_STEP' | 'END_STEP' | 'END_COMBAT'; then: ScriptOp[] }
  | { op: 'FLIP'; win: ScriptOp[]; lose: ScriptOp[]; clash?: boolean }
  | { op: 'MONARCH'; who: ScriptPlayers }
  | { op: 'DIES_TO_EXILE'; on: ScriptRef; /** A finality counter: for as long as it is there. */ always?: boolean }
  /** Shows the top card: `yes` when it fits, `no` when it doesn't. */
  | { op: 'REVEAL_TOP'; filter?: CardFilter; yes: RevealTo; /** What didn't fit may stay on top instead. */ noMay?: boolean; no: RevealTo; optional?: boolean; who?: ScriptPlayers }
  /** The top cards go back in any order. */
  | { op: 'ORDER_TOP'; amount: ScriptAmount }
  /** "Divided as you choose among": each chosen target gets at least one. */
  | { op: 'SPLIT'; what: 'DAMAGE' | 'COUNTERS'; amount: ScriptAmount; slots: number[] }
  /** "Change the target of target spell or ability with a single target." */
  | { op: 'RETARGET'; abilities: boolean }
  /** Until end of turn: opponents can't cast, or your spells have flash. */
  | { op: 'SILENCE'; filter?: 'NONCREATURE' }
  | { op: 'FLASH_TURN'; /** Until your next turn, for these cards. */ filter?: CardFilter }
  /** "The next [filter] spell you cast this turn can't be countered." */
  | { op: 'NEXT_SPELL_SAFE'; filter?: CardFilter }
  /** The card keeps what the emblem says: see `emblems` in cardScripts.ts. */
  | { op: 'EMBLEM'; text: string }
  /** "Until your next turn, whenever ...": an ability nobody has, for a while. `once`: "when you next ...". */
  | { op: 'FOR_NOW'; text: string; until: 'TURN' | 'NEXT_TURN'; once?: boolean }
  | { op: 'PROTECT'; on: ScriptRef }
  | { op: 'PEEK'; who: ScriptPlayers }
  | { op: 'LEVEL'; level: number }
  /** "Choose a creature type. ...": `then` is about that type. */
  | { op: 'CHOOSE_TYPE'; then: ScriptOp[] }
  | { op: 'FREE_CAST'; filter: CardFilter; /** Any graveyard, not only yours. */ anyYard?: boolean; /** It isn't exiled afterwards. */ stays?: boolean; /** From the graveyard; the card is exiled afterwards. */ yard?: boolean; /** Only the card this effect has just put in the hand. */ moved?: boolean }
  /** Casts this card from exile (Rebound). */
  | { op: 'CAST_EXILED' }
  /** Exiles it and returns it with the other face up. */
  | { op: 'RETURN_TRANSFORMED'; on: ScriptRef; yours: boolean }
  | { op: 'FLIP_FACE'; on: ScriptRef }
  | { op: 'COUNTER_SPELL'; filter: string; pay?: ScriptAmount; exile?: boolean; abilities?: boolean | 'ONLY'; /** Only abilities of this sort. */ sort?: AbilitySort; to?: 'HAND' | 'LIBRARY_TOP' | 'LIBRARY_SECOND'; /** It isn't countered, only moved. */ bounce?: boolean }
  | { op: 'COPY_SPELL'; what: 'SELF' | 'EVENT' | 'STACK'; amount: ScriptAmount; /** STACK: only a spell of an opponent. */ theirs?: boolean }
  /** The spell just copied goes back to its owner's hand. */
  | { op: 'RETURN_COPIED' }
  | { op: 'IF'; cond: ScriptCondition; then: ScriptOp[]; else: ScriptOp[] }
  /** "You may [pay cost]. If you do, ...": `else` runs when the player declines or can't pay. */
  | { op: 'MAY'; cost?: AbilityCost; /** The whole cost, this many times ("{1} for each age counter on it"). */ costTimes?: ScriptAmount; then: ScriptOp[]; else: ScriptOp[]; who?: ScriptPlayers; text: string }
  | { op: 'CHOOSE'; modes: Array<{ label: string; script: AbilityScript }> };

export type ScriptCondition =
  | { is: 'COMPARE'; amount: ScriptAmount; min?: ScriptAmount; max?: ScriptAmount }
  /** What the top card of your library is, seen as the effect runs. */
  | { is: 'TOP_CARD'; filter: CardFilter }
  | { is: 'COMMANDER' | 'MAIN_PHASE' | 'ATTACKED_THIS_TURN' | 'YOUR_TURN' | 'KICKED' | 'RAID' | 'MORBID' | 'REVOLT' | 'WAS_CAST' | 'FIRST_COMBAT' | 'ATTACHED' | 'EVENT_TURN' | 'HANDS_EMPTY' | 'HIDES' | 'CAST_BEFORE' | 'HAD_COUNTERS' | 'HAS_COUNTERS' | 'NEW_NAME' | 'MONARCH' | 'SOURCE_TAPPED' | 'SOURCE_ATTACKING' | 'SOURCE_HERE' | 'BEFORE_COMBAT' | 'IN_COMBAT' | 'NO_SPELLS_LAST_TURN' | 'TWO_SPELLS_LAST_TURN'; not?: boolean }
  /** Cast from a graveyard; and "it isn't that player's turn". */
  | { is: 'FROM_YARD' | 'THEIR_TURN' | 'PREPARED'; not?: boolean }
  /** The player attacked has the most life; an opponent was dealt damage this turn. */
  | { is: 'MOST_LIFE' | 'BLOODTHIRST' }
  /** "This is the second time this ability has resolved this turn". */
  | { is: 'RESOLVED'; times: number }
  /** The city's blessing (Ascend). */
  | { is: 'BLESSED'; not?: boolean }
  /** Something you did this turn that nothing else remembers. */
  | { is: 'DID_THIS_TURN'; what: 'CRIME' | 'DESCENDED' | 'YARD_LEFT' }
  | { is: 'DAYTIME'; when: 'DAY' | 'NIGHT' | 'NEITHER' }
  /** The creature the trigger is about has more power than every other one. */
  | { is: 'STRONGEST' | 'FORETOLD' }
  /** Attackers are declared and nobody blocked yet. */
  | { is: 'DECLARING' }
  | { is: 'PRIME'; amount: ScriptAmount }
  /** "Choose Mardu or Jeskai": what was chosen as the source entered. */
  | { is: 'CHOSE'; kind: string }
  /** The controller of what this is attached to is the monarch. */
  | { is: 'HOST_MONARCH' }
  | { is: 'MONSTROUS'; not?: boolean }
  /** The spell resolving was cast from a hand. */
  | { is: 'FROM_HAND'; not?: boolean }
  /** A card like this was exiled by an earlier part of this effect. */
  | { is: 'EXILED_CARD'; filter: CardFilter }
  | { is: 'OPPONENT_HURT'; min: number }
  | { is: 'ATTACKING_YOU'; min: number }
  /** "That player has more cards in hand than each other player." */
  | { is: 'EVENT_MOST'; what: 'HAND' | 'LANDS' | 'LIFE' }
  | { is: 'LIBRARY_AT_MOST'; max: number }
  /** The spell the trigger is about. */
  | { is: 'EVENT_CARD'; filter: CardFilter }
  /** The card the effect just put into your hand. */
  | { is: 'MOVED_CARD'; filter: CardFilter }
  /** The card discarded to cast this spell. */
  | { is: 'DISCARDED_CARD'; filter: CardFilter; not?: boolean }
  | { is: 'NONE_IN_HAND'; filter: CardFilter }
  | { is: 'MATCHES'; ref: ScriptRef; filter: PermFilter; not?: boolean }
  | { is: 'ALL' | 'ANY'; of: ScriptCondition[] }
  | { is: 'NOT'; of: ScriptCondition };

export interface ScriptTarget {
  /** Permanent that may be chosen; absent when only players can. */
  filter?: PermFilter;
  players?: 'ANY' | 'OPPONENT';
  optional?: boolean;
  /** "Up to X target ...": there is such a target only when X is more than this. */
  above?: number;
  /** "For each opponent, ... that player controls": only this opponent, counted in turn order. */
  rival?: number;
  /** Helps or harms whoever is chosen: how rivals pick by themselves. */
  mood?: 'GOOD' | 'BAD';
}

export interface AbilityScript {
  ops: ScriptOp[];
  targets: ScriptTarget[];
  /** The first of `targets`, the one chosen when the spell or ability is announced. */
  target?: ScriptTarget;
}

export interface AbilityCost {
  mana: string;
  tap: boolean;
  untap?: boolean;
  sacrificeSelf: boolean;
  exileSelf: boolean;
  bounceSelf?: boolean;
  life: number;
  energy?: number;
  /** "Pay life equal to the number of colors in your commanders' color identity." */
  lifePerColor?: boolean;
  sacrifice?: { filter: PermFilter; count: number };
  bounce?: { filter: PermFilter; count: number };
  discard: number;
  discardFilter?: CardFilter;
  discardHand?: boolean;
  removeCounters?: { counter: ScriptCounter; count: number };
  addCounters?: { counter: ScriptCounter; count: number };
  tapOthers?: { filter: PermFilter; count: number };
  exileFromGraveyard?: { filter: CardFilter; count: number; /** The effect counts this of the card: the greatest one pays. */ best?: 'power' | 'toughness' | 'cmc' };
  exileFromHand?: { filter: CardFilter; count: number };
  /** "Blight N": -1/-1 counters on a creature of yours. */
  blight?: number;
  /** Teamwork: any number of untapped creatures with at least this much power together. */
  tapPower?: number;
  mill?: number;
  /** "Reveal a Dragon card from your hand", "behold a Dragon": nothing is lost, but one must be there. */
  show?: { hand: CardFilter; board?: PermFilter };
  /** "Pay X life" on a spell without {X} in its mana cost. */
  lifeX?: boolean;
}

export interface AbilityLimits {
  text: string;
  ownTurn?: boolean;
  sorcery?: boolean;
  oncePerTurn?: boolean;
  once?: boolean;
  condition?: ScriptCondition;
}

export const NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, another: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fifteen: 15, twenty: 20,
};
export const NUM = '(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fifteen|twenty|x|\\d+)';

const KEYWORDS = [
  'flying', 'first strike', 'double strike', 'deathtouch', 'haste', 'hexproof', 'indestructible',
  'lifelink', 'menace', 'reach', 'trample', 'vigilance', 'defender', 'prowess', 'shroud', 'infect', 'wither',
  'fear', 'intimidate', 'shadow', 'skulk', 'horsemanship', 'changeling', 'flash', 'exalted', 'persist', 'undying',
  'swampwalk', 'islandwalk', 'forestwalk', 'mountainwalk', 'plainswalk',
  'protection from (?:white|blue|black|red|green|artifacts|creatures|everything|the chosen color|each color that\'s not in your commander\'s color identity)',
  'ward (?:\\{[^}]+\\})+', 'ward—pay \\d+ life',
];
export const KW = `(?:${KEYWORDS.join('|')}|¤\\d¤)`;
let manaUseReader: (only: string) => unknown = () => null;
/** See manaOnly.ts, which reads filters with this file. */
export const setManaUseReader = (read: (only: string) => unknown): void => {
  manaUseReader = read;
};
let manaBonusReader: (line: string) => unknown = () => null;
/** The reader of mana bonuses lives with the static texts, which import this file. */
export const setManaBonusReader = (read: (line: string) => unknown): void => {
  manaBonusReader = read;
};
export const KW_LIST = `${KW}(?:(?:, and |, | and )${KW})*`;
export const titleCase = (text: string) => text.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
export const keywordsOf = (list: string) => [...list.toLowerCase().matchAll(new RegExp(KW, 'g'))].map((m) => titleCase(m[0]));

const TYPES = ['creature', 'artifact', 'enchantment', 'land', 'planeswalker', 'battle'];
const ARTIFACT_TOKENS = ['Treasure', 'Food', 'Clue', 'Blood', 'Map', 'Junk', 'Powerstone', 'Gold', 'Lander'];
export const COLORS: Record<string, Color> = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const COLOR = '(?:white|blue|black|red|green)';

export function singular(word: string): string {
  if (/^elves$/i.test(word)) return 'Elf';
  if (/^(?:dwar|wol|wer?ewol)ves$/i.test(word)) return word.replace(/ves$/, 'f');
  if (/^(?:mice|oxen|fish|sheep|merfolk|kithkin|eldrazi|samurai|plains|pegasus|homunculi|cyclops|sphinxes|foxes|phyrexian|octopuses)$/i.test(word)) {
    const odd: Record<string, string> = { mice: 'Mouse', oxen: 'Ox', homunculi: 'Homunculus', sphinxes: 'Sphinx', foxes: 'Fox', octopuses: 'Octopus' };
    return odd[word.toLowerCase()] ?? word;
  }
  if (/(?:allies|faeries|harpies|mercenaries|pegasi|zombies|equipment|locus|treasuries)$/i.test(word)) {
    if (/^faeries$/i.test(word)) return 'Faerie';
    if (/^zombies$/i.test(word)) return 'Zombie';
    if (/^(?:equipment|locus)$/i.test(word)) return word;
    return /^pegasi$/i.test(word) ? 'Pegasus' : word.replace(/ies$/i, 'y');
  }
  if (/(?:ss|us)$/i.test(word)) return word;
  return word.replace(/s$/, '');
}

const COUNTER_NAMES: Record<string, ScriptCounter> = {
  '+1/+1': 'plusOne', '-1/-1': 'minusOne', stun: 'stun', loyalty: 'loyalty', shield: 'shield',
};
/** Counters that only their own card reads share one number on the table. */
const OTHER_COUNTERS =
  'charge|time|oil|story|quest|age|storage|verse|lore|page|brick|fade|ice|depletion|level|study|ki|spore|blood|bounty|growth|hatchling|omen|plan|point|rust|soul|training|wish|egg|dream|doom|gold|ingredient|knowledge|mining|music|experience|burden|landmark|luck|net|petal|plague|pressure|strife|tide|tower|velocity|wind|hour|crystal|corpse|collection|book|arrow|aim|flame|fuse|fungus|gem|glyph|hoofprint|hope|intervention|isolation|judgment|manabond|matrix|pain|phylactery|pin|polyp|scream|shell|shred|silver|sleep|slumber|spite|task|treasure|theft|trap|unity|vitality|void|vortex|winch' +
  '|acorn|aegis|arrowhead|awakening|bait|blaze|blessing|blight|bloodstain|brain|bribery|cage|carrion|cell' +
  '|chorus|coin|component|conqueror|contested|corruption|credit|croak|cube|currency|death|defense' +
  '|delay|descent|despair|devotion|different|discovery|divinity|duty|echo|elixir|enlightened|eon|eyeball' +
  '|fate|feather|feeding|fellowship|filibuster|film|fire|flood|foreshadow|fury|ghostform|harmony|healing' +
  '|hit|hone|hourglass|hunger|impostor|incarnation|incubation|infection|influence|ingenuity|invasion|javelin' +
  '|kick|loot|magnet|manifestation|mannequin|memory|mine|mire|muster|necrodermis|nest|night|odor|ore|palliation' +
  '|paralyzation|peace|petrification|phyresis|plot|possession|prey|promotion|pupa|rally|rejection|reprieve' +
  '|rev|revival|ribbon|rope|saurian|skewer|sleight|slime|soot|stash|supply|suspect|takeover|unlock|valor' +
  '|vow|wage|wreck';
const COUNTER = `(?:\\+1/\\+1|-1/-1|stun|loyalty|shield|${OTHER_COUNTERS})`;
const counterOf = (word: string): ScriptCounter => COUNTER_NAMES[word.toLowerCase()] ?? 'charge';

/** "other Goblins you control", "tapped creature an opponent controls", "artifact or enchantment"... */
export function parsePermFilter(raw: string): PermFilter | null {
  const filter: PermFilter = { types: [], subtypes: [] };
  let text = raw.trim();
  const cut = (rx: RegExp, apply: (m: RegExpMatchArray) => void): boolean => {
    const m = text.match(rx);
    if (!m) return false;
    text = text.replace(rx, '').trim();
    apply(m);
    return true;
  };
  text = text.replace(/^noncreature (\w+) or noncreature /i, 'noncreature $1 or ');
  const n = (word: string): number | 'X' => (/^x$/i.test(word) ? 'X' : (NUMBERS[word.toLowerCase()] ?? Number(word)));
  // "Creatures you control with flying" is "creatures with flying you control".
  text = text.replace(/^(.+?)( you control)( with (?!.* counters? on).+)$/i, '$1$3$2');
  for (let again = true; again; ) {
    again =
      cut(/ (?:that aren't|that isn't|not) of the chosen type$/i, () => (filter.chosen = false)) ||
      cut(/(?:^| )of the chosen type$/i, () => (filter.chosen = true)) ||
      cut(/ of the chosen color$/i, () => (filter.chosenColor = true)) ||
      cut(/ you control$/i, () => (filter.controller = 'YOU')) ||
      cut(/ enchanted (?:player|opponent) controls$/i, () => (filter.controller = 'CHOSEN')) ||
      (/^commander /i.test(text) && cut(/ you own$/i, () => (filter.controller = 'YOU'))) ||
      cut(/ (?:an opponent controls|your opponents control|you don't control|that player controls|defending player controls|opponents control|each opponent controls|they control)$/i, () => (filter.controller = 'OPPONENT')) ||
      cut(/ (?:on )?the battlefield$/i, () => undefined) ||
      cut(/ with (lesser|greater) power(?: than ~)?$/i, (m) => (filter.than = m[1].toUpperCase() as 'LESSER' | 'GREATER')) ||
      cut(/ with base power (\d+)$/i, (m) => (filter.basePower = Number(m[1]))) ||
      cut(/ whose controller was dealt combat damage by ~ this turn$/i, () => (filter.hitBySource = true)) ||
      cut(/ with toxic$/i, () => (filter.toxic = true)) ||
      cut(/ with power (\d+) or less$/i, (m) => (filter.maxPower = Number(m[1]))) ||
      cut(/ with power (\d+) or greater$/i, (m) => (filter.minPower = Number(m[1]))) ||
      cut(/ with total power and toughness (\d+) or less$/i, (m) => (filter.maxTotal = Number(m[1]))) ||
      cut(/ with power or toughness (\d+) or less$/i, (m) => {
        const [types, subtypes]: [string[], string[]] = [[], []];
        filter.anyOf = [{ types, subtypes, maxPower: Number(m[1]) }, { types, subtypes, maxToughness: Number(m[1]) }];
      }) ||
      cut(/ that(?:'s| are) one or more colors$/i, () => (filter.colors = ['W', 'U', 'B', 'R', 'G'])) ||
      cut(/ with toughness (\d+) or less$/i, (m) => (filter.maxToughness = Number(m[1]))) ||
      cut(/ with toughness (\d+) or greater$/i, (m) => (filter.minToughness = Number(m[1]))) ||
      cut(/ with mana value (\d+|x) or less$/i, (m) => (filter.maxMv = n(m[1]))) ||
      cut(/ with mana value (\d+) or greater$/i, (m) => (filter.minMv = Number(m[1]))) ||
      cut(/ with mana value (\d+|x)$/i, (m) => (filter.mv = n(m[1]))) ||
      cut(new RegExp(` with (?:(?:a|an|one or more) )?(${COUNTER} )?counters? on (?:it|them)$`, 'i'), (m) => (filter.counter = m[1] ? counterOf(m[1].trim()) : 'ANY')) ||
      cut(/ that entered(?: the battlefield)? this turn$/i, () => (filter.enteredThisTurn = true)) ||
      cut(/ that entered(?: the battlefield)? under your control this turn$/i, () => {
        filter.enteredThisTurn = true;
        filter.controller = 'YOU';
      }) ||
      cut(/ (?:each )?with power greater than its base power$/i, () => (filter.aboveBase = true)) ||
      cut(/ that was dealt damage this turn$/i, () => (filter.dealtDamage = true)) ||
      cut(/ that attacked this turn$/i, () => (filter.attackedThisTurn = true)) ||
      cut(/ with no counters on (?:it|them)$/i, () => (filter.noCounters = true)) ||
      cut(/ that(?:'s| is) (attacking|blocking|tapped|legendary)$/i, (m) => {
        if (/attack/i.test(m[1])) filter.attacking = true;
        else if (/block/i.test(m[1])) filter.blocking = true;
        else if (/tap/i.test(m[1])) filter.tapped = true;
        else filter.legendary = true;
      }) ||
      cut(/ that(?:'s| is) enchanted$/i, () => (filter.enchanted = true)) ||
      cut(new RegExp(` with (${KW})$`, 'i'), (m) => (filter.withKeyword = titleCase(m[1]))) ||
      cut(new RegExp(` without (${KW})$`, 'i'), (m) => (filter.withoutKeyword = titleCase(m[1])));
  }
  for (let again = true; again; ) {
    again =
      cut(/^(?:other|another) /i, () => (filter.other = true)) ||
      cut(/^commander /i, () => (filter.commander = true)) ||
      cut(/^tapped /i, () => (filter.tapped = true)) ||
      cut(/^snow /i, () => (filter.snow = true)) ||
      cut(/^modified /i, () => (filter.modified = true)) ||
      cut(/^face-(down|up) /i, (m) => (filter.faceDown = /down/i.test(m[1]))) ||
      cut(/^untapped /i, () => (filter.tapped = false)) ||
      cut(/^attacking or blocking /i, () => {
        filter.attacking = true;
        filter.blocking = true;
      }) ||
      cut(/^attacking /i, () => (filter.attacking = true)) ||
      cut(/^blocking /i, () => (filter.blocking = true)) ||
      cut(/^equipped /i, () => (filter.equipped = true)) ||
      cut(/^enchanted /i, () => (filter.enchanted = true)) ||
      cut(/^nonland,? /i, () => (filter.nonland = true)) ||
      cut(/^noncreature,? /i, () => (filter.noncreature = true)) ||
      cut(/^nonartifact,? /i, () => (filter.nonartifact = true)) ||
      cut(/^nontoken,? /i, () => (filter.nontoken = true)) ||
      cut(/^nonlegendary,? /i, () => (filter.nonlegendary = true)) ||
      cut(/^nonbasic /i, () => (filter.nonbasic = true)) ||
      cut(/^basic /i, () => (filter.basic = true)) ||
      cut(/^colorless /i, () => (filter.colorless = true)) ||
      cut(/^multicolored /i, () => (filter.multicolored = true)) ||
      cut(new RegExp(`^non(${COLOR}),? `, 'i'), (m) => (filter.notColors = [...(filter.notColors ?? []), COLORS[m[1].toLowerCase()]])) ||
      cut(/^[Nn]on-([A-Z][a-z]+),? /, (m) => (filter.notSubtypes = [...(filter.notSubtypes ?? []), m[1]])) ||
      cut(new RegExp(`^(${COLOR}(?:(?:, or |, | or | and )${COLOR})*) `, 'i'), (m) => {
        filter.colors = [...m[1].toLowerCase().matchAll(new RegExp(COLOR, 'g'))].map((c) => COLORS[c[0]]);
      }) ||
      cut(/^legendary /i, () => (filter.legendary = true));
  }
  if (/^permanents?$/i.test(text)) return filter;
  if (/^non-outlaw creatures?$/i.test(text)) return { ...filter, types: ['creature'], notSubtypes: ['Assassin', 'Mercenary', 'Pirate', 'Rogue', 'Warlock'] };
  if (/^outlaws?(?: creatures?)?$/i.test(text)) return { ...filter, subtypes: ['Assassin', 'Mercenary', 'Pirate', 'Rogue', 'Warlock'] };
  if (/^commanders?$/i.test(text)) return { ...filter, commander: true };
  if (/^your ring-bearer$/i.test(text)) return { ...filter, types: ['creature'], controller: 'YOU', bearer: true };
  if (/^tokens?$/i.test(text)) return { ...filter, token: true };
  if (/^creature tokens?$/i.test(text)) return { ...filter, types: ['creature'], token: true };
  const pair = text.match(/^(artifact|enchantment|land) (creature)s?$/i);
  if (pair) return { ...filter, allTypes: [pair[1].toLowerCase(), 'creature'] };
  const words = text.split(/, and\/or |, or |, and |, | and\/or | or | and /).filter(Boolean);
  if (words.length === 0) return null;
  // "artifact, enchantment, or nonbasic land": some of the words carry their own restriction.
  if (words.length > 1 && words.some((w) => / /.test(w) && /^(?:non|legendary |basic |tapped |untapped |attacking |blocking )/i.test(w))) {
    const anyOf = words.map((w) => parsePermFilter(w));
    return anyOf.every((f): f is PermFilter => f !== null) ? { ...filter, anyOf } : null;
  }
  for (const word of words) {
    const type = TYPES.find((t) => word.toLowerCase() === t || word.toLowerCase() === `${t}s`);
    if (type) filter.types.push(type);
    else {
      const sub = word.match(/^([A-Z][a-z]+)(?: (?:creatures?|permanents?|tokens?|lands?|planeswalkers?|artifacts?|enchantments?))?$/);
      if (!sub || /^(?:Each|All|Any|That|This|Those|Target|The|Card|Cards|Spell|Spells|Player|Players|Opponent|Opponents)$/.test(sub[1])) return null;
      if (/ tokens?$/.test(word)) filter.token = true;
      filter.subtypes.push(singular(sub[1]));
    }
  }
  return filter;
}

/** "basic land", "creature", "Forest or Plains", "instant or sorcery"; '' = any card. */
const CHAPTERS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

/** 'II — This Saga gains "{2}, {T}: ..."': the ability, and the chapter that gives it. */
export function chapterAbility(line: string): { at: number; line: string } | null {
  const m = line.match(/^([IV]+) — (?:~|this saga) gains "(.+)"$/i);
  return m && { at: CHAPTERS.indexOf(m[1].toUpperCase()), line: m[2].replace(/(^|\s)'(.+)'/g, '$1"$2"') };
}

export function parseCardFilter(raw: string): CardFilter | null {
  const filter: CardFilter = { types: [], subtypes: [] };
  let text = raw.trim();
  // "a basic land card or a Gate card", "an instant card or a card with flash".
  const either = text.split(/ cards? or (?:an? )?/i);
  if (either.length > 1) {
    const anyOf = either.map((part) => parseCardFilter(part.replace(/^cards? (?=with )/i, '')));
    return anyOf.every((f): f is CardFilter => f !== null) ? { ...filter, anyOf } : null;
  }
  const n = (word: string): number | 'X' => (/^x$/i.test(word) ? 'X' : Number(word));
  const cut = (rx: RegExp, apply: (m: RegExpMatchArray) => void): void => {
    const m = text.match(rx);
    if (!m) return;
    text = text.replace(rx, '').trim();
    apply(m);
  };
  cut(/(?:^| )of the chosen type$/i, () => (filter.chosen = true));
  cut(/(?:^| )of the chosen color$/i, () => (filter.chosenColor = true));
  cut(/(?:^| )with mana value (\d+|x) or less$/i, (m) => (filter.maxMv = n(m[1])));
  cut(/(?:^| )with mana value (\d+) or greater$/i, (m) => (filter.minMv = Number(m[1])));
  cut(/(?:^| )with mana value (\d+|x)$/i, (m) => (filter.mv = n(m[1])));
  cut(/(?:^| )with power (\d+) or less$/i, (m) => (filter.maxPower = Number(m[1])));
  cut(/(?:^| )with power (\d+) or greater$/i, (m) => (filter.minPower = Number(m[1])));
  if (/^land with a basic land type$/i.test(text.replace(/ cards?(?= with)/i, ''))) return { ...filter, subtypes: ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'] };
  cut(/ with mana cost (\{\w+\}(?: or \{\w+\})*)$/i, (m) => (filter.costs = m[1].split(' or ')));
  cut(new RegExp(`(?:^| )with (${KW})$`, 'i'), (m) => (filter.withKeyword = titleCase(m[1])));
  cut(/^[Nn]on-([A-Z][a-z]+) /, (m) => (filter.notSubtypes = [m[1]]));
  cut(/(?:^| )with \{X\} in (?:its|their) mana costs?$/i, () => (filter.withX = true));
  text = text.replace(/ ?\bcards?$/i, '').trim();
  cut(/^multicolored ?/i, () => (filter.multicolored = true));
  cut(/^colorless ?/i, () => (filter.colorless = true));
  cut(/^historic ?/i, () => (filter.historic = true));
  cut(/^basic (?=\S)/i, () => (filter.basic = true));
  cut(/^nonartifact,? ?/i, () => (filter.nonartifact = true));
  cut(/^noncreature,? ?/i, () => (filter.noncreature = true));
  cut(/^nonland,? ?/i, () => (filter.nonland = true));
  cut(/^noncreature,? ?/i, () => (filter.noncreature = true));
  cut(/^legendary ?/i, () => (filter.legendary = true));
  cut(new RegExp(`^(${COLOR}(?:(?:, or |, | or )${COLOR})*) ?`, 'i'), (m) => {
    filter.colors = [...m[1].toLowerCase().matchAll(new RegExp(COLOR, 'g'))].map((c) => COLORS[c[0]]);
  });
  if (!text) return filter;
  cut(/ permanent$/i, () => (filter.permanent = true));
  if (/^permanent$/i.test(text)) return { ...filter, permanent: true };
  if (/^artifact creature$/i.test(text)) return { ...filter, allTypes: ['artifact', 'creature'] };
  // "artifact, creature, or non-Aura enchantment": one of the words has a restriction of its own.
  const kinds = text.split(/, or |, | or /);
  if (kinds.length > 1 && kinds.some((w) => /^non-[A-Z]\w+ \w+$/.test(w))) {
    const anyOf = kinds.map((w) => parseCardFilter(w));
    return anyOf.every((f): f is CardFilter => f !== null) ? { ...filter, anyOf } : null;
  }
  for (const word of text.split(/, and\/or |, or |, and |, | and\/or | or | and /)) {
    const low = word.toLowerCase().replace(/s$/, '');
    if ([...TYPES, 'instant'].includes(low)) filter.types.push(low);
    else if (low === 'sorcery' || low === 'sorcerie') filter.types.push('sorcery');
    else if (/^[A-Z][a-z]+(?: creature| planeswalker)?$/.test(word)) filter.subtypes.push(singular(word.split(' ')[0]));
    else return null;
  }
  return filter;
}

/** What a sentence can point back to. */
interface Context {
  targets: ScriptTarget[];
  x?: ScriptAmount;
  /** "it", "that creature", "them". */
  last?: ScriptRef;
  /** "that player", "they". */
  lastPlayer?: ScriptPlayers;
  /** Has {X} in its cost. */
  hasX: boolean;
  isSpell: boolean;
  trigger: boolean;
  /** A card was just revealed: "its mana value" is about it. */
  revealed?: boolean;
  /** A spell was just countered: "its controller" is about it. */
  countered?: boolean;
  /** A spell on the stack was copied: "it" is that spell. */
  copied?: boolean;
  /** The sentence before put a card into your hand: "it's a green card" is about it. */
  toHand?: boolean;
  /** This effect just moved a card outside the battlefield: "that card's power" is about it. */
  movedCard?: boolean;
  exiledAsCost?: boolean;
  /** The trigger was about cards put into a graveyard. */
  seenCards?: boolean;
  /** "That many" is what this same effect just did, not what the trigger was about. */
  counted?: boolean;
  /** Text in quotes, kept apart while the sentence around it is read. */
  quotes?: string[];
}

export interface ReadOptions {
  /** The cost has {X}. */
  hasX?: boolean;
  /** An instant or sorcery: "~" is the spell itself. */
  isSpell?: boolean;
  /** "it" at the start means this. */
  subject?: ScriptRef;
  player?: ScriptPlayers;
  trigger?: boolean;
  seenCards?: boolean;
  /** One card is exiled to pay for it. */
  exiledAsCost?: boolean;
  /** The trigger is about a spell with {X}: X is the one chosen for it. */
  spellX?: boolean;
}

const save = (ctx: Context): Context => ({ ...ctx, targets: [...ctx.targets] });
const restore = (ctx: Context, from: Context): null => {
  Object.assign(ctx, from, { targets: [...from.targets] });
  for (const key of ['x', 'counted', 'last', 'lastPlayer', 'revealed', 'countered', 'movedCard'] as const) if (from[key] === undefined) delete ctx[key];
  return null;
};

function parseCount(raw: string, ctx: Context): ScriptAmount | null {
  const text = raw.trim();
  if (/^cards? in your hand$/i.test(text)) return { of: 'HAND', times: 1 };
  if (/^unlocked doors among rooms you control$/i.test(text)) return { of: 'DOORS', times: 1 };
  if (/^different names among unlocked doors of rooms you control$/i.test(text)) return { of: 'DOOR_NAMES', times: 1 };
  if (/^cards? in your library$/i.test(text)) return { of: 'LIBRARY', times: 1 };
  if (/^cards? in (?:that player's|their) hand$/i.test(text)) return { of: 'OPPONENT_HAND', times: 1 };
  if (/^cards? in target (?:opponent|player)'s hand$/i.test(text)) return parsePlayers(text.replace(/^cards? in |'s hand$/gi, ''), ctx) && { of: 'OPPONENT_HAND', times: 1 };
  if (/^card types? among cards in (?:your graveyard|all graveyards)$/i.test(text)) return { of: 'GRAVEYARD_TYPES', times: 1, ...(/all/i.test(text) ? { all: true } : {}) };
  const buried = ctx.lastPlayer && text.match(/^(.*?)cards? in that player's graveyard$/i);
  if (buried) {
    const cards = parseCardFilter(buried[1]);
    return cards && { of: 'GRAVEYARD', times: 1, whose: ctx.lastPlayer, ...(buried[1].trim() ? { cards } : {}) };
  }
  const yard = text.match(/^(.*?)cards? in (your|all|(?:each|your) opponent(?:s'|'s)) graveyards?$/i);
  if (yard) {
    const cards = parseCardFilter(yard[1]);
    if (!cards) return null;
    return { of: 'GRAVEYARD', times: 1, ...(yard[1].trim() ? { cards } : {}), ...(/all/i.test(yard[2]) ? { all: true } : /opponent/i.test(yard[2]) ? { theirs: true } : {}) };
  }
  if (/^opponents?(?: you have)?$/i.test(text)) return { of: 'OPPONENTS', times: 1 };
  if (/^opponents? who lost life this turn$/i.test(text)) return { of: 'HURT_OPPONENTS', times: 1 };
  if (/^other attacking creatures? that shares a creature type with it$/i.test(text)) return { of: 'ATTACKING_KIN', times: 1, ref: ctx.last ?? { ref: 'SELF' } };
  if (/^basic land types? among lands you control$/i.test(text)) return { of: 'DOMAIN', times: 1 };
  if (/^colors? of mana spent to cast (?:it|~|this spell)$/i.test(text)) return { of: 'COLORS_SPENT', times: 1 };
  if (/^creatures? (?:it|~) devoured$/i.test(text)) return { of: 'DEVOURED', times: 1 };
  if (/^colors? among permanents you control$/i.test(text)) return { of: 'COLORS', times: 1 };
  if (/^other spells? cast this turn$/i.test(text)) return { of: 'TABLE_SPELLS', times: 1, plus: -1 };
  if (/^creatures? blocking (?:it|~)(?: beyond the first)?$/i.test(text)) return { of: 'BLOCKERS', times: 1, ref: { ref: 'SELF' }, ...(/beyond/i.test(text) ? { beyond: 1 } : {}) };
  if (/^times? you paid its (?:replicate|squad) cost$/i.test(text)) return { of: 'REPLICATED', times: 1 };
  if (/^(?:spells?|other spells?) you've cast this turn$/i.test(text)) return { of: 'SPELLS_CAST', times: 1, ...(/other/i.test(text) ? { plus: -1 } : {}) };
  if (/^cards? you've drawn this turn$/i.test(text)) return { of: 'CARDS_DRAWN', times: 1 };
  if (/^creatures? that died this turn$/i.test(text)) return { of: 'CREATURES_DIED', times: 1 };
  if (/^(?:creatures?|permanents?|cards?|lands?|artifacts?|nonland cards?) (?:destroyed|exiled|discarded|sacrificed|returned|put into (?:your|a) graveyard|milled|drawn|tapped) this way$/i.test(text)) return { of: 'DONE', times: 1 };
  if (/^of that spell's colors$|^colors? of that spell$/i.test(text) && ctx.trigger) return { of: 'SPELL_COLORS', times: 1 };
  if (/^unspent mana you have$/i.test(text)) return { of: 'UNSPENT_MANA', times: 1 };
  if (/^creatures? in your party$/i.test(text)) return { of: 'PARTY', times: 1 };
  if (/^cards? in all players' hands$/i.test(text)) return { of: 'ALL_HANDS', times: 1 };
  if (/^experience counters? you have$/i.test(text)) return { of: 'EXPERIENCE', times: 1 };
  if (/^times? you've cast (?:your|a) commander from the command zone this game$/i.test(text)) return { of: 'COMMANDER_CASTS', times: 1 };
  if (/^cards? named ~ in (?:your graveyard|all graveyards|each graveyard)$/i.test(text)) return { of: 'NAMESAKES', times: 1, ...(/your/i.test(text) ? {} : { all: true }) };
  if (/^different powers? among creatures you control$/i.test(text)) return { of: 'DIFFERENT_POWERS', times: 1 };
  if (/^(?:instant and sorcery|instant or sorcery|creature|noncreature|artifact|enchantment) spells? you've cast this turn$/i.test(text)) {
    const cards = parseCardFilter(text.replace(/ spells? .+$/i, ''));
    return cards && { of: 'CAST_MATCHING', cards, times: 1 };
  }
  const worn = text.match(/^(auras?|equipment|auras? and equipment) attached to (it|~|that creature|enchanted creature|equipped creature)$/i);
  if (worn) {
    const ref = parseRef(worn[2], ctx);
    const subtypes = [...(/aura/i.test(worn[1]) ? ['Aura'] : []), ...(/equipment/i.test(worn[1]) ? ['Equipment'] : [])];
    return ref && { of: 'ATTACHMENTS', times: 1, ref, filter: { types: [], subtypes } };
  }
  const every = text.match(/^counters? on (~|it|that creature|enchanted creature)$/i);
  if (every) {
    const ref = parseRef(every[1], ctx);
    return ref && { of: 'ALL_COUNTERS', times: 1, ref };
  }
  const apart = text.match(/^differently named (.+)$/i);
  if (apart) return parseCount(`${apart[1]} with different names`, ctx);
  const counters = text.match(new RegExp(`^(${COUNTER}) counters? on (~|it|that creature|enchanted creature)$`, 'i'));
  if (counters) {
    const ref = parseRef(counters[2], ctx);
    return ref && { of: 'COUNTERS', times: 1, counter: counterOf(counters[1]), ref };
  }
  const spread = text.match(new RegExp(`^(${COUNTER}) counters? on ((?:other )?\\w+ (?:you|your opponents) control)$`, 'i'));
  if (spread) {
    const among = parsePermFilter(spread[2]);
    return among && { of: 'COUNTERS', times: 1, counter: counterOf(spread[1]), ref: { ref: 'EACH', filter: among } };
  }
  const named = text.match(/^(.+?) with different names$/i);
  if (named) {
    const among = parsePermFilter(named[1]);
    return among && { of: 'DIFFERENT_NAMES', filter: among, times: 1 };
  }
  const filter = parsePermFilter(text);
  return filter ? { of: 'COUNT', filter, times: 1 } : null;
}

/** "the number of Goblins you control", "~'s power", "half your life total, rounded up". */
function parseQuantity(raw: string, ctx: Context): ScriptAmount | null {
  const text = raw.trim().replace(/^equal to /i, '');
  let m: RegExpMatchArray | null;
  if (/^(?:\d+|x)$/i.test(text)) return amountOf(text, ctx);
  if ((m = text.match(/^(\d+|one|two|three) plus (.+)$/i)) || (m = text.match(/^(.+) plus (\d+|one|two|three)$/i))) {
    const first = /^(?:\d+|one|two|three)$/i.test(m[1]);
    const inner = parseQuantity(first ? m[2] : m[1], ctx);
    const plus = NUMBERS[(first ? m[1] : m[2]).toLowerCase()] ?? Number(first ? m[1] : m[2]);
    return inner && typeof inner !== 'number' ? { ...inner, plus: (inner.plus ?? 0) + plus } : null;
  }
  if ((m = text.match(/^(the (?:total )?number of .+?) plus (the (?:total )?number of .+)$/i))) {
    const [a, b] = [parseQuantity(m[1], ctx), parseQuantity(m[2], ctx)];
    return a && b && typeof a !== 'number' ? { ...a, also: b } : null;
  }
  if ((m = text.match(/^(twice|three times) (.+)$/i))) {
    const inner = parseQuantity(m[2], ctx);
    return inner && typeof inner !== 'number' ? { ...inner, times: inner.times * (/twice/i.test(m[1]) ? 2 : 3) } : null;
  }
  if ((m = text.match(/^half (.+?),? rounded (up|down)$/i))) {
    const inner = parseQuantity(m[1], ctx);
    return inner && typeof inner !== 'number' ? { ...inner, half: m[2].toUpperCase() as 'UP' | 'DOWN' } : null;
  }
  if (/^~'s power$/i.test(text)) return { of: 'SOURCE_POWER', times: 1 };
  if (/^the number of experience counters you have$/i.test(text)) return { of: 'EXPERIENCE', times: 1 };
  if (/^your starting life total$/i.test(text)) return { of: 'START_LIFE', times: 1 };
  if (/^the greatest number of creatures you control that have a creature type in common$/i.test(text)) return { of: 'LARGEST_KIN', times: 1 };
  if (/^the amassed army's power$/i.test(text)) return { of: 'GREATEST_POWER', times: 1, filter: { types: [], subtypes: ['Army'], controller: 'YOU' } };
  if (/^the total number of cards in all players' hands$/i.test(text)) return { of: 'ALL_HANDS', times: 1 };
  if (/^the greatest mana value among cards in your graveyard$/i.test(text)) return { of: 'YARD_GREATEST_MV', times: 1 };
  if (/^the (?:total )?amount of mana spent to cast (?:that spell|it)$/i.test(text) && ctx.trigger && ctx.last === undefined) return { of: 'SPELL_MANA', times: 1 };
  // What a die just showed.
  if (/^the result$/i.test(text)) return { of: 'DONE', times: 1 };
  if (/^the number of colors of mana spent to cast (?:it|~|this spell)$/i.test(text)) return { of: 'COLORS_SPENT', times: 1 };
  if (/^your ring-bearer's power$/i.test(text)) return { of: 'BEARER_POWER', times: 1 };
  if (/^(?:its|that card's|the revealed card's) mana value$/i.test(text) && ctx.revealed) return { of: 'CARD_MV', times: 1 };
  if (/^(?:its|that spell's) mana value$/i.test(text) && ctx.countered) return { of: 'COUNTERED_MV', times: 1 };
  if ((m = text.match(/^(that|the exiled|the returned|the discarded) card's (power|toughness|mana value)$/i)) && (!ctx.last || ctx.last.ref === 'SELF')) {
    const what = /power/i.test(m[2]) ? 'POWER' : /tough/i.test(m[2]) ? 'TOUGHNESS' : 'MV';
    if (ctx.movedCard) return { of: `MOVED_${what}`, times: 1 };
    // Exiled to pay for this: the cost is kept like a sacrifice is. Anything else isn't known.
    return /exiled/i.test(m[1]) && ctx.exiledAsCost ? { of: `SACRIFICED_${what}`, times: 1 } : null;
  }
  if ((m = text.match(/^(its|that (?:creature|card|permanent|spell|artifact)'s|the exiled (?:creature|card)'s|the destroyed creature's|~'s|enchanted creature's|equipped creature's) (power|toughness|mana value)$/i))) {
    const ref = /^~/.test(m[1])
      ? ({ ref: 'SELF' } as const)
      : /enchanted|equipped/i.test(m[1])
        ? ({ ref: 'ATTACHED' } as const)
        : (ctx.last ?? ({ ref: 'SELF' } as const));
    if (ref.ref === 'SELF' && /^power$/i.test(m[2])) return { of: 'SOURCE_POWER', times: 1 };
    return { of: /power/i.test(m[2]) ? 'POWER' : /tough/i.test(m[2]) ? 'TOUGHNESS' : 'MANA_VALUE', times: 1, ref };
  }
  if ((m = text.match(/^the sacrificed (?:creature|artifact|permanent)'s (power|toughness|mana value)$/i))) {
    return { of: /power/i.test(m[1]) ? 'SACRIFICED_POWER' : /tough/i.test(m[1]) ? 'SACRIFICED_TOUGHNESS' : 'SACRIFICED_MV', times: 1 };
  }
  if ((m = text.match(/^the greatest (power|toughness|mana value) among (.+)$/i)) || (m = text.match(/^the (total (?:power|toughness)) of (.+)$/i))) {
    const filter = parsePermFilter(m[2]);
    return filter && { of: /mana/i.test(m[1]) ? 'GREATEST_MV' : /^tough/i.test(m[1]) ? 'GREATEST_TOUGHNESS' : /total tough/i.test(m[1]) ? 'TOTAL_TOUGHNESS' : /total/i.test(m[1]) ? 'TOTAL_POWER' : 'GREATEST_POWER', times: 1, filter };
  }
  if (/^the (?:total )?amount of mana spent to cast (?:it|~|this spell)$/i.test(text)) return { of: 'MANA_SPENT', times: 1 };
  if (/^your life total$/i.test(text)) return { of: 'LIFE', times: 1 };
  if (/^your speed$/i.test(text)) return { of: 'SPEED', times: 1 };
  if (/^(?:the (?:amount of )?(?:damage|life)[^,.]*(?:dealt|gained|lost)[^,.]*|that (?:much|many|damage))$/i.test(text)) {
    if (/this turn/i.test(text)) return { of: /gained/i.test(text) ? 'LIFE_GAINED' : 'LIFE_LOST', times: 1 };
    // "The life lost this way" is what this same effect just took.
    return ctx.trigger && !ctx.counted && !/this way/i.test(text) ? { of: 'EVENT', times: 1 } : { of: 'DONE', times: 1 };
  }
  if ((m = text.match(new RegExp(`^your devotion to (${COLOR})(?: and (?:to )?(${COLOR}))?$`, 'i')))) {
    return { of: 'DEVOTION', times: 1, colors: [m[1], m[2]].filter(Boolean).map((c) => COLORS[c.toLowerCase()]) };
  }
  m = text.match(/^the (?:total )?number of (.+)$/i);
  return m ? parseCount(m[1], ctx) : null;
}

function amountOf(word: string, ctx: Context): ScriptAmount | null {
  const low = word.toLowerCase();
  if (/^(?:twice )?that (?:many|much)$/.test(low)) return parseQuantity(low, ctx);
  if (low === 'x') return ctx.x ?? (ctx.hasX ? { of: 'X', times: 1 } : null);
  const n = NUMBERS[low] ?? Number.parseInt(low, 10);
  return Number.isFinite(n) ? n : null;
}

const negate = (n: ScriptAmount): ScriptAmount =>
  typeof n === 'number' ? -n : { ...n, times: -n.times, ...(n.also === undefined ? {} : { also: negate(n.also) }), ...(n.plus ? { plus: -n.plus } : {}) };

function addTargets(ctx: Context, target: ScriptTarget, count = 1): number[] {
  const slots: number[] = [];
  for (let i = 0; i < count; i += 1) {
    ctx.targets.push(target);
    slots.push(ctx.targets.length - 1);
  }
  return slots;
}

/** "it isn't legendary, is an artifact in addition to its other types, and has flying". */
export function parseCopyChanges(raw: string | undefined, token = false): CopyChanges | null {
  const out: CopyChanges = {};
  if (!raw) return out;
  const colorsOf = (words: string) => words.toLowerCase().split(/, and |, | and /).map((c) => COLORS[c] as Color);
  for (const part of raw.replace(/\.$/, '').split(/, and |, | and (?=(?:it|they|has|is|isn't|this)\b)/i)) {
    const text = part.trim().replace(/^(?:it|~|they)(?='s| )/i, '').replace(/^'s /, 'is ').trim();
    let m: RegExpMatchArray | null;
    if (/^(?:isn't|aren't) legendary$/i.test(text)) out.nonlegendary = true;
    else if (token && (m = text.match(/^is (?:an? )?(\d+)\/(\d+)$/i))) out.size = [Number(m[1]), Number(m[2])];
    else if (token && (m = text.match(/^is (white|blue|black|red|green)$/i))) out.colors = colorsOf(m[1]);
    else if (token && (m = text.match(/^is an? (?:(\d+)\/(\d+) )?(?:(white|blue|black|red|green) )?((?:artifact |enchantment )?[A-Z][a-z]+(?: [A-Z][a-z]+)?)(?: creature)?(?: in addition to its other (?:colors and )?(?:creature )?types)?$/)) && (m[1] || m[3])) {
      if (m[1]) out.size = [Number(m[1]), Number(m[2])];
      if (m[3]) out.colors = colorsOf(m[3]);
      out.types = [...(out.types ?? []), ...m[4].toLowerCase().split(' ')];
    }
    else if (/^has this ability$/i.test(text)) out.keeps = true;
    else if ((m = text.match(new RegExp(`^has (${KW_LIST})$`, 'i')))) out.keywords = [...(out.keywords ?? []), ...keywordsOf(m[1])];
    else if ((m = text.match(/^is an? ([a-z ]+?) in addition to its other (?:creature )?types(?: and (?:it )?has (this ability|.+))?$/i))) {
      out.types = [...(out.types ?? []), ...m[1].toLowerCase().split(' ')];
      if (/^this ability$/i.test(m[2] ?? '')) out.keeps = true;
      else if (m[2]) {
        if (!new RegExp(`^${KW_LIST}$`, 'i').test(m[2])) return null;
        out.keywords = [...(out.keywords ?? []), ...keywordsOf(m[2])];
      }
    } else if (/^enters with x additional \+1\/\+1 counters on it$/i.test(text)) out.counters = [...(out.counters ?? []), { counter: 'plusOne', x: true }];
    else if ((m = text.match(/^enters with an additional (\+1\/\+1|loyalty|shield) counter on it(?: if it's a (creature|planeswalker))?$/i))) {
      const counter = m[1].startsWith('+') ? 'plusOne' : (m[1].toLowerCase() as 'loyalty' | 'shield');
      out.counters = [...(out.counters ?? []), { counter, ...(m[2] ? { if: m[2].toLowerCase() } : {}) }];
    } else return null;
  }
  return out;
}

const PRONOUN = /^(?:it|him|her|them|they|that (?:[Ww]izard|creature|card|permanent|artifact|land|token|planeswalker|enchantment|vehicle)|those (?:creatures|tokens|permanents|lands|artifacts)|the (?:token|tokens|copy|creature)|each of (?:them|those creatures)|both creatures)$/i;

/** Which permanents a sentence is about. Adds the targets it names. */
function parseRef(raw: string, ctx: Context): ScriptRef | null {
  const text = raw.trim().replace(/^each of (?=(?:up to )?(?:one|two|three|four|x)\b)/i, '').replace(/^(.+) each$/i, '$1');
  const keep = (ref: ScriptRef | null): ScriptRef | null => {
    if (ref) ctx.last = ref;
    return ref;
  };
  if (text === '~') return keep({ ref: 'SELF' });
  if (/^(?:~ and (?:that|the other) creature)$/i.test(text)) return null;
  if (PRONOUN.test(text)) return ctx.last ?? (ctx.isSpell ? null : { ref: 'SELF' });
  if (/^(?:enchanted|equipped|fortified) (?:creature|permanent|land|artifact|planeswalker)$/i.test(text)) return keep({ ref: 'ATTACHED' });
  if (/^your ring-bearer$/i.test(text)) return keep({ ref: 'EACH', filter: parsePermFilter(text)! });
  // Written by parseSimple for "for each opponent, ... up to one target creature that player controls".
  const rivals = text.match(/^one rival's (.+)$/i);
  if (rivals) {
    const filter = parsePermFilter(rivals[1]);
    return filter && keep({ ref: 'TARGET', slots: [0, 1, 2].flatMap((rival) => addTargets(ctx, { filter: { ...filter, controller: 'OPPONENT' }, optional: true, rival })) });
  }
  const either = text.match(/^one or two (other )?target (.+)$/i);
  if (either) {
    const filter = parsePermFilter(`${either[1] ?? ''}${either[2]}`);
    return filter && keep({ ref: 'TARGET', slots: [...addTargets(ctx, { filter }), ...addTargets(ctx, { filter, optional: true })] });
  }
  const theirs = text.match(/^(?:each |all )?(.+?) (target player|target opponent) controls$/i);
  if (theirs && !/^(?:target|up to|a|an|another) /i.test(theirs[1])) {
    const filter = parsePermFilter(theirs[1]);
    const of = filter && parsePlayers(theirs[2], ctx);
    return filter && of && keep({ ref: 'EACH', filter, of });
  }
  const upToX = ctx.hasX ? text.match(/^(?:up to )?x (other )?target (.+)$/i) : null;
  if (upToX) {
    const filter = parsePermFilter(`${upToX[1] ?? ''}${upToX[2]}`);
    return filter && keep({ ref: 'TARGET', slots: [0, 1, 2, 3, 4, 5].flatMap((above) => addTargets(ctx, { filter, optional: true, above })) });
  }
  const any = text.match(/^any number of (other )?target (.+)$/i);
  if (any) {
    const filter = parsePermFilter(`${any[1] ?? ''}${any[2]}`);
    return filter && keep({ ref: 'TARGET', slots: addTargets(ctx, { filter, optional: true }, 6) });
  }
  const t = text.match(new RegExp(`^(up to (${NUM}) |(${NUM}) )?(other |another )?target (.+)$`, 'i'));
  if (t) {
    const amount = t[1] ? amountOf(t[2] ?? t[3], ctx) : 1;
    if (typeof amount !== 'number' || amount > 6) return null;
    // "target creature and up to one other target creature": handled as two references by the caller.
    if (/\btarget\b/i.test(t[5])) return null;
    const filter = parsePermFilter(`${t[4] ? 'other ' : ''}${t[5]}`);
    return filter && keep({ ref: 'TARGET', slots: addTargets(ctx, { filter, optional: Boolean(t[2]) || undefined }, amount) });
  }
  const each = text.match(/^(?:each|all) (.+)$/i);
  if (each) {
    const filter = parsePermFilter(each[1]);
    if (filter && / that player controls$/i.test(each[1]) && ctx.lastPlayer) {
      const { controller: _any, ...rest } = filter;
      return keep({ ref: 'EACH', filter: rest, of: ctx.lastPlayer });
    }
    return filter && keep({ ref: 'EACH', filter });
  }
  // "Creatures you control", "Other Dragons you control": plural without an article.
  if (/ (?:you control|your opponents control|you don't control|defending player controls)$| you control with (?:\w+|power \d+ or (?:less|greater))$/i.test(text) && !/^(?:a|an|the|target|one|two|three|another|up) /i.test(text)) {
    const filter = parsePermFilter(text);
    return filter && keep({ ref: 'EACH', filter });
  }
  if (/^(?:attacking|blocking) [A-Z][a-z]+s$|^(?:[Oo]ther )?[A-Z][a-z]+ creatures$/.test(text) && !/^(?:Target|Two|Each|All|Those|These|Other creatures)/.test(text)) {
    const filter = parsePermFilter(text);
    return filter && keep({ ref: 'EACH', filter });
  }
  if (/^(?:attacking|blocking|nonland|other|white|black|red|blue|green)? ?creatures(?: (?:with|without) .+)?$/i.test(text)) {
    const filter = parsePermFilter(text);
    return filter && keep({ ref: 'EACH', filter });
  }
  return null;
}

function parsePlayers(raw: string, ctx: Context): ScriptPlayers | null {
  const text = raw.trim().toLowerCase();
  const keep = (p: ScriptPlayers): ScriptPlayers => {
    if (p !== 'YOU') ctx.lastPlayer = p;
    return p;
  };
  if (text === '' || text === 'you') return 'YOU';
  if (/^(?:each opponent|your opponents|each other player)$/.test(text)) return keep('EACH_OPPONENT');
  if (text === 'each other opponent' && ctx.lastPlayer) return keep('EACH_OTHER_OPPONENT');
  if (text === 'each player') return keep('EACH_PLAYER');
  if (text === 'that player' && !ctx.lastPlayer && ctx.last?.ref === 'TARGET') return keep({ controllerOf: ctx.last });
  if (/^(?:that player|that opponent|they|the player)$/.test(text) || (text === 'them' && !ctx.last)) return ctx.lastPlayer ?? null;
  if (/^(?:the chosen player|enchanted player|enchanted opponent)$/.test(text) && !ctx.isSpell) return keep('CHOSEN');
  if (text === 'that attacking player' && ctx.trigger) return keep('ACTIVE');
  if (text === 'whoever gets the gift') return keep('GIFTED');
  if (text === 'defending player') return ctx.trigger ? keep('EVENT') : null;
  if (text === 'target player') return keep({ slot: addTargets(ctx, { players: 'ANY' })[0] });
  if (text === 'target opponent') return keep({ slot: addTargets(ctx, { players: 'OPPONENT' })[0] });
  if (/^(?:its|that (?:creature|permanent|spell|land|artifact)'s|their) (?:controller|owner)$/.test(text)) {
    if (ctx.countered) return keep('COUNTERED');
    return ctx.last || !ctx.isSpell ? keep({ controllerOf: ctx.last ?? { ref: 'SELF' } }) : null;
  }
  if (/^~'s controller$/.test(text)) return 'YOU';
  if (/^(?:enchanted|equipped) (?:creature|permanent|land)'s controller$/.test(text)) return keep({ controllerOf: { ref: 'ATTACHED' } });
  return null;
}

const COLORS_LIST = '(?:white|blue|black|red|green|colorless)';

function parseTokens(raw: string, ctx: Context): ScriptOp[] | null {
  let text = raw;
  let who: ScriptPlayers | undefined;
  const by = text.match(/^(.+?) creates? (.+)$/i);
  if (by && !/^create /i.test(text)) {
    const p = parsePlayers(by[1], ctx);
    if (!p) return null;
    who = p === 'YOU' ? undefined : p;
    text = `create ${by[2]}`;
  }
  let extra: ScriptOp[] = [];
  let attacking = false;
  const oneOf = text.match(/^create (?:your choice of )?(a \w+ token) or (a \w+ token)$/i);
  if (oneOf) {
    const modes = [oneOf[1], oneOf[2]].map((t) => ({ label: t, ops: parseTokens(`create ${t}`, ctx) }));
    if (modes.some((x) => !x.ops)) return null;
    return [{ op: 'CHOOSE', modes: modes.map(({ label, ops }) => ({ label, script: { ops: ops!, targets: [] } })) }];
  }
  text = text.replace(/ (?:that's|that are) tapped and attacking(?: that (?:player|opponent)(?: or a planeswalker they control)?)?$/i, () => {
    attacking = true;
    return '';
  });
  let small: [number, number] | undefined;
  text = text.replace(/, except it's (?:an? )?(\d+)\/(\d+)$/i, (_, p: string, t: string) => {
    small = [Number(p), Number(t)];
    return '';
  });
  let m = text.match(new RegExp(`^create (a (?:tapped )?token that's a copy|(${NUM}) tokens that are copies) of (.+?)(?:, except (.+))?$`, 'i'));
  const changes = m && parseCopyChanges(m[4]?.replace(/^the tokens? /i, 'it '), true);
  small ??= changes?.size;
  if (m && (!changes || changes.counters || changes.keeps)) return null;
  if (m && changes) {
    const on = parseRef(m[3], ctx);
    const amount = m[2] ? amountOf(m[2], ctx) : 1;
    if (!on || amount === null) return null;
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'COPY_TOKEN', amount, on, keywords: [...(changes.keywords ?? []), ...(changes.types ?? []).map((type) => `Type: ${titleCase(type)}`)], ...(changes.nonlegendary ? { nonlegendary: true } : {}), ...(small ? { size: small } : {}), ...(changes.colors ? { colors: changes.colors } : {}), ...(/^a tapped/i.test(m[1]) ? { tapped: true } : {}), ...(attacking ? { tapped: true, attacking } : {}) }];
  }
  m = text.match(new RegExp(`^create (${NUM}|that many|twice x) (tapped )?(.+)$`, 'i'));
  if (!m) return null;
  let amount = /^twice/i.test(m[1]) ? parseQuantity(/^x$/i.test(m[1].slice(6)) && ctx.hasX ? 'twice X' : '?', ctx) : /that many/i.test(m[1]) ? parseQuantity('that many', ctx) : amountOf(m[1], ctx);
  let body = m[3];
  const equal = m[3].match(/^(.+?) equal to (.+)$/i);
  if (equal && /^number of /i.test(m[3])) {
    const qty = m[3].match(/^number of (.+?tokens?(?: with .+?)?) equal to (.+)$/i);
    if (!qty) return null;
    amount = parseQuantity(qty[2], ctx);
    body = qty[1];
  }
  if (amount === null) return null;
  const tapped = m[2] || attacking ? true : undefined;
  // "a Food token and a Treasure token"
  const two = body.match(/^(\w+) token and (?:a|an|one) (tapped )?(\w+) token$/);
  const plain = body.match(/^(\w+) tokens?$/);
  if (two && ARTIFACT_TOKENS.includes(two[1]) && ARTIFACT_TOKENS.includes(two[3])) {
    ctx.last = { ref: 'CREATED' };
    return [
      { op: 'ARTIFACT_TOKEN', amount, kind: two[1].toUpperCase(), tapped, who },
      { op: 'ARTIFACT_TOKEN', amount: 1, kind: two[3].toUpperCase(), who },
    ];
  }
  if (plain?.[1] === 'Mutagen') {
    ctx.last = { ref: 'CREATED' };
    const text = '{1}, {T}, Sacrifice this token: Put a +1/+1 counter on target creature. Activate only as a sorcery.';
    return [{ op: 'TOKEN', amount, tapped, ...(who ? { who } : {}), token: { power: 0, toughness: 0, subtype: 'Mutagen', keywords: [], colors: [], artifact: true, noncreature: true, text } }];
  }
  if (plain) {
    if (!ARTIFACT_TOKENS.includes(plain[1])) return null;
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'ARTIFACT_TOKEN', amount, kind: plain[1].toUpperCase(), tapped, who }];
  }
  // "a colorless artifact token named Munitions with §0§": no size, only abilities.
  const thing = body.match(new RegExp(`^(?:legendary )?(${COLORS_LIST}) artifact tokens? named ([A-Z][\\w' -]*?) with §(\\d)§$`));
  if (thing) {
    ctx.last = { ref: 'CREATED' };
    const colors = thing[1] === 'colorless' ? [] : [COLORS[thing[1]]];
    return [{ op: 'TOKEN', amount, tapped, ...(who ? { who } : {}), token: { power: 0, toughness: 0, subtype: thing[2], keywords: [], colors, artifact: true, noncreature: true, text: ctx.quotes?.[Number(thing[3])] } }];
  }
  const c = body.match(
    new RegExp(
      `^(legendary )?(\\d+|X)/(\\d+|X) (${COLORS_LIST}(?:(?:, and |, | and )${COLORS_LIST})*) ([A-Z][A-Za-z'-]*(?: [A-Z][A-Za-z'-]*)*) (artifact |enchantment )?creature tokens?(?: named [A-Z][\\w ,'~-]+?)?(?: with (${KW_LIST})(?= and §|$))?(?: (?:with|and) §(\\d)§)?$`
    )
  );
  if (!c) return null;
  const isX = c[2] === 'X' || c[3] === 'X';
  const size = isX ? amountOf('x', ctx) : undefined;
  if (isX && (size === null || c[2] !== c[3])) return null;
  ctx.last = { ref: 'CREATED' };
  const token: ScriptOp = {
    op: 'TOKEN',
    amount,
    tapped,
    ...(attacking ? { attacking } : {}),
    ...(who ? { who } : {}),
    token: {
      power: isX ? 0 : Number(c[2]),
      toughness: isX ? 0 : Number(c[3]),
      ...(size !== undefined && size !== null ? { size } : {}),
      subtype: c[5],
      artifact: c[6]?.startsWith('artifact') || undefined,
      enchantment: c[6]?.startsWith('enchantment') || undefined,
      colors: [...c[4].matchAll(new RegExp(COLOR, 'g'))].map((x) => COLORS[x[0]]),
      keywords: c[7] ? keywordsOf(c[7]) : [],
      ...(c[8] ? { text: ctx.quotes?.[Number(c[8])] } : {}),
    },
  };
  return [token, ...extra];
}

const DURATION = 'until end of turn';

const RESTRICTIONS: Array<[RegExp, string]> = [
  [/^can't be blocked this turn$/i, "Can't Be Blocked"],
  [/^can't be blocked this turn except by two or more creatures$/i, 'Menace'],
  [/^can't block this turn$/i, "Can't Block"],
  [/^can't attack this turn$/i, "Can't Attack"],
  [/^can't attack or block this turn$/i, "Can't Attack|Can't Block"],
  [/^attacks? this (?:turn|combat) if able$/i, 'Must Attack'],
  [/^can't be blocked this turn except by creatures with haste$/i, "Can't Be Blocked Except By Haste"],
  [/^must be blocked this turn if able$/i, 'Must Be Blocked'],
  [/^blocks? ~ this (?:turn|combat) if able$/i, 'Must Block ~'],
  [/^can't block ~ this turn$/i, "Can't Block ~"],
];

const CAN_SCALE = ['COPY_SPELL', 'TOKEN', 'ARTIFACT_TOKEN', 'COPY_TOKEN', 'COUNTERS', 'DRAW', 'DISCARD', 'MILL', 'GAIN_LIFE', 'LOSE_LIFE', 'DAMAGE', 'SCRY', 'SURVEIL', 'POISON', 'ENERGY', 'EDICT', 'ADD_MANA', 'EXILE_TOP'];

/** "Search your library for ..." up to the shuffle. */
function parseSearch(text: string, ctx: Context): ScriptOp[] | null {
  let clean = text;
  let who: ScriptPlayers | undefined;
  const theirs = clean.match(/^(.+?) (?:may )?search(?:es)? their library for (.+)$/i);
  if (theirs) {
    const p = parsePlayers(theirs[1], ctx);
    if (!p) return null;
    who = p;
    clean = `search your library for ${theirs[2].replace(/\b(put|reveal|shuffle)s\b/gi, '$1')}`;
  }
  let m = clean.match(
    /^search your library for (a|an|any number of|up to (?:one|two|three|four|five|six|x|that many)|x) (.*?)cards?( with (?:mana value|power) (?:\d+|x)(?: or (?:less|greater))?| with mana cost \{\w+\}(?: or \{\w+\})*| with a basic land type| with flash)?,? (?:reveal (?:it|that card|them|those cards), )?(?:and )?put (?:it|that card|them|those cards) (into your hand|onto the battlefield(?: tapped)?|into your graveyard)(?:,? then shuffle| and shuffle)$/i
  );
  if (m) {
    const filter = parseCardFilter(`${m[2].trim()}${m[3] ?? ''}`);
    const amount = /^any/i.test(m[1]) ? 99 : amountOf(m[1].replace(/^up to /i, ''), ctx);
    if (!filter || amount === null) return null;
    const to = /hand/i.test(m[4]) ? 'HAND' : /graveyard/i.test(m[4]) ? 'GRAVEYARD' : /tapped/i.test(m[4]) ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD';
    if (to.startsWith('BATTLEFIELD')) ctx.last = { ref: 'CREATED' };
    return [{ op: 'MOVE_CARD', from: 'LIBRARY', to, filter, amount, optional: true, ...(who ? { who } : {}) }];
  }
  if (/^search your library for a room card that doesn't have the same name as a room you control, reveal it, put it into your hand(?:, then shuffle)?$/i.test(clean)) {
    return [{ op: 'MOVE_CARD', from: 'LIBRARY', to: 'HAND', filter: { types: [], subtypes: ['Room'] }, amount: 1, optional: true, newName: true }];
  }
  clean = clean.replace(/^(search your library and\/or graveyard .+)\. if you search your library this way, shuffle$/i, '$1');
  clean = clean.replace(/^(search your library and\/or graveyard for a card named .+?) and (put it )/i, '$1, $2');
  m = clean.match(/^search your library and\/or graveyard for (?:a|an) (.*?)card( with mana value (?:\d+|x) or less)?(?:, reveal it,)? (?:and |then )?put it (into your hand|onto the battlefield(?: tapped)?)$/i);
  const either = m && parseCardFilter(`${m[1].trim()}${m[2] ?? ''}`);
  if (m && either) {
    const to = /hand/i.test(m[3]) ? 'HAND' : /tapped/i.test(m[3]) ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD';
    if (to !== 'HAND') ctx.last = { ref: 'CREATED' };
    return [{ op: 'MOVE_CARD', from: 'LIBRARY', to, filter: either, amount: 1, optional: true, orGraveyard: true }];
  }
  m = clean.match(/^search your library( and\/or graveyard)? for a card named (.+?), (?:reveal it, )?(?:and |then )?put it (into your hand|onto the battlefield(?: tapped)?)(?:,? then shuffle)?$/i);
  if (m) {
    const to = /hand/i.test(m[3]) ? 'HAND' : /tapped/i.test(m[3]) ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD';
    if (to !== 'HAND') ctx.last = { ref: 'CREATED' };
    return [{ op: 'MOVE_CARD', from: 'LIBRARY', to, filter: { types: [], subtypes: [], name: m[2] }, amount: 1, optional: true, ...(m[1] ? { orGraveyard: true } : {}) }];
  }
  m = clean.match(/^search your library for (?:a|an) (.*?)card( with (?:mana value|power) (?:\d+|x)(?: or (?:less|greater))?| with a basic land type)?,(?: reveal it,)? then shuffle and put (?:it|that card|the card) on top$/i);
  if (m) {
    const filter = parseCardFilter(`${m[1].trim()}${m[2] ?? ''}`);
    return filter && [{ op: 'MOVE_CARD', from: 'LIBRARY', to: 'LIBRARY_TOP', filter, amount: 1, optional: true }];
  }
  m = clean.match(/^search your library for an? (.+?) card and an? (.+?) card, put them onto the battlefield( tapped)?(?:, then shuffle)?$/i);
  if (m) {
    const [a, b] = [parseCardFilter(m[1]), parseCardFilter(m[2])];
    const to = m[3] ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD';
    return a && b && [a, b].map((filter): ScriptOp => ({ op: 'MOVE_CARD', from: 'LIBRARY', to, filter, amount: 1, optional: true }));
  }
  m = clean.match(/^search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle$/i);
  if (m) {
    const filter: CardFilter = { types: ['land'], subtypes: [], basic: true };
    return [
      { op: 'MOVE_CARD', from: 'LIBRARY', to: 'BATTLEFIELD_TAPPED', filter, amount: 1, optional: true },
      { op: 'MOVE_CARD', from: 'LIBRARY', to: 'HAND', filter, amount: 1, optional: true },
    ];
  }
  return null;
}

const LANDS = 'plains|island|swamp|mountain|forest';

function parseSimple(raw: string, ctx: Context): ScriptOp[] | null {
  let text = raw
    .trim()
    .replace(/^then,? /i, '')
    .replace(/^this spell (?=deals )/i, '~ ')
    .replace(/^you (?=(?:return|put|create|exile|search|destroy|tap|untap|attach|transform|copy|counter|add) )/i, '')
    .replace(/\b(it|they|that creature|you control) also (?=gets?|gains?)/i, '$1 ')
    .replace(/ cards each with (?=mana value|power)/i, ' cards with ')
    .replace(/^you (?=(?:scry|surveil) )/i, '')
    .replace(/ until end of combat$/i, ` ${DURATION}`)
    .replace(/^until end of turn, (.+?)(, where x is .+)?$/i, `$1 ${DURATION}$2`)
    .replace(/^until your next turn, (.+ (?:gets?|gains?|has|have) .+)$/i, '$1 until your next turn')
    .replace(/^(.+?) (?:instead|as well|too)$/i, '$1')
    // "for each creature destroyed this way" needs those words.
    .replace(/^((?!.*\b(?:for each|number of|equal to) ).+?) this way$/i, '$1')
    .replace(/protection from each color/i, 'protection from white, protection from blue, protection from black, protection from red, and protection from green')
    .replace(/^(.+? loses? (?:hexproof|shroud|indestructible|hexproof and shroud|hexproof and indestructible)) and can't have .+?( until end of turn)$/i, '$1$2');
  if (!text) return [];
  if (/^(?:it's|they're|he's|she's|that land is|those lands are) still (?:an? )?[a-z]+$/i.test(text)) return [];
  if (/^(?:it|they|that creature|the creature|this spell|that spell|~|(?:a|the) (?:creature|permanent)s? destroyed this way) can't be (?:regenerated|countered)$/i.test(text)) return [];
  if (/^this ability (?:costs|triggers) /i.test(text)) return null;
  if (/^you may choose new targets for (?:the|that) cop(?:y|ies)$/i.test(text)) return [];
  if (/^(?:you )?(?:reveal|look at) (?:it|that card|your hand)$/i.test(text)) return [];
  if (/^(?:if you search your library this way, |then that player )?shuffles?$/i.test(text) && !/^shuffle$/i.test(text)) return [];
  if (/^(?:the|this) damage can't be prevented$/i.test(text)) return [];
  if (/^put target spell into its owner's library second from the top$/i.test(text)) return [{ op: 'COUNTER_SPELL', filter: '', to: 'LIBRARY_SECOND', bounce: true }];
  const saved = save(ctx);
  const undo = (): null => restore(ctx, saved);

  const later =
    text.match(/^(.+?) (at the beginning of the next turn's upkeep|at the beginning of your next upkeep|at the beginning of the next end step|at end of combat)$/i) ??
    text.match(/^(at the beginning of the next turn's upkeep|at the beginning of your next upkeep|at the beginning of the next end step|at end of combat), (.+)$/i);
  if (later) {
    const front = /^at /i.test(later[1]) && !/^at /i.test(later[2]);
    const [what, when] = front ? [later[2], later[1]] : [later[1], later[2]];
    // "Whenever a creature dies, return that card to the battlefield at the beginning of the next end step".
    if (ctx.trigger && ctx.last?.ref === 'EVENT' && /^return (?:it|that card|~) to /i.test(what)) {
      const then = parseSentence(what, ctx);
      if (then?.length) return [{ op: 'DELAY', at: 'END_STEP', then }];
    }
    const leaves = /end step/i.test(when) ? what.match(/^(sacrifice|exile|return) (.+?)(?: to (?:its|their) owner(?:'s|s') hands?)?$/i) : null;
    if (leaves) {
      // Belongs to the exile before it (see `parseEffect`).
      if (/ to the battlefield/i.test(leaves[2])) return undo();
      const on = parseRef(leaves[2], ctx);
      return on ? [{ op: 'LEAVE_AT_END', on, to: /^sac/i.test(leaves[1]) ? 'SACRIFICE' : /^exile/i.test(leaves[1]) ? 'EXILE' : 'HAND' }] : undo();
    }
    if (when) {
      const then = parseSentence(what, ctx);
      const at = /next turn's/i.test(when) ? 'UPKEEP' : /your next/i.test(when) ? 'YOUR_UPKEEP' : /combat/i.test(when) ? 'END_COMBAT' : 'END_STEP';
      return then && then.length > 0 ? [{ op: 'DELAY', at, then }] : undo();
    }
  }
  const support = text.match(/^support (\d+|x)$/i);
  // CR 701.33: a permanent never supports itself.
  if (support) return parseSimple(`put a +1/+1 counter on each of up to ${Object.keys(NUMBERS).find((w) => NUMBERS[w] === Number(support[1]) && w.length > 2) ?? support[1]} ${ctx.isSpell ? '' : 'other '}target creatures`, ctx);
  const where = text.match(/^(.+?),? where x is (.+)$/i);
  if (where) {
    const x = parseQuantity(where[2], ctx);
    if (!x) return undo();
    ctx.x = x;
    text = where[1];
  }
  if (/^for each token you control that entered this turn, create a token that's a copy of it$/i.test(text)) {
    return [{ op: 'COPY_TOKEN', amount: 1, on: { ref: 'EACH', filter: { types: [], subtypes: [], token: true, controller: 'YOU', enteredThisTurn: true } }, keywords: [] }];
  }
  if (/^return the top creature card of your graveyard to the battlefield$/i.test(text)) {
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'BATTLEFIELD', filter: { types: ['creature'], subtypes: [] }, amount: 1, top: true }];
  }
  const anyYard = text.match(/^put (a|up to one) (?:target )?(.*?)card from a graveyard onto the battlefield( tapped)?(?: under your control)?$/i);
  if (anyYard) {
    const filter = parseCardFilter(anyYard[2].trim());
    ctx.last = { ref: 'CREATED' };
    return filter ? [{ op: 'MOVE_CARD', from: 'ANY_GRAVEYARD', to: anyYard[3] ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD', filter, amount: 1, ...(/^up/i.test(anyYard[1]) ? { optional: true } : {}) }] : undo();
  }
  const sized = text.match(/^((?:destroy|exile) (?:each|all) .+? with mana value) equal to (the number of .+)$/i);
  if (sized) {
    const amount = parseQuantity(sized[2], ctx);
    const then = amount !== null && parseSimple(`${sized[1]} x`, ctx);
    return then ? [{ op: 'SET_X', amount: amount!, then }] : undo();
  }
  if (/^you and permanents you control gain hexproof until end of turn$/i.test(text) || /^you gain hexproof until end of turn$/i.test(text)) {
    const mine: ScriptOp = { op: 'PUMP', power: 0, toughness: 0, keywords: ['Hexproof'], on: { ref: 'EACH', filter: { types: [], subtypes: [], controller: 'YOU' } } };
    return [{ op: 'UNTOUCHABLE', hexproof: true, until: 'TURN' }, ...(/permanents/i.test(text) ? [mine] : [])];
  }
  if (/^for each color among permanents you control, add one mana of that color$/i.test(text)) return [{ op: 'ADD_MANA', mana: '', amount: 1, perColor: 'EACH' }];
  const spellBack = text.match(/^return target (.*?)spell(?: you don't control)? to its owner's hand$/i);
  if (spellBack) {
    const ops = parseSimple(`counter target ${spellBack[1]}spell`, ctx);
    return ops?.[0].op === 'COUNTER_SPELL' ? [{ ...ops[0], to: 'HAND', bounce: true }] : undo();
  }
  if (/^the ring tempts you$/i.test(text)) return [{ op: 'TEMPT' }];
  const mineToo = text.match(/^(.+? deals? \d+ damage) to you and each (creature you control)$/i);
  if (mineToo) {
    const [me, them] = [parseSimple(`${mineToo[1]} to you`, ctx), parseSimple(`${mineToo[1]} to each ${mineToo[2]}`, ctx)];
    return me && them ? [...me, ...them] : undo();
  }
  if (/^~ may hit past its blockers$/i.test(text)) return [{ op: 'AS_UNBLOCKED' }];
  if (/^you have no maximum hand size for the rest of the game$/i.test(text)) return [{ op: 'EMBLEM', text: 'You have no maximum hand size.' }];
  const rot = text.match(/^(?:(.+?) )?blights? (\d+|x)$/i);
  if (rot) {
    const who = parsePlayers(rot[1] ?? 'you', ctx);
    const amount = amountOf(rot[2], ctx);
    return who && amount !== null ? [{ op: 'BLIGHT', who, amount }] : undo();
  }
  const many = text.match(new RegExp(`^add (${NUM}) \\{([WUBRGC])\\}$`, 'i'));
  if (many) {
    const amount = amountOf(many[1], ctx);
    return amount === null ? undo() : [{ op: 'ADD_MANA', mana: `{${many[2].toUpperCase()}}`, amount }];
  }
  const paired = text.match(/^add \{([WUBRG])\} or \{([WUBRG])\} for each (.+)$/i);
  if (paired) {
    const amount = readAmount(`the number of ${paired[3]}`, ctx) ?? readAmount(paired[3], ctx);
    return amount === null ? undo() : [{ op: 'ADD_MANA', mana: '', amount, pair: [paired[1], paired[2]].map((c) => c.toUpperCase() as Color) }];
  }
  const pair = text.match(/^add (one|two|three|four|five|six|seven|x) mana in any combination of \{([WUBRG])\} and\/or \{([WUBRG])\}$/i);
  if (pair) {
    const amount = amountOf(pair[1], ctx);
    return amount === null ? undo() : [{ op: 'ADD_MANA', mana: '', amount, pair: [pair[2], pair[3]].map((c) => c.toUpperCase() as Color) }];
  }
  // A finality counter: if it would die, it is exiled instead (CR 122.1h).
  const final = text.match(/^((?:return|put) .+ (?:to|onto) the battlefield.*?) with a finality counter on it$/i);
  if (final) {
    const ops = parseSimple(final[1], ctx);
    return ops && ctx.last?.ref === 'CREATED' ? [...ops, { op: 'DIES_TO_EXILE', on: ctx.last, always: true }] : undo();
  }
  const sizedCounters = text.match(/^put a number of (\+1\/\+1|-1\/-1) counters equal to (.+?) on ((?:up to |target |each |another |~|it\b|that ).*)$/i);
  if (sizedCounters) return parseSimple(`put x ${sizedCounters[1]} counters on ${sizedCounters[3]}, where x is ${sizedCounters[2]}`, ctx) ?? undo();
  const extraCounter = text.match(/^put an additional (.+? counters? on .+)$/i);
  if (extraCounter) return parseSimple(`put a ${extraCounter[1]}`, ctx) ?? undo();
  const die = text.match(/^(?:you )?roll a d(\d+)$/i);
  if (die) return [{ op: 'ROLL', sides: Number(die[1]) }];
  const safe = text.match(/^(until your next turn, )?(?:you gain protection from everything|your life total can't change(?: and you gain protection from everything)?)( until your next turn| until end of turn)?$/i);
  if (safe && (safe[1] || safe[2])) {
    return [{ op: 'UNTOUCHABLE', until: / end of turn/i.test(safe[2] ?? '') ? 'TURN' : 'NEXT_TURN', ...(/protection/i.test(text) ? { protection: true } : {}), ...(/life total/i.test(text) ? { life: true } : {}) }];
  }
  if (/^return the exiled card to its owner's hand$/i.test(text) && !ctx.isSpell) return [{ op: 'TAKE_IMPRINTED' }];
  const both = text.match(new RegExp(`^put (.+? counters?) and (an? ${KW} counter) on (.+)$`, 'i'));
  if (both) {
    const first = parseSimple(`put ${both[1]} on ${both[3]}`, ctx);
    const second = first && parseSimple(`put ${both[2]} on it`, ctx);
    return first && second ? [...first, ...second] : undo();
  }
  const choice = text.match(new RegExp(`^(.+?) gains your choice of (${KW}(?:(?:, or |, | or )${KW})+) until end of turn$`, 'i'));
  if (choice) {
    const on = parseRef(choice[1], ctx);
    return on ? [{ op: 'CHOOSE_KEYWORD', keywords: keywordsOf(choice[2]), on }] : undo();
  }
  const mayPut = text.match(/^each player may put an? (.+?) card from their hand onto the battlefield$/i);
  if (mayPut) {
    const filter = parseCardFilter(mayPut[1]);
    return filter ? [{ op: 'MOVE_CARD', from: 'HAND', to: 'BATTLEFIELD', filter, amount: 1, optional: true, who: 'EACH_PLAYER' }] : undo();
  }
  const allOf = text.match(/^each player sacrifices all (.+?) they control( that are one or more colors)?$/i);
  if (allOf) {
    const filter = parsePermFilter(`${allOf[1]}${allOf[2] ?? ''}`);
    return filter ? [{ op: 'SACRIFICE', on: { ref: 'EACH', filter } }] : undo();
  }
  const perRival = text.match(/^for each opponent, (.*\bup to one target .+? (?:that player|they) controls?\b.*)$/i);
  if (perRival) return parseSimple(perRival[1].replace(/\bup to one target (.+?) (?:that player|they) controls?\b/i, "one rival's $1"), ctx) ?? undo();
  const earth = text.match(/^earthbend (\d+|x)$/i);
  if (earth) {
    const amount = amountOf(earth[1], ctx);
    if (amount === null) return undo();
    const on: ScriptRef = { ref: 'TARGET', slots: addTargets(ctx, { filter: { types: ['land'], subtypes: [], controller: 'YOU' } }) };
    ctx.last = on;
    return [
      { op: 'ANIMATE', power: 0, toughness: 0, keywords: ['Haste'], on, forever: true },
      { op: 'COUNTERS', amount, counter: 'plusOne', on },
      { op: 'COMES_BACK', on },
    ];
  }
  const eachRival = text.match(/^for each opponent, (create .+ attacking that (?:player|opponent)(?: or a planeswalker they control)?)$/i);
  if (eachRival) {
    const made = parseTokens(eachRival[1], ctx);
    return made?.length === 1 && made[0].op === 'TOKEN' ? [{ ...made[0], amount: { of: 'OPPONENTS', times: 1 } }] : undo();
  }
  const forEach = text.match(/^(.+?) for each (.+)$/i) ?? text.match(/^for each (.+?), (.+)$/i);
  if (forEach && !/ gets? [+-]\d+\/[+-]\d+(?: and .*)?(?: until end of turn)? for each /i.test(text)) {
    const front = /^for each /i.test(text);
    const countText = front ? forEach[1] : forEach[2];
    const baseText = front ? forEach[2] : forEach[1];
    const base = parseSimple(baseText, ctx);
    // "Each opponent loses 1 life for each creature card in that player's graveyard": counted for each of them.
    const yard = base?.length === 1 && ['LOSE_LIFE', 'GAIN_LIFE', 'MILL'].includes(base[0].op) ? countText.match(/^(.*?)cards? in (?:that player's|their) graveyard$/i) : null;
    const cards = yard && parseCardFilter(yard[1]);
    const count: ScriptAmount | null = yard ? cards && { of: 'GRAVEYARD', times: 1, that: true, ...(yard[1].trim() ? { cards } : {}) } : parseCount(countText, ctx);
    if (!count || typeof count === 'number') return undo();
    if (!base || base.length !== 1 || !('amount' in base[0]) || typeof base[0].amount !== 'number' || !CAN_SCALE.includes(base[0].op)) return undo();
    // "Draw a card for each creature you control ... Those creatures gain ...".
    if (!ctx.last && count.of === 'COUNT' && count.filter) ctx.last = { ref: 'EACH', filter: count.filter };
    return [{ ...base[0], amount: { ...count, times: base[0].amount } } as ScriptOp];
  }
  const forEachPump = text.match(/^(.+?) gets? ([+-])(\d+)\/([+-])(\d+)(?: until end of turn)? for each (.+?)(?: until end of turn)?$/i);
  if (forEachPump && / until end of turn/i.test(text)) {
    const on = parseRef(forEachPump[1], ctx);
    const count = parseCount(forEachPump[6], ctx);
    if (!on || !count || typeof count === 'number') return undo();
    const side = (sign: string, n: string): ScriptAmount => (Number(n) === 0 ? 0 : { ...count, times: (sign === '-' ? -1 : 1) * Number(n) });
    return [{ op: 'PUMP', power: side(forEachPump[2], forEachPump[3]), toughness: side(forEachPump[4], forEachPump[5]), keywords: [], on }];
  }

  const one = (op: ScriptOp | null | undefined): ScriptOp[] | null => (op ? [op] : undo());
  if (/^create its myriad tokens$/i.test(text)) return [{ op: 'MYRIAD' }, { op: 'DELAY', at: 'END_COMBAT', then: [{ op: 'EXILE', on: { ref: 'CREATED' } }] }];
  let m: RegExpMatchArray | null;

  if (/^shuffle your graveyard into your library$/i.test(text)) return [{ op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'LIBRARY_SHUFFLE', filter: { types: [], subtypes: [] }, amount: 99, all: true }];
  if (/^(?:create|.{2,40}? creates?) /i.test(text)) return parseTokens(text, ctx) ?? undo();
  if (/^investigate$/i.test(text)) return [{ op: 'ARTIFACT_TOKEN', amount: 1, kind: 'CLUE' }];
  if ((m = text.match(/^(.+?) investigates$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'ARTIFACT_TOKEN', amount: 1, kind: 'CLUE', who });
  }
  if (/^clash with (?:an opponent|defending player)$/i.test(text)) return [{ op: 'FLIP', win: [], lose: [], clash: true }];
  if ((m = text.match(/^switch (.+?)'s power and toughness until end of turn$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'SWITCH_PT', on });
  }
  if ((m = text.match(new RegExp(`^untap up to (${NUM}) (.+)$`, 'i'))) && !/^target /i.test(m[2])) {
    const upTo = amountOf(m[1], ctx);
    const filter = parsePermFilter(m[2]);
    return one(upTo !== null && filter ? { op: 'UNTAP', on: { ref: 'EACH', filter: { controller: 'YOU', ...filter, tapped: true }, upTo } } : null);
  }
  if ((m = text.match(/^(.+?) can attack this turn as though (?:it|they) didn't have defender$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'LOSE_KEYWORDS', on, keywords: ['Defender'] });
  }
  if ((m = text.match(/^(target player|target opponent|that player) gains control of (.+)$/i))) {
    const who = parsePlayers(m[1], ctx);
    const on = who && parseRef(m[2], ctx);
    return one(who && on ? { op: 'GAIN_CONTROL', who, on, until: 'FOREVER' } : null);
  }
  if (/^investigate twice$/i.test(text)) return [{ op: 'ARTIFACT_TOKEN', amount: 2, kind: 'CLUE' }];
  if (/search(?:es)? (?:your|their) library/i.test(text)) return parseSearch(text, ctx) ?? undo();

  // ── Counters ──────────────────────────────────────────────────────────────────────────────
  if ((m = text.match(new RegExp(`^put (${NUM}|that many) (additional )?(${COUNTER}) counters? on (.+)$`, 'i')))) {
    const amount = /that many/i.test(m[1]) ? parseQuantity('that many', ctx) : amountOf(m[1], ctx);
    const on = parseRef(m[4], ctx);
    return one(amount !== null && on ? { op: 'COUNTERS', amount, counter: counterOf(m[3]), on } : null);
  }
  if ((m = text.match(new RegExp(`^put a number of (${COUNTER}) counters on (.+?) equal to (.+)$`, 'i')))) {
    const on = parseRef(m[2], ctx);
    const amount = on && parseQuantity(m[3], ctx);
    return one(on && amount ? { op: 'COUNTERS', amount, counter: counterOf(m[1]), on } : null);
  }
  if ((m = text.match(new RegExp(`^remove (${NUM}|all|that many) (${COUNTER}) counters? from (.+)$`, 'i')))) {
    const amount = /all/i.test(m[1]) ? 'ALL' : amountOf(m[1], ctx);
    const on = parseRef(m[3], ctx);
    return one(amount !== null && on ? { op: 'REMOVE_COUNTERS', amount, counter: counterOf(m[2]), on } : null);
  }
  if ((m = text.match(/^double the number of each kind of counter on (.+)$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'DOUBLE_COUNTERS', on, all: true });
  }
  if ((m = text.match(/^((?:another )?target creature) becomes an? (\w+ )?([A-Z][a-z]+) with base power and toughness (\d+)\/(\d+)( until end of turn)$/))) return parseSimple(`${m[1]} becomes a ${m[4]}/${m[5]} ${m[2] ?? ''}${m[3]} creature${m[6]}`, ctx);
  if ((m = text.match(/^(target opponent|target player|each opponent|each player) mills half their library, rounded (up|down)$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'MILL', who, amount: { of: 'LIBRARY', times: 1, half: m[2].toUpperCase() as 'UP' | 'DOWN' } });
  }
  if ((m = text.match(/^return one or two target (.+? cards)(?: each)?( with .+?)? from your graveyard to (.+)$/i))) return parseSimple(`return up to two target ${m[1]}${m[2] ?? ''} from your graveyard to ${m[3]}`, ctx);
  if ((m = text.match(/^hideaway (\d+)$/i))) return [{ op: 'HIDEAWAY', amount: Number(m[1]) }];
  if (/^(?:you may )?play the exiled card without paying its mana cost$/i.test(text)) return [{ op: 'PLAY_HIDDEN' }];
  if (/^put ~ into its owner's library seventh from the top$/i.test(text)) return [{ op: 'TUCK', to: 'SEVENTH', on: { ref: 'SELF' } }];
  if (/^put those counters on ~$/i.test(text)) return [{ op: 'MOVE_COUNTERS', from: { ref: 'EVENT' }, to: { ref: 'SELF' } }];
  if ((m = text.match(/^move all counters from ~ onto (target .+)$/i))) {
    const to = parseRef(m[1], ctx);
    return one(to && { op: 'MOVE_COUNTERS', from: { ref: 'SELF' }, to });
  }
  if (/^put the exiled card into its owner's hand$/i.test(text)) return [{ op: 'HIDDEN_TO_HAND' }];
  if (/^unattach ~$/i.test(text)) return [{ op: 'UNATTACH' }];
  if ((m = text.match(/^exchange control of two target (.+)$/i))) {
    const filter = parsePermFilter(m[1]);
    const [a, b] = filter ? addTargets(ctx, { filter }, 2) : [];
    return one(filter && { op: 'SWAP_CONTROL', a: { ref: 'TARGET', slots: [a] }, b: { ref: 'TARGET', slots: [b] } });
  }
  if ((m = text.match(/^(target opponent|target player|each opponent|each player) sacrifices half the (.+?) they control(?: of their choice)?, rounded up$/i))) {
    const who = parsePlayers(m[1], ctx);
    const filter = parsePermFilter(m[2]);
    return one(who && filter && { op: 'EDICT', who, filter, amount: 0, half: true });
  }
  if ((m = text.match(/^choose an? (.+ you control)$/i))) {
    const filter = parsePermFilter(m[1]);
    if (!filter) return undo();
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'PICK_ONE', filter }];
  }
  if ((m = text.match(/^(?:you may )?tap or untap (target .+)$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'TAP_OR_UNTAP', on });
  }
  if ((m = text.match(/^exchange control of (target .+?) and ((?:another )?target .+)$/i))) {
    const a = parseRef(m[1], ctx);
    const b = a && parseRef(m[2], ctx);
    return one(a && b && { op: 'SWAP_CONTROL', a, b });
  }
  if ((m = text.match(/^(.+?) loses all abilities and becomes an? (?:\w+ )?([A-Z][a-z]+) creature with base power and toughness (\d+)\/(\d+)$/))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'RESHAPE', on, subtype: m[2], power: Number(m[3]), toughness: Number(m[4]) });
  }
  if ((m = text.match(/^return (an?|two|three) (.*?)cards? at random from your graveyard to (your hand|the battlefield)$/i))) {
    const filter = parseCardFilter(m[2].trim());
    return one(filter && { op: 'MOVE_CARD', from: 'GRAVEYARD', to: /hand/i.test(m[3]) ? 'HAND' : 'BATTLEFIELD', filter, amount: amountOf(m[1], ctx) ?? 1, random: true });
  }
  if ((m = text.match(/^double the number of \+1\/\+1 counters on (.+)$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'DOUBLE_COUNTERS', on });
  }
  if ((m = text.match(new RegExp(`^put an? (${KW}) counter on (.+)$`, 'i')))) {
    const on = parseRef(m[2], ctx);
    return one(on && { op: 'KEYWORD_COUNTER', keyword: titleCase(m[1]), on });
  }

  // ── Power, toughness and abilities ────────────────────────────────────────────────────────
  if ((m = text.match(new RegExp(`^(.+?) gets? ([+-])(\\d+|x)/([+-])(\\d+|x)(?:(?: and|,) gains? (${KW_LIST}))? until (?:end of turn|your next turn)$`, 'i'))) && !/ (?:gains?|has|have) /i.test(m[1])) {
    const on = parseRef(m[1], ctx);
    const part = (sign: string, word: string): ScriptAmount | null => {
      const n = amountOf(word, ctx);
      return n === null || sign === '+' ? n : negate(n);
    };
    const power = part(m[2], m[3]);
    const toughness = part(m[4], m[5]);
    return one(on && power !== null && toughness !== null ? { op: 'PUMP', power, toughness, keywords: m[6] ? keywordsOf(m[6]) : [], on } : null);
  }
  if ((m = text.match(new RegExp(`^(.+?) (?:gains?|has|have) (${KW_LIST})(?: and gets? ([+-](?:\\d+|x))/([+-](?:\\d+|x)))?( until end of turn| until your next turn)?$`, 'i')))) {
    const on = parseRef(m[1], ctx);
    // Without a duration it stays: "Return target creature card to the battlefield. It gains haste."
    if (on && !m[5] && !/^¤/.test(m[2]) && on.ref !== 'CREATED' && !/^~ gains haste$/i.test(text) && !(on.ref === 'EVENT' && /^\w+ gains haste$/i.test(text))) return undo();
    const part = (word: string | undefined): ScriptAmount | null => {
      const n = word ? amountOf(word.slice(1), ctx) : 0;
      return n === null || !word?.startsWith('-') ? n : negate(n);
    };
    const [power, toughness] = [part(m[3]), part(m[4])];
    return one(on && power !== null && toughness !== null ? { op: 'PUMP', power, toughness, keywords: keywordsOf(m[2]), on, ...(m[5] ? {} : { forever: true }) } : null);
  }
  if ((m = text.match(/^double (.+?)'s power(?: and toughness)? until end of turn$/i)) || (m = text.match(/^double the power(?: and toughness)? of (.+?) until end of turn$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'DOUBLE_POWER', on, ...(/and toughness/i.test(text) ? { toughness: true } : {}) });
  }
  if ((m = text.match(new RegExp(`^(.+?) (?:has|have) base power and toughness (\\d+|x)/(\\d+|x)(?: and gains? (${KW_LIST}|all creature types))? until end of turn$`, 'i')))) {
    const on = parseRef(m[1], ctx);
    const power = amountOf(m[2], ctx);
    const toughness = amountOf(m[3], ctx);
    return one(on && power !== null && toughness !== null ? { op: 'SET_BASE', power, toughness, on, keywords: /all creature/i.test(m[4] ?? '') ? ['Changeling'] : m[4] ? keywordsOf(m[4]) : [] } : null);
  }
  if ((m = text.match(new RegExp(`^(.+?) loses? (all abilities|${KW_LIST}) until end of turn$`, 'i')))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'LOSE_KEYWORDS', on, keywords: /^all/i.test(m[2]) ? 'ALL' : keywordsOf(m[2]) });
  }
  if ((m = text.match(/^(.+?) loses? all abilities for as long as (?:~ remains on the battlefield|you control ~)$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'LOSE_KEYWORDS', on, keywords: 'ALL', until: 'SOURCE' });
  }
  for (const [rx, what] of RESTRICTIONS) {
    const at = text.search(new RegExp(rx.source.slice(1), 'i'));
    if (at < 2 || !rx.test(text.slice(at))) continue;
    const on = parseRef(text.slice(0, at), ctx);
    return one(on && { op: 'RESTRICT', what, on });
  }
  if ((m = text.match(/^(.+?) (?:doesn't|don't) untap during (?:its|their) controller(?:'s|s') next untap steps?$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'RESTRICT', what: 'Skip Untap', on });
  }

  // ── Cards and life ────────────────────────────────────────────────────────────────────────
  if (/^(?:.+ )?discards? (?:(?:their|your) hand|all the cards in (?:their|your) hand)$/i.test(text)) {
    const who = parsePlayers(text.replace(/ ?discards? (?:(?:their|your) hand|all the cards in (?:their|your) hand)$/i, ''), ctx);
    return one(who && { op: 'DISCARD_HAND', who });
  }
  if ((m = text.match(new RegExp(`^(.*?) ?\\b(draw|discard|mill)s? (${NUM}|(?:twice )?that many) (?:additional )?cards?( at random)?$`, 'i')))) {
    const who = parsePlayers(m[1], ctx);
    const amount = amountOf(m[3], ctx);
    if (/^discard$/i.test(m[2])) ctx.movedCard = amount === 1;
    return one(who && amount !== null ? { op: m[2].toUpperCase() as 'DRAW' | 'DISCARD' | 'MILL', amount, who, ...(m[4] ? { random: true } : {}) } : null);
  }
  if ((m = text.match(/^(.*?) ?\b(draw|discard|mill)s? cards equal to (.+)$/i))) {
    const who = parsePlayers(m[1], ctx);
    const amount = parseQuantity(m[3], ctx);
    return one(who && amount !== null ? { op: m[2].toUpperCase() as 'DRAW' | 'DISCARD' | 'MILL', amount, who } : null);
  }
  if ((m = text.match(new RegExp(`^(.*?) ?\\b(gain|lose)s? (${NUM}|(?:twice )?that much) life$`, 'i')))) {
    const who = parsePlayers(m[1], ctx);
    const amount = amountOf(m[3], ctx);
    return one(who && amount !== null ? { op: /^gain/i.test(m[2]) ? 'GAIN_LIFE' : 'LOSE_LIFE', amount, who } : null);
  }
  if ((m = text.match(/^(.*?) ?\b(gain|lose)s? life equal to (.+)$/i))) {
    const who = parsePlayers(m[1], ctx);
    const amount = parseQuantity(m[3], ctx);
    return one(who && amount !== null ? { op: /^gain/i.test(m[2]) ? 'GAIN_LIFE' : 'LOSE_LIFE', amount, who } : null);
  }
  if ((m = text.match(/^(.+?) loses? half (?:their|your) life,? rounded (up|down)$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'LOSE_LIFE', who, amount: { of: 'LIFE', times: 1, half: m[2].toUpperCase() as 'UP' | 'DOWN' } });
  }
  if ((m = text.match(/^(.+?)(?:'s|r) life total becomes (\d+)$/i))) {
    const who = parsePlayers(m[1].toLowerCase() === 'you' ? 'you' : m[1], ctx);
    return one(who && { op: 'SET_LIFE', who, amount: Number(m[2]) });
  }
  if ((m = text.match(new RegExp(`^(.*?) ?\\bgets? (${NUM}) (poison counters?|experience counters?)$`, 'i')))) {
    const who = parsePlayers(m[1], ctx);
    const amount = amountOf(m[2], ctx);
    return one(who && amount !== null && /poison/i.test(m[3]) ? { op: 'POISON', amount, who } : null);
  }
  if (ctx.trigger && (m = text.match(/^(.+?) gets? that many poison counters$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'POISON', amount: { of: 'EVENT', times: 1 }, who });
  }
  if ((m = text.match(/^(?:you )?get ((?:\{E\})+)$/i))) return [{ op: 'ENERGY', amount: m[1].length / 3, who: 'YOU' }];

  // ── Damage ────────────────────────────────────────────────────────────────────────────────
  m = text.match(new RegExp(`^(.+?) deals? (${NUM}|that much) damage to (.+)$`, 'i'));
  const equal = m ? null : (text.match(/^(.+?) deals? damage equal to (.+?) to (.+)$/i) ?? text.match(/^(.+?) deals? damage to (.+?) equal to (.+)$/i));
  if (m || equal) {
    const subject = (m ?? equal!)[1];
    const swapped = !m && / deals? damage to /i.test(text);
    let by: ScriptRef | undefined;
    if (!/^(?:~|it)$/i.test(subject) || (/^it$/i.test(subject) && ctx.last && ctx.last.ref !== 'SELF')) {
      const ref = parseRef(subject, ctx);
      if (!ref) return undo();
      by = ref;
    }
    if (by) ctx.last = by;
    let amount: ScriptAmount | null = m ? (/that much/i.test(m[2]) ? parseQuantity('that much', ctx) : amountOf(m[2], ctx)) : swapped ? null : parseQuantity(equal![2], ctx);
    const to = (m ? m[3] : swapped ? equal![2] : equal![3]).trim();
    const done = (op: { to: ScriptPlayers | ScriptRef | 'ANY'; slots?: number[] } | null): ScriptOp[] | null => {
      if (!op) return undo();
      if (swapped) amount = parseQuantity(equal![3], by ? { ...ctx, last: by } : ctx);
      return amount === null ? undo() : [{ op: 'DAMAGE', amount, ...op, ...(by ? { by } : {}) }];
    };
    if (!swapped && amount === null) return undo();
    const ANY: ScriptTarget = { filter: { types: ['creature', 'planeswalker', 'battle'], subtypes: [] }, players: 'ANY' };
    if (/^(?:any target|any other target)$/i.test(to)) {
      const slots = addTargets(ctx, ANY);
      ctx.last = { ref: 'TARGET', slots };
      return done({ to: 'ANY', slots });
    }
    const barred = to.match(/^any target that isn't an? ([A-Z][a-z]+)$/);
    if (barred) return done({ to: 'ANY', slots: addTargets(ctx, { filter: { types: ['creature', 'planeswalker', 'battle'], subtypes: [], notSubtypes: [barred[1]] }, players: 'ANY' }) });
    if (/^each of one or two targets$/i.test(to)) return done({ to: 'ANY', slots: [...addTargets(ctx, ANY), ...addTargets(ctx, { ...ANY, optional: true })] });
    const many = to.match(/^each of (?:up to )?(one|two|three) (?:other )?targets?$/i);
    if (many) return done({ to: 'ANY', slots: addTargets(ctx, { ...ANY, optional: / up to /i.test(to) || undefined }, NUMBERS[many[1].toLowerCase()]) });
    const both = to.match(/^(each (?:other )?creature(?: with(?:out)? flying)?) and each (player|opponent|planeswalker)$/i);
    if (both) {
      const ref = parseRef(both[1], ctx);
      if (!ref || amount === null) return undo();
      return [
        { op: 'DAMAGE', amount, to: ref },
        /planeswalker/i.test(both[2])
          ? { op: 'DAMAGE', amount, to: { ref: 'EACH', filter: { types: ['planeswalker'], subtypes: [] } } }
          : { op: 'DAMAGE', amount, to: /player/i.test(both[2]) ? 'EACH_PLAYER' : 'EACH_OPPONENT' },
      ];
    }
    const planeswalkerToo = to.match(/^target (player|opponent) or planeswalker$/i);
    if (planeswalkerToo) {
      const players = /player/i.test(planeswalkerToo[1]) ? 'ANY' : 'OPPONENT';
      const slots = addTargets(ctx, { filter: { types: ['planeswalker'], subtypes: [] }, players });
      ctx.last = { ref: 'TARGET', slots };
      ctx.lastPlayer = { slot: slots[0] };
      return done({ to: 'ANY', slots });
    }
    if (/^that player or that planeswalker's controller$/i.test(to) && ctx.lastPlayer) return done({ to: ctx.lastPlayer });
    if (/^itself$/i.test(to)) return done({ to: by ?? { ref: 'SELF' } });
    const player = parsePlayers(to, ctx);
    if (player) return done({ to: player });
    return done(((ref) => ref && { to: ref })(parseRef(to, ctx)));
  }

  // ── Zones other than the battlefield ──────────────────────────────────────────────────────
  if ((m = text.match(new RegExp(`^exile (up to )?(${NUM} )?target (.*?)cards? from (a|a single|your|an opponent's|target player's) graveyards?$`, 'i'))) || (m = text.match(new RegExp(`^exile (up to )(${NUM} )target (.*?)cards from (graveyards)$`, 'i')))) {
    const filter = parseCardFilter(m[3]);
    const amount = m[2] ? amountOf(m[2].trim(), ctx) : 1;
    ctx.movedCard = amount === 1;
    return one(
      filter && amount !== null
        ? { op: 'MOVE_CARD', from: /your/i.test(m[4]) ? 'GRAVEYARD' : /opponent/i.test(m[4]) ? 'OPPONENT_GRAVEYARD' : 'ANY_GRAVEYARD', to: 'EXILE', filter, amount, optional: Boolean(m[1]) || undefined }
        : null
    );
  }
  if ((m = text.match(/^exile (target player|target opponent|each player|each opponent|that player)'s graveyard$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'EXILE_GRAVEYARD', who });
  }
  if (/^exile (?:all graveyards|all cards from all graveyards)$/i.test(text)) return [{ op: 'EXILE_GRAVEYARD', who: 'EACH_PLAYER' }];
  if ((m = text.match(new RegExp(`^(.+?) exiles? the top (?:(${NUM}) )?cards? of (?:their|your) library$`, 'i')))) {
    const who = parsePlayers(m[1], ctx);
    const amount = amountOf(m[2] ?? 'one', ctx);
    return one(who && who !== 'YOU' && amount !== null ? { op: 'EXILE_TOP', who, amount } : null);
  }
  if ((m = text.match(new RegExp(`^exile the top (?:(${NUM}) )?cards? of your library$`, 'i')))) {
    const amount = amountOf(m[1] ?? 'one', ctx);
    return one(amount !== null ? { op: 'IMPULSE', amount } : null);
  }
  const DEST = '(your hand|their hand|its owner\'s hand|their owners\' hands|the battlefield(?: tapped)?(?: under your control)?|(?:the )?bottom of (?:your|its owner\'s|their owners\') library(?: in any order)?|(?:the )?top of (?:your|its owner\'s) library(?: in any order)?|your library|its owner\'s library|their owners\' libraries)';
  const destination = (word: string): ScriptDestination =>
    /hand/i.test(word) ? 'HAND' : /bottom/i.test(word) ? 'LIBRARY_BOTTOM' : /top/i.test(word) ? 'LIBRARY_TOP' : /library/i.test(word) ? 'LIBRARY_SHUFFLE' : /tapped/i.test(word) ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD';
  if (
    (m = text.match(
      new RegExp(
        `^(?:return|put|shuffle) (up to )?(${NUM} )?(?:other |another )?target (.*?cards?(?: with (?:mana value|power) (?:\\d+|x)(?: or less)?)?) from (your|a|an opponent's) graveyard (?:to|onto|into|on) ${DEST}(?: with (a|an additional|two|three) \\+1/\\+1 counters? on it)?$`,
        'i'
      )
    ))
  ) {
    const filter = parseCardFilter(m[3]);
    const amount = m[2] ? amountOf(m[2].trim(), ctx) : 1;
    const to = destination(m[5]);
    if (!filter || amount === null) return undo();
    if (to.startsWith('BATTLEFIELD')) ctx.last = { ref: 'CREATED' };
    else ctx.movedCard = amount === 1 && (to === 'HAND' || to === 'LIBRARY_TOP');
    const move: ScriptOp = {
      op: 'MOVE_CARD',
      from: /your/i.test(m[4]) ? 'GRAVEYARD' : /opponent/i.test(m[4]) ? 'OPPONENT_GRAVEYARD' : 'ANY_GRAVEYARD',
      to,
      filter,
      amount,
      optional: Boolean(m[1]) || undefined,
    };
    if (!m[6]) return [move];
    return [move, { op: 'COUNTERS', counter: 'plusOne', amount: NUMBERS[m[6].split(' ')[0].toLowerCase()] ?? 1, on: { ref: 'CREATED' } }];
  }
  if ((m = text.match(new RegExp(`^return (${NUM}|all) (.*?cards?(?: with mana value (?:\\d+|x)(?: or less)?)?) from your graveyard to ${DEST}$`, 'i')))) {
    const all = /^all$/i.test(m[1]);
    const filter = parseCardFilter(m[2]);
    const amount = all ? 99 : amountOf(m[1], ctx);
    const to = destination(m[3]);
    if (to.startsWith('BATTLEFIELD')) ctx.last = { ref: 'CREATED' };
    return one(filter && amount !== null ? { op: 'MOVE_CARD', from: 'GRAVEYARD', to, filter, amount, ...(all ? { all: true } : {}) } : null);
  }
  if ((m = text.match(new RegExp(`^put (a|an|${NUM}|up to (?:one|two|three)|any number of) (.*?)cards?( with mana value (?:\\d+|x)(?: or less)?)? from your hand onto the battlefield( tapped)?$`, 'i')))) {
    const filter = parseCardFilter(`${m[2].trim()}${m[3] ?? ''}`);
    const amount = /any number/i.test(m[1]) ? 99 : amountOf(m[1].replace(/^up to /i, ''), ctx);
    ctx.last = { ref: 'CREATED' };
    return one(filter && amount !== null ? { op: 'MOVE_CARD', from: 'HAND', to: m[4] ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD', filter, amount, optional: true } : null);
  }
  if ((m = text.match(new RegExp(`^put (a|an|${NUM}) cards? from your hand on (?:the )?(top|bottom) of your library(?: in any order)?$`, 'i')))) {
    const amount = amountOf(m[1], ctx);
    return one(amount !== null ? { op: 'MOVE_CARD', from: 'HAND', to: /top/i.test(m[2]) ? 'LIBRARY_TOP' : 'LIBRARY_BOTTOM', filter: { types: [], subtypes: [] }, amount } : null);
  }
  if ((m = text.match(/^(?:return (?:~|it|this card|that card)(?: from your graveyard)? to (your hand|its owner's hand|the battlefield(?: tapped)?)(?: under (?:your|its owner's) control)?)(?: with (a|two) ([+-]1\/[+-]1) counters? on it)?$/i)) && (!ctx.last || ctx.last.ref === 'SELF' || /^return (?:~|this card) from your graveyard/i.test(text))) {
    if (ctx.copied && /^return it to its owner's hand$/i.test(text)) return [{ op: 'RETURN_COPIED' }];
    if (/^return ~ to its owner's hand$/i.test(text) || (/hand/i.test(m[1]) && /^return ~ to your hand$/i.test(text))) return [{ op: 'BOUNCE', on: { ref: 'SELF' } }];
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'RETURN_SELF', to: /hand/i.test(m[1]) ? 'HAND' : /tapped/i.test(m[1]) ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD', ...(m[2] ? { counters: NUMBERS[m[2].toLowerCase()], ...(m[3].startsWith('-') ? { counter: 'minusOne' as const } : {}) } : {}) }];
  }
  if (ctx.trigger && ctx.last?.ref === 'EVENT' && (m = text.match(/^return (?:it|that card) to the battlefield( tapped)? under (your|its owner's) control( with a \+1\/\+1 counter on it)?$/i))) {
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'RETURN_DEAD', yours: /^your$/i.test(m[2]), ...(m[1] ? { tapped: true } : {}), ...(m[3] ? { counters: 1 } : {}) }];
  }
  if (ctx.trigger && ctx.seenCards && (m = text.match(/^put (them|one of them|it|that card) onto the battlefield( tapped)?(?: under your control)?$/i))) {
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'YARD_TO_FIELD', ...(m[2] ? { tapped: true } : {}), ...(/^one/i.test(m[1]) ? { one: true } : {}) }];
  }
  if (/^(?:you )?shuffle(?: your library)?$/i.test(text)) return [{ op: 'SHUFFLE', who: 'YOU' }];
  if ((m = text.match(/^(each player|you|target player) shuffles? (?:their|your) hand and graveyard into (?:their|your) library$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'WHEEL', who, into: 'LIBRARY', draw: 0 });
  }

  // ── Permanents ────────────────────────────────────────────────────────────────────────────
  if ((m = text.match(/^exile (.+?),? then return (?:it|that card|them|those cards) to the battlefield( tapped)? under (your|its owner's|their owners'|their owner's) control$/i))) {
    const on = parseRef(m[1], ctx);
    if (!on) return undo();
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'BLINK', on, ...(m[2] ? { tapped: true } : {}), ...(/your/i.test(m[3]) ? { yours: true } : {}) }];
  }
  if ((m = text.match(/^exile (.+?) until ~ leaves the battlefield$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'EXILE_UNTIL_LEAVES', on });
  }
  if ((m = text.match(/^sacrifice any number of (.+)$/i))) {
    const filter = parsePermFilter(m[1]);
    ctx.counted = true;
    return one(filter && { op: 'EDICT', who: 'YOU', filter, amount: 99, upTo: true });
  }
  if (/^exile any number of target players' graveyards$/i.test(text)) return addTargets(ctx, { players: 'ANY', optional: true }, 4).map((slot) => ({ op: 'EXILE_GRAVEYARD', who: { slot } }));
  if (!/ transformed under /i.test(text) && (m = text.match(/^(destroy|exile|tap|untap|sacrifice|regenerate|goad) (.+)$/i))) {
    const op = m[1].toUpperCase() as 'DESTROY' | 'EXILE' | 'TAP' | 'UNTAP' | 'SACRIFICE' | 'REGENERATE' | 'GOAD';
    if (op === 'SACRIFICE') {
      if (/^(?:~|it|them|that permanent|that creature|that token|those tokens|the tokens?)$/i.test(m[2])) {
        const on = parseRef(m[2], ctx);
        return one(on && { op, on });
      }
      const s = m[2].match(new RegExp(`^(${NUM}|another) (.+)$`, 'i'));
      const filter = s && parsePermFilter(s[2]);
      const amount = s && amountOf(/another/i.test(s[1]) ? 'one' : s[1], ctx);
      return one(filter && amount !== null ? { op: 'EDICT', who: 'YOU', filter: { ...filter, ...(/another/i.test(s![1]) ? { other: true } : {}) }, amount } : null);
    }
    const on = parseRef(m[2], ctx);
    if (on) return [{ op, on }];
    // "Destroy target artifact and target enchantment".
    undo();
    const parts = m[2].split(/(?:,? and |, )(?=(?:up to \w+ )?(?:other )?(?:another )?target )/i);
    if (parts.length < 2) return undo();
    const refs = parts.map((p) => parseRef(p, ctx));
    if (refs.some((r) => !r || r.ref !== 'TARGET')) return undo();
    const slots = refs.flatMap((r) => (r?.ref === 'TARGET' ? (r.slots ?? [0]) : []));
    ctx.last = { ref: 'TARGET', slots };
    return [{ op, on: { ref: 'TARGET', slots } }];
  }
  if (
    (m = text.match(/^(.+?) chooses? (.+?) from among the ((?:nonland )?permanents) they control, then sacrifices the rest$/i)) ||
    ((m = text.match(/^(.+?) chooses? from among the ((?:nonland )?permanents) they control (.+?), then sacrifices the rest$/i)) && ([m[2], m[3]] = [m[3], m[2]])) ||
    (m = text.match(/^(.+?) chooses? (.+?)()(?: they control)?, then sacrifices the rest$/i))
  ) {
    const who = parsePlayers(m[1], ctx);
    const keep = m[2].split(/, and |, | and /).map((part) => {
      const one = part.match(new RegExp(`^(?:up to )?(${NUM}) (.+)$`, 'i'));
      const filter = one && parsePermFilter(one[2]);
      const amount = one && amountOf(one[1], ctx);
      return filter && typeof amount === 'number' ? { filter, amount } : null;
    });
    const pool = m[3] ? parsePermFilter(m[3]) : (keep[0]?.filter ?? null);
    if (!who || !pool || (!m[3] && keep.length > 1)) return undo();
    return keep.every((k): k is { filter: PermFilter; amount: number } => k !== null) ? [{ op: 'KEEP_ONLY', who, pool, keep }] : undo();
  }
  if ((m = text.match(/^(.+?) sacrifices? (.+?)(?: of (?:their|his or her) choice)?$/i))) {
    const s = m[2].match(new RegExp(`^(${NUM}|another) (.+)$`, 'i'));
    const who = s && parsePlayers(m[1], ctx);
    const filter = s && parsePermFilter(s[2]);
    const amount = s && amountOf(/another/i.test(s[1]) ? 'one' : s[1], ctx);
    if (filter) delete filter.controller;
    return one(who && filter && amount !== null ? { op: 'EDICT', who, filter, amount } : null);
  }
  if ((m = text.match(/^return (.+?) to (?:(?:its|their) owner(?:'s|s') hands?|your hand)$/i))) {
    const own = m[1].match(new RegExp(`^(${NUM}|another) (.+ you control)$`, 'i'));
    if (own) {
      const filter = parsePermFilter(own[2]);
      const amount = amountOf(/another/i.test(own[1]) ? 'one' : own[1], ctx);
      return one(filter && amount !== null ? { op: 'EDICT', who: 'YOU', to: 'HAND', filter: { ...filter, ...(/another/i.test(own[1]) ? { other: true } : {}) }, amount } : null);
    }
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'BOUNCE', on });
  }
  if ((m = text.match(/^put (.+?) into (?:its|their) owner's library second from the top$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'TUCK', to: 'SECOND', on });
  }
  if ((m = text.match(/^put (.+?) (?:on|into) (?:the )?(top|bottom|its owner's library third from the top) of (?:its|their) owner(?:'s|s') librar(?:y|ies)$/i)) || (m = text.match(/^(?:(.+)'s owner) puts it on their choice of the (top) or bottom of their library$/i)) || (m = text.match(/^the owner of (.+?) puts it into their library (second) from the top or on the bottom$/i))) {
    const on = parseRef(m[1], ctx);
    const orBottom = /choice of the top or bottom|or on the bottom/i.test(text);
    return one(on && { op: 'TUCK', to: /bottom/i.test(m[2]) ? 'BOTTOM' : /second/i.test(m[2]) ? 'SECOND' : 'TOP', on, ...(orBottom ? { orBottom } : {}) });
  }
  if ((m = text.match(/^(?:its owner|the owner of (.+?)) shuffles (?:it|~) into their library$/i)) || (m = text.match(/^shuffle (.+?) into (?:its owner's|their owners'|your) librar(?:y|ies)$/i))) {
    const on = m[1] ? parseRef(m[1], ctx) : (ctx.last ?? null);
    return one(on && { op: 'TUCK', to: 'SHUFFLE', on });
  }
  if ((m = text.match(/^(?:you )?gain control of (.+?)( until end of turn| for as long as you control ~| for as long as ~ remains on the battlefield)?$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'GAIN_CONTROL', on, until: !m[2] ? 'FOREVER' : /turn/i.test(m[2]) ? 'TURN' : 'SOURCE' });
  }
  if ((m = text.match(/^(?:(.+?) )?manifests? dread(?: (twice))?$/i))) {
    const who = m[1] ? parsePlayers(m[1], ctx) : 'YOU';
    if (!who) return undo();
    ctx.last = { ref: 'CREATED' };
    return Array.from({ length: m[2] ? 2 : 1 }, () => ({ op: 'MANIFEST', amount: 1, who, dread: true }) as ScriptOp);
  }
  if ((m = text.match(new RegExp(`^(?:(.+?) )?(manifest|cloak)s? (?:the top (?:(${NUM}) )?cards? of (your|their|that player's|its controller's) library|(a|${NUM}) cards? from (?:your|their) hand)$`, 'i')))) {
    const who = m[1] ? parsePlayers(m[1], ctx) : 'YOU';
    const of = m[4] && !/^(?:your|their)$/i.test(m[4]) ? parsePlayers(m[4].replace(/'s$/, ''), ctx) : undefined;
    const amount = m[3] || m[5] ? amountOf(m[3] ?? m[5], ctx) : 1;
    if (!who || of === null || amount === null) return undo();
    ctx.last = { ref: 'CREATED' };
    return [{ op: 'MANIFEST', amount, who, ...(of ? { of } : {}), ...(m[5] ? { hand: true } : {}), ...(/^cloak/i.test(m[2]) ? { cloak: true } : {}) }];
  }
  if ((m = text.match(/^(turn that creature face up) or (put an? \+1\/\+1 counter on it)$/i))) {
    const modes = [m[1], m[2].replace(/\bit$/i, 'that creature')].map((label) => ({ label, ops: parseSentence(label, ctx) }));
    return modes.every((x) => x.ops) ? [{ op: 'CHOOSE', modes: modes.map(({ label, ops }) => ({ label, script: { ops: ops!, targets: [] } })) }] : undo();
  }
  if ((m = text.match(/^turn (.+?) face (up|down)$/i))) {
    const on = parseRef(m[1], ctx);
    return on ? [{ op: /up/i.test(m[2]) ? 'TURN_UP' : 'TURN_DOWN', on }] : undo();
  }
  if (/^put your commander into your hand from the command zone$/i.test(text)) return [{ op: 'COMMANDER_TO_HAND' }];
  if (/^put all commanders you own from the command zone and from your graveyard into your hand$/i.test(text)) return [{ op: 'COMMANDER_TO_HAND', yard: true }];
  if (/^(?:you may )?move any number of \+1\/\+1 counters from ~ onto other creatures$/i.test(text) && !ctx.isSpell) return [{ op: 'SPREAD_COUNTERS' }];
  if ((m = text.match(/^(.+?) becomes? an? (artifact|enchantment) in addition to its other types until end of turn$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'PUMP', power: 0, toughness: 0, keywords: [`Type: ${m[2].toLowerCase()}`], on });
  }
  if ((m = text.match(/^put an? (.+?) card from your hand onto the battlefield tapped and attacking(?: that (?:player|opponent))?$/i))) {
    const filter = parseCardFilter(m[1]);
    ctx.last = { ref: 'CREATED' };
    return filter ? [{ op: 'MOVE_CARD', from: 'HAND', to: 'BATTLEFIELD_TAPPED', filter, amount: 1, optional: true }, { op: 'JOIN_ATTACK', on: { ref: 'CREATED' } }] : undo();
  }
  if (/^exchange your hand and graveyard$/i.test(text)) return [{ op: 'SWAP_HAND_YARD' }];
  if ((m = text.match(/^(.+?) becomes? a copy of (.+?)( until end of turn)?(?:, except (.+))?$/i))) {
    const as = parseCopyChanges(m[4]?.replace(/^(?:its|his|her) name is ~ and (?:it|he|she)(?='s| )/i, 'it').replace(/^it's legendary in addition/i, 'it is a legendary in addition'));
    if (as && /^(?:its|his|her) name is ~ and /i.test(m[4] ?? '')) as.ownName = true;
    // "~ becomes a copy of it": "it" is what was named before, never ~ itself.
    const before = ctx.last;
    const who = as && parseRef(m[1], ctx);
    if (!as || !who || (as.keeps && who.ref !== 'SELF')) return null;
    if (m[3]) as.until = 'TURN';
    const yard = m[2].match(/^target (.*?)cards? in your graveyard$/i);
    if (yard) {
      const cards = parseCardFilter(yard[1]);
      return one(cards && { op: 'BECOME_COPY', who, of: { yard: cards }, as });
    }
    const of = PRONOUN.test(m[2]) ? (before && JSON.stringify(before) !== JSON.stringify(who) ? before : null) : parseRef(m[2], ctx);
    // "Then put a counter on her" goes on about the one that changed.
    if (of) ctx.last = who;
    return one(of && of.ref !== 'EACH' ? { op: 'BECOME_COPY', who, of, as } : null);
  }
  if ((m = text.match(/^(.+?) fights? (.+)$/i))) {
    const by = /^~$/.test(m[1]) || (/^it$/i.test(m[1]) && (!ctx.last || ctx.last.ref === 'SELF')) ? undefined : parseRef(m[1], ctx);
    if (by === null) return undo();
    if (/^each other$/i.test(m[2]) && by?.ref === 'TARGET' && by.slots?.length === 2) {
      return [{ op: 'FIGHT', by: { ref: 'TARGET', slots: [by.slots[0]] }, on: { ref: 'TARGET', slots: [by.slots[1]] } }];
    }
    const on = parseRef(m[2], ctx);
    return one(on?.ref === 'TARGET' ? { op: 'FIGHT', on, ...(by ? { by } : {}) } : null);
  }
  if ((m = text.match(/^choose (target .+)$/i))) {
    const on = /^target (?:player|opponent)$/i.test(m[1]) ? parsePlayers(m[1], ctx) : parseRef(m[1], ctx);
    return on ? [] : undo();
  }
  if ((m = text.match(/^(.+?) becomes? the monarch$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'MONARCH', who });
  }
  if (/^cascade$/i.test(text)) return [{ op: 'CASCADE', amount: 1 }];
  if (/^flip a coin$/i.test(text)) return [{ op: 'FLIP', win: [], lose: [] }];
  // Written by parseTriggerLine for the Enduring cycle.
  if (/^return ~ as an enchantment$/i.test(text)) return [{ op: 'RETURN_SELF', to: 'ENCHANTMENT' }];
  if ((m = text.match(/^exile (.+?), then return (?:it|him|her|them|that card) to the battlefield transformed under (your|its owner's|his owner's|her owner's|their owner's) control$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'RETURN_TRANSFORMED', on, yours: /your/i.test(m[2]) });
  }
  if ((m = text.match(/^(?:attach ~|attach it) to (.+)$/i)) && (/^attach ~/i.test(text) || !ctx.last || ctx.last.ref === 'SELF')) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'ATTACH', on });
  }
  if ((m = text.match(/^attach (?:it|that equipment|(target equipment(?: you control)?)) to (~|(?:up to one )?target .+)$/i)) && (m[1] || ctx.last)) {
    const what = m[1] ? parseRef(m[1].replace(/equipment/i, 'Equipment'), ctx) : ctx.last;
    const on = what && parseRef(m[2], ctx);
    return one(on && what && { op: 'ATTACH', on, what });
  }
  if ((m = text.match(new RegExp(`^(.+?) deals? (${NUM}|x) damage divided as you choose among (.+)$`, 'i'))) || (m = text.match(new RegExp(`^(distribute) (${NUM}|x) \\+1/\\+1 counters among (.+)$`, 'i')))) {
    const damage = !/^distribute$/i.test(m[1]);
    if (damage && !/^(?:~|it|this spell)$/i.test(m[1])) return undo();
    const total = amountOf(m[2], ctx);
    const most = typeof total === 'number' ? total : 6;
    const many = m[3].match(/^(one or two|one, two, or three|any number of|up to two|up to three) (?:target )?(.*?)(targets?|creatures?.*)$/i);
    if (total === null || !many) return undo();
    const count = Math.min(most, 6, { 'one or two': 2, 'up to two': 2, 'one, two, or three': 3, 'up to three': 3 }[many[1].toLowerCase()] ?? 6);
    const plain = /^targets?$/i.test(many[3]);
    if (plain && (many[2] || !damage)) return undo();
    const filter = plain ? { types: ['creature', 'planeswalker', 'battle'], subtypes: [] } : parsePermFilter(`${many[2]}${many[3]}`);
    if (!filter) return undo();
    const target: ScriptTarget = { filter, ...(plain ? { players: 'ANY' as const } : {}) };
    const free = /^(?:up to|any)/i.test(many[1]);
    const slots = Array.from({ length: count }, (_, i) => addTargets(ctx, i > 0 || free ? { ...target, optional: true } : target)[0]);
    ctx.last = { ref: 'TARGET', slots };
    return [{ op: 'SPLIT', what: damage ? 'DAMAGE' : 'COUNTERS', amount: total, slots }];
  }
  if ((m = text.match(/^(.+?) gains? protection from the color of your choice until end of turn$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'PROTECT', on });
  }
  if ((m = text.match(/^change the target of target (spell(?: or ability)?) with a single target$/i))) return [{ op: 'RETARGET', abilities: / or ability/i.test(m[1]) }];
  if (/^you may choose new targets for target spell(?: or ability)?$/i.test(text)) return [{ op: 'RETARGET', abilities: /ability$/i.test(text) }];
  if ((m = text.match(/^your opponents can't cast (noncreature )?spells this turn$/i))) return [{ op: 'SILENCE', ...(m[1] ? { filter: 'NONCREATURE' as const } : {}) }];
  if (/^you may cast spells this turn as though they had flash$/i.test(text)) return [{ op: 'FLASH_TURN' }];
  if ((m = text.match(/^the next (?:(.+?) )?spell you cast this turn can't be countered$/i))) {
    const filter = m[1] ? parseCardFilter(m[1].trim()) : undefined;
    if (m[1] && !filter) return null;
    return [{ op: 'NEXT_SPELL_SAFE', ...(filter ? { filter } : {}) }];
  }
  if ((m = text.match(/^put all (.*?)cards from all graveyards onto the battlefield under your control$/i))) {
    const filter = parseCardFilter(m[1].trim());
    return one(filter && { op: 'MOVE_CARD', from: 'ANY_GRAVEYARD', to: 'BATTLEFIELD', filter, amount: 99, all: true });
  }
  if ((m = text.match(new RegExp(`^counter target spell if it's (${COLOR})$`, 'i')))) return parseSimple(`counter target ${m[1]} spell`, ctx);
  if ((m = text.match(/^(.+?) (?:phases|phase) out$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'PHASE_OUT', on });
  }
  if ((m = text.match(/^remove (.+?) from combat$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'REMOVE_FROM_COMBAT', on });
  }
  if ((m = text.match(/^(.+?) (scries|surveils) (\d+|x)$/i))) {
    const who = parsePlayers(m[1], ctx);
    const amount = amountOf(m[3], ctx);
    return one(who && amount !== null ? { op: /^sur/i.test(m[2]) ? 'SURVEIL' : 'SCRY', amount, who } : null);
  }
  if ((m = text.match(new RegExp(`^(scry|surveil) (\\d+|x)$`, 'i')))) {
    const amount = amountOf(m[2], ctx);
    return one(amount !== null ? { op: m[1].toUpperCase() as 'SCRY' | 'SURVEIL', amount } : null);
  }
  if ((m = text.match(/^(adapt|monstrosity|bolster|discover|amass(?: zombies| orcs)?) (\d+|x)$/i))) {
    const amount = amountOf(m[2], ctx);
    return one(amount === null ? null : /orcs/i.test(m[1]) ? { op: 'AMASS', amount, orcs: true } : { op: m[1].split(' ')[0].toUpperCase() as 'ADAPT', amount });
  }
  if ((m = text.match(/^(.+?) (explore|connive)s?(?: (\d+))?$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: m[2].toUpperCase() as 'EXPLORE' | 'CONNIVE', on, ...(m[3] ? { amount: Number(m[3]) } : {}) });
  }
  if (/^proliferate$/i.test(text)) return [{ op: 'PROLIFERATE' }];
  if (/^proliferate twice$/i.test(text)) return [{ op: 'PROLIFERATE' }, { op: 'PROLIFERATE' }];
  if (/^populate$/i.test(text)) return [{ op: 'POPULATE' }];
  if ((m = text.match(/^transform (.+)$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'FLIP_FACE', on });
  }
  if ((m = text.match(new RegExp(`^look at the top card of (your|target player's|target opponent's) library$`, 'i')))) {
    const who = parsePlayers(/^your$/i.test(m[1]) ? 'you' : m[1].replace(/'s$/, ''), ctx);
    return one(who && { op: 'PEEK', who });
  }
  if ((m = text.match(/^(target player|target opponent|that player|each opponent) reveals (?:their|his or her) hand$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'TAKE_FROM_HAND', who, filter: { types: [], subtypes: [] }, to: 'NOWHERE' });
  }
  if (/^(?:you )?take an extra turn after this one$/i.test(text)) return [{ op: 'EXTRA_TURN' }];
  if (/^(?:you )?take two extra turns after this one$/i.test(text)) return [{ op: 'EXTRA_TURN' }, { op: 'EXTRA_TURN' }];
  if ((m = text.match(/^(.+?) takes an extra turn after this one$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'EXTRA_TURN', who });
  }
  if (/^there is an additional combat phase after this phase$/i.test(text)) return [{ op: 'EXTRA_COMBAT' }];
  if (/^after this (?:main )?phase, there is an additional combat phase(?: followed by an additional main phase)?$/i.test(text)) return [{ op: 'EXTRA_COMBAT' }];
  if (/^prevent all combat damage that would be dealt this turn$/i.test(text)) return [{ op: 'FOG' }];
  if ((m = text.match(/^(.+?) becomes? (un)?prepared$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'PREPARE', on, ...(m[2] ? { off: true } : {}) });
  }
  if (/^you may play (?:up to )?two additional lands this turn$/i.test(text)) return [{ op: 'EXTRA_LAND' }, { op: 'EXTRA_LAND' }];
  if (/^you may play an additional land this turn$/i.test(text) || /^play an additional land this turn$/i.test(text)) return [{ op: 'EXTRA_LAND' }];
  if ((m = text.match(/^(players|your opponents|each opponent|that player|target player|target opponent) can't gain life this turn$/i))) {
    const who = /^players$/i.test(m[1]) ? 'EACH_PLAYER' : parsePlayers(m[1], ctx);
    return one(who && { op: 'NO_GAIN', who });
  }
  if (/^you win the game$/i.test(text)) return [{ op: 'WIN' }];
  if ((m = text.match(/^(.+?) loses? the game$/i))) {
    const who = parsePlayers(m[1], ctx);
    return one(who && { op: 'LOSE_GAME', who });
  }
  if ((m = text.match(/^add ((?:\{[WUBRGC]\})+)$/i))) return [{ op: 'ADD_MANA', mana: m[1].toUpperCase(), amount: 1 }];
  if ((m = text.match(/^add (one|two|three|four|five|x) mana (?:of any (?:one )?color|in any combination of colors)$/i))) {
    const amount = amountOf(m[1], ctx);
    return one(amount !== null ? { op: 'ADD_MANA', mana: '', amount } : null);
  }
  if ((m = text.match(new RegExp(`^add an amount of (\\{[WUBRGC]\\}) equal to (.+)$`, 'i')))) {
    const amount = parseQuantity(m[2], ctx);
    return one(amount !== null ? { op: 'ADD_MANA', mana: m[1].toUpperCase(), amount } : null);
  }

  // ── The stack ─────────────────────────────────────────────────────────────────────────────
  // "Counter target triggered ability or colorless spell", "target instant spell, sorcery spell, or triggered ability".
  if ((m = text.match(/^counter target (.+)$/i))) {
    const parts = m[1].toLowerCase().split(/, or |, | or /);
    const sorts = parts.filter((p) => /^(?:activated|triggered) ability$/.test(p));
    const spells = parts.filter((p) => !sorts.includes(p)).map((p) => p.match(/^(noncreature|creature|artifact|enchantment|instant|sorcery|planeswalker|legendary|colorless) spell$/)?.[1]);
    if (sorts.length > 0 && spells.length > 0 && spells.every(Boolean)) {
      ctx.countered = true;
      return [{ op: 'COUNTER_SPELL', filter: spells.join(' or '), abilities: true, ...(sorts.length === 1 ? { sort: sorts[0].split(' ')[0].toUpperCase() as AbilitySort } : {}) }];
    }
  }
  if ((m = text.match(/^counter (?:target|that) ((?:[a-z, ]+? )??)(spell(?:, activated ability, or triggered ability)?|activated or triggered ability|activated ability|triggered ability)(?: (?:with mana value (?:(\d+) or less|\d+)|an opponent controls|you don't control))?$/i))) {
    const filter = m[1].trim().toLowerCase();
    const sort = /^(activated|triggered) ability$/i.exec(m[2])?.[1].toUpperCase() as AbilitySort | undefined;
    ctx.countered = true;
    const known = /^(?:(?:noncreature|creature|artifact|enchantment|instant|sorcery|planeswalker|legendary|colorless|white|blue|black|red|green)(?:, or | or |, | and )?)*$/;
    if (!known.test(filter)) return undo();
    // "with mana value N or less" and "with mana value N" are different things.
    const exact = text.match(/ with mana value (\d+)$/i)?.[1];
    if (exact) return [{ op: 'COUNTER_SPELL', filter: `${filter} mv=${exact}`.trim() }];
    return [{ op: 'COUNTER_SPELL', filter: `${filter}${m[3] ? ` mv<=${m[3]}` : ''}`.trim(), ...(/ability/i.test(m[2]) ? { abilities: /spell/i.test(m[2]) ? true : ('ONLY' as const), ...(sort ? { sort } : {}) } : {}) }];
  }
  if ((m = text.match(new RegExp(`^copy (target (?:instant|sorcery|instant or sorcery)(?: spell)?(?: you control)?|that spell|it|this spell|~)(?: (twice|${NUM} times))?$`, 'i')))) {
    const what = /^target/i.test(m[1]) ? 'STACK' : /^(?:this spell|~)$/i.test(m[1]) ? 'SELF' : ctx.trigger ? 'EVENT' : 'STACK';
    ctx.copied = what === 'STACK';
    return [{ op: 'COPY_SPELL', what, amount: /twice/i.test(m[2] ?? '') ? 2 : m[2] ? (amountOf(m[2].split(' ')[0], ctx) ?? 1) : 1 }];
  }

  if ((m = text.match(/^(.+?) becomes? an? ([A-Z][a-z]+) in addition to its other (?:land |creature )?types$/))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'ADD_TYPE', types: [m[2]], on });
  }

  // ── Becoming a creature ───────────────────────────────────────────────────────────────────
  if ((m = text.match(/^(~|it|target (?:non\w+ )?(?:artifact|land)(?: you control)?) becomes an artifact creature until end of turn$/i))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'ANIMATE', keywords: [], ...(on.ref === 'SELF' ? {} : { on }) });
  }
  if ((m = text.match(new RegExp(`^(.+?) becomes? an? (\\d+)/(\\d+) ([A-Z][a-z]+) artifact creature(?: with (${KW_LIST}))? for as long as you control ~$`)))) {
    const on = parseRef(m[1], ctx);
    return one(on && { op: 'ANIMATE', power: Number(m[2]), toughness: Number(m[3]), keywords: m[5] ? keywordsOf(m[5]) : [], on, forever: true, hold: { types: [m[4], 'artifact'] } });
  }
  if (
    (m = text.match(
      new RegExp(
        `^(.+?) becomes an? (\\d+|x)/(\\d+|x) (?:(?:white|blue|black|red|green|colorless|legendary|and) |, )*(?:[A-Z][A-Za-z'-]+ )*(?:artifact |enchantment )?creature(?: with (${KW_LIST} and all creature types|${KW_LIST}|all creature types))?(?: in addition to its other (?:types|colors and types)| that's still an? (?:planeswalker|land|artifact))?( until end of turn)?$`,
        'i'
      )
    ))
  ) {
    const on = parseRef(m[1], ctx);
    const power = amountOf(m[2], ctx);
    const toughness = amountOf(m[3], ctx);
    if (!on || power === null || toughness === null) return undo();
    return [
      {
        op: 'ANIMATE',
        power,
        toughness,
        keywords: [...(m[4] ? keywordsOf(m[4]) : []), ...(/all creature types/i.test(m[4] ?? '') ? ['Changeling'] : [])],
        ...(on.ref === 'SELF' ? {} : { on }),
        ...(m[5] ? {} : { forever: true }),
      },
    ];
  }
  return undo();
}

const LEVELS: Record<string, number> = { ...NUMBERS };

/** "if you control a Dragon", "if you have 10 or less life", "if it was kicked"... without the "if". */
export function parseCondition(raw: string, ctx: Context): ScriptCondition | null {
  const text = raw.trim();
  const num = (w: string) => LEVELS[w.toLowerCase()] ?? Number.parseInt(w, 10);
  let m: RegExpMatchArray | null;
  if (/^it's your turn$/i.test(text)) return { is: 'YOUR_TURN' };
  if (/^you control the artifact with the greatest mana value or tied for the greatest mana value$/i.test(text)) {
    const best = (controller?: 'YOU'): ScriptAmount => ({ of: 'GREATEST_MV', times: 1, filter: { types: ['artifact'], subtypes: [], ...(controller ? { controller } : {}) } });
    return { is: 'ALL', of: [{ is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter: { types: ['artifact'], subtypes: [], controller: 'YOU' } }, min: 1 }, { is: 'COMPARE', amount: best('YOU'), min: best() }] };
  }
  if (/^a player has one or fewer cards in hand$/i.test(text)) return { is: 'COMPARE', amount: { of: 'EMPTIEST_HAND', times: 1 }, max: 1 };
  if (/^this spell was foretold$/i.test(text)) return { is: 'FORETOLD' };
  if (/^that player is the monarch$/i.test(text)) return { is: 'HOST_MONARCH' };
  // Written by cardScripts.ts for the two halves of a Siege.
  if ((m = text.match(/^you chose ([A-Z]\w+) for ~$/))) return { is: 'CHOSE', kind: m[1].toLowerCase() };
  if (/^a land entered the battlefield under your control this turn and you control a prime number of lands$/i.test(text)) {
    const lands: PermFilter = { types: ['land'], subtypes: [], controller: 'YOU' };
    return { is: 'ALL', of: [{ is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter: { ...lands, enteredThisTurn: true } }, min: 1 }, { is: 'PRIME', amount: { of: 'COUNT', times: 1, filter: lands } }] };
  }
  // Eminence: the ability only works from those two places, so it is there.
  if (/^~ is in the command zone or on the battlefield$/i.test(text)) return { is: 'COMPARE', amount: 1, min: 1 };
  if (/^it's (not )?that player's turn$/i.test(text)) return { is: 'EVENT_TURN', ...(/not/i.test(text) ? { not: true } : {}) };
  if ((m = text.match(/^that player (?:has more (cards in hand|life)|controls more (lands)) than each other player$/i))) return { is: 'EVENT_MOST', what: m[2] ? 'LANDS' : /life/i.test(m[1]) ? 'LIFE' : 'HAND' };
  if (/^this spell was cast from your hand and you've cast another spell named ~ this game$/i.test(text)) return { is: 'ALL', of: [{ is: 'FROM_HAND' }, { is: 'CAST_BEFORE' }] };
  if (/^it had counters on it$/i.test(text)) return { is: 'HAD_COUNTERS' };
  if (/^~ has counters on it$/i.test(text)) return { is: 'HAS_COUNTERS' };
  if (/^it doesn't have the same name as another creature you control or a creature card in your graveyard$/i.test(text)) return { is: 'NEW_NAME' };
  if (/^each player has no cards in hand$/i.test(text)) return { is: 'HANDS_EMPTY' };
  if (/^there are cards exiled with (?:~|it)$/i.test(text)) return { is: 'HIDES' };
  if ((m = text.match(/^an opponent was dealt (\d+) or more damage this turn$/i))) return { is: 'OPPONENT_HURT', min: Number(m[1]) };
  if ((m = text.match(/^(\w+) or more of those creatures are attacking you(?: and\/or planeswalkers you control)?$/i))) {
    const min = NUMBERS[m[1].toLowerCase()] ?? Number(m[1]);
    if (min > 0) return { is: 'ATTACKING_YOU', min };
  }
  if ((m = text.match(/^a library has (\w+) or fewer cards in it$/i)) && NUMBERS[m[1].toLowerCase()]) return { is: 'LIBRARY_AT_MOST', max: NUMBERS[m[1].toLowerCase()] };
  if (/^your library has no cards in it$/i.test(text)) return { is: 'COMPARE', amount: { of: 'LIBRARY', times: 1 }, max: 0 };
  if (/^it's not your turn$/i.test(text)) return { is: 'YOUR_TURN', not: true };
  if ((m = text.match(/^x is (\d+) or (more|less|greater)$/i))) {
    const amount = ctx.x ?? (ctx.hasX ? ({ of: 'X', times: 1 } as const) : null);
    return amount === null ? null : { is: 'COMPARE', amount, ...(/less/i.test(m[2]) ? { max: Number(m[1]) } : { min: Number(m[1]) }) };
  }
  if ((m = text.match(/^(?:you have at least (\d+) life more than|your life total is greater than or equal to|you have (\d+) or more life more than) your starting life total$/i))) {
    return { is: 'COMPARE', amount: { of: 'LIFE', times: 1 }, min: { of: 'START_LIFE', times: 1, plus: Number(m[1] ?? m[2] ?? 0) } };
  }
  if (/^your life total is less than (?:or equal to )?half your starting life total$/i.test(text)) {
    return { is: 'COMPARE', amount: { of: 'LIFE', times: 1, ...(/or equal/i.test(text) ? {} : { plus: 1 }) }, max: { of: 'START_LIFE', times: 1, half: 'DOWN' } };
  }
  if ((m = text.match(new RegExp(`^you've cast (a|an|another|${NUM} or more) (.+?) spells? this turn$`, 'i')))) {
    const cards = parseCardFilter(m[2]);
    const min = /^an?$/i.test(m[1]) ? 1 : /^another$/i.test(m[1]) ? 2 : num(m[1].split(' ')[0]);
    return cards && Number.isFinite(min) ? { is: 'COMPARE', amount: { of: 'CAST_MATCHING', times: 1, cards }, min } : null;
  }
  if ((m = text.match(/^(~|enchanted (?:permanent|artifact|land)) is (?:a|an) (enchantment|creature|artifact|land)$/i))) {
    return { is: 'MATCHES', ref: { ref: m[1] === '~' ? 'SELF' : 'ATTACHED' }, filter: { types: [m[2].toLowerCase()], subtypes: [] } };
  }
  if ((m = text.match(/^(?:a|an|(another)) (.+?) entered(?: the battlefield)? under your control this turn$/i))) {
    const filter = parsePermFilter(m[2]);
    return filter && { is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter: { ...filter, controller: 'YOU', enteredThisTurn: true, ...(m[1] ? { other: true } : {}) } }, min: 1 };
  }
  if ((m = text.match(new RegExp(`^(${NUM}) or more creatures died this turn$`, 'i')))) return { is: 'COMPARE', amount: { of: 'CREATURES_DIED', times: 1 }, min: num(m[1]) };
  if ((m = text.match(new RegExp(`^you have fewer than (${NUM}) cards in hand$`, 'i')))) return { is: 'COMPARE', amount: { of: 'HAND', times: 1 }, max: num(m[1]) - 1 };
  if (/^you have more cards in hand than each opponent$/i.test(text)) return { is: 'COMPARE', amount: { of: 'HAND', times: 1 }, min: { of: 'FULLEST_HAND', times: 1, plus: 1 } };
  if ((m = text.match(new RegExp(`^an opponent has (${NUM}|\\d+) or more cards in (?:their|his or her) (graveyard|hand)$`, 'i')))) {
    return { is: 'COMPARE', amount: { of: /hand/i.test(m[2]) ? 'FULLEST_HAND' : 'FULLEST_YARD', times: 1 }, min: num(m[1]) };
  }
  if ((m = text.match(new RegExp(`^there are (${NUM}) or more (?:different )?mana values among cards in your graveyard$`, 'i')))) return { is: 'COMPARE', amount: { of: 'YARD_MVS', times: 1 }, min: num(m[1]) };
  if ((m = text.match(new RegExp(`^you attacked with (${NUM}) or more creatures this turn$`, 'i')))) return { is: 'COMPARE', amount: { of: 'ATTACKED_WITH', times: 1 }, min: num(m[1]) };
  if ((m = text.match(/^you put an? (.+?) onto the battlefield this way$/i))) {
    const filter = parsePermFilter(m[1]);
    return filter && { is: 'MATCHES', ref: { ref: 'CREATED' }, filter };
  }
  if (/^a permanent (?:was|is) returned this way$/i.test(text)) return { is: 'COMPARE', amount: { of: 'DONE', times: 1 }, min: 1 };
  if ((m = text.match(/^you exiled an? (.*?)card this way$/i))) {
    const filter = parseCardFilter(m[1].trim());
    return filter && { is: 'EXILED_CARD', filter };
  }
  if (ctx.trigger && (m = text.match(/^that spell is an? (.+)$/i))) {
    const filter = parseCardFilter(m[1]);
    return filter && { is: 'EVENT_CARD', filter };
  }
  if ((m = text.match(new RegExp(`^there are (${NUM}) or more ((?:different names among )?unlocked doors .+)$`, 'i')))) {
    const amount = parseCount(m[2], ctx);
    return amount ? { is: 'COMPARE', amount, min: num(m[1]) } : null;
  }
  if (/^this is the first time this ability has resolved this turn$/i.test(text)) return { is: 'RESOLVED', times: 1 };
  if (/^~ (?:is|isn't) monstrous$/i.test(text)) return { is: 'MONSTROUS', ...(/isn't/i.test(text) ? { not: true } : {}) };
  if ((m = text.match(/^this spell (was|wasn't) cast from your hand$/i)) && ctx.isSpell) return { is: 'FROM_HAND', ...(/n't/i.test(m[1]) ? { not: true } : {}) };
  if (/^(?:it's|it is|it was|~ is|~ was)(?: not a|n't a) token$|^(?:it|~) (?:isn't|wasn't) a token$/i.test(text) && ctx.last?.ref !== 'TARGET') {
    return { is: 'MATCHES', ref: ctx.last ?? { ref: 'SELF' }, filter: { types: [], subtypes: [], nontoken: true } };
  }
  if (/^no mana was spent to cast (?:it|that spell)$/i.test(text) && ctx.trigger) return { is: 'COMPARE', amount: { of: 'SPELL_MANA', times: 1 }, max: 0 };
  if ((m = text.match(new RegExp(`^there are (${NUM}|\\d+) or more (.+?)(?: on the battlefield)?$`, 'i'))) && !/ in (?:your|all|a) graveyard|counters? on/i.test(text)) {
    const filter = parsePermFilter(m[2]);
    if (filter) return { is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter }, min: num(m[1]) };
  }
  if ((m = text.match(/^you attacked with creatures with total power (\d+) or greater this combat$/i))) {
    return { is: 'COMPARE', amount: { of: 'TOTAL_POWER', times: 1, filter: { types: ['creature'], subtypes: [], controller: 'YOU', attacking: true } }, min: Number(m[1]) };
  }
  if (/^you have a full party$/i.test(text)) return { is: 'COMPARE', amount: { of: 'PARTY', times: 1 }, min: 4 };
  if ((m = text.match(/^((?:\{[WUBRG]\})+) was spent to cast (?:this spell|~)$/i)) && new Set(m[1].match(/[WUBRG]/gi)).size === 1) {
    return { is: 'COMPARE', amount: { of: 'MANA_SPENT', times: 1, colors: [m[1][1].toUpperCase() as Color] }, min: m[1].length / 3 };
  }
  if ((m = text.match(/^(?:it's (day|night)|it's (neither) day nor night)$/i))) return { is: 'DAYTIME', when: m[2] ? 'NEITHER' : (m[1].toUpperCase() as 'DAY' | 'NIGHT') };
  if (/^you(?:'ve)? committed a crime this turn$/i.test(text)) return { is: 'DID_THIS_TURN', what: 'CRIME' };
  if (/^you(?:'ve)? descended this turn$/i.test(text)) return { is: 'DID_THIS_TURN', what: 'DESCENDED' };
  if (/^a card left your graveyard this turn$/i.test(text)) return { is: 'DID_THIS_TURN', what: 'YARD_LEFT' };
  if ((m = text.match(/^(?:there's|there is|you have) an? (.*?cards?) in your graveyard$/i)) && !/ and an? /i.test(m[1])) {
    const amount = parseCount(`${m[1]} in your graveyard`, ctx);
    return amount === null ? null : { is: 'COMPARE', amount, min: 1 };
  }
  if (/^(?:this spell|~|it) was kicked$/i.test(text) || /^(?:this spell|~|it) was bargained$/i.test(text)) return { is: 'KICKED' };
  if (/^~ is(n't)? attached to a creature$/i.test(text)) return { is: 'ATTACHED', ...(/n't/i.test(text) ? { not: true } : {}) };
  if (/^it's the first combat phase of the turn$/i.test(text)) return { is: 'FIRST_COMBAT' };
  if (/^it's your combat phase$/i.test(text)) return { is: 'ALL', of: [{ is: 'YOUR_TURN' }, { is: 'IN_COMBAT' }] };
  if (/^it was sneaked this turn$/i.test(text)) return { is: 'ALL', of: [{ is: 'KICKED' }, { is: 'MATCHES', ref: { ref: 'SELF' }, filter: { types: [], subtypes: [], enteredThisTurn: true } }] };
  if (/^(?:this spell|~|it) wasn't kicked$/i.test(text)) return { is: 'KICKED', not: true };
  if (/^(?:this spell's additional cost was paid|this spell was cast using teamwork)$/i.test(text) && ctx.isSpell) return { is: 'KICKED' };
  if ((m = text.match(/^the discarded card (was|wasn't) an? (.+?) card$/i)) && ctx.isSpell) {
    const filter = parseCardFilter(m[2]);
    return filter && { is: 'DISCARDED_CARD', filter, ...(/n't/i.test(m[1]) ? { not: true } : {}) };
  }
  if ((m = text.match(/^you have no (.+?) cards in hand$/i))) {
    const filter = parseCardFilter(m[1]);
    return filter && { is: 'NONE_IN_HAND', filter };
  }
  if (/^it's (?:your|a) main phase$/i.test(text)) return { is: 'ALL', of: [{ is: 'MAIN_PHASE' }, ...(/your/i.test(text) ? [{ is: 'YOUR_TURN' as const }] : [])] };
  if (/^you control (?:a|your) commander(?: as you cast this spell)?$/i.test(text)) return { is: 'COMMANDER' };
  if (/^you cast this spell during your main phase$/i.test(text)) return { is: 'ALL', of: [{ is: 'YOUR_TURN' }, { is: 'MAIN_PHASE' }] };
  if (/^(?:this spell|it) was cast from (?:a|your) graveyard$/i.test(text) && ctx.isSpell) return { is: 'FROM_YARD' };
  if ((m = text.match(/^~ is (enchanted|equipped|tapped|untapped|attacking|blocking|legendary)$/i))) {
    const filter = parsePermFilter(`${m[1].toLowerCase()} permanent`);
    return filter && { is: 'MATCHES', ref: { ref: 'SELF' }, filter };
  }
  if (/^you have max speed$/i.test(text)) return { is: 'COMPARE', amount: { of: 'SPEED', times: 1 }, min: 4 };
  if (/^you don't have max speed$/i.test(text)) return { is: 'COMPARE', amount: { of: 'SPEED', times: 1 }, max: 3 };
  if (/^you (don't )?have the city's blessing$/i.test(text)) return { is: 'BLESSED', ...(/don't/i.test(text) ? { not: true } : {}) };
  if (ctx.toHand && (m = text.match(/^(?:it's|it was|that card is) an? (.+? card)$/i))) {
    const filter = parseCardFilter(m[1].replace(/ card$/i, ''));
    return filter && { is: 'MOVED_CARD', filter };
  }
  if ((m = text.match(/^(?:a|an) (.*?)card is exiled this way$/i))) {
    const filter = parseCardFilter(m[1].trim());
    return filter && { is: 'EXILED_CARD', filter };
  }
  if (/^it isn't that player's turn$/i.test(text) && ctx.trigger) return { is: 'THEIR_TURN', not: true };
  if ((m = text.match(new RegExp(`^(${NUM}) or more mana was spent to cast (?:that spell|it)$`, 'i'))) && ctx.trigger) {
    return { is: 'COMPARE', amount: { of: /spell/i.test(text) ? 'SPELL_MANA' : 'MANA_SPENT', times: 1 }, min: num(m[1]) };
  }
  if ((m = text.match(/^((?:\{[WUBRG]\})+) was spent to cast (?:it|~)$/i)) && new Set(m[1].match(/[WUBRG]/gi)).size === 1) {
    return { is: 'COMPARE', amount: { of: 'MANA_SPENT', times: 1, colors: [m[1][1].toUpperCase() as Color] }, min: m[1].length / 3 };
  }
  if ((m = text.match(/^there is an? (.+? card)(?: and an? (.+? card))? in your graveyard$/i))) {
    const of = [m[1], m[2]].filter(Boolean).map((what) => parseCount(`${what} in your graveyard`, ctx));
    return of.every((a): a is ScriptAmount => a !== null) ? { is: 'ALL', of: of.map((amount) => ({ is: 'COMPARE' as const, amount, min: 1 })) } : null;
  }
  if ((m = text.match(/^this is the (second|third|fourth) time this ability has resolved this turn$/i))) return { is: 'RESOLVED', times: { second: 2, third: 3, fourth: 4 }[m[1].toLowerCase()]! };
  if ((m = text.match(/^(a player|an opponent) lost (\d+) or more life this turn$/i))) return { is: 'COMPARE', amount: { of: 'LIFE_LOST', times: 1, ...(/^a player/i.test(m[1]) ? { all: true } : {}) }, min: Number(m[2]) };
  if (/^it's your first, second, or third turn of the game$/i.test(text)) return { is: 'COMPARE', amount: { of: 'YOUR_TURNS', times: 1 }, max: 3 };
  if (/^it outgrows ~$/i.test(text) && ctx.last) return { is: 'MATCHES', ref: ctx.last, filter: { types: [], subtypes: [], than: 'OUTGROWS' } };
  if (/^~ entered(?: the battlefield)? this turn$/i.test(text)) return { is: 'MATCHES', ref: { ref: 'SELF' }, filter: { types: [], subtypes: [], enteredThisTurn: true } };
  if ((m = text.match(/^(?:equipped|enchanted) creature is an? ([A-Z][a-z]+)$/i))) return { is: 'MATCHES', ref: { ref: 'ATTACHED' }, filter: { types: [], subtypes: [singular(m[1])] } };
  if ((m = text.match(/^(?:its mana value|the mana value of that permanent) is less than or equal to (.+)$/i)) && ctx.last) {
    const max = parseQuantity(m[1], ctx);
    return max === null ? null : { is: 'COMPARE', amount: { of: 'MANA_VALUE', times: 1, ref: ctx.last }, max };
  }
  if ((m = text.match(/^(?:its (power|toughness|mana value) is|(?:it|that creature|that permanent) has (power|toughness|mana value)) (\d+) or (greater|less)$/i)) && ctx.last) {
    m.splice(1, 2, m[1] ?? m[2]);
    const filter = parsePermFilter(`permanent with ${m[1]} ${m[2]} or ${m[3]}`);
    return filter && { is: 'MATCHES', ref: ctx.last, filter };
  }
  if ((m = text.match(/^its x is (\d+) or more$/i))) return { is: 'COMPARE', amount: { of: 'X', times: 1 }, min: Number(m[1]) };
  if ((m = text.match(/^an opponent has (\d+) or less life$/i))) return { is: 'COMPARE', amount: { of: 'OPPONENT_LIFE', times: 1 }, max: Number(m[1]) };
  if ((m = text.match(/^a player has (\d+) or less life$/i))) return { is: 'COMPARE', amount: { of: 'MIN_PLAYER_LIFE', times: 1 }, max: Number(m[1]) };
  if (/^defending player has the most life or is tied for most life$/i.test(text) && ctx.trigger) return { is: 'MOST_LIFE' };
  if (/^an opponent was dealt damage this turn$/i.test(text)) return { is: 'BLOODTHIRST' };
  if ((m = text.match(/^creatures you control have total power (\d+) or greater$/i))) return { is: 'COMPARE', amount: { of: 'TOTAL_POWER', times: 1, filter: { types: ['creature'], subtypes: [], controller: 'YOU' } }, min: Number(m[1]) };
  if ((m = text.match(new RegExp(`^at least (${NUM}) (?:(white|blue|black|red|green) )?mana was spent to cast (?:it|~|this spell)$`, 'i')))) {
    return { is: 'COMPARE', amount: { of: 'MANA_SPENT', times: 1, ...(m[2] ? { colors: [COLORS[m[2].toLowerCase()]] } : {}) }, min: num(m[1]) };
  }
  if ((m = text.match(/^(no|there are no) (.+?)(?: are)? on the battlefield$/i))) {
    const filter = parsePermFilter(m[2]);
    return filter && { is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter }, max: 0 };
  }
  if (/^you gained or lost life this turn$/i.test(text)) {
    return { is: 'ANY', of: [{ is: 'COMPARE', amount: { of: 'LIFE_GAINED', times: 1 }, min: 1 }, { is: 'COMPARE', amount: { of: 'LIFE_LOST', times: 1, ref: { ref: 'SELF' } }, min: 1 }] };
  }
  if (/^you attacked (?:with a creature )?this turn$/i.test(text)) return { is: 'RAID' };
  if (/^a creature died this turn$/i.test(text)) return { is: 'MORBID' };
  if (/^a permanent (?:you controlled )?left the battlefield (?:under your control )?this turn$/i.test(text)) return { is: 'REVOLT' };
  if (/^you cast (?:it|~)(?: from your hand)?$/i.test(text)) return { is: 'WAS_CAST' };
  if (/^~ (?:is|isn't) prepared$/i.test(text)) return { is: 'PREPARED', ...(/isn't/i.test(text) ? { not: true } : {}) };
  if (/^~ is tapped$/i.test(text)) return { is: 'SOURCE_TAPPED' };
  if (/^~ is untapped$/i.test(text)) return { is: 'SOURCE_TAPPED', not: true };
  if (/^~ attacked this turn$/i.test(text)) return { is: 'ATTACKED_THIS_TURN' };
  if ((m = text.match(new RegExp(`^an opponent has (${NUM}) or more poison counters$`, 'i')))) return { is: 'COMPARE', amount: { of: 'OPPONENT_POISON', times: 1 }, min: num(m[1]) };
  if (/^you control three or more creatures with different powers$/i.test(text)) return { is: 'COMPARE', amount: { of: 'DIFFERENT_POWERS', times: 1 }, min: 3 };
  if ((m = text.match(new RegExp(`^(${NUM}) or more (.+?) entered(?: the battlefield)? under your control this turn$`, 'i')))) {
    const filter = parsePermFilter(m[2]);
    return filter && { is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter: { ...filter, controller: 'YOU', enteredThisTurn: true } }, min: num(m[1]) };
  }
  if (ctx.lastPlayer && (m = text.match(new RegExp(`^that player has (${NUM}|no) (?:or (more|fewer) )?cards in (?:their )?hand$`, 'i')))) {
    const n = /^no$/i.test(m[1]) ? 0 : num(m[1]);
    return { is: 'COMPARE', amount: { of: 'OPPONENT_HAND', times: 1 }, ...(/more/i.test(m[2] ?? '') ? { min: n } : m[2] ? { max: n } : { min: n, max: n }) };
  }
  if (/^~ is attacking$/i.test(text)) return { is: 'SOURCE_ATTACKING' };
  if (/^its squad cost was paid$/i.test(text)) return { is: 'COMPARE', amount: { of: 'REPLICATED', times: 1 }, min: 1 };
  if (/^(?:~|it) devoured a creature$/i.test(text)) return { is: 'COMPARE', amount: { of: 'DEVOURED', times: 1 }, min: 1 };
  if (/^~ is on the battlefield$/i.test(text)) return { is: 'SOURCE_HERE' };
  if (/^you're the monarch$/i.test(text)) return { is: 'MONARCH' };
  if (/^no spells were cast last turn$/i.test(text)) return { is: 'NO_SPELLS_LAST_TURN' };
  if (/^a player cast two or more spells last turn$/i.test(text)) return { is: 'TWO_SPELLS_LAST_TURN' };
  if ((m = text.match(/^you (?:have )?(gained|lost) life this turn$/i))) return { is: 'COMPARE', amount: { of: /gain/i.test(m[1]) ? 'LIFE_GAINED' : 'LIFE_LOST', times: 1, ref: { ref: 'SELF' } }, min: 1 };
  if ((m = text.match(new RegExp(`^you(?:'ve)? gained (\\d+) or more life this turn$`, 'i')))) return { is: 'COMPARE', amount: { of: 'LIFE_GAINED', times: 1 }, min: Number(m[1]) };
  if (/^an opponent lost life this turn$/i.test(text)) return { is: 'COMPARE', amount: { of: 'LIFE_LOST', times: 1 }, min: 1 };
  if ((m = text.match(new RegExp(`^you've (cast|drawn) (${NUM}) or more (?:spells|cards) this turn$`, 'i')))) return { is: 'COMPARE', amount: { of: /cast/i.test(m[1]) ? 'SPELLS_CAST' : 'CARDS_DRAWN', times: 1 }, min: num(m[2]) };
  if (/^you've cast another spell this turn$/i.test(text)) return { is: 'COMPARE', amount: { of: 'SPELLS_CAST', times: 1 }, min: 2 };
  if ((m = text.match(/^(?:you have|your life total is) (\d+) or (more|less|greater|fewer)(?: life)?$/i))) {
    return { is: 'COMPARE', amount: { of: 'LIFE', times: 1 }, ...(/more|greater/i.test(m[2]) ? { min: Number(m[1]) } : { max: Number(m[1]) }) };
  }
  if ((m = text.match(new RegExp(`^you have exactly (\\d+|\\w+) cards? in (?:your )?hand$`, 'i')))) {
    const n = { eleven: 11, twelve: 12, thirteen: 13 }[m[1].toLowerCase()] ?? num(m[1]);
    return Number.isFinite(n) ? { is: 'COMPARE', amount: { of: 'HAND', times: 1 }, min: n, max: n } : null;
  }
  if (/^you didn't lose life this turn$/i.test(text)) return { is: 'COMPARE', amount: { of: 'LIFE_LOST', times: 1, ref: { ref: 'SELF' } }, max: 0 };
  if ((m = text.match(new RegExp(`^your devotion to (${COLOR})(?: and (?:to )?(${COLOR}))? is (less than )?(\\w+)( or greater)?$`, 'i'))) && Boolean(m[3]) !== Boolean(m[5])) {
    const n = num(m[4]);
    if (!Number.isFinite(n)) return null;
    return { is: 'COMPARE', amount: { of: 'DEVOTION', times: 1, colors: [m[1], m[2]].filter(Boolean).map((c) => COLORS[c.toLowerCase()]) }, ...(m[3] ? { max: n - 1 } : { min: n }) };
  }
  if ((m = text.match(new RegExp(`^you have (${NUM}|no) (?:or (more|fewer) )?cards in hand$`, 'i')))) {
    const n = /^no$/i.test(m[1]) ? 0 : num(m[1]);
    return { is: 'COMPARE', amount: { of: 'HAND', times: 1 }, ...(m[2] && /more/i.test(m[2]) ? { min: n } : m[2] ? { max: n } : { min: n, max: n }) };
  }
  if ((m = text.match(new RegExp(`^(?:there are )?(${NUM}) or more (.*?cards?|card types among cards) (?:are )?in your graveyard$`, 'i')))) {
    if (/card types/i.test(m[2])) return { is: 'COMPARE', amount: { of: 'GRAVEYARD_TYPES', times: 1 }, min: num(m[1]) };
    const amount = parseCount(`${m[2]} in your graveyard`, ctx);
    return amount ? { is: 'COMPARE', amount, min: num(m[1]) } : null;
  }
  if ((m = text.match(new RegExp(`^(?:there (?:is|are)|~ has${ctx.last === undefined || ctx.last.ref === 'SELF' ? '|it has' : ''}) (${NUM}|no) (?:or more )?(${COUNTER}) counters? on (?:it|~)$`, 'i')))) {
    const n = /^no$/i.test(m[1]) ? 0 : num(m[1]);
    return { is: 'COMPARE', amount: { of: 'COUNTERS', times: 1, counter: counterOf(m[2]), ref: { ref: 'SELF' } }, ...(n === 0 ? { max: 0 } : { min: n }) };
  }
  if ((m = text.match(/^~'s power is (\d+) or (greater|less)$/i))) return { is: 'COMPARE', amount: { of: 'SOURCE_POWER', times: 1 }, ...(/great/i.test(m[2]) ? { min: Number(m[1]) } : { max: Number(m[1]) }) };
  if ((m = text.match(/^you control (?:a|an|another) (.+)$/i))) {
    const another = /^you control another /i.test(text);
    const filter = parsePermFilter(`${another ? 'other ' : ''}${m[1]}`);
    if (filter || !/ (?:and|or) /i.test(m[1])) return filter && { is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter: { ...filter, controller: 'YOU' } }, min: 1 };
  }
  if ((m = text.match(new RegExp(`^you control (${NUM}) or more (.+? with different names)$`, 'i')))) {
    const amount = parseCount(m[2], ctx);
    return amount === null ? null : { is: 'COMPARE', amount, min: num(m[1]) };
  }
  if ((m = text.match(new RegExp(`^you control (no|${NUM}|exactly one)(?: or (more|fewer))? (.+)$`, 'i')))) {
    const n = /^no$/i.test(m[1]) ? 0 : /exactly/i.test(m[1]) ? 1 : num(m[1]);
    const filter = parsePermFilter(m[3]);
    if (!filter && !/ (?:and|or) /i.test(m[3])) return null;
    if (filter) return Number.isFinite(n)
      ? { is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter: { ...filter, controller: 'YOU' } }, ...(m[2] && /more/i.test(m[2]) ? { min: n } : m[2] || n === 0 ? { max: n } : { min: n, max: n }) }
      : null;
  }
  if ((m = text.match(new RegExp(`^(?:an opponent|defending player) controls (?:a|an|(${NUM}) or more) (.+)$`, 'i')))) {
    const filter = parsePermFilter(m[2]);
    return filter && { is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter: { ...filter, controller: 'OPPONENT' } }, min: m[1] ? num(m[1]) : 1 };
  }
  if ((m = text.match(/^(?:an opponent|that player) controls more (creatures|lands) than you$/i))) {
    const filter = parsePermFilter(m[1])!;
    return {
      is: 'COMPARE',
      amount: { of: 'COUNT', times: 1, filter: { ...filter, controller: 'OPPONENT' } },
      min: { of: 'COUNT', times: 1, plus: 1, filter: { ...filter, controller: 'YOU' } },
    };
  }
  if ((m = text.match(/^(?:it|that creature|that permanent|that card)(?:'s| is| was| has| had) (not )?(?:an? )?(.+?)(?: card)?$/i)) && ctx.last && ctx.last.ref !== 'SELF') {
    const filter = parsePermFilter(/^(?:with|\+1)/i.test(m[2]) ? `creature ${m[2]}` : /counters? on (?:it|them)$/i.test(m[2]) ? `permanent with ${m[2]}` : / (?:creature|permanent|land|artifact)$/i.test(m[2]) || parsePermFilter(m[2]) ? m[2] : `${m[2]} permanent`);
    return filter && { is: 'MATCHES', ref: ctx.last, filter, ...(m[1] ? { not: true } : {}) };
  }
  const joint = text.match(/^(.+?) (and|or) (.+)$/i);
  if (joint) {
    const left = parseCondition(joint[1], ctx);
    const right = left && (parseCondition(joint[3], ctx) ?? parseCondition(`you control ${joint[3]}`, ctx));
    if (left && right) return { is: /or/i.test(joint[2]) ? 'ANY' : 'ALL', of: [left, right] };
  }
  return null;
}

/** A cost written as an instruction: "pay {2}", "sacrifice a creature", "discard a card". */
function parsePayment(raw: string): AbilityCost | null {
  if (/^behold /i.test(raw.trim())) return parseCastCost(raw.trim())?.[0] ?? null;
  const text = raw.trim().replace(/^pay ((?:\{[^}]+\})+)/i, '$1').replace(/^((?:\{[^}]+\})+) and (?=discard )/i, '$1, ').replace(/ and pay /i, ', ').replace(/^pay (\d+) life and /i, 'pay $1 life, ').replace(/\b(nonland|noncreature|nontoken), (?=non)/gi, '$1 ');
  return parseAbilityCost(text);
}

const isNoCost = (ops: ScriptOp[]) => ops.length > 0;

/** A sentence, or several joined by "and" / "then". */
function parseSentence(raw: string, ctx: Context): ScriptOp[] | null {
  let text = raw
    .trim()
    .replace(/^then,? /i, '')
    // An ability word or the name of a mode says nothing by itself.
    .replace(/^[A-Z][\w'’!:-]*(?: [\w'’!:-]+){0,6} — (?=[A-Z~])/, '');
  const saved = save(ctx);
  let m: RegExpMatchArray | null;

  const shield = parsePrevention(text, ctx);
  if (shield) return shield.used >= text.length ? [shield.op] : restore(ctx, saved);
  // X is named at the end and used by every part of the sentence.
  if ((m = text.match(/^(.+(?: and | unless ).+?),? where x is (.+)$/i)) && !/^if |, if /i.test(text)) {
    const plain = parseSimple(text, ctx);
    if (plain) return plain;
    restore(ctx, saved);
    const x = parseQuantity(m[2], ctx);
    if (x !== null) ctx.x = x;
    const all = x === null ? null : parseSentence(m[1], ctx);
    if (all) return all;
    restore(ctx, saved);
  }
  if ((m = text.match(/^two target (players|opponents)(?: each)? (.+)$/i))) {
    const who = m[1].toLowerCase().replace(/s$/, '');
    const both = [0, 1].map(() => parseSimple(`target ${who} ${m![2].replace(/^(draw|discard|mill|gain|lose|sacrifice)\b/i, '$1s')}`, ctx));
    return both[0] && both[1] ? [...both[0], ...both[1]] : restore(ctx, saved);
  }
  if ((m = text.match(/^(that player|its controller|they|target opponent|target player|each opponent) may (sacrifice .+?|discard .+?)(?: of their choice)?$/i))) {
    const who = parsePlayers(m[1], ctx);
    const cost = who && who !== 'EACH_OPPONENT' && parsePayment(m[2]);
    if (cost && who) return [{ op: 'MAY', cost, then: [], else: [], who, text: raw }];
    restore(ctx, saved);
  }
  if (ctx.lastPlayer && (m = text.match(/^(?:that player|they) may (tap that permanent)$/i))) {
    const who = ctx.lastPlayer;
    const then = parseSimple(m[1], ctx);
    return then ? [{ op: 'MAY', then, else: [], who, text: raw }] : restore(ctx, saved);
  }
  if ((m = text.match(/^if (.+?), (.+)$/i))) {
    // The condition itself may have commas: try each one.
    const body = text.slice(3);
    for (const at of body.matchAll(/, /g)) {
      const cond = parseCondition(body.slice(0, at.index), ctx);
      const then = cond && parseSentence(body.slice(at.index + 2), ctx);
      if (cond && then) return [{ op: 'IF', cond, then, else: [] }];
      restore(ctx, saved);
    }
    return null;
  }
  if ((m = text.match(/^(.+?) unless (.+?) pays? (.+)$/i))) {
    const then = parseSentence(m[1], ctx);
    const who = then && parsePlayers(m[2], ctx);
    if (then && who) {
      if (then.length === 1 && then[0].op === 'COUNTER_SPELL') {
        const pay = m[3].match(/^\{(\d+|x)\}(?: for each (.+))?$/i);
        const each = pay?.[2] ? parseCount(pay[2], ctx) : null;
        const base = pay ? amountOf(pay[1], ctx) : null;
        const amount = !pay?.[2] ? base : each && typeof each !== 'number' && typeof base === 'number' ? { ...each, times: base } : null;
        if (amount !== null) return [{ ...then[0], pay: amount }];
        return restore(ctx, saved);
      }
      const each = m[3].match(/^(.+?) for each (.+)$/i);
      const costTimes = each ? parseCount(each[2], ctx) : null;
      const xs = !each && /^\{x\}$/i.test(m[3]) ? amountOf('x', ctx) : null;
      if (xs !== null) return [{ op: 'MAY', cost: parsePayment('pay {1}')!, costTimes: xs, then: [], else: then, text: `Pagar ${m[3]}?`, ...(who === 'YOU' ? {} : { who }) }];
      const cost = each && costTimes === null ? null : parsePayment(`pay ${each ? each[1] : m[3]}`);
      if (cost) return [{ op: 'MAY', cost, ...(costTimes === null ? {} : { costTimes }), then: [], else: then, text: `Pagar ${m[3]}?`, ...(who === 'YOU' ? {} : { who }) }];
    }
    return restore(ctx, saved);
  }
  if (ctx.trigger && (m = text.match(/^counter that (?:spell|ability|spell or ability) unless its controller (discards|sacrifices|pays) (.+)$/i))) {
    const cost = parsePayment(`${m[1].replace(/s$/i, '')} ${m[2]}`);
    if (cost) return [{ op: 'MAY', who: 'EVENT', cost, then: [], else: [{ op: 'COUNTER_SPELL', filter: '', abilities: true }], text: raw }];
  }
  if ((m = text.match(/^(.+?) unless ((?:~|you|a|an|your) .+)$/i)) && !/^you (?:sacrifice|discard|return|pay) /i.test(m[2])) {
    const then = parseSentence(m[1], ctx);
    const cond = then && parseCondition(m[2], ctx);
    return then && cond ? [{ op: 'IF', cond, then: [], else: then }] : restore(ctx, saved);
  }
  if ((m = text.match(/^(.+?) unless you (sacrifice|discard|return) (.+)$/i))) {
    const then = parseSentence(m[1], ctx);
    const each = m[3].match(/^(.+?) for each (.+ counters? on (?:it|~))$/i);
    const costTimes = then && each ? parseCount(each[2], ctx) : null;
    const cost = then && !(each && costTimes === null) ? parsePayment(`${m[2]} ${each ? each[1] : m[3]}`) : null;
    if (then && cost) return [{ op: 'MAY', cost, ...(costTimes === null ? {} : { costTimes }), then: [], else: then, text: raw }];
    return restore(ctx, saved);
  }
  if ((m = text.match(/^you may cast (?:a|an) (.*?) ?spell( with mana value (?:\d+|x) or less)? from your hand( with mana value (?:\d+|x) or less)? without paying its mana cost$/i))) {
    const filter = parseCardFilter(`${m[1]}${m[2] ?? m[3] ?? ''}`);
    return filter && [{ op: 'FREE_CAST', filter: { ...filter, nonland: true } }];
  }
  if (/^you may cast spells this turn as though they had flash$/i.test(text)) return parseSimple(text, ctx);
  // "You may have that player lose 1 life": the same thing said another way round.
  if ((m = text.match(/^you may have (.+?) (lose|gain|draw|discard|mill|get|deal|become|sacrifice|fight)( .+)$/i))) {
    const then = parseSentence(`${m[1]} ${m[2]}s${m[3]}`, ctx);
    return then ? [{ op: 'MAY', then, else: [], text: raw }] : restore(ctx, saved);
  }
  if ((m = text.match(/^you may (.+)$/i)) && !/^you may (?:choose new targets|play (?:an|(?:up to )?two) additional land|play (?:it|that|those)|cast (?:it|that|those))/i.test(text)) {
    const then = parseSentence(m[1], ctx);
    if (then && isNoCost(then)) {
      // Choosing nothing is already part of these.
      if (then.length === 1 && then[0].op === 'MOVE_CARD') return [{ ...then[0], optional: true }];
      return [{ op: 'MAY', then, else: [], text: raw }];
    }
    restore(ctx, saved);
    const cost = parsePayment(m[1]);
    return cost && [{ op: 'MAY', cost, then: [], else: [], text: raw }];
  }

  if ((m = text.match(/^(that player|its controller|they) may (pay .+)$/i))) {
    const who = parsePlayers(m[1], ctx);
    const cost = who && parsePayment(m[2]);
    return cost ? [{ op: 'MAY', cost, then: [], else: [], who, text: raw }] : restore(ctx, saved);
  }
  if ((m = text.match(/^you and (target opponent|target player|that player|its controller) each (.+)$/i))) {
    const mine = parseSimple(`you ${m[2]}`, ctx);
    const theirs = mine && parseSimple(`${m[1]} ${m[2]}`, ctx);
    return theirs ? [...mine, ...theirs] : restore(ctx, saved);
  }
  if ((m = text.match(/^(its controller|that player|target opponent) may draw (up to )?(\w+) cards?( at the beginning of the next turn's upkeep)?$/i))) {
    const who = parsePlayers(m[1], ctx);
    const amount = who && amountOf(m[3], ctx);
    if (!who || typeof amount !== 'number') return restore(ctx, saved);
    const draw: ScriptOp = { op: 'DRAW', amount, who };
    return [m[4] ? { op: 'DELAY', at: 'UPKEEP', then: [draw] } : draw];
  }
  // "~ deals 4 damage to any target and 3 damage to each of up to two other targets".
  if ((m = text.match(new RegExp(`^(.+? deals? )(${NUM} damage to .+?) and (${NUM} damage to .+)$`, 'i')))) {
    const first = parseSimple(m[1] + m[2], ctx);
    const second = first && parseSimple(m[1] + m[3], ctx);
    if (first && second) return [...first, ...second];
    restore(ctx, saved);
  }
  const whole = parseSimple(text, ctx);
  if (whole) return whole;
  if ((m = text.match(/^(.+?) if (.+)$/i))) {
    const then = parseSentence(m[1], ctx);
    const cond = then && parseCondition(m[2].replace(/ instead$/i, ''), ctx);
    if (then && cond) return [{ op: 'IF', cond, then, else: [] }];
    restore(ctx, saved);
  }
  text = text.replace(/^until end of turn, (.+)$/i, `$1 ${DURATION}`);
  for (const joint of [/, then /gi, /, and /gi, / and /gi, /, /g]) {
    for (const at of text.matchAll(joint)) {
      const mark = save(ctx);
      const leftText = text.slice(0, at.index);
      const rightText = text.slice((at.index ?? 0) + at[0].length);
      const left = parseSimple(leftText, ctx);
      // "Target player draws a card and loses 1 life", "Target creature gets +1/+1 and can't be blocked".
      const right =
        left &&
        // "..., discards a card" goes on with whoever the sentence was about, never with you.
        ((/^(?:loses|gains|draws|discards|mills|sacrifices|creates|exiles|gets) /i.test(rightText) ? null : parseSentence(rightText, ctx)) ??
          (/^put /i.test(leftText) && /^(?:an?|two|three) \S+ counters? on /i.test(rightText) ? parseSentence(`put ${rightText}`, ctx) : null) ??
          (/^(?:loses?|gains?|draws?|discards?|mills?|sacrifices?|creates?|exiles?|gets? (?:an?|two|three) \w+ counters?) /i.test(`${rightText} `) && ctx.lastPlayer ? parseSentence(`they ${rightText}`, ctx) : null) ??
          (/^(?:gains?|gets?|can't|has|have|loses?|becomes?|doesn't|deals?|fights?|explores?|attacks|must) /i.test(rightText) && ctx.last ? parseSentence(`it ${rightText}`, ctx) : null) ??
          // "Create a 3/3 Wurm token with deathtouch and a 3/3 Wurm token with lifelink".
          (/^create /i.test(leftText) && /^(?:an?|one|two|three) .*\btokens?\b/i.test(rightText) ? parseSentence(`create ${rightText}`, ctx) : null));
      if (left && right) return [...left, ...right];
      restore(ctx, mark);
      // "gains flying and gets +1/+1 until end of turn": the duration belongs to both halves.
      if (/ until end of turn$/i.test(rightText) && !/ until end of turn$/i.test(leftText)) {
        const first = parseSimple(`${leftText} ${DURATION}`, ctx);
        const second = first && (parseSentence(rightText, ctx) ?? (ctx.last ? parseSentence(`it ${rightText}`, ctx) : null));
        if (first && second) return [...first, ...second];
        restore(ctx, mark);
      }
    }
  }
  // "You draw X cards and you lose X life, where X is ...": the X belongs to every part.
  const where = ctx.x === undefined ? text.match(/^(.+? and .+?),? where x is (.+)$/i) : null;
  const x = where && parseQuantity(where[2], ctx);
  if (where && x) {
    ctx.x = x;
    return parseSentence(where[1], ctx) ?? restore(ctx, saved);
  }
  return null;
}

/** Takes "Activate only ... out of the effect; null when a restriction isn't known. */
export function splitLimits(effect: string): AbilityLimits | null {
  const out: AbilityLimits = { text: effect };
  out.text = effect
    .replace(/ ?any player may activate this ability\.?/i, '')
    .replace(/(?:^|\s*)activate (?:this ability )?only ([^.]+)\.?/gi, (_, raw: string) => {
      const what = raw.trim();
      const cond = what.match(/^if (.+)$/i) ?? what.match(/^as a sorcery and only if (.+)$/i) ?? what.match(/^once each turn and only if (.+)$/i);
      if (cond) {
        const parsed = parseCondition(cond[1], blank());
        if (!parsed) out.text = '\0';
        else out.condition = parsed;
        if (/^as a sorcery/i.test(what)) out.sorcery = true;
        if (/^once each turn/i.test(what)) out.oncePerTurn = true;
        return parsed ? '' : '\0';
      }
      for (const part of what.toLowerCase().split(/ and only | and /)) {
        if (/^as a sorcery$/.test(part)) out.sorcery = true;
        else if (/^during your turn$/.test(part)) out.ownTurn = true;
        // Nobody acts during the upkeep at this table: the main phase before combat stands for it.
        else if (/^(?:during your upkeep|during your turn, before attackers are declared)$/.test(part)) {
          out.ownTurn = true;
          out.condition = { is: 'BEFORE_COMBAT' };
        } else if (/^before attackers are declared$/.test(part)) out.condition = { is: 'BEFORE_COMBAT' };
        else if (/^during combat$/.test(part)) out.condition = { is: 'IN_COMBAT' };
        else if (/^once each turn$/.test(part)) out.oncePerTurn = true;
        else if (/^once$/.test(part)) out.once = true;
        else out.text = '\0';
      }
      return out.text === '\0' ? '\0' : '';
    })
    .trim();
  return out.text.includes('\0') ? null : out;
}

const blank = (opts: ReadOptions = {}): Context => ({
  targets: [],
  hasX: Boolean(opts.hasX),
  isSpell: Boolean(opts.isSpell),
  trigger: Boolean(opts.trigger),
  ...(opts.seenCards ? { seenCards: true } : {}),
  ...(opts.exiledAsCost ? { exiledAsCost: true } : {}),
  ...(opts.spellX ? { x: { of: 'SPELL_X' as const, times: 1 } } : {}),
  last: opts.subject,
  lastPlayer: opts.player,
});

export const readCondition = (text: string, opts: ReadOptions = {}): ScriptCondition | null => parseCondition(text, blank(opts));
export const readAmount = (text: string, opts: ReadOptions = {}): ScriptAmount | null => parseQuantity(text, blank(opts));

/** "Look at the top five cards of your library. You may reveal a creature card ... Put the rest ..." */
function parseDig(text: string, ctx: Context): { ops: ScriptOp[]; used: number } | null {
  const sized = text.match(/^((?:look at|reveal) the top x cards of your library), where x is ([^.]+?)(?=\. )/i);
  if (sized) {
    const x = parseQuantity(sized[2], ctx);
    const kept = ctx.x;
    if (!x) return null;
    ctx.x = x;
    const dug = parseDig(sized[1] + text.slice(sized[0].length), ctx);
    if (dug) return { ...dug, used: dug.used + sized[0].length - sized[1].length };
    ctx.x = kept;
    return null;
  }
  // Milling and picking among the milled cards is looking at them with the rest going to the graveyard.
  const mill = text.match(
    new RegExp(`^(?:you )?mill (${NUM}) cards(?:\\.|, then) you may (?:put|return) (a|an|up to (?:one|two|three)) (.*?)cards? from among (?:them|the milled cards|the cards milled this way|those cards) (?:into|to) your hand(?:\\.|$)`, 'i')
  );
  if (mill) {
    const amount = amountOf(mill[1], ctx);
    const take = amountOf(mill[2].replace(/^up to /i, ''), ctx);
    const filter = parseCardFilter(mill[3].trim());
    return amount !== null && typeof take === 'number' && filter ? { ops: [{ op: 'LOOK', amount, take, filter, rest: 'GRAVEYARD', to: 'HAND' }], used: mill[0].length } : null;
  }
  // The same, among everything in the graveyard: two separate things.
  const topPick = text.match(new RegExp(`^look at the top three cards of your library\\. put one of them into your hand, put one of them on the bottom of your library, and exile one of them\\. you may play the exiled card this turn(?:\\.|$)`, 'i'));
  if (topPick) return { ops: [{ op: 'PICK_TOP', among: 3, to: 'HAND' }, { op: 'PICK_TOP', among: 2, to: 'BOTTOM' }, { op: 'IMPULSE', amount: 1 }], used: topPick[0].length };
  const REST = "(?:the rest|the other|the others)(?: of (?:them|the revealed cards))? (on the bottom of your library(?: in (?:a random|any) order)?|into your graveyard)";
  const rest = (word: string) => (/graveyard/i.test(word) ? 'GRAVEYARD' : 'BOTTOM');
  let m = text.match(
    new RegExp(`^(?:look at|reveal) the top (${NUM}) cards of your library\\. put (${NUM}) of (?:them|those cards) into your hand and ${REST}(?:\\.|$)`, 'i')
  );
  if (m) {
    const amount = amountOf(m[1], ctx);
    const take = amountOf(m[2], ctx);
    return amount !== null && typeof take === 'number' ? { ops: [{ op: 'LOOK', amount, take, rest: rest(m[3]) }], used: m[0].length } : null;
  }
  const reveal = parseReveal(text, ctx);
  if (reveal) return reveal;
  m = text.match(
    new RegExp(`^reveal the top (${NUM}) cards of your library\\. put all (.*?)cards( with mana value \\d+ or less)? (?:revealed this way|from among them) (into your hand|onto the battlefield(?: tapped)?) and ${REST}(?:\\.|$)`, 'i')
  );
  if (m) {
    const amount = amountOf(m[1], ctx);
    const filter = parseCardFilter(`${m[2].trim()}${m[3] ?? ''}`);
    m.splice(3, 1);
    const to = /hand/i.test(m[3]) ? 'HAND' : /tapped/i.test(m[3]) ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD';
    return amount !== null && filter ? { ops: [{ op: 'LOOK', amount, take: 99, all: true, filter, to, rest: rest(m[4]) }], used: m[0].length } : null;
  }
  m = text.match(
    new RegExp(
      `^(?:look at|reveal) the top (${NUM}) cards of your library\\. (?:you may )?(?:reveal|put) (a|an|any number of|up to (?:one|two|three|four|five|x)) (.*?)cards?( with mana value (?:\\d+|x) or less)?(?: from among them)?(?:,? (?:and )?put (?:it|them|that card|those cards|the revealed cards?))? (into your hand|onto the battlefield(?: tapped)?)\\. (?:then )?put ${REST}(?:\\.|$)`,
      'i'
    )
  );
  if (!m) return null;
  const amount = amountOf(m[1], ctx);
  const take = /^any/i.test(m[2]) ? 99 : amountOf(m[2].replace(/^up to /i, ''), ctx);
  const filter = parseCardFilter(`${m[3].trim()}${m[4] ?? ''}`);
  if (amount === null || typeof take !== 'number' || !filter) return null;
  return {
    ops: [{ op: 'LOOK', amount, take, filter, rest: rest(m[6]), to: /hand/i.test(m[5]) ? 'HAND' : /tapped/i.test(m[5]) ? 'BATTLEFIELD_TAPPED' : 'BATTLEFIELD' }],
    used: m[0].length,
  };
}

const REVEAL_TO = '(into your hand|onto the battlefield(?: tapped)?|into your graveyard|on the bottom of your library|on top of your library)';
const revealTo = (word: string | undefined): RevealTo =>
  !word ? 'TOP' : /hand/i.test(word) ? 'HAND' : /tapped/i.test(word) ? 'BATTLEFIELD_TAPPED' : /battlefield/i.test(word) ? 'BATTLEFIELD' : /graveyard/i.test(word) ? 'GRAVEYARD' : /bottom/i.test(word) ? 'BOTTOM' : 'TOP';

/** The top card alone: "Reveal the top card of your library. If it's a land card, put it ...". */
function parseReveal(text: string, ctx: Context): { ops: ScriptOp[]; used: number } | null {
  let m = text.match(/^reveal the top card of your library(?: and|\.|, then) put (?:that card|it) into your hand(?:\.|$)/i);
  if (m) {
    ctx.revealed = true;
    return { ops: [{ op: 'REVEAL_TOP', yes: 'HAND', no: 'HAND' }], used: m[0].length };
  }
  m = text.match(/^look at the top card of your library\. you may put (?:that card|it) (into your graveyard|on the bottom of your library)(?:\.|$)/i);
  if (m) return { ops: [{ op: /graveyard/i.test(m[1]) ? 'SURVEIL' : 'SCRY', amount: 1 }], used: m[0].length };
  m = text.match(
    new RegExp(
      `^(?:reveal|look at) the top card of your library\\. if (?:it's|it is|that card is) (?:a|an) (.*?)card(?: of the chosen type)?, (you may )?(?:reveal it and )?put (?:it|that card) ${REVEAL_TO}(?:\\. otherwise, put (?:it|that card) ${REVEAL_TO}|\\. if you don't put the card (?:into your hand|onto the battlefield), (?:you may )?put it (into your graveyard|on the bottom of your library|into your hand))?(?:\\.(?! otherwise, you may )|$)`,
      'i'
    )
  );
  const filter = m && parseCardFilter(m[1].trim());
  if (!m || !filter) return null;
  if (/ card of the chosen type, /i.test(m[0])) filter.chosen = true;
  const noMay = Boolean(m[5] && /if you don't put the card [^,]+, you may put it /i.test(m[0]));
  ctx.revealed = true;
  if (/battlefield/i.test(m[3])) ctx.last = { ref: 'CREATED' };
  return { ops: [{ op: 'REVEAL_TOP', filter, yes: revealTo(m[3]), no: revealTo(m[4] ?? m[5]), ...(m[2] ? { optional: true } : {}), ...(noMay ? { noMay: true } : {}) }], used: m[0].length };
}

/** Whole paragraphs that only make sense read together. */
const CREATURES: PermFilter = { types: ['creature'], subtypes: [] };
const MADE: ScriptRef = { ref: 'CREATED' };
const NOBODY: CardFilter = { types: [], subtypes: [] };
const FRACTAL: ScriptToken = { power: 0, toughness: 0, subtype: 'Fractal', colors: ['G', 'U'], keywords: [] };
const withMade = (amount: ScriptAmount): ScriptOp => ({ op: 'COUNTERS', amount, counter: 'plusOne', on: MADE });

/** Effects told in several sentences that only mean something together; tried before everything else. */
const WHOLE: typeof PARAGRAPHS = [
  [
    /^(return target .+? card with mana value x or less from your graveyard to the battlefield), where x is (.+?)(?:\.|$)/i,
    (m, ctx) => {
      const amount = parseQuantity(m[2], ctx);
      const then = amount === null ? null : parseSentence(m[1], ctx);
      return then && [{ op: 'SET_X', amount: amount!, then }];
    },
  ],
  [
    /^reveal the top x cards of your library\. put all land cards from among them onto the battlefield tapped and the rest on the bottom of your library in a random order\.\s+(?:spell mastery — )?if (there are two or more instant and\/or sorcery cards in your graveyard), untap those lands$/i,
    (m, ctx) => {
      const cond = parseCondition(m[1], ctx);
      const dig = (to: 'BATTLEFIELD' | 'BATTLEFIELD_TAPPED'): ScriptOp => ({ op: 'LOOK', amount: { of: 'X', times: 1 }, take: 99, all: true, filter: { types: ['land'], subtypes: [] }, to, rest: 'BOTTOM' });
      return cond && ctx.hasX ? [{ op: 'IF', cond, then: [dig('BATTLEFIELD')], else: [dig('BATTLEFIELD_TAPPED')] }] : null;
    },
  ],
  [
    /^you may tap x untapped (.+? you control)\. if you do, ~ gets \+x\/\+0 until end of turn and deals x damage to the player or planeswalker it's attacking(?:\.|$)/i,
    (m, ctx) => {
      const filter = parsePermFilter(m[1]);
      const x: ScriptAmount = { of: 'X', times: 1 };
      return filter && ctx.trigger ? [{ op: 'TAP_ANY', filter: { ...filter, tapped: false }, then: [{ op: 'PUMP', power: x, toughness: 0, keywords: [], on: { ref: 'SELF' } }, { op: 'HIT_ATTACKED', amount: x }] }] : null;
    },
  ],
  [
    /^take an extra turn after this one\. at the beginning of that turn's end step, you lose the game(?:\.|$)/i,
    () => [{ op: 'EXTRA_TURN', loseAtEnd: true }],
  ],
  [
    /^you may reselect which player or permanent (target attacking creature) is attacking(?:\.|$)/i,
    (m, ctx) => {
      const on = parseRef(m[1], ctx);
      return on && [{ op: 'REAIM', on }];
    },
  ],
  [
    /^(create an? \d+\/\d+ .+? creature token)\. put a number of \+1\/\+1 counters on it equal to the damage dealt(?:\.|$)/i,
    (m, ctx) => {
      const made = parseSentence(m[1], ctx);
      return made && ctx.trigger ? [...made, withMade({ of: 'EVENT_DAMAGE', times: 1 })] : null;
    },
  ],
  [
    /^(create primo, the indivisible, a legendary 0\/0 green and blue fractal creature token), then put that many \+1\/\+1 counters on it(?:\.|$)/i,
    () => [
      { op: 'TOKEN', amount: 1, token: { ...FRACTAL, keywords: ['Legendary'] } },
      withMade({ of: 'COUNT', times: 1, filter: { types: ['land'], subtypes: [], controller: 'YOU' } }),
    ],
  ],
  [
    /^move all counters from (target .+?) onto (another target .+?)(?:\.|$)/i,
    (m, ctx) => {
      const from = parseRef(m[1], ctx);
      const to = from && parseRef(m[2], ctx);
      return from && to ? [{ op: 'MOVE_COUNTERS', from, to }] : null;
    },
  ],
  [
    /^remove all counters from (target .+?)\. draw a card for each counter removed this way(?:\.|$)/i,
    (m, ctx) => {
      const on = parseRef(m[1], ctx);
      return on && [{ op: 'STRIP_COUNTERS', on }, { op: 'DRAW', amount: { of: 'DONE', times: 1 }, who: 'YOU' }];
    },
  ],
  [
    /^target player draws x cards plus an additional card for each time they've cast a commander from the command zone this game(?:\.|$)/i,
    (_, ctx) => {
      const who = ctx.hasX ? parsePlayers('target player', ctx) : null;
      return who && [{ op: 'DRAW', amount: { of: 'X', times: 1, also: { of: 'COMMANDER_CASTS', times: 1 } }, who }];
    },
  ],
  [
    /^you may put a \+1\/\+1 counter on a creature\. then choose odd or even\. return each creature with power of the chosen quality to its owner's hand(?:\.|$)/i,
    () => {
      const side = (parity: 'ODD' | 'EVEN') => ({ label: parity === 'ODD' ? 'Ímpar' : 'Par', script: makeScript([{ op: 'BOUNCE', on: { ref: 'EACH', filter: { ...CREATURES, parity } } }], []) });
      return [
        { op: 'MAY', then: [{ op: 'PICK_ONE', filter: CREATURES }, withMade(1)], else: [], text: 'Pôr um marcador +1/+1 em uma criatura' },
        { op: 'CHOOSE', modes: [side('ODD'), side('EVEN')] },
      ];
    },
  ],
  [
    /^auras, equipment, and modified creatures you control gain hexproof until end of turn(?:\.|$)/i,
    () => [{ op: 'PUMP', power: 0, toughness: 0, keywords: ['Hexproof'], on: { ref: 'EACH', filter: { types: [], subtypes: [], controller: 'YOU', anyOf: [{ types: [], subtypes: ['Aura', 'Equipment'] }, { ...CREATURES, modified: true }] } } }],
  ],
  [
    /^exile all creatures\. each player creates a 0\/0 green and blue fractal creature token and puts a number of \+1\/\+1 counters on it equal to the total power of creatures they controlled that were exiled this way(?:\.|$)/i,
    () => [
      { op: 'EXILE', on: { ref: 'EACH', filter: CREATURES } },
      { op: 'EACH_SEAT', who: 'EACH_PLAYER', ops: [{ op: 'TOKEN', amount: 1, token: FRACTAL }, withMade({ of: 'GONE_POWER', times: 1, filter: { types: [], subtypes: [], controller: 'YOU' } })] },
    ],
  ],
  [
    /^destroy all creatures\. then (create a \d+\/\d+ .+? creature token) for each nontoken creature you controlled that was destroyed this way(?:\.|$)/i,
    (m, ctx) => {
      const made = parseSentence(m[1], ctx);
      return made?.length === 1 && made[0].op === 'TOKEN'
        ? [{ op: 'DESTROY', on: { ref: 'EACH', filter: CREATURES } }, { ...made[0], amount: { of: 'GONE', times: 1, filter: { types: [], subtypes: [], nontoken: true, controller: 'YOU' } } }]
        : null;
    },
  ],
  [
    /^(target player) shuffles up to three target cards from their graveyard into their library(?:\.|$)/i,
    (m, ctx) => {
      const who = parsePlayers(m[1], ctx);
      return who && [{ op: 'SHUFFLE_YARD', who, amount: 3 }];
    },
  ],
  [
    /^you may have the base power and toughness of other creatures you control become equal to ~'s power and toughness until end of turn(?:\.|$)/i,
    () => [
      { op: 'MAY', then: [{ op: 'SET_BASE', power: { of: 'SOURCE_POWER', times: 1 }, toughness: { of: 'TOUGHNESS', times: 1, ref: { ref: 'SELF' } }, on: { ref: 'EACH', filter: { ...CREATURES, other: true, controller: 'YOU' } }, keywords: [] }], else: [], text: 'Igualar o tamanho das outras criaturas' },
    ],
  ],
  [
    /^return up to one target (.+?) card with mana value (\d+) or less from your graveyard to the battlefield with a finality counter on it\. it's a (\d+)\/(\d+) ([a-z]+) creature with (flying) in addition to its other types(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(m[1]);
      return (
        filter && [
          { op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'BATTLEFIELD', filter: { ...filter, maxMv: Number(m[2]) }, amount: 1, optional: true },
          { op: 'DIES_TO_EXILE', on: MADE, always: true },
          { op: 'ANIMATE', power: Number(m[3]), toughness: Number(m[4]), keywords: [titleCase(m[6])], on: MADE, forever: true },
          { op: 'ADD_TYPE', types: [m[5]], on: MADE },
        ]
      );
    },
  ],
  [
    /^each player exiles a card from their graveyard\. when one or more nonland cards are exiled this way, put that many \+1\/\+1 counters on target attacking creature(?:\.|$)/i,
    () => {
      const many: ScriptAmount = { of: 'EXILED_NONLAND', times: 1 };
      const script = makeScript([{ op: 'COUNTERS', amount: many, counter: 'plusOne', on: { ref: 'TARGET', slots: [0] } }], [{ filter: { ...CREATURES, attacking: true } }]);
      return [
        { op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'EXILE', filter: NOBODY, amount: 1, who: 'EACH_PLAYER' },
        { op: 'IF', cond: { is: 'COMPARE', amount: many, min: 1 }, then: [{ op: 'CHOOSE', modes: [{ label: 'Marcadores +1/+1', script }] }], else: [] },
      ];
    },
  ],
  [
    /^mill a card, then exile a card from your graveyard at random\. you may play the exiled card this turn(?:\.|$)/i,
    () => [
      { op: 'MILL', amount: 1, who: 'YOU' },
      { op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'PLAY_TURN', filter: NOBODY, amount: 1, random: true },
    ],
  ],
  [
    /^(?:council's dilemma — )?starting with you, each player votes for past or present\. you mill a card for each past vote, then ~ deals damage to each opponent equal to the total mana value of cards milled this way\. exile the top card of your library for each present vote\. until the end of your next turn, you may play the exiled cards(?:\.|$)/i,
    () => {
      const x: ScriptAmount = { of: 'X', times: 1 };
      return [
        {
          op: 'VOTE',
          ballots: [
            { label: 'Passado', then: [{ op: 'MILL', amount: x, who: 'YOU' }, { op: 'DAMAGE', amount: { of: 'MILLED_MV', times: 1 }, to: 'EACH_OPPONENT' }] },
            { label: 'Presente', then: [{ op: 'IMPULSE', amount: x, until: 'NEXT_TURN' }] },
          ],
        },
      ];
    },
  ],
  [
    /^put a \+1\/\+1 counter on ~, then you may have ~ become a copy of an artifact or creature card from among those cards until end of turn(?:\.|$)/i,
    (_, ctx) =>
      ctx.trigger
        ? [
            { op: 'COUNTERS', amount: 1, counter: 'plusOne', on: { ref: 'SELF' } },
            { op: 'BECOME_COPY', who: { ref: 'SELF' }, of: { seen: { types: ['artifact', 'creature'], subtypes: [] } }, as: { until: 'TURN' } },
          ]
        : null,
  ],
  [
    /^look at the top seven cards of your library\. put any number of nonland permanent cards with total mana value (\d+) or less from among them onto the battlefield\. put the rest on the bottom of your library in a random order(?:\.|$)/i,
    (m) => [{ op: 'TAKE_TOTAL', among: 7, total: Number(m[1]), filter: { types: [], subtypes: [], permanent: true, nonland: true } }],
  ],
  [
    /^put two \+1\/\+1 counters on each permanent you control that's a creature or vehicle(?:\.|$)/i,
    () => [{ op: 'COUNTERS', amount: 2, counter: 'plusOne', on: { ref: 'EACH', filter: { types: [], subtypes: [], controller: 'YOU', anyOf: [CREATURES, { types: [], subtypes: ['Vehicle'] }] } } }],
  ],
  [
    /^(you may search your library for a plains card and put it onto the battlefield tapped)\. then if (an opponent controls more lands than you), repeat this process once\. if you search your library this way, shuffle(?:\.|$)/i,
    (m, ctx) => {
      const cond = parseCondition(m[2], ctx);
      const look = parseSentence('you may search your library for a Plains card, put it onto the battlefield tapped, then shuffle', ctx);
      return cond && look ? [...look, { op: 'IF', cond, then: look, else: [] }] : null;
    },
  ],
  [
    /^for each player, you choose from among the permanents that player controls an artifact, a creature, an enchantment, and a planeswalker\. then each player sacrifices all other nonland permanents they control(?:\.|$)/i,
    () => [
      {
        op: 'KEEP_ONLY',
        who: 'EACH_PLAYER',
        yours: true,
        pool: { types: [], subtypes: [], nonland: true },
        keep: ['artifact', 'creature', 'enchantment', 'planeswalker'].map((type) => ({ filter: { types: [type], subtypes: [] }, amount: 1 })),
      },
    ],
  ],
  [/^you may exile one of them from your graveyard\. if you do, you may cast it this turn(?:\.|$)/i, (_, ctx) => (ctx.trigger ? [{ op: 'EXILE_WITH', play: true }] : null)],
  [/^you may exile that card from your graveyard\. if you do, you may play that card this turn(?:\.|$)/i, (_, ctx) => (ctx.trigger ? [{ op: 'EXILE_WITH', play: true }] : null)],
  [/^you may exile that card from your graveyard(?:\.|$)/i, (_, ctx) => (ctx.trigger ? [{ op: 'EXILE_WITH' }] : null)],
  [
    /^put a card exiled with ~ into its owner's graveyard\. if it's a land card, ([^.]+)\. if it's a nonland card, ([^.]+)(?:\.|$)/i,
    (m, ctx) => {
      const land = parseSentence(m[1], ctx);
      const other = land && parseSentence(m[2], ctx);
      return land && other ? [{ op: 'USE_EXILED', land, other }] : null;
    },
  ],
  [
    /^exile target noncreature, nonland card from your graveyard(?=\.)\.? /i,
    (_, ctx) => (ctx.trigger ? [{ op: 'EXILE_WITH', cards: { types: [], subtypes: [], noncreature: true, nonland: true } }] : null),
  ],
  [
    /^choose target card exiled with ~\. you may cast that card this turn without paying its mana cost\. if that spell would be put into a graveyard, put it on the bottom of its owner's library instead(?:\.|$)/i,
    () => [{ op: 'USE_EXILED', cast: true }],
  ],
  [
    /^exile it\. if you do, create a token that's a copy of that creature, except it's a spirit in addition to its other types and it has ["“¤].*$/i,
    (_, ctx) => (ctx.last?.ref === 'EVENT' ? [{ op: 'MAKE_GHOST' }] : null),
  ],
  [/^return the exiled card to its owner's graveyard(?:\.|$)/i, () => [{ op: 'GHOST_BACK' }]],
  [
    /^you may cast target instant or sorcery card from a graveyard without paying its mana cost\. if that spell would be put into a graveyard, exile it instead(?:\.|$)/i,
    () => [{ op: 'FREE_CAST', yard: true, anyYard: true, filter: { types: ['instant', 'sorcery'], subtypes: [] } }],
  ],
  [
    /^you may play target ([a-z]+) card from your graveyard without paying its mana cost(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(titleCase(m[1]));
      return filter && [{ op: 'FREE_CAST', yard: true, stays: true, filter: { ...filter, nonland: true } }];
    },
  ],
  [
    /^return up to two creature cards of the chosen type from your graveyard to the battlefield\. if (this spell was foretold), return all creature cards of the chosen type from your graveyard to the battlefield instead(?:\.|$)/i,
    (m, ctx) => {
      const cond = parseCondition(m[1], ctx);
      const back: ScriptOp = { op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'BATTLEFIELD', filter: { types: ['creature'], subtypes: [], chosen: true }, amount: 2, optional: true };
      return cond && [{ op: 'IF', cond, then: [{ ...back, all: true }], else: [back] }];
    },
  ],
  [
    /^its controller may draw a card if its power is greater than each other creature's power(?:\.|$)/i,
    (_, ctx) => {
      const who: ScriptPlayers = { controllerOf: { ref: 'EVENT' } };
      return ctx.last?.ref === 'EVENT' ? [{ op: 'IF', cond: { is: 'STRONGEST' }, then: [{ op: 'MAY', who, then: [{ op: 'DRAW', amount: 1, who }], else: [], text: 'Comprar uma carta' }], else: [] }] : null;
    },
  ],
  [
    /^each player who controls a creature with power (\d+) or greater draws a card\. then destroy all creatures(?:\.|$)/i,
    (m) => [
      {
        op: 'EACH_SEAT',
        who: 'EACH_PLAYER',
        ops: [{ op: 'IF', cond: { is: 'COMPARE', amount: { of: 'COUNT', times: 1, filter: { ...CREATURES, controller: 'YOU', minPower: Number(m[1]) } }, min: 1 }, then: [{ op: 'DRAW', amount: 1, who: 'YOU' }], else: [] }],
      },
      { op: 'DESTROY', on: { ref: 'EACH', filter: CREATURES } },
    ],
  ],
  [
    /^choose an opponent\. if that player has more cards in hand than you, draw cards equal to the difference(?:\.|$)/i,
    () => [{ op: 'DRAW', amount: { of: 'FULLEST_HAND', times: 1, also: { of: 'HAND', times: -1 } }, who: 'YOU' }],
  ],
  [
    /^you may sacrifice one of them\. if you do, reveal cards from the top of your library until you reveal a creature card that shares a creature type with the sacrificed creature\. put that card onto the battlefield and the rest on the bottom of your library in a random order(?:\.|$)/i,
    (_, ctx) => (ctx.trigger ? [{ op: 'DIG_KIN' }] : null),
  ],
  [
    /^you may look at the top x cards of your library, where x is that creature's power\. if you do, put one of those cards on top of your library and the rest on the bottom of your library in any order(?:\.|$)/i,
    (_, ctx) => {
      const amount: ScriptAmount = { of: 'POWER', times: 1, ref: { ref: 'EVENT' } };
      return ctx.trigger ? [{ op: 'IF', cond: { is: 'COMPARE', amount, min: 1 }, then: [{ op: 'MAY', then: [{ op: 'KEEP_TOP', amount }], else: [], text: 'Olhar o topo do grimório' }], else: [] }] : null;
    },
  ],
  [
    /^create a green and white elemental creature token with (¤\d¤|["“§].+)$/i,
    (m, ctx) => parseEffect(`Create a 0/0 green and white Elemental creature token with ${m[1]}`, ctx),
  ],
  [
    /^draw a card\. then if (this is the first time this ability has resolved this turn), (reveal cards from the top of your library until you reveal a creature card\. put that card onto the battlefield and the rest on the bottom of your library in a random order)(?:\.|$)/i,
    (m, ctx) => {
      const cond = parseCondition(m[1], ctx);
      const then = parseEffect(m[2], ctx);
      return cond && then ? [{ op: 'DRAW', amount: 1, who: 'YOU' }, { op: 'IF', cond, then, else: [] }] : null;
    },
  ],
  [
    /^reveal cards from the top of your library until you reveal x creature cards, where x is the number of opponents you have\. put those creature cards onto the battlefield, then shuffle\. they're goaded for the rest of the game\. for each of those permanents, choose a different opponent\. each opponent gains control of the permanent for which they were chosen(?:\.|$)/i,
    () => [{ op: 'DIG_UNTIL', filter: { types: ['creature'], subtypes: [] }, count: { of: 'OPPONENTS', times: 1 }, to: 'BATTLEFIELD', rest: 'SHUFFLE' }, { op: 'HAND_OUT' }],
  ],
  [
    /^choose (target opponent)\. until that player's next turn, they gain protection from everything and their life total can't change\. all nonland permanents they control phase out(?:\.|$)/i,
    (m, ctx) => {
      const who = parsePlayers(m[1], ctx);
      return who && [{ op: 'UNTOUCHABLE', who, protection: true, life: true, until: 'NEXT_TURN' }, { op: 'PHASE_OUT', on: { ref: 'EACH', filter: { types: [], subtypes: [], nonland: true }, of: who } }];
    },
  ],
  [
    /^(target opponent) reveals cards from the top of their library until they reveal a historic permanent card\. you put that card onto the battlefield under your control and lose life equal to that permanent's mana value\. that player puts the rest of the revealed cards on the bottom of their library in a random order(?:\.|$)/i,
    (m, ctx) => {
      const of = parsePlayers(m[1], ctx);
      return of && [{ op: 'DIG_UNTIL', of, filter: { types: [], subtypes: [], historic: true, permanent: true }, count: 1, to: 'BATTLEFIELD', rest: 'BOTTOM' }, { op: 'LOSE_LIFE', amount: { of: 'CARD_MV', times: 1 }, who: 'YOU' }];
    },
  ],
  [/^copy target instant or sorcery spell an opponent controls twice\. you may choose new targets for the copies(?:\.|$)/i, () => [{ op: 'COPY_SPELL', what: 'STACK', amount: 2, theirs: true }]],
  [
    /^you may pay that much life\. if you do, draw that many cards(?:\.|$)/i,
    (_, ctx) => {
      const amount: ScriptAmount = { of: 'EVENT', times: 1 };
      return ctx.trigger
        ? [{ op: 'IF', cond: { is: 'COMPARE', amount: { of: 'LIFE', times: 1 }, min: amount }, then: [{ op: 'MAY', then: [{ op: 'LOSE_LIFE', amount, who: 'YOU' }, { op: 'DRAW', amount, who: 'YOU' }], else: [], text: 'Pagar a vida que ganhou' }], else: [] }]
        : null;
    },
  ],
  [
    /^tap those creatures and put a stun counter on each of them(?:\.|$)/i,
    (_, ctx) => (ctx.trigger ? [{ op: 'TAP', on: { ref: 'EVENTS' } }, { op: 'COUNTERS', amount: 1, counter: 'stun', on: { ref: 'EVENTS' } }] : null),
  ],
  [
    /^each player mills that many cards\. for each player, you may cast a card that player milled this way without paying its mana cost(?:\.|$)/i,
    (_, ctx) => (ctx.trigger ? [{ op: 'MILL', amount: { of: 'EVENT', times: 1 }, who: 'EACH_PLAYER' }, { op: 'CAST_MILLED' }] : null),
  ],
  [
    /^create a gingerbrute token(?:\.|$)/i,
    () => [
      {
        op: 'TOKEN',
        amount: 1,
        token: { power: 1, toughness: 1, subtype: 'Food Golem', artifact: true, colors: [], keywords: ['Haste'], text: "{1}: This token can't be blocked this turn except by creatures with haste.\n{2}, {T}, Sacrifice this token: You gain 3 life." },
      },
    ],
  ],
  [
    /^exile all creatures\. incubate x, where x is the number of creatures exiled this way(?:\.|$)/i,
    () => [{ op: 'EXILE', on: { ref: 'EACH', filter: CREATURES } }, { op: 'INCUBATE', amount: { of: 'DONE', times: 1 } }],
  ],
  [
    /^draw x cards, then discard x cards\. (create a 1\/1 white spirit creature token with flying) for each card type among cards discarded this way(?:\.|$)/i,
    (m, ctx) => {
      const made = parseSentence(m[1], ctx);
      const x: ScriptAmount = { of: 'X', times: 1 };
      return ctx.hasX && made?.[0].op === 'TOKEN' ? [{ op: 'DRAW', amount: x, who: 'YOU' }, { op: 'DISCARD', amount: x, who: 'YOU' }, { ...made[0], amount: { of: 'MOVED_TYPES', times: 1 } }] : null;
    },
  ],
  [
    /^the owner of (up to one other target nonland permanent) puts it on their choice of the top or bottom of their library(?:\.|$)/i,
    (m, ctx) => {
      const on = parseRef(m[1], ctx);
      return on && [{ op: 'TUCK', to: 'TOP', orBottom: true, on }];
    },
  ],
  [/^double the value of x$/i, (_, ctx) => (ctx.trigger ? [{ op: 'DOUBLE_X' }] : null)],
  [/^until end of turn, any time you could activate a mana ability, you may pay 1 life\. if you do, add \{C\}(?:\.|$)/i, () => [{ op: 'CHANNEL' }]],
  [/^return ~ from your graveyard to the battlefield(?:\.|$)/i, (_, ctx) => (ctx.trigger ? [{ op: 'RETURN_SELF', to: 'BATTLEFIELD' }] : null)],
  [/^then ~ takes its shape(?:\.|$)/i, () => [{ op: 'TAKE_SHAPE' }]],
  [/^empower jace (\d+)(?:\.|$)/i, (m) => [{ op: 'EMPOWER', amount: Number(m[1]) }]],
  [
    /^reveal the top five cards of your library\. an opponent separates those cards into two piles\. put one pile into your hand and the other into your graveyard(?:\.|$)/i,
    () => [{ op: 'PILES', amount: 5 }],
  ],
];

const PARAGRAPHS: Array<[RegExp, (m: RegExpMatchArray, ctx: Context) => ScriptOp[] | null]> = [
  [
    /^create a token that's a copy of it\. the token gains haste until end of turn\. at the beginning of your next end step, sacrifice it unless you pay ((?:\{[^}]+\})+)(?:\.|$)/i,
    (m, ctx) => {
      const cost = parseAbilityCost(m[1]);
      if (!cost || ctx.last?.ref !== 'EVENT') return null;
      const made: ScriptRef = { ref: 'CREATED' };
      return [
        { op: 'COPY_TOKEN', amount: 1, on: ctx.last, keywords: [] },
        { op: 'PUMP', power: 0, toughness: 0, keywords: ['Haste'], on: made },
        { op: 'DELAY', at: 'YOUR_END_STEP', then: [{ op: 'MAY', cost, then: [], else: [{ op: 'SACRIFICE', on: made }], text: `Pagar ${m[1]}?` }] },
      ];
    },
  ],
  [
    /^reveal the top (\w+) cards of your library\. put an? (.+?) card from among them onto the battlefield and the rest into your graveyard(?:\.|$)/i,
    (m, ctx) => {
      const amount = amountOf(m[1], ctx);
      const filter = parseCardFilter(m[2]);
      return amount !== null && filter ? [{ op: 'LOOK', amount, take: 1, filter, to: 'BATTLEFIELD', rest: 'GRAVEYARD' }] : null;
    },
  ],
  [
    /^put an? (shield|\+1\/\+1) counter on a creature you control(?:\.|$)/i,
    (m, ctx) => {
      ctx.last = { ref: 'CREATED' };
      return [{ op: 'PICK_ONE', filter: { types: ['creature'], subtypes: [], controller: 'YOU' } }, { op: 'COUNTERS', amount: 1, counter: /shield/i.test(m[1]) ? 'shield' : 'plusOne', on: { ref: 'CREATED' } }];
    },
  ],
  [
    /^reveal cards from the top of your library until you reveal x creature cards of the chosen type, where x is the number of creatures you control of (?:that|the chosen) type\. put those cards onto the battlefield, then shuffle the rest of the revealed cards into your library(?:\.|$)/i,
    () => [
      {
        op: 'DIG_UNTIL',
        filter: { types: ['creature'], subtypes: [], chosen: true },
        count: { of: 'COUNT', times: 1, filter: { types: ['creature'], subtypes: [], controller: 'YOU', chosen: true } },
        to: 'BATTLEFIELD',
        rest: 'SHUFFLE',
      },
    ],
  ],
  [
    /^exile all creatures you control(?:, then|\. (at the beginning of the next end step),) reveal cards from the top of your library until you reveal that many creature cards(?:\.|,) put all creature cards revealed this way onto the battlefield, then shuffle the rest of the revealed cards into your library(?:\.|$)/i,
    (m) => {
      const mine: PermFilter = { types: ['creature'], subtypes: [], controller: 'YOU' };
      const dig: ScriptOp = { op: 'DIG_UNTIL', filter: { types: ['creature'], subtypes: [] }, count: { of: 'X', times: 1 }, to: 'BATTLEFIELD', rest: 'SHUFFLE' };
      return [{ op: 'SET_X', amount: { of: 'COUNT', times: 1, filter: mine }, then: [{ op: 'EXILE', on: { ref: 'EACH', filter: mine } }, m[1] ? { op: 'DELAY', at: 'END_STEP', then: [dig] } : dig] }];
    },
  ],
  [
    /^x can't be greater than the number of players in the game\. reveal cards from the top of your library until you reveal x land cards\. put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order(?:\.|$)/i,
    (_, ctx) => (ctx.hasX ? [{ op: 'DIG_UNTIL', filter: { types: ['land'], subtypes: [] }, count: { of: 'X', times: 1 }, perPlayer: true, to: 'BATTLEFIELD', tapped: true, rest: 'BOTTOM' }] : null),
  ],
  [
    /^reveal the top x cards of your library\. put all land cards from among them onto the battlefield tapped and the rest on the bottom of your library in a random order\.\s+(?:spell mastery — )?if (there are two or more instant and\/or sorcery cards in your graveyard), untap those lands(?:\.|$)/i,
    (m, ctx) => {
      const cond = parseCondition(m[1], ctx);
      const dig = (to: 'BATTLEFIELD' | 'BATTLEFIELD_TAPPED'): ScriptOp => ({ op: 'LOOK', amount: { of: 'X', times: 1 }, take: 99, all: true, filter: { types: ['land'], subtypes: [] }, to, rest: 'BOTTOM' });
      return cond && ctx.hasX ? [{ op: 'IF', cond, then: [dig('BATTLEFIELD')], else: [dig('BATTLEFIELD_TAPPED')] }] : null;
    },
  ],
  [
    /^create half x food tokens, rounded (up|down)(?:\.|$)/i,
    (m, ctx) => (ctx.hasX ? [{ op: 'ARTIFACT_TOKEN', amount: { of: 'X', times: 1, half: /up/i.test(m[1]) ? 'UP' : 'DOWN' }, kind: 'FOOD' }] : null),
  ],
  [
    /^you gain life and draw cards equal to its power(?:\.|$)/i,
    (_, ctx) => {
      const amount = parseQuantity('its power', ctx);
      return amount === null ? null : [{ op: 'GAIN_LIFE', amount, who: 'YOU' }, { op: 'DRAW', amount, who: 'YOU' }];
    },
  ],
  [
    /^create a number of (tapped )?(treasure|food|clue) tokens equal to ([^.]+)(?:\.|$)/i,
    (m, ctx) => {
      const amount = parseQuantity(m[3], ctx);
      return amount === null ? null : [{ op: 'ARTIFACT_TOKEN', amount, kind: m[2].toUpperCase(), ...(m[1] ? { tapped: true } : {}) }];
    },
  ],
  [
    /^proliferate x times(?:\.|$)/i,
    (_, ctx) => {
      const times = amountOf('x', ctx);
      return times === null ? null : [{ op: 'PROLIFERATE', times }];
    },
  ],
  [
    /^up to one target player puts all the cards from their graveyard on the bottom of their library in a random order(?:\.|$)/i,
    (_, ctx) => [{ op: 'YARD_TO_BOTTOM', who: { slot: addTargets(ctx, { players: 'ANY', optional: true })[0] } }],
  ],
  [
    /^shuffle any number of target cards from your graveyard into your library(?:\.|$)/i,
    () => [{ op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'LIBRARY_SHUFFLE', filter: { types: [], subtypes: [] }, amount: 99, optional: true }],
  ],
  [
    /^(?:then )?(?:if ([^.,]+), )?you may (play|cast) (?:the exiled card|one of them) without paying its mana cost(?: if ([^.]+))?(?:\. if you do, ([^.]+))?(?:\.|$)/i,
    (m, ctx) => {
      const said = m[1] ?? m[3];
      const cond = said ? parseCondition(said, ctx) : undefined;
      const then = m[4] ? parseSimple(m[4], ctx) : undefined;
      if (cond === null || then === null) return null;
      const play: ScriptOp = { op: 'PLAY_HIDDEN', ...(/cast/i.test(m[2]) ? { cast: true } : {}), ...(then ? { then } : {}) };
      return cond ? [{ op: 'IF', cond, then: [play], else: [] }] : [play];
    },
  ],
  [
    /^(?:tempting offer — )?(?:(choose target [^.]+)\. )?([^.]+)\. (?:then )?each opponent may [^.]+\. for each opponent who (does|searches a library this way), [^.]+(?:\. then each player who searched a library this way shuffles)?(?:\.|$)/i,
    (m, ctx) => {
      const aim = m[1] ? parseSimple(m[1], ctx) : [];
      const ops = parseSentence(`${m[2]}${/^searches/i.test(m[3]) ? ', then shuffle' : ''}`, ctx);
      return aim && ops && [...aim, ...ops, { op: 'OFFER', ops }];
    },
  ],
  [
    /^each player puts a vow counter on a creature they control and sacrifices the rest\. each of those creatures can't attack you or planeswalkers you control for as long as it has a vow counter on it(?:\.|$)/i,
    () => {
      const creature = { types: ['creature' as const], subtypes: [] };
      return [{ op: 'KEEP_ONLY', who: 'EACH_PLAYER', pool: creature, keep: [{ filter: creature, amount: 1 }] }, { op: 'VOW' }];
    },
  ],
  [
    /^for each player, choose an? (.+?) card in that player's graveyard\. put those cards onto the battlefield under your control(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(m[1]);
      return filter && [{ op: 'RAISE_EACH', filter }];
    },
  ],
  [/^reveal the top card of your library\. if it's a creature card that shares a creature type with a creature you control, you may cast it without paying its mana cost\. if you don't cast it, put it on the bottom of your library(?:\.|$)/i, () => [{ op: 'CAST_KIN_TOP' }]],
  [
    /^exile (x target [^.]+)\. for each \w+ exiled this way, its controller (creates [^.]+)(?:\.|$)/i,
    (m, ctx) => {
      const gone = parseSimple(`exile ${m[1]}`, ctx);
      const on = gone?.[0]?.op === 'EXILE' && gone[0].on.ref === 'TARGET' ? gone[0].on.slots : null;
      const made = parseAbilityScript(m[2].replace(/^creates/i, 'Create') + '.');
      if (!gone || !on || !made || made.ops.length !== 1 || made.ops[0].op !== 'TOKEN') return null;
      const token = made.ops[0];
      return [...gone, ...on.map((slot): ScriptOp => ({ ...token, who: { controllerOf: { ref: 'TARGET', slots: [slot] } } }))];
    },
  ],
  [
    /^return from your graveyard to the battlefield any number of target (.+?) cards that each have a different mana value x or less(?:\.|$)/i,
    (m, ctx) => {
      const filter = parseCardFilter(m[1]);
      const value = readAmount('x', ctx);
      return filter && value !== null ? [{ op: 'RAISE_BY_VALUE', filter, value }] : null;
    },
  ],
  [
    /^(search your library for an? [^.]+? with mana value x or less), where x is (\d+) plus ([^.]+)\. put that card onto the battlefield, then shuffle(?:\.|$)/i,
    (m, ctx) => {
      const base = readAmount(m[3], ctx);
      const then = parseSimple(`${m[1]}, put it onto the battlefield, then shuffle`, { ...ctx, hasX: true });
      if (base === null || typeof base === 'number' || !then) return null;
      return [{ op: 'SET_X', amount: { ...base, plus: (base.plus ?? 0) + Number(m[2]) }, then }];
    },
  ],
  [
    /^(add [^.]+)\. spend this mana only ([^.]+?)(?:\.|$)/i,
    (m, ctx) => {
      const made = parseSimple(m[1], ctx);
      return made?.length === 1 && made[0].op === 'ADD_MANA' && manaUseReader(m[2]) ? [{ ...made[0], only: m[2] }] : null;
    },
  ],
  [
    /^search your library for a card, exile it face down, then shuffle\. if this spell was bargained, you may cast the exiled card without paying its mana cost if that spell's mana value is (\d+) or less\. put the exiled card into your hand if it wasn't cast this way(?:\.|$)/i,
    (m, ctx) => {
      const find = parseSimple('search your library for a card, put it into your hand, then shuffle', ctx);
      return find && [...find, { op: 'IF', cond: { is: 'KICKED' }, then: [{ op: 'FREE_CAST', filter: { types: [], subtypes: [], maxMv: Number(m[1]), nonland: true }, moved: true }], else: [] }];
    },
  ],
  [
    /^(~|it) deals (\d+) damage to each opponent and each creature (?:they control|your opponents control)(?:\.|$)/i,
    (m) => [{ op: 'DAMAGE', amount: Number(m[2]), to: 'EACH_OPPONENT' }, { op: 'DAMAGE', amount: Number(m[2]), to: { ref: 'EACH', filter: { types: ['creature'], subtypes: [], controller: 'OPPONENT' } } }],
  ],
  [
    /^discard a card, then draw a card\. if this is the second time this ability has resolved this turn, ([^.]+)\. if it's the third time, ([^.]+)(?:\.|$)/i,
    (m) => {
      const [second, third] = [parseAbilityScript(`${m[1]}.`), parseAbilityScript(`${m[2]}.`)];
      if (!second || !third || second.targets.length + third.targets.length > 0) return null;
      return [
        { op: 'DISCARD', amount: 1, who: 'YOU' },
        { op: 'DRAW', amount: 1, who: 'YOU' },
        { op: 'IF', cond: { is: 'RESOLVED', times: 2 }, then: second.ops, else: [{ op: 'IF', cond: { is: 'RESOLVED', times: 3 }, then: third.ops, else: [] }] },
      ];
    },
  ],
  [
    /^draw a card, then you may cast a spell from your hand with mana value less than or equal to that damage without paying its mana cost(?:\.|$)/i,
    () => [{ op: 'DRAW', amount: 1, who: 'YOU' }, { op: 'SET_X', amount: { of: 'EVENT', times: 1 }, then: [{ op: 'FREE_CAST', filter: { types: [], subtypes: [], maxMv: 'X', nonland: true } }] }],
  ],
  [/^each opponent draws a card, then you draw a card for each opponent who drew a card this way(?:\.|$)/i, () => [{ op: 'DRAW', amount: 1, who: 'EACH_OPPONENT' }, { op: 'DRAW', amount: { of: 'OPPONENTS', times: 1 }, who: 'YOU' }]],
  [
    /^mill (\w+) cards\. then you may pay ([^.]+)\. if you do, put an? (.*?)card from among those cards into your hand(?:\.|$)/i,
    (m, ctx) => {
      const mill = parseSimple(`mill ${m[1]} cards`, ctx);
      const cost = parseAbilityCost(m[2]);
      const filter = parseCardFilter(m[3].trim());
      return mill && cost && filter && [...mill, { op: 'MAY', cost, then: [{ op: 'TAKE_MILLED', filter }], else: [], text: `You may pay ${m[2]}` }];
    },
  ],
  [
    /^search your library for a (\w+) or land card and reveal it\. put it onto the battlefield tapped if it's a land card\. otherwise, put it into your hand\. then shuffle(?:\.|$)/i,
    (m) => {
      const card = parseAbilityScript(`Search your library for a ${m[1]} card, reveal it, put it into your hand, then shuffle.`);
      const land = parseAbilityScript('Search your library for a land card, put it onto the battlefield tapped, then shuffle.');
      return card && land && [{ op: 'CHOOSE', modes: [{ label: `A ${m[1]} card into your hand`, script: card }, { label: 'A land card onto the battlefield tapped', script: land }] }];
    },
  ],
  [/^until end of turn, (whenever (?:a player taps|you tap) an? [^,.]+ for mana, [^.]+)(?:\.|$)/i, (m) => (manaBonusReader(m[1]) ? [{ op: 'MANA_BONUS', line: m[1] }] : null)],
  [/^there's an additional combat phase after this phase\. at the beginning of that combat, untap all creatures you control(?:\.|$)/i, () => [{ op: 'LAND_COMBAT' }]],
  [
    /^choose target (nonland permanent) card in your graveyard\. if you haven't cast a spell this turn, you may cast that card\. if you do, you can't cast additional spells this turn(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(m[1]);
      return filter && [{ op: 'LEND_CARD', filter }];
    },
  ],
  [
    /^you may sacrifice (an artifact, creature, enchantment, land, or planeswalker)\. if you do, each opponent may sacrifice a permanent of their choice that shares a card type with it\. for each opponent who doesn't, that player loses 2 life and you draw a card(?:\.|$)/i,
    (m) => [{ op: 'MAY', then: [{ op: 'EDICT', who: 'YOU', filter: { types: ['artifact', 'creature', 'enchantment', 'land', 'planeswalker'], subtypes: [] }, amount: 1 }, { op: 'MATCH_SACRIFICE' }], else: [], text: `you may sacrifice ${m[1]}` }],
  ],
  [
    /^bring back the fallen, to your hand or, once sneaked, to the battlefield(?:\.|$)/i,
    () => {
      const move = (to: 'HAND' | 'BATTLEFIELD'): ScriptOp => ({ op: 'MOVE_CARD', from: 'GRAVEYARD', to, filter: { types: ['creature'], subtypes: [] }, amount: 1 });
      const cond = parseCondition('it was sneaked this turn', blank());
      return cond && [{ op: 'IF', cond, then: [move('BATTLEFIELD')], else: [move('HAND')] }];
    },
  ],
  [/^return the enchanted creature card and hold on to it(?:\.|$)/i, () => [{ op: 'MOVE_CARD', from: 'ANY_GRAVEYARD', to: 'BATTLEFIELD', filter: { types: ['creature'], subtypes: [] }, amount: 1 }, { op: 'BIND_RAISED' }]],
  [/^the creature it held is sacrificed(?:\.|$)/i, () => [{ op: 'SACRIFICE', on: { ref: 'ATTACHED' } }]],
  [
    /^target instant or sorcery card in your graveyard gains flashback until end of turn\. the flashback cost is equal to its mana cost(?:\.|$)/i,
    () => [{ op: 'GRANT_FLASHBACK' }],
  ],
  [/^you get an experience counter(?:\.|$)/i, () => [{ op: 'EXPERIENCE' }]],
  [
    /^you may cast target (.+?) card( with mana value (?:\d+|x) or less)? from your graveyard without paying its mana cost\. if (?:that spell|it) would be put into (?:your|a) graveyard(?: this turn)?, exile it instead(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(`${m[1]}${m[2] ?? ''}`);
      return filter && [{ op: 'FREE_CAST', filter: { ...filter, nonland: true }, yard: true }];
    },
  ],
  [
    /^mill (\w+) cards, then return (a|an|up to (?:one|two|three)) (.+?) cards? (?:milled this way|from among them) to your hand(?:\.|$)/i,
    (m, ctx) => parseDig(`Mill ${m[1]} cards. You may put ${m[2]} ${m[3]} card from among the milled cards into your hand`, ctx)?.ops ?? null,
  ],
  [
    /^exile (up to one )?target (.*?)card( with [^.]+?)? from (a|your) graveyard\. (?:if you (?:do|exiled a card this way), )?create a (tapped and attacking )?token that's a copy of (?:it|that card)(, except [^.]+)?(?:\.|$)/i,
    (m, ctx) => {
      const filter = parseCardFilter(`${m[2].trim()}${m[3] ?? ''}`);
      const made = filter && parseTokens(`create a token that's a copy of it${m[6] ?? ''}`, { ...ctx, targets: [], last: { ref: 'SELF' } })?.[0];
      if (!filter || made?.op !== 'COPY_TOKEN') return null;
      const { op: _op, amount: _amount, on: _on, ...as } = made;
      ctx.last = { ref: 'CREATED' };
      return [{ ...as, op: 'COPY_CARD', filter, ...(m[4].toLowerCase() === 'a' ? { anyYard: true } : {}), ...(m[1] ? { optional: true } : {}), ...(m[5] ? { tapped: true, attacking: true } : {}) }];
    },
  ],
  [
    /^exile the top card of your library\. if it's an? (.+?) card, you may cast (?:that card|it) (this turn|until end of turn|until the end of your next turn)(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(m[1]);
      return filter && [{ op: 'IMPULSE', amount: 1, filter: { ...filter, nonland: true }, ...(/next/i.test(m[2]) ? { until: 'NEXT_TURN' as const } : {}) }];
    },
  ],
  [
    /^reveal the top card of your library\. if it's an? (.+?) card, put it into your hand\. otherwise, you may put it on the bottom of your library(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(m[1]);
      return filter && [{ op: 'REVEAL_TOP', filter, yes: 'HAND', no: 'BOTTOM', noMay: true }];
    },
  ],
  [
    /^you may return target (.+?) card from your graveyard to your hand\. if that land is an? (\w+), you may return that .+? card to the battlefield instead(?:\.|$)/i,
    (m, ctx) => {
      const filter = parseCardFilter(m[1]);
      if (!filter || !ctx.trigger) return null;
      const back = (to: 'HAND' | 'BATTLEFIELD'): ScriptOp => ({ op: 'MOVE_CARD', from: 'GRAVEYARD', to, filter, amount: 1, optional: true });
      const modes = (['BATTLEFIELD', 'HAND'] as const).map((to) => ({ label: to, script: { ops: [back(to)], targets: [] } }));
      return [{ op: 'IF', cond: { is: 'MATCHES', ref: { ref: 'EVENT' }, filter: { types: [], subtypes: [m[2]] } }, then: [{ op: 'CHOOSE', modes }], else: [back('HAND')] }];
    },
  ],
  [
    /^((?:look at|reveal) the top (?:x|\w+) cards of your library(?:, where x is [^.]+)?\. put any number of [^.]+? from among them onto the battlefield(?: tapped)?), then shuffle(?:\.|$)/i,
    (m, ctx) => {
      const dug = parseDig(`${m[1]}. Put the rest on the bottom of your library in a random order.`, ctx);
      return dug && [...dug.ops, { op: 'SHUFFLE', who: 'YOU' }];
    },
  ],
  [/^each creature that convoked this spell connives(?:\.|$)/i, () => [{ op: 'CONVOKERS_CONNIVE' }]],
  [
    /^choose target (.+?) card in your graveyard\. if that card's mana value is less than or equal to (.+?), return it to the battlefield\. otherwise, put it into your hand(?:\.|$)/i,
    (m, ctx) => {
      const filter = parseCardFilter(m[1]);
      const max = parseQuantity(m[2], ctx);
      return filter && max !== null ? [{ op: 'YARD_BY_VALUE', filter, max }] : null;
    },
  ],
  [
    /^look at the top card of your library\. you may reveal that card\. if (?:a|an) (.+?)card is revealed this way, ([^.]+)(?:\.|$)/i,
    (m, ctx) => {
      const filter = parseCardFilter(m[1].trim());
      const then = filter && parseEffect(m[2], ctx);
      return then && filter && [{ op: 'IF', cond: { is: 'TOP_CARD', filter }, then, else: [] }];
    },
  ],
  [
    /^you may discard up to two cards\. if you do, draw that many cards(?:\.|$)/i,
    () => {
      const cost: AbilityCost = { mana: '', tap: false, sacrificeSelf: false, exileSelf: false, life: 0, discard: 1 };
      const draw = (amount: number): ScriptOp[] => [{ op: 'DRAW', amount, who: 'YOU' }];
      return [{ op: 'MAY', cost, text: '', then: [{ op: 'MAY', cost, text: '', then: draw(2), else: draw(1) }], else: [] }];
    },
  ],
  [
    /^(target opponent|target player|each opponent|that player) reveals (?:their|his or her) hand(?:\. you| and you) choose (?:a|an) (.*?)card( with mana value \d+ or (?:less|greater))?(?: from (?:it|among them))?( with mana value \d+ or (?:less|greater))?(?:\. (?:that player|they) discards? that card|\. exile that card| and exile that card)(?:\.|$)/i,
    (m, ctx) => {
      const who = parsePlayers(m[1], ctx);
      const filter = parseCardFilter(`${m[2].trim()}${m[3] ?? m[4] ?? ''}`);
      return who && filter && [{ op: 'TAKE_FROM_HAND', who, filter, to: /exile/i.test(m[0]) ? 'EXILE' : 'GRAVEYARD' }];
    },
  ],
  [
    /^look at (target opponent|target player)'s hand(?:\.(?!\s*you may choose )|$)/i,
    (m, ctx) => {
      const who = parsePlayers(m[1], ctx);
      return who && [{ op: 'TAKE_FROM_HAND', who, filter: { types: [], subtypes: [] }, to: 'NOWHERE' }];
    },
  ],
  [
    /^(create a treasure token and )?exile the top card of that player's library\. until end of turn, you may cast that card(?:\.|$)/i,
    (m, ctx) => {
      const from = parsePlayers('that player', ctx);
      return from && [...(m[1] ? [{ op: 'ARTIFACT_TOKEN' as const, amount: 1, kind: 'TREASURE' as const }] : []), { op: 'IMPULSE', amount: 1, from }];
    },
  ],
  [
    /^reveal the top (\w+) cards of your library\. for each card type, you may put a card of that type from among the revealed cards into your hand\. put the rest on the bottom of your library in a random order(?:\.|$)/i,
    (m, ctx) => {
      const amount = amountOf(m[1], ctx);
      return amount === null ? null : [{ op: 'LOOK', amount, rest: 'BOTTOM', to: 'HAND', perType: true }];
    },
  ],
  [
    /^exile the top (?:(\w+) )?cards? of your library\. (?:you may play (?:it|that card|those cards|them) (this turn|until end of turn|until your next end step|until the end of your next turn)|(until end of turn|until your next end step|until the end of your next turn), you may play (?:it|that card|those cards|them))(?:\.|$)/i,
    (m, ctx) => {
      const amount = amountOf(m[1] ?? 'one', ctx);
      return amount === null ? null : [{ op: 'IMPULSE', amount, ...(/your next turn/i.test(m[2] ?? m[3] ?? '') ? { until: 'NEXT_TURN' as const } : {}) }];
    },
  ],
  [
    /^exile target (.+? )cards? from your graveyard\. (?:you may (?:play|cast) that card (this turn|until the end of your next turn)|(until end of turn|until the end of your next turn), you may (?:play|cast) that card)(?:\.|$)/i,
    (m, ctx) => {
      const filter = parseCardFilter(m[1].trim());
      void ctx;
      return filter && [{ op: 'MOVE_CARD', from: 'GRAVEYARD', to: /next turn/i.test(m[2] ?? m[3]) ? 'PLAY_NEXT_TURN' : 'PLAY_TURN', filter, amount: 1 }];
    },
  ],
  [
    /^exile (.+?)\. return (?:it|that card|them|those cards) to the battlefield( tapped)? under (?:its|their) owner(?:'s|s') control at the beginning of the next end step(?:\.|$)/i,
    (m, ctx) => {
      const on = parseRef(m[1], ctx);
      return on && [{ op: 'BLINK', on, later: true, ...(m[2] ? { tapped: true } : {}) }];
    },
  ],
  [
    /^each player (discards their hand|shuffles their hand(?: and graveyard)? into their library), then draws (\w+) cards(?:\.|$)/i,
    (m, ctx) => {
      const draw = amountOf(m[2], ctx);
      return draw === null ? null : [{ op: 'WHEEL', who: 'EACH_PLAYER', into: /shuffle/i.test(m[1]) ? 'LIBRARY' : 'GRAVEYARD', draw }];
    },
  ],
  [
    /^search your library for (.+?), then shuffle(?: and put that card on top)?(?:\.|$)/i,
    (m, ctx) => parseSearch(m[0].replace(/\.$/, ''), ctx),
  ],
  [
    /^(target creature you control) deals damage equal to its power to (target (?:creature|creature or planeswalker) (?:you don't control|an opponent controls))(?:\.|$)/i,
    (m, ctx) => {
      const by = parseRef(m[1], ctx);
      const on = by && parseRef(m[2], ctx);
      return by && on && [{ op: 'FIGHT', by, on, biteOnly: true }];
    },
  ],
  [
    /^counter target (.*?)spell\. if that spell is countered this way, exile it instead of putting it into its owner's graveyard(?:\.|$)/i,
    (m, ctx) => {
      const ops = parseSimple(`counter target ${m[1]}spell`, ctx);
      return ops && ops[0].op === 'COUNTER_SPELL' ? [{ ...ops[0], exile: true }] : null;
    },
  ],
  [
    /^counter target (.*?)spell\. if that spell is countered this way, put it (on top of its owner's library|into its owner's hand) instead of into that player's graveyard(?:\.|$)/i,
    (m, ctx) => {
      const ops = parseSimple(`counter target ${m[1]}spell`, ctx);
      return ops && ops[0].op === 'COUNTER_SPELL' ? [{ ...ops[0], to: /hand/i.test(m[2]) ? 'HAND' : 'LIBRARY_TOP' }] : null;
    },
  ],
  [
    /^the owner of (target .+?) shuffles it into their library, then reveals the top card of their library\. if it's a (.*?)card, they put it onto the battlefield(?:\.|$)/i,
    (m, ctx) => {
      const on = parseRef(m[1], ctx);
      const filter = parseCardFilter(m[2].trim());
      return on && filter && [{ op: 'TUCK', to: 'SHUFFLE', on }, { op: 'REVEAL_TOP', filter, yes: 'BATTLEFIELD', no: 'TOP', who: { controllerOf: on } }];
    },
  ],
  [
    /^look at the top (\w+) cards of your library(?:,|\.) (?:then )?put them back in any order(?:\.|$)/i,
    (m, ctx) => {
      const amount = amountOf(m[1], ctx);
      return amount === null ? null : [{ op: 'ORDER_TOP', amount }];
    },
  ],
  [
    /^choose a color\. add an amount of mana of that color equal to (your devotion to that color|.+?)(?:\.|$)/i,
    (m, ctx) => {
      if (/^your devotion/i.test(m[1])) return [{ op: 'ADD_MANA', mana: '', amount: 1, perColor: 'DEVOTION' }];
      const amount = parseQuantity(m[1], ctx);
      return amount === null ? null : [{ op: 'ADD_MANA', mana: '', amount }];
    },
  ],
  [
    /^at the beginning of your next main phase, add an amount of (\{[WUBRGC]\}) equal to (.+?)(?:\.|$)/i,
    (m, ctx) => {
      const amount = parseQuantity(m[2], ctx);
      return amount === null ? null : [{ op: 'DELAY', at: 'YOUR_MAIN', then: [{ op: 'ADD_MANA', mana: m[1].toUpperCase(), amount }] }];
    },
  ],
  [
    /^search your library for up to two basic land cards that share a land type, put them onto the battlefield tapped, then shuffle(?:\.|$)/i,
    () => {
      const land: Extract<ScriptOp, { op: 'MOVE_CARD' }> = { op: 'MOVE_CARD', from: 'LIBRARY', to: 'BATTLEFIELD_TAPPED', filter: { types: ['land'], subtypes: [], basic: true }, amount: 1, optional: true };
      return [land, { ...land, like: true }];
    },
  ],
  [
    /^search your library for a card, put (?:it|that card) into your hand, discard a card at random, then shuffle(?:\.|$)/i,
    () => [
      { op: 'MOVE_CARD', from: 'LIBRARY', to: 'HAND', filter: { types: [], subtypes: [] }, amount: 1, optional: true },
      { op: 'DISCARD', amount: 1, who: 'YOU', random: true },
    ],
  ],
  [
    /^choose two target creature cards in your graveyard\. sacrifice a creature\. if you do, return the chosen cards to the battlefield tapped(?:\.|$)/i,
    () => {
      const creature = { types: ['creature'], subtypes: [] };
      return [
        { op: 'EDICT', who: 'YOU', filter: creature, amount: 1 },
        {
          op: 'IF',
          cond: { is: 'COMPARE', amount: { of: 'DONE', times: 1 }, min: 1 },
          then: [{ op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'BATTLEFIELD_TAPPED', filter: creature, amount: 2, skipPaid: true }],
          else: [],
        },
      ];
    },
  ],
  [
    /^choose creature or land\. (reveal the top \w+ cards of your library\. put all )cards of the chosen type( revealed this way into your hand and the rest into your graveyard)(?:\.|$)/i,
    (m, ctx) => {
      const modes = ['creature', 'land'].map((type) => ({ label: type, ops: parseDig(`${m[1]}${type} cards${m[2]}`, ctx)?.ops }));
      return modes.every((x) => x.ops) ? [{ op: 'CHOOSE', modes: modes.map(({ label, ops }) => ({ label, script: { ops: ops!, targets: [] } })) }] : null;
    },
  ],
  [
    /^each player exiles all creature cards from their graveyard, then sacrifices all creatures they control, then puts all cards they exiled this way onto the battlefield(?:\.|$)/i,
    () => [{ op: 'SWAP_WITH_YARDS' }],
  ],
  [
    /^each player sacrifices all other creatures they control\. then each player returns all creature cards from their graveyard that weren't put there this way to the battlefield(?:\.|$)/i,
    () => [{ op: 'SWAP_WITH_YARDS', other: true }],
  ],
  [
    /^each player discards their hand, then draws cards equal to the greatest number of cards a player discarded this way(?:\.|$)/i,
    () => [{ op: 'WHEEL', who: 'EACH_PLAYER', into: 'GRAVEYARD', draw: { of: 'DONE', times: 1 } }],
  ],
  [
    /^each opponent discards a card\. for each opponent who can't, you draw a card(?:\.|$)/i,
    () => [
      { op: 'DRAW', amount: { of: 'EMPTY_HANDS', times: 1 }, who: 'YOU' },
      { op: 'DISCARD', amount: 1, who: 'EACH_OPPONENT' },
    ],
  ],
  [
    /^exile the top card of each player's library, then you may cast any number of spells from among those cards without paying their mana costs(?:\.|$)/i,
    () => [{ op: 'CAST_FROM_TOPS', who: 'EACH_PLAYER' }],
  ],
  [
    /^each player exiles cards from the top of their library until they exile a nonland card\. you may cast any number of spells from among the nonland cards exiled this way without paying their mana costs(?:\.|$)/i,
    () => [{ op: 'CAST_FROM_TOPS', who: 'EACH_PLAYER', until: 'NONLAND' }],
  ],
  [
    /^(?:then )?(?:if (you cast it from your hand), )?exile cards from the top of your library until you exile a nonland card\. you may cast that card by paying an amount of \{E\} equal to its mana value rather than paying its mana cost(?:\.|$)/i,
    (m) => {
      const cast: ScriptOp = { op: 'CAST_FROM_TOPS', who: 'YOU', until: 'NONLAND', pay: 'ENERGY' };
      return [m[1] ? { op: 'IF', cond: { is: 'WAS_CAST' }, then: [cast], else: [] } : cast];
    },
  ],
  [
    /^you may exile an? (.+?) from your hand$/i,
    (m, ctx) => {
      const filter = parseCardFilter(m[1]);
      return filter && !ctx.isSpell ? [{ op: 'IMPRINT', filter }] : null;
    },
  ],
  [
    /^mill (a|two|three) cards?\. you may play (?:that card|those cards) this turn(?:\.|$)/i,
    (m) => [{ op: 'MILL_PLAY', amount: NUMBERS[m[1].toLowerCase()] }],
  ],
  [
    /^choose target (.+? )card in your graveyard\. you may cast that card this turn(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(m[1].trim());
      return filter && [{ op: 'MOVE_CARD', from: 'GRAVEYARD', to: 'PLAY_YARD', filter: { ...filter, nonland: true }, amount: 1 }];
    },
  ],
  [
    /^(target player|target opponent|you)? ?reveals? cards from the top of (?:their|your) library until (?:they|you) reveal an? (.*?)card, then puts? those cards into (?:their|your) graveyard(?:\.|$)/i,
    (m, ctx) => {
      const who = parsePlayers(m[1] ?? 'you', ctx);
      const filter = who && parseCardFilter(m[2].trim());
      return who && filter ? [{ op: 'MILL_UNTIL', who, filter }] : null;
    },
  ],
  [
    /^look at target opponent's hand\. you may choose an? (.*?)card from it\. if you do, that player exiles that card, then draws a card(?:\.|$)/i,
    (m, ctx) => {
      const who = parsePlayers('target opponent', ctx);
      const filter = parseCardFilter(m[1].trim());
      return who && filter
        ? [
            { op: 'TAKE_FROM_HAND', who, filter, to: 'EXILE', optional: true },
            { op: 'IF', cond: { is: 'COMPARE', amount: { of: 'DONE', times: 1 }, min: 1 }, then: [{ op: 'DRAW', amount: 1, who }], else: [] },
          ]
        : null;
    },
  ],
  [
    /^scry (\d+), then you may reveal the top card of your library\. if an? (.+?) card is revealed this way, ([^.]+)(?:\.|$)/i,
    (m, ctx) => {
      const filter = parseCardFilter(m[2]);
      const then = filter && parseSentence(m[3], ctx);
      return filter && then ? [{ op: 'SCRY', amount: Number(m[1]) }, { op: 'IF', cond: { is: 'TOP_CARD', filter }, then, else: [] }] : null;
    },
  ],
  [
    /^exile (up to one other target nonland permanent)\. at the beginning of the next end step, return that card to the battlefield under its owner's control\. if it entered under your control, ([^.]+)(?:\.|$)/i,
    (m, ctx) => {
      const on = parseRef(m[1], ctx);
      const then = on && parseSentence(m[2], ctx);
      return on && then
        ? [
            { op: 'IF', cond: { is: 'MATCHES', ref: on, filter: { types: [], subtypes: [], nontoken: true, controller: 'YOU' } }, then: [{ op: 'DELAY', at: 'END_STEP', then }], else: [] },
            { op: 'BLINK', on, later: true },
          ]
        : null;
    },
  ],
  [
    /^exile (.+?),? then return (?:it|that card) to the battlefield under its owner's control with a \+1\/\+1 counter on it(?:\.|$)/i,
    (m, ctx) => {
      const on = parseRef(m[1], ctx);
      return on && [{ op: 'BLINK', on }, { op: 'COUNTERS', amount: 1, counter: 'plusOne', on: { ref: 'CREATED' } }];
    },
  ],
  [
    /^(?:you )?get ((?:\{E\})+|x \{E\})(?: \([^)]*\))?, then you may pay any amount of \{E\}\. (.+)$/i,
    (m, ctx) => {
      const gain = /^x/i.test(m[1]) ? amountOf('x', ctx) : m[1].length / 3;
      const before = { ...ctx };
      ctx.x = { of: 'X', times: 1 };
      ctx.trigger = false;
      const then = parseEffect(m[2].replace(/with mana value less than or equal to the amount of \{E\} paid this way/i, 'with mana value X or less'), ctx);
      ctx.x = before.x;
      ctx.trigger = before.trigger;
      return then && gain !== null ? [{ op: 'ENERGY', amount: gain, who: 'YOU' }, { op: 'PAY_ENERGY', then }] : null;
    },
  ],
  [
    /^you may (discard .+?) or (sacrifice .+?)\. if you do, ([^.]+)(?:\.|$)/i,
    (m, ctx) => {
      const [first, second] = [parsePayment(m[1]), parsePayment(m[2])];
      const then = first && second && parseSentence(m[3], ctx);
      return then ? [{ op: 'MAY', cost: first, then, else: [{ op: 'MAY', cost: second!, then, else: [], text: m[2] }], text: m[1] }] : null;
    },
  ],
  [
    /^until your next turn, you may cast (.*?)spells as though they had flash(?:\.|$)/i,
    (m) => {
      const filter = parseCardFilter(m[1].trim());
      return filter && [{ op: 'FLASH_TURN', filter }];
    },
  ],
  [
    new RegExp(
      `^(you may )?reveal cards from the top of your library until you reveal (${NUM}) ([^.]*?)cards?\\.? ?(?:,? then)? ?put (?:that card|those (?:[\\w ]+ )?cards|all (?:[\\w ]+ )?cards revealed this way) (into your hand|onto the battlefield)( tapped)?( and attacking)?(?: and|, then)(?: put)? (?:(?:the rest|the other cards|all other cards(?: revealed this way)?) (on the bottom of your library(?: in (?:a random|any) order)?|into your graveyard)|(shuffle) the rest(?: of the revealed cards)? into your library)(?:\\.|$)`,
      'i'
    ),
    (m, ctx) => {
      const filter = parseCardFilter(m[3].trim());
      const count = amountOf(m[2], ctx);
      if (!filter || count === null) return null;
      const to = /hand/i.test(m[4]) ? ('HAND' as const) : ('BATTLEFIELD' as const);
      if (to === 'BATTLEFIELD') ctx.last = { ref: 'CREATED' };
      const dig: ScriptOp = { op: 'DIG_UNTIL', filter, count, to, ...(m[5] || m[6] ? { tapped: true } : {}), ...(m[6] ? { attacking: true } : {}), rest: m[8] ? 'SHUFFLE' : /graveyard/i.test(m[7]) ? 'GRAVEYARD' : 'BOTTOM' };
      return [m[1] ? { op: 'MAY', then: [dig], else: [], text: m[0] } : dig];
    },
  ],
  // Mana here already lasts until the turn is over.
  [/^until end of turn, you don't lose this mana as steps and phases end(?:\.|$)/i, () => []],
  [/^exile that many cards from the top of your library(?:\.|$)/i, (_, ctx) => {
    const amount = parseQuantity('that many', ctx);
    return amount === null ? null : [{ op: 'EXILE_TOP', who: 'YOU', amount }];
  }],
  [/^exile the top card of your library\.?$/i, () => [{ op: 'EXILE_TOP', who: 'YOU', amount: 1 }]],
];

/** "Whenever a creature dies this turn, ...", "Until your next turn, whenever ...": what watches the table for a while. */
function parseForNow(left: string, ctx: Context): { op: ScriptOp; used: number } | null {
  const lead = left.match(/^(until end of turn|this turn|until your next turn), (?=when(?:ever)? )/i);
  const tail = lead ? null : left.match(/^(when(?:ever)?) ([^.]+?) this turn, (?!if )/i);
  if (!lead && !tail) return null;
  if (tail && /, if /i.test(tail[2])) return null;
  let once = false;
  const event = (tail ? tail[2] : '').replace(/^you (?:next cast|cast your next) (an? )?/i, (_, article: string | undefined) => {
    once = true;
    return `you cast ${article ?? 'a '}`;
  });
  if (tail && /^when$/i.test(tail[1]) && !once) return null;
  // What follows belongs to it only while it keeps talking about the same thing.
  const start = (lead ?? tail)![0].length;
  let end = start;
  for (let first = true; end < left.length; first = false) {
    const rest = left.slice(end);
    if (!first && !/^\s*(?:if|when|it|that|they|those|then|its|you may choose|sacrifice (?:it|them))\b/i.test(rest)) break;
    const stop = rest.search(/\.(?:\s|$)/);
    end = stop < 0 ? left.length : end + stop + 1;
  }
  const effect = left.slice(start, end).trim().replace(/\.?$/, '.');
  let text = lead ? `W${effect.slice(1)}` : `Whenever ${once ? event.replace(/^you cast a (instant)/i, 'you cast an $1') : event}, ${effect}`;
  const until = /next turn/i.test(lead?.[1] ?? '') ? 'NEXT_TURN' : 'TURN';
  if (/[¤•]/.test(text) || (ctx.hasX && /\bX\b/.test(text) && !/where X is/i.test(text))) return null;
  // "Whenever that creature deals combat damage this turn": the creature itself has the ability until then.
  const holder = text.match(/^whenever (~|it|that creature) (?=\w)/i);
  if (holder) {
    const on: ScriptRef | undefined = holder[1] === '~' ? (ctx.isSpell ? undefined : { ref: 'SELF' }) : ctx.last;
    const mine = on?.ref === 'SELF' || (on?.ref === 'TARGET' && (on.slots ?? [0]).every((s) => ctx.targets[s]?.filter?.controller === 'YOU'));
    text = `Whenever ~ ${text.slice(holder[0].length)}`;
    if (until !== 'TURN' || !on || !mine || !readsGrant(text)) return null;
    return { op: { op: 'PUMP', power: 0, toughness: 0, keywords: [HAS + text], on }, used: end };
  }
  if (text.includes('~') || !readsGrant(text)) return null;
  return { op: { op: 'FOR_NOW', text, until, ...(once ? { once } : {}) }, used: end };
}

/** "Prevent all damage that would be dealt to target creature this turn. You gain life equal to the damage prevented this way." */
function parsePrevention(left: string, ctx: Context): { op: ScriptOp; used: number } | null {
  if (/^prevent all combat damage that would be dealt this turn(?:\.(?! [^.]*prevented this way)|$)/i.test(left)) return null;
  const saved = save(ctx);
  const read = readShields(left, {
    printed: false,
    ref: (text) => parseRef(text, ctx),
    anyTarget: (face) => addTargets(ctx, { filter: { types: face ? ['planeswalker'] : ['creature', 'planeswalker', 'battle'], subtypes: [] }, players: 'ANY' }),
    amount: (word) => amountOf(word, ctx),
    quantity: (text) => parseQuantity(text, ctx),
    condition: (text) => parseCondition(text, ctx),
    effect: shieldEffect,
  });
  return read ? { op: { op: 'PREVENTION', shields: read.shields, until: read.until }, used: read.used } : restore(ctx, saved);
}

/** What follows "prevent that damage": the source's controller is the player it speaks about. */
const shieldEffect = (text: string, about: 'SELF' | 'HURT'): AbilityScript | null =>
  parseAbilityScript(text, { trigger: true, subject: { ref: about === 'SELF' ? 'SELF' : 'EVENT' }, player: 'EVENT' });

/** The same sentences printed on a permanent. */
export function readPrintedShields(line: string): Shield[] | null {
  const ctx = blank();
  const read = readShields(line, {
    printed: true,
    ref: (text) => parseRef(text, ctx),
    anyTarget: () => [],
    amount: (word) => amountOf(word, ctx),
    quantity: (text) => parseQuantity(text, ctx),
    condition: (text) => parseCondition(text, blank()),
    effect: shieldEffect,
  });
  return read && !line.slice(read.used).trim() && ctx.targets.length === 0 ? read.shields : null;
}

const searchedBoth = (op?: ScriptOp): boolean => (op?.op === 'MOVE_CARD' && Boolean(op.orGraveyard)) || (op?.op === 'MAY' && op.then.some(searchedBoth));

/** The effect of one ability or spell without modes. */
function parseEffect(text: string, ctx: Context): ScriptOp[] | null {
  let left = text.trim().replace(/\.$/, '');
  const ops: ScriptOp[] = [];
  /** Ops of the sentence before this one: "instead", "otherwise" and "if you do" change it. */
  let previous: ScriptOp[] = [];
  while (left) {
    const whole = WHOLE.find(([rx]) => rx.test(left));
    if (whole) {
      const saved = save(ctx);
      const m = left.match(whole[0])!;
      const parsed = whole[1](m, ctx);
      if (parsed) {
        ops.push(...parsed);
        previous = parsed;
        left = left.slice(m[0].length).trim();
        continue;
      }
      restore(ctx, saved);
    }
    const now = parseForNow(left, ctx);
    if (now) {
      ops.push(now.op);
      previous = [now.op];
      left = left.slice(now.used).trim();
      continue;
    }
    const shield = parsePrevention(left, ctx);
    if (shield) {
      ops.push(shield.op);
      previous = [shield.op];
      left = left.slice(shield.used).trim();
      continue;
    }
    const dig = parseDig(left, ctx);
    if (dig) {
      ops.push(...dig.ops);
      previous = dig.ops;
      left = left.slice(dig.used).trim();
      continue;
    }
    let matched = false;
    for (const [rx, read] of PARAGRAPHS) {
      const m = left.match(rx);
      if (!m) continue;
      const saved = save(ctx);
      const parsed = read(m, ctx);
      if (!parsed) {
        restore(ctx, saved);
        continue;
      }
      ops.push(...parsed);
      previous = parsed;
      left = left.slice(m[0].length).trim();
      matched = true;
      break;
    }
    if (matched) continue;
    const end = left.search(/\.\s+/);
    const sentence = (end < 0 ? left : left.slice(0, end)).trim();
    left = end < 0 ? '' : left.slice(end + 1).trim();
    const last = previous[previous.length - 1];
    ctx.toHand = last?.op === 'MOVE_CARD' && last.to === 'HAND';

    // Looking in the library comes first, and it was looked through even when the card was elsewhere.
    if (/^if you search(?:ed)? your library this way, shuffle(?: your library)?$/i.test(sentence) && searchedBoth(last)) {
      ops.push({ op: 'SHUFFLE', who: 'YOU' });
      continue;
    }
    if (/^if it would leave the battlefield, exile it instead of putting it anywhere else$/i.test(sentence) && ctx.last) {
      ops.push({ op: 'DIES_TO_EXILE', on: ctx.last });
      continue;
    }
    if (last?.op === 'MAY' && last.who) {
      const reply = sentence.match(/^if (?:the player|that player|they) (do|does|don't|doesn't), (.+)$/i);
      const more = reply && parseSentence(reply[2], ctx);
      if (more) {
        const merged: ScriptOp = /n't/i.test(reply[1]) ? { ...last, else: [...last.else, ...more] } : { ...last, then: [...last.then, ...more] };
        ops[ops.length - 1] = merged;
        previous = [merged];
        continue;
      }
    }
    if (/^(?:the|this) damage can't be prevented$/i.test(sentence) && last?.op === 'DAMAGE') {
      ops[ops.length - 1] = { ...last, sure: true };
      continue;
    }
    let m = sentence.match(/^(?:if|when) you (?:do|can't)(?:n't| not)?, (.+)$/i);
    if (m) {
      if (last?.op === 'LOOK' && last.to === 'HAND' && /^if you don't, /i.test(sentence)) {
        const missed = parseSentence(m[1], ctx);
        if (!missed) return null;
        ops[ops.length - 1] = { ...last, else: missed };
        continue;
      }
      if (last?.op !== 'MAY' && !/^(?:if|when) you do, /i.test(sentence)) return null;
      let more = parseSentence(m[1], ctx);
      // "When you do, if ..., put a counter on target creature. It gains trample": still under the same "if".
      const tail = more?.length === 1 && more[0].op === 'IF' && more[0].else.length === 0 ? left.match(/^(it [^.]+)(?:\.\s*|$)/i) : null;
      const joined = tail && parseSentence(tail[1], ctx);
      if (joined && more?.[0].op === 'IF') {
        more = [{ ...more[0], then: [...more[0].then, ...joined] }];
        left = left.slice(tail![0].length).trim();
      }
      if (!more) return null;
      const negative = /^(?:if|when) you (?:don't|do not|can't)/i.test(sentence);
      if (last?.op === 'MAY') {
        const merged: ScriptOp = negative ? { ...last, else: [...last.else, ...more] } : { ...last, then: [...last.then, ...more] };
        ops[ops.length - 1] = merged;
        previous = [merged];
      } else ops.push(...more);
      continue;
    }
    m = sentence.match(/^(?:if|when) you (win|lose) the flip, (.+)$/i) ?? (last?.op === 'FLIP' && last.clash ? sentence.match(/^if you (win), (.+)$/i) : null);
    if (m) {
      const more = last?.op === 'FLIP' ? parseSentence(m[2], ctx) : null;
      if (!more || last?.op !== 'FLIP') return null;
      const merged: ScriptOp = /win/i.test(m[1]) ? { ...last, win: [...last.win, ...more] } : { ...last, lose: [...last.lose, ...more] };
      ops[ops.length - 1] = merged;
      previous = [merged];
      continue;
    }
    if (/^if (?:that creature|that permanent|it|(?:a|that) (?:creature|permanent)(?: or planeswalker)? dealt damage this way) would die this turn, exile it instead$/i.test(sentence.replace(/^if that creature or planeswalker/i, 'if that creature'))) {
      if (last?.op === 'DAMAGE') ops[ops.length - 1] = { ...last, exileIfDies: true };
      else if (ctx.last && previous.length > 0) ops.splice(ops.length - previous.length, 0, { op: 'DIES_TO_EXILE', on: ctx.last });
      else return null;
      continue;
    }
    m = sentence.match(/^otherwise, (.+)$/i);
    if (m) {
      const more = last?.op === 'IF' ? parseSentence(m[1], ctx) : null;
      if (!more || last?.op !== 'IF') return null;
      ops[ops.length - 1] = { ...last, else: more };
      previous = [ops[ops.length - 1]];
      continue;
    }
    // "If the gift was promised / If it was kicked, ... instead": takes the place of the sentence before.
    const turned = sentence.match(/^(?:[A-Z][\w']+ — )?(.+?) instead if (.+)$/);
    const instead = turned ? [turned[0], turned[2], turned[1]] : sentence.match(/^if (.+?), (?:instead )?(.+?)( instead)?$/i);
    if (instead && /\binstead\b/i.test(sentence) && previous.length > 0) {
      const cond = parseCondition(instead[1], ctx);
      const amended = cond && amend(previous, instead[2], ctx);
      const then = amended ?? (cond && parseSentence(instead[2], ctx));
      if (!cond || !then) return null;
      const merged: ScriptOp = { op: 'IF', cond, then, else: previous };
      ops.splice(ops.length - previous.length, previous.length, merged);
      previous = [merged];
      continue;
    }
    const parsed = parseSentence(sentence, ctx);
    if (!parsed) return null;
    // Exiling the top card only makes sense with the permission to play it, read above.
    if (parsed.some((op) => op.op === 'IMPULSE')) return null;
    ops.push(...parsed);
    if (parsed.length > 0) previous = parsed;
  }
  return ops;
}

/** "It deals 4 damage instead", "draw two cards instead": the same effect with another number. */
function amend(previous: ScriptOp[], text: string, ctx: Context): ScriptOp[] | null {
  const m = text.match(new RegExp(`^(?:it|~|this spell|that creature) (?:deals (${NUM}) damage(?: to (?:it|that creature|that permanent|that player|any target|target creature))?|gets ([+-]\\d+)/([+-]\\d+) until end of turn)$`, 'i'));
  if (previous.length !== 1) return null;
  const [op] = previous;
  const tokens = text.match(new RegExp(`^create (${NUM}) of those tokens$`, 'i'));
  const more = op.op === 'LOOK' && !op.filter ? text.match(/^put (two|three) of (?:them|those cards) into your hand and the rest (?:on the bottom of your library in (?:any|a random) order|into your graveyard)$/i) : null;
  if (more && op.op === 'LOOK') return [{ ...op, take: NUMBERS[more[1].toLowerCase()] }];
  if (tokens && (op.op === 'COPY_TOKEN' || op.op === 'TOKEN' || op.op === 'ARTIFACT_TOKEN')) {
    const amount = amountOf(tokens[1], ctx);
    return amount === null ? null : [{ ...op, amount }];
  }
  if (!m) return null;
  if (m[1] && op.op === 'DAMAGE') {
    const amount = amountOf(m[1], ctx);
    return amount === null ? null : [{ ...op, amount }];
  }
  return m[2] && op.op === 'PUMP' ? [{ ...op, power: Number(m[2]), toughness: Number(m[3]) }] : null;
}

/** Shared by targets that rivals pick alone: whether the effect is something you want done to you. */
export function moodOf(ops: ScriptOp[], slot: number): 'GOOD' | 'BAD' | undefined {
  const hits = (ref: ScriptRef | undefined) => ref?.ref === 'TARGET' && (ref.slots ?? [0]).includes(slot);
  const player = (who: ScriptPlayers | undefined) => typeof who === 'object' && 'slot' in who && who.slot === slot;
  for (const op of ops) {
    if (op.op === 'PAY_ENERGY' || op.op === 'SET_X') return moodOf(op.then, slot);
    if (op.op === 'IF' || op.op === 'MAY') {
      const inner = moodOf([...op.then, ...op.else], slot);
      if (inner) return inner;
      continue;
    }
    if (op.op === 'DELAY' || op.op === 'FLIP') {
      const inner = moodOf(op.op === 'DELAY' ? op.then : [...op.win, ...op.lose], slot);
      if (inner) return inner;
      continue;
    }
    if (op.op === 'PREVENTION') {
      if (op.shields.some(({ to }) => to?.slots?.includes(slot) || to?.refs?.some(hits))) return 'GOOD';
      if (op.shields.some(({ by }) => by?.refs?.some(hits))) return 'BAD';
      if (op.shields.some(({ by }) => hits(by?.except))) return 'GOOD';
      continue;
    }
    if (op.op === 'SPLIT' && op.slots.includes(slot)) return op.what === 'DAMAGE' ? 'BAD' : 'GOOD';
    if (op.op === 'ATTACH' && hits(op.what)) return 'GOOD';
    if (op.op === 'BECOME_COPY') {
      if (hits(op.who)) return 'GOOD';
      continue;
    }
    if ('who' in op && player(op.who)) return ['MONARCH', 'DRAW', 'GAIN_LIFE', 'TOKEN', 'ARTIFACT_TOKEN', 'ENERGY', 'EXTRA_TURN'].includes(op.op) ? 'GOOD' : 'BAD';
    if (op.op === 'DAMAGE') {
      if (op.slots?.includes(slot) || (typeof op.to === 'object' && 'ref' in op.to && hits(op.to)) || (typeof op.to === 'object' && 'slot' in op.to && op.to.slot === slot)) return 'BAD';
      if (hits(op.by)) return 'GOOD';
      continue;
    }
    if (op.op === 'FIGHT') {
      if (hits(op.on)) return 'BAD';
      if (hits(op.by)) return 'GOOD';
      continue;
    }
    if (!('on' in op) || op.on === undefined || typeof op.on === 'string' || !hits(op.on)) continue;
    const sign = (n: ScriptAmount) => (typeof n === 'number' ? n : n.times);
    switch (op.op) {
      case 'COUNTERS':
        return op.counter === 'minusOne' || op.counter === 'stun' ? 'BAD' : 'GOOD';
      case 'PUMP':
        return sign(op.power) + sign(op.toughness) < 0 ? 'BAD' : 'GOOD';
      case 'KEYWORD_COUNTER':
      case 'CHOOSE_KEYWORD':
      case 'DOUBLE_COUNTERS':
      case 'DOUBLE_POWER':
      case 'SWITCH_PT':
      case 'UNTAP':
      case 'REGENERATE':
      case 'BLINK':
      case 'COPY_TOKEN':
      case 'ATTACH':
      case 'TURN_UP':
      case 'EXPLORE':
      case 'CONNIVE':
      case 'PHASE_OUT':
      case 'PROTECT':
      case 'FLIP_FACE':
      case 'RETURN_TRANSFORMED':
      case 'COMES_BACK':
        return 'GOOD';
      case 'PREPARE':
        return op.off ? 'BAD' : 'GOOD';
      case 'RESTRICT':
        return op.what === "Can't Be Blocked" || op.what === 'Menace' || op.what === 'Must Be Blocked' ? 'GOOD' : 'BAD';
      case 'ANIMATE':
        // Turning a rival's artifact into a wall is done against them.
        return op.hold ? 'BAD' : 'GOOD';
      case 'SET_BASE':
        return sign(op.power) >= 4 ? 'GOOD' : 'BAD';
      default:
        return 'BAD';
    }
  }
  return undefined;
}

export function makeScript(ops: ScriptOp[], targets: ScriptTarget[]): AbilityScript {
  const read = targets.map((t, i) => {
    const mood = moodOf(ops, i);
    return mood ? { ...t, mood } : t;
  });
  return { ops, targets: read, ...(read[0] ? { target: read[0] } : {}) };
}

export const isScript = (value: unknown): value is AbilityScript => Boolean(value && typeof value === 'object' && 'ops' in value && 'targets' in value);

/** Moves every target slot of `ops` by `by`: used when two modes become one script. */
function shiftSlots<T>(value: T, by: number): T {
  if (Array.isArray(value)) return value.map((v) => shiftSlots(v, by)) as T;
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    // A script of its own inside another one numbers its own targets.
    out[key] = isScript(v) ? v : key === 'slot' ? (v as number) + by : key === 'slots' ? (v as number[]).map((n) => n + by) : shiftSlots(v, by);
  }
  if (out.ref === 'TARGET' && out.slots === undefined) out.slots = [by];
  return out as T;
}

export interface ScriptMode {
  label: string;
  text: string;
  script: AbilityScript;
}

const MAX_MODES = 31;

/** "Choose one —", "Choose two —", "Choose one or both —": every legal choice as one mode. */
export function parseModes(text: string, opts: ReadOptions = {}): ScriptMode[] | null {
  // "Choose one. If you control a commander as you cast this spell, you may choose both instead."
  const command = text.match(/^choose one\. if you control a commander as you cast this spell, you may choose both instead\.\s*((?:\s*•[^•]+)+)$/i);
  if (command) {
    const modes = parseModes(`Choose one or both —\n${command[1]}`, opts);
    if (modes?.length !== 3) return null;
    const at = modes.findIndex((x) => x.label.includes(' + '));
    const others = modes.filter((_, i) => i !== at);
    const [first] = others;
    const both = modes[at];
    const rest = both.script.ops.slice(first.script.ops.length);
    // Without a commander this choice is worth its first half.
    const ops: ScriptOp[] = [...first.script.ops, { op: 'IF', cond: { is: 'COMMANDER' }, then: rest, else: [] }];
    return [...others, { ...both, label: `${both.label} (com comandante)`, script: makeScript(ops, both.script.targets) }];
  }
  const m = text.match(/^choose (one or both|one or more|up to one|up to two|any number|all|one|two|three)(?:\. you may choose the same mode more than once\.?)? ?(?:—|-)?\s*\n?((?:\s*•[^•]+)+)$/i);
  if (!m) return null;
  const bullets = m[2].split('•').map((b) => b.trim()).filter(Boolean).flatMap((b) => {
    // A spell or something on the table: two ways of using the same mode.
    const either = /^one$/i.test(m[1]) ? b.match(/^return target spell or (creature|permanent|nonland permanent) to its owner's hand\.$/i) : null;
    return either ? [`Return target ${either[1]} to its owner's hand.`, "Return target spell to its owner's hand."] : [b];
  });
  const single: ScriptMode[] = [];
  for (const body of bullets) {
    // "Named mode — effect".
    const named = body.match(/^([A-Z][^—.]{2,40}) — (.+)$/s);
    const effect = named ? named[2] : body;
    const script = parseAbilityScript(effect, opts);
    if (!script) return null;
    single.push({ label: named ? named[1] : effect.length > 46 ? `${effect.slice(0, 44)}…` : effect.replace(/\.$/, ''), text: effect, script });
  }
  const how = m[1].toLowerCase();
  const repeat = /same mode more than once/i.test(text);
  const [min, max] = {
    all: [single.length, single.length], one: [1, 1], 'up to one': [0, 1], two: [2, 2], three: [3, 3], 'up to two': [0, 2], 'one or both': [1, 2],
    'one or more': [1, single.length], 'any number': [0, single.length],
  }[how] as [number, number];
  const out: ScriptMode[] = [];
  const pick = (from: number, chosen: ScriptMode[]) => {
    if (chosen.length >= Math.max(1, min)) out.push(joinModes(chosen));
    if (chosen.length === max) return;
    for (let i = from; i < single.length; i += 1) pick(repeat ? i : i + 1, [...chosen, single[i]]);
  };
  pick(0, []);
  return out.length > 0 && out.length <= MAX_MODES ? out : null;
}

function joinModes(modes: ScriptMode[]): ScriptMode {
  if (modes.length === 1) return modes[0];
  const ops: ScriptOp[] = [];
  const targets: ScriptTarget[] = [];
  for (const { script } of modes) {
    ops.push(...shiftSlots(script.ops, targets.length));
    targets.push(...script.targets);
  }
  return { label: modes.map((x) => x.label).join(' + '), text: modes.map((x) => x.text).join(' '), script: makeScript(ops, targets) };
}

/** `text` must already name its source as "~" and have no reminder text. */
/** Whether every ability a token would come with is understood; cardScripts.ts, which reads whole cards, fills it in. */
let readsGrant: (text: string) => boolean = () => false;
export const setGrantReader = (reader: typeof readsGrant): void => {
  readsGrant = reader;
};
export const readsGrantedText = (text: string): boolean => readsGrant(text);

const fillMarks = <T>(value: T, quotes: string[]): T => {
  if (typeof value === 'string') return value.replace(/¤(\d)¤/g, (_, n: string) => HAS + quotes[Number(n)]) as T;
  if (Array.isArray(value)) return value.map((v) => fillMarks(v, quotes)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillMarks(v, quotes)])) as T;
  return value;
};

/** Abilities in quotes stand as one more keyword while the rest of the sentence is read. */
export function withQuotes<T>(raw: string, read: (bare: string) => T | null): T | null {
  const quotes: string[] = [];
  const bare = raw.replace(/["“]([^"“”]+)["”]/g, (_, quote: string, at: number) => {
    quotes.push(quote.trim().replace(/,$/, '.').replace(/([^.])$/, '$1.'));
    const next = raw.slice(at + quote.length + 2);
    // The full stop inside the quotes also ends the sentence.
    return `¤${quotes.length - 1}¤${/,$/.test(quote) ? ',' : quote.endsWith('.') && /^(?:\s*$|\s+[A-Z~])/.test(next) ? '.' : ''}`;
  });
  if (quotes.length === 0) return read(raw);
  if (quotes.length > 9 || !quotes.every(readsGrant)) return null;
  const found = read(bare);
  return found && fillMarks(found, quotes);
}

let readsOwnText: (text: string) => boolean = () => false;
export const setOwnTextReader = (reader: typeof readsOwnText): void => {
  readsOwnText = reader;
};

/** "Create a token. It has flying and "..." When it leaves the battlefield, ...": all of it belongs to the token. */
const TOKEN_AFTERWARDS = /( creature token)\. It has ([\w ,]+? and )?["“]([^"“”]+)["”] When it leaves the battlefield, it ([^"“”]+\.)/i;

/** "The exiled card's power" makes the strongest card the one worth exiling. */
export function aimExileCost(cost: AbilityCost | null | undefined, effect: string): boolean {
  if (cost?.exileFromGraveyard?.count !== 1) return false;
  const what = effect.match(/\bthe exiled card's (power|toughness|mana value)/i)?.[1].toLowerCase();
  if (what) cost.exileFromGraveyard.best = what === 'power' ? 'power' : what === 'toughness' ? 'toughness' : 'cmc';
  return true;
}

export function parseAbilityScript(raw: string, opts: ReadOptions = {}): AbilityScript | null {
  // Taking a reminder out may leave a gap before the punctuation.
  const text = raw
    .trim()
    .replace(/ ([.,])/g, '$1')
    .replace(/\breveal that many cards from the top of your library\. (put any number of [^.]+? onto the battlefield(?: tapped)?) and (the rest on [^.]+)/i, 'Reveal the top X cards of your library, where X is that much. $1. Put $2')
    .replace(/\ban? ([A-Z][a-z]+) is dealt damage this way\b/, "it's a $1")
    .replace(/^(search your library [^.]+\.)\s+(?:[A-Z]\w+ — )?if ([^,]+), instead (search your library [^.]+\.)$/i, (_, plain: string, cond: string, better: string) => `If ${cond}, ${better.replace(/ for any card,/i, ' for a card,')} Otherwise, ${plain}`)
    .replace(/\bmana spent to cast (?:her|him|them)\b/gi, 'mana spent to cast it')
    .replace(/\byou may copy this spell and may choose a new target for the copy\b/i, 'you may copy this spell')
    .replace(/\bif you control an? (.+?) other than ~, (?:he|she|it|they) deals/i, 'if you control another $1, ~ deals')
    .replace(/\badd one mana of that color for each (.+? counter) on ~/i, 'add an amount of mana of that color equal to the number of $1s on ~')
    .replace(/\bcreate a tapped and attacking ([^.,]+? creature token(?: with [a-z ]+)?)(?=[.,]|$)/i, "create a $1 that's tapped and attacking")
    .replace(/\bexile all opponents' graveyards\b/i, "Exile each opponent's graveyard")
    .replace(TOKEN_AFTERWARDS, '$1 with $2"$3\nWhen this token leaves the battlefield, it $4"')
    .replace(/\b(search your library for up to x [^.,]+), where x is ([^.]+?), (put [^.]+)/i, '$1, $3, where x is $2')
    .replace(/\bdraw half x cards, rounded (up|down)/gi, 'draw cards equal to half X, rounded $1')
    .replace(/\bcreate ([A-Z][\w' -]+), a legendary ((?:\w+ )?Equipment artifact token)/g, 'create a legendary $2 named $1')
    .replace(/(\bEquipment artifact token(?: named [A-Z][\w' -]+?)?) with ((?:["“][^"”]+["”](?:,? and |,? )?)+)equip (\{\d+\})/g, (_, head: string, said: string, cost: string) => `${head.replace(/^Equipment /, '')} with "${[...said.matchAll(/["“]([^"”]+)["”]/g)].map((q) => q[1].replace(/[.,]?$/, '.')).join('\n')}\nEquip ${cost}"`)
    .replace(/\bcreate ([A-Z][\w' -]+), a legendary (\d+\/\d+ [^.]*?creature token)/g, 'create a legendary $2 named $1')
    .replace(/( creature token)( named [A-Z][\w' -]+?) with ([a-z, ]+)(?=\.|$)/g, '$1$2 with $3');
  // "It gains "If it would leave the battlefield, exile it instead"" is the older sentence without the quotes.
  if (/["“]If ~ would leave/i.test(text)) {
    return parseAbilityScript(text.replace(/\. (?:it|that \w+) gains ["“](?:if ~ would leave the battlefield, exile it instead of putting it anywhere else)\.?["”]/i, '. If it would leave the battlefield, exile it instead of putting it anywhere else.').replace(/["“]If ~ would leave/i, '"\0'), opts);
  }
  const numbered = /\b(gains?|has|have) (firebending|afterlife|annihilator|bushido|afflict|mobilize|renown|poisonous) (\d+)\b/gi;
  if (numbered.test(text)) return parseAbilityScript(text.replace(numbered, (_, verb: string, word: string, n: string) => `${verb} "${titleCase(word)} ${n}."`), opts);
  if (/ creature tokens? with firebending \d+/i.test(text)) return parseAbilityScript(text.replace(/( creature tokens?) with firebending (\d+)\.?/gi, '$1 with "Firebending $2."'), opts);
  if (/\b(?:with|gains?|has|have|and) toxic \d/i.test(text)) {
    return parseAbilityScript(text.replace(/ with toxic (\d+) and ["“]/gi, ' with "Toxic $1\n').replace(/\b(with|gains?|has|have|and) toxic (\d+)\b/gi, '$1 "Toxic $2."'), opts);
  }
  if (!text) return null;
  const warded = text.match(/^choose a color\. (?:threshold — .*)?(.+? gains?) protection from the chosen color until end of turn\.?$/i);
  if (warded) return parseAbilityScript(`${warded[1][0].toUpperCase()}${warded[1].slice(1)} protection from the color of your choice until end of turn.`, opts);
  const alike = text.match(/^(.+?)\. each opponent attacking that player (?:does the same|(untaps) all nonland permanents they control)\.?$/i);
  if (alike) {
    const script = parseAbilityScript(`${alike[1]}.`, opts);
    return script && script.targets.length === 0 ? makeScript([...script.ops, { op: 'ATTACKER_TOO', then: script.ops }], []) : null;
  }
  if (/^choose /i.test(text) && text.includes('•')) {
    const modes = parseModes(text, opts);
    return modes && makeScript([{ op: 'CHOOSE', modes: modes.map(({ label, script }) => ({ label, script })) }], []);
  }
  const typed = text.match(/^choose a creature type\. (.+)$/is);
  if (typed) {
    const script = parseAbilityScript(typed[1].replace(/ of that type\b/gi, ' of the chosen type'), opts);
    return script && makeScript([{ op: 'CHOOSE_TYPE', then: script.ops }], script.targets);
  }
  const ctx = blank(opts);
  const quotes: string[] = [];
  const bare = text.replace(/( creature token)\. it has (?=["“])/i, '$1 with ').replace(/((?:creature|artifact) tokens?(?: named [\w ,'-]+?)?(?: with| with [\w ,]+? and)) ["“]([^"“”]+)["”]/g, (_, head: string, quote: string) => {
    quotes.push(quote.replace(/~/g, 'this token').replace(/,$/, '.'));
    // The full stop inside the quotes also ends the sentence.
    return `${head} §${quotes.length - 1}§${quote.endsWith('.') ? '.' : ''}`;
  });
  if (!quotes.every(readsOwnText)) return null;
  ctx.quotes = quotes;
  if (bare.includes('•')) return null;
  return withQuotes(bare.replace(/\n+/g, ' '), (plain) => {
    if (/["“”]/.test(plain)) return null;
    const ops = parseEffect(plain, ctx);
    return ops && ops.length > 0 ? makeScript(ops, ctx.targets) : null;
  });
}

/** Null when any part of the cost isn't known: an ability is never offered for less than it costs. */
export function parseAbilityCost(raw: string): AbilityCost | null {
  const cost: AbilityCost = { mana: '', tap: false, sacrificeSelf: false, exileSelf: false, life: 0, discard: 0 };
  const count = (word: string) => NUMBERS[word.toLowerCase()] ?? Number.parseInt(word, 10);
  const plain = raw.replace(/^(?:pay )?((?:\{[^}]+\})+) and (\d+) life$/i, '$1, pay $2 life').replace(/ and sacrifice (?=~$|it$)/i, ', sacrifice ').replace(/\bpay (six|seven|eight|nine|ten|\d+) \{E\}/i, (_, n: string) => '{E}'.repeat(NUMBERS[n.toLowerCase()] ?? Number(n))).replace(/\bpay (?=(?:\{E\})+(?:,|$))/gi, '');
  for (const part of plain.split(/, (?:and )?/).map((p) => p.trim())) {
    let m: RegExpMatchArray | null;
    if (/^(?:\{[^}]+\})+$/.test(part)) {
      for (const [, sym] of part.matchAll(/\{([^}]+)\}/g)) {
        if (sym.toUpperCase() === 'T') cost.tap = true;
        else if (sym.toUpperCase() === 'Q') cost.untap = true;
        else if (sym.toUpperCase() === 'E') cost.energy = (cost.energy ?? 0) + 1;
        else if (/^(?:\d+|X|[WUBRGC2](?:\/[WUBRGP])*)$/i.test(sym)) cost.mana += `{${sym.toUpperCase()}}`;
        else return null;
      }
    } else if (/^sacrifice (?:~|it)$/i.test(part)) cost.sacrificeSelf = true;
    else if (/^exile (?:~|it)$/i.test(part)) cost.exileSelf = true;
    else if (/^return ~ to its owner's hand$/i.test(part)) cost.bounceSelf = true;
    else if ((m = part.match(/^pay (\d+) life$/i))) cost.life = Number(m[1]);
    else if (/^pay life equal to the number of colors in your commanders' color identity$/i.test(part)) cost.lifePerColor = true;
    else if (/^discard your hand$/i.test(part)) cost.discardHand = true;
    else if ((m = part.match(/^blight (\d+)$/i))) cost.blight = Number(m[1]);
    else if ((m = part.match(new RegExp(`^exile (${NUM}) (.*?)cards? from your hand$`, 'i')))) {
      const filter = parseCardFilter(m[2].trim());
      const n = count(m[1]);
      if (!filter || !n) return null;
      cost.exileFromHand = { filter, count: n };
    }
    else if ((m = part.match(new RegExp(`^mill (${NUM}) cards?$`, 'i')))) cost.mill = count(m[1]);
    else if ((m = part.match(new RegExp(`^sacrifice (${NUM}|another) (other )?(.+)$`, 'i')))) {
      const filter = parsePermFilter(m[3]);
      const n = count(m[1]);
      if (!filter || !n || cost.sacrifice) return null;
      cost.sacrifice = { filter: { ...filter, other: Boolean(m[2]) || /another/i.test(m[1]) || undefined }, count: n };
    } else if ((m = part.match(new RegExp(`^return (${NUM}|another) (.+ you control) to (?:its|their) owner(?:'s|s') hands?$`, 'i')))) {
      const filter = parsePermFilter(m[2]);
      const n = count(m[1]);
      if (!filter || !n) return null;
      cost.bounce = { filter: { ...filter, other: /another/i.test(m[1]) || undefined }, count: n };
    } else if ((m = part.match(new RegExp(`^discard (${NUM}) (.*?)cards?( at random)?$`, 'i')))) {
      const filter = parseCardFilter(m[2]);
      const n = count(m[1]);
      if (!filter || !n) return null;
      cost.discard = n;
      if (m[2].trim()) cost.discardFilter = filter;
    } else if ((m = part.match(new RegExp(`^exile (${NUM}) (.*?)cards? from your graveyard$`, 'i')))) {
      const filter = parseCardFilter(m[2].replace(/^other /i, ''));
      const n = count(m[1]);
      if (!filter || !n) return null;
      cost.exileFromGraveyard = { filter, count: n };
    } else if ((m = part.match(new RegExp(`^(remove|put) (${NUM}) (${COUNTER}) counters? (?:from|on) ~$`, 'i')))) {
      const n = count(m[2]);
      const counter = counterOf(m[3]);
      if (!n || counter === 'loyalty') return null;
      cost[/^remove/i.test(m[1]) ? 'removeCounters' : 'addCounters'] = { counter, count: n };
    } else if ((m = part.match(new RegExp(`^tap (${NUM}|another) (other )?untapped (.+)$`, 'i')))) {
      const filter = parsePermFilter(m[3]);
      const n = count(m[1]);
      if (!filter || !n) return null;
      cost.tapOthers = { filter: { ...filter, tapped: false, other: Boolean(m[2]) || /another/i.test(m[1]) || undefined }, count: n };
    } else return null;
  }
  return cost;
}

/** What a spell asks for on top of its mana. More than one entry: the player picks which one to pay. */
export function parseCastCost(raw: string): AbilityCost[] | null {
  const read = (text: string): AbilityCost | null => {
    const part = text.trim().replace(/^pay (?=\{)/i, '');
    if (/^pay X life$/i.test(part)) return { ...parseAbilityCost('pay 1 life')!, life: 0, lifeX: true };
    const shown = part.match(/^(?:(behold)|reveal) an? (.+?)( card from your hand)?$/i);
    if (shown && Boolean(shown[1]) !== Boolean(shown[3])) {
      const hand = parseCardFilter(shown[2]);
      const board = shown[1] ? parsePermFilter(shown[2]) : undefined;
      if (!hand || board === null) return null;
      return { ...parseAbilityCost('pay 1 life')!, life: 0, show: { hand, ...(board ? { board } : {}) } };
    }
    return parseAbilityCost(part);
  };
  const text = raw.replace(/\.$/, '').trim();
  const whole = read(text);
  // Mana that is always due would be part of the mana cost.
  if (whole) return whole.mana ? null : [whole];
  const parts = text.split(/,? or (?=(?:sacrifice|discard|pay|reveal|behold|tap|exile|return|blight) )|, (?=(?:sacrifice|discard|pay|reveal|behold|tap|exile|return|blight) )/i);
  const options = parts.map(read);
  return parts.length > 1 && options.every((o) => o !== null) ? options : null;
}

/** "If it's not your turn, you may exile a blue card from your hand rather than pay this spell's mana cost." */
export function parseAlternativeCost(raw: string): { cost: AbilityCost; condition?: ScriptCondition } | null {
  const m = raw.trim().match(/^(?:if (.+?), )?you may (?:(.+?) rather than pay (?:this spell's|~'s|its) mana cost|cast this spell without paying its mana cost)\.?$/i);
  if (!m) return null;
  const condition = m[1] ? readCondition(m[1]) : undefined;
  if (condition === null) return null;
  const asked = (m[2] ?? 'reveal your hand').replace(/ and (?=(?:pay|exile|tap|sacrifice|return|discard) )/gi, ', ').replace(/\bpay (?=\{)/gi, '');
  // Showing the hand costs nothing on a table that already checks the condition.
  const cost = /^reveal your hand$/i.test(asked) ? parseAbilityCost('{0}') : parseAbilityCost(asked);
  return cost && { cost, ...(condition ? { condition } : {}) };
}

export { LANDS as BASIC_LAND_WORDS };
