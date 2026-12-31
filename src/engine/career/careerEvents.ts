import { getCareerDate } from './careerCalendar';
import { careerRandom } from './careerRng';
import type {
  CareerEventDef,
  CareerEventType,
  CareerPostMatchEvent,
} from './careerTypes';
import type { ArenaFormat, DuelDifficulty } from '../arenaDuel';

interface BaseCareerEvent {
  type: Exclude<CareerEventType, 'CUP' | 'FRIENDLY' | 'STORY_BOSS' | 'RIFT' | 'WEEKEND' | 'TOUR'>;
  label: string;
  description: string;
  arenaFormat: ArenaFormat;
  entryCost: number;
  baseReward: number;
  difficulty: DuelDifficulty;
}

/**
 * Event ladder for the Pro Circuit. `SHOP_TABLE` is the free anti-softlock
 * table; the rest are paid events whose prizes scale with risk.
 */
export const BASE_CAREER_EVENTS: ReadonlyArray<BaseCareerEvent> = [
  {
    type: 'SHOP_TABLE',
    label: 'Mesa de Loja',
    description:
      'Duelo sem taxa contra um jogador da loja. Bom para treinar e recuperar a banca.',
    arenaFormat: '1V1',
    entryCost: 0,
    baseReward: 12,
    difficulty: 1,
  },
  {
    type: 'DUEL_1V1',
    label: 'Circuito 1v1',
    description: 'Duelo individual do circuito profissional com prêmio em Gold.',
    arenaFormat: '1V1',
    entryCost: 25,
    baseReward: 55,
    difficulty: 2,
  },
  {
    type: 'DUEL_2V2',
    label: 'Batalha em Duplas (2v2)',
    description: 'Evento cooperativo 2v2 contra uma dupla rival.',
    arenaFormat: '2V2',
    entryCost: 40,
    baseReward: 85,
    difficulty: 3,
  },
  {
    type: 'DUEL_FFA4',
    label: 'Mesa do Caos',
    description: 'Quatro planeswalkers na mesa, apenas um vencedor.',
    arenaFormat: 'FFA4',
    entryCost: 50,
    baseReward: 120,
    difficulty: 3,
  },
  {
    type: 'RIVAL_BOSS',
    label: 'Desafio do Rival',
    description: 'O seu rival aceita um duelo por semana. Vencer rende um booster.',
    arenaFormat: '1V1',
    entryCost: 55,
    baseReward: 130,
    difficulty: 4,
  },
];

