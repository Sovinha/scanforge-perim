import { arenaCanAffordWithAutoTap } from './arenaAutomation';
import {
  arenaLandsAllowed,
  arenaTowerCastBlock,
  canCastSpellAtTarget,
  castCostBlock,
  findCounterTarget,
  getSpellScript,
  hasFlashSpeedForSeat,
  type ArenaDuelState,
  type SeatId,
} from './arenaDuel';
import { CARDS_BY_ID } from './catalog';
import { extractCardId } from './duelTypes';
import type { MtgFormatId } from './formats';
import type { MatchSeriesFormat } from './matchSeries';
import { isPureCounterspell } from './oracleEffects';

/** What the table waits for before it goes on by itself. CHOICE: an effect stopped to ask something. */
export type PvpWaitKind = 'STACK' | 'BLOCK' | 'TRICK' | 'END' | 'CHOICE';

/** A room as one of its players sees it. The viewer is always the PLAYER seat. */
export interface PvpRoomView {
  code: string;
  status: 'WAITING' | 'PLAYING' | 'SIDEBOARDING' | 'FINISHED';
  isPublic: boolean;
  formatId: MtgFormatId;
  formatLabel: string;
  seriesFormat: MatchSeriesFormat;
  currentGame: number;
  myWins: number;
  theirWins: number;
  myName: string;
  theirName: string | null;
  /** The name belongs to an account, not just typed by a visitor. */
  theirAccount: boolean;
  /** Both have accounts, so the result goes to their records. */
  counted: boolean;
  /** Both brought the deck of their career, so the result pays there. */
  career: { matchId: string; myPower: number; theirPower: number } | null;
  iAmReady: boolean;
  theyAreReady: boolean;
  /** Choosing opening hands. */
  opening: boolean;
  waiting: { kind: PvpWaitKind; mine: boolean } | null;
  myMainDeck: string[];
  mySideboard: string[];
  version: number;
  lastEmote: { from: string; text: string; at: number } | null;
  state: ArenaDuelState | null;
}

/** Changes without any play, so it comes with every answer. */
export interface PvpPresence {
  /** Seconds since the other player's browser last called; null while nobody joined. */
  theirAwaySec: number | null;
  /** The other player left for too long: the match can be claimed. */
  canClaim: boolean;
  /** The other player took too long to answer: the table can go on without them. */
  canForce: boolean;
}

/** What a link to a room says before anybody joins. */
export interface PvpInvite {
  code: string;
  /** Somebody is waiting in it now. */
  open: boolean;
  hostName: string;
  formatId: MtgFormatId;
  formatLabel: string;
  seriesFormat: MatchSeriesFormat;
  /** Only for decks out of a career; the strength of the host's. */
  careerPower: number | null;
}

export interface PvpLobbyRoom {
  code: string;
  hostName: string;
  hostAccount: boolean;
  hostRecord: { wins: number; losses: number } | null;
  formatId: MtgFormatId;
  formatLabel: string;
  seriesFormat: MatchSeriesFormat;
  waitingSec: number;
  /** Only for decks out of a career; the strength of the host's. */
  careerPower: number | null;
}

/** Why a card can't be played from the hand now in the normal way; undefined when it can. */
export function handCastBlock(state: ArenaDuelState, seatId: SeatId, handId: string): string | undefined {
  const card = CARDS_BY_ID.get(extractCardId(handId));
  const seat = state.seats[seatId];
  if (!card || state.winnerTeam) return 'O duelo não está em andamento.';
  const main = state.activeSeatId === seatId && (state.phase === 'MAIN_1' || state.phase === 'MAIN_2');
  if (card.type === 'LAND') {
    if (!main) return 'Só no seu turno, fora do combate.';
    if (state.stack.length > 0) return 'Espere a pilha resolver.';
    return seat.landsPlayedThisTurn >= arenaLandsAllowed(state, seatId) ? 'Você já baixou o que podia de terrenos neste turno.' : undefined;
  }
  const flash = hasFlashSpeedForSeat(state, seatId, card);
  if (!main && !flash) return 'Só no seu turno, fora do combate.';
  if (state.stack.length > 0 && !flash) return 'Espere a pilha resolver.';
  if (!getSpellScript(card) && isPureCounterspell(card)) {
    if (!findCounterTarget(state, seatId, card)) return 'Precisa de uma mágica do rival para anular.';
  } else if (!canCastSpellAtTarget(state, seatId, card)) return castCostBlock(state, seatId, card) ?? 'Não há alvo válido agora.';
  if (!card.manaCost) return 'Esta carta não tem custo de mana: use a outra opção.';
  return arenaTowerCastBlock(state, seatId, card) ?? (arenaCanAffordWithAutoTap(state, seatId, card, { excludeHandInstanceId: handId }) ? undefined : 'Falta mana.');
}