export function getCareerWeekKey(date: Date = new Date()): string {
  const utc = new Date(`${getCareerDate(date)}T00:00:00Z`);
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export interface GeneratedCareerEvents {
  events: CareerEventDef[];
  rngCursor: number;
}

/**
 * Builds the weekly event board. Prizes carry a genuinely random weekly bonus
 * drawn from the persisted RNG stream (no hidden difficulty manipulation).
 */
export function generateCareerEvents(
  weekKey: string,
  rngSeed: number,
  rngCursor: number
): GeneratedCareerEvents {
  let cursor = rngCursor;
  const events: CareerEventDef[] = BASE_CAREER_EVENTS.map((base) => {
    const roll = careerRandom(rngSeed, cursor++);
    const bonus = roll < 0.25 ? 15 : roll < 0.5 ? 5 : 0;
    return {
      id: `career-${weekKey}-${base.type}`,
      type: base.type,
      label: base.label,
      description: base.description,
      arenaFormat: base.arenaFormat,
      entryCost: base.entryCost,
      rewardGold: base.baseReward + bonus,
      difficulty: base.difficulty,
    };
  });
  return { events, rngCursor: cursor };
}

interface PostMatchPoolEntry {
  label: string;
  description: string;
  impact: CareerPostMatchEvent['impact'];
  winOnly: boolean;
  goldDelta: number;
  grantBooster?: boolean;
}

const POST_MATCH_EVENTS: ReadonlyArray<PostMatchPoolEntry> = [
  {
    label: 'Patrocinador do Circuito',
    description: 'Um patrocinador gostou da atuação e liberou um bônus.',
    impact: 'POSITIVE',
    winOnly: true,
    goldDelta: 20,
  },
  {
    label: 'Hype nas Arquibancadas',
    description: 'A torcida vibrou e comprou souvenirs do seu deck.',
    impact: 'POSITIVE',
    winOnly: true,
    goldDelta: 10,
  },
  {
    label: 'Entrevista Pós-Jogo',
    description: 'Você contou como foi o duelo na transmissão do circuito.',
    impact: 'NEUTRAL',
    winOnly: false,
    goldDelta: 0,
  },
  {
    label: 'Imprensa Crítica',
    description: 'As manchetes foram duras, mas sua banca não mudou.',
    impact: 'NEGATIVE',
    winOnly: false,
    goldDelta: 0,
  },
  {
    label: 'Contrato de Publicidade',
    description: 'Sua partida virou comercial: contrato assinado e um booster grátis.',
    impact: 'POSITIVE',
    winOnly: true,
    goldDelta: 15,
    grantBooster: true,
  },
  {
    label: 'Clipes Virais',
    description: 'Seu gameplay virou meme no fórum e rendeu Gold em visualizações.',
    impact: 'POSITIVE',
    winOnly: true,
    goldDelta: 15,
  },
  {
    label: 'Audiência Recorde',
    description: 'Recorde de espectadores na transmissão: bônus de plataforma.',
    impact: 'POSITIVE',
    winOnly: true,
    goldDelta: 20,
  },
  {
    label: 'Cartas Autografadas',
    description: 'Fãs compraram suas cartas autografadas no corredor.',
    impact: 'POSITIVE',
    winOnly: false,
    goldDelta: 10,
  },
  {
    label: 'Caixa Beneficente',
    description: 'A mesa fez uma vaquinha em seu nome após a luta.',
    impact: 'POSITIVE',
    winOnly: false,
    goldDelta: 8,
  },
];

export interface PostMatchRollResult {
  event: CareerPostMatchEvent;
  rngCursor: number;
}

/**
 * Draws the post-match random event. On defeat only neutral/negative events can
 * appear and they never grant Gold (zero prize on loss).
 */
export function rollPostMatchEvent(
  rngSeed: number,
  rngCursor: number,
  won: boolean
): PostMatchRollResult {
  const candidates = POST_MATCH_EVENTS.filter((e) => won || !e.winOnly);
  const roll = careerRandom(rngSeed, rngCursor);
  const picked =
    candidates[Math.floor(roll * candidates.length) % candidates.length];
  return {
    event: {
      id: `post-${rngCursor}-${picked.impact.toLowerCase()}`,
      label: picked.label,
      description: picked.description,
      impact: picked.impact,
      goldDelta: won ? picked.goldDelta : 0,
      grantBooster: won ? picked.grantBooster : undefined,
    },
    rngCursor: rngCursor + 1,
  };
}

export type CareerPreMatchKind = 'GOLD_GIFT' | 'STAKE_CHOICE' | 'FLAVOR';

export interface CareerPreMatchEvent {
  id: string;
  kind: CareerPreMatchKind;
  label: string;
  description: string;
  goldDelta?: number;
  /** Up-front stake amount for STAKE_CHOICE. */
  stakeAmount?: number;
}

interface PreMatchPoolEntry {
  label: string;
  description: string;
  kind: CareerPreMatchKind;
  goldDelta?: number;
  stakeAmount?: number;
}

const PRE_MATCH_EVENTS: ReadonlyArray<PreMatchPoolEntry> = [
  {
    label: 'Aposta de Corredor',
    description: 'Um apostador oferece dobrar 25G apostados se você vencer esta partida.',
    kind: 'STAKE_CHOICE',
    stakeAmount: 25,
  },
  {
    label: 'Presente de Fã',
    description: 'Um fã te entregou um envelope com Gold antes da partida.',
    kind: 'GOLD_GIFT',
    goldDelta: 15,
  },
  {
    label: 'Dica do Veterano',
    description: 'Um veterano do circuito passou dicas sobre o meta atual.',
    kind: 'FLAVOR',
  },
  {
    label: 'Credencial de Imprensa',
    description: 'Você ganhou acesso VIP à área de imprensa. Só fama.',
    kind: 'FLAVOR',
  },
];

export interface PreMatchRollResult {
  event: CareerPreMatchEvent;
  rngCursor: number;
}

/**
 * Draws the pre-match random event when entering an event.
 */
export function rollPreMatchEvent(
  rngSeed: number,
  rngCursor: number
): PreMatchRollResult {
  const roll = careerRandom(rngSeed, rngCursor);
  const picked = PRE_MATCH_EVENTS[Math.floor(roll * PRE_MATCH_EVENTS.length) % PRE_MATCH_EVENTS.length];
  return {
    event: {
      id: `pre-${rngCursor}-${picked.kind.toLowerCase()}`,
      kind: picked.kind,
      label: picked.label,
      description: picked.description,
      goldDelta: picked.goldDelta,
      stakeAmount: picked.stakeAmount,
    },
    rngCursor: rngCursor + 1,
  };
}
