import type { DuelDifficulty } from './arenaDuel';

export type RankedTierId =
  | 'BRONZE'
  | 'SILVER'
  | 'GOLD'
  | 'PLATINUM'
  | 'DIAMOND'
  | 'MYTHIC';

export interface RankedStatus {
  tierId: RankedTierId;
  tierLabel: string;
  division: 'IV' | 'III' | 'II' | 'I' | 'Ω';
  displayName: string;
  pipsInDivision: number;
  pipsPerDivision: number;
  totalPips: number;
  aiDifficultyStars: DuelDifficulty;
  accentColor: string;
  badgeClass: string;
}

const TIER_DEFS: Array<{
  id: RankedTierId;
  label: string;
  pipsPerDiv: number;
  aiStars: DuelDifficulty;
  color: string;
  badge: string;
}> = [
  {
    id: 'BRONZE',
    label: 'Bronze',
    pipsPerDiv: 3,
    aiStars: 1,
    color: '#cd7f32',
    badge: 'border-amber-700/70 bg-amber-950/70 text-amber-300',
  },
  {
    id: 'SILVER',
    label: 'Prata',
    pipsPerDiv: 4,
    aiStars: 2,
    color: '#cbd5e1',
    badge: 'border-slate-400/70 bg-slate-900/80 text-slate-200',
  },
  {
    id: 'GOLD',
    label: 'Ouro',
    pipsPerDiv: 4,
    aiStars: 3,
    color: '#e8be6c',
    badge: 'border-[#e8be6c]/75 bg-[#2e2310]/85 text-[#f6dc9c]',
  },
  {
    id: 'PLATINUM',
    label: 'Platina',
    pipsPerDiv: 5,
    aiStars: 4,
    color: '#5ec2e6',
    badge: 'border-sky-400/70 bg-sky-950/75 text-sky-200',
  },
  {
    id: 'DIAMOND',
    label: 'Diamante',
    pipsPerDiv: 5,
    aiStars: 5,
    color: '#a78bfa',
    badge: 'border-violet-400/75 bg-violet-950/75 text-violet-200',
  },
  {
    id: 'MYTHIC',
    label: 'Mítico',
    pipsPerDiv: 6,
    aiStars: 6,
    color: '#fb7185',
    badge: 'border-rose-400/80 bg-rose-950/80 text-rose-200',
  },
];

const DIVISIONS: Array<'IV' | 'III' | 'II' | 'I'> = ['IV', 'III', 'II', 'I'];

/**
 * Computes MTG Arena-style Ranked tier, division, pips, and dynamic NPC AI
 * difficulty (`1★–6★`) straight from cumulative `rankedPips`.
 */
export function getRankedStatus(rawPips: number): RankedStatus {
  const totalPips = Math.max(0, Math.floor(Number.isFinite(rawPips) ? rawPips : 0));
  let remaining = totalPips;

  for (const tier of TIER_DEFS) {
    if (tier.id === 'MYTHIC') {
      return {
        tierId: 'MYTHIC',
        tierLabel: tier.label,
        division: 'Ω',
        displayName: `Mítico Ω (${remaining} pts)`,
        pipsInDivision: remaining,
        pipsPerDivision: tier.pipsPerDiv,
        totalPips,
        aiDifficultyStars: 6,
        accentColor: tier.color,
        badgeClass: tier.badge,
      };
    }

    const tierSpan = tier.pipsPerDiv * 4;
    if (remaining < tierSpan) {
      const divIdx = Math.floor(remaining / tier.pipsPerDiv);
      const division = DIVISIONS[Math.min(3, divIdx)];
      const pipsInDivision = remaining % tier.pipsPerDiv;
      return {
        tierId: tier.id,
        tierLabel: tier.label,
        division,
        displayName: `${tier.label} ${division}`,
        pipsInDivision,
        pipsPerDivision: tier.pipsPerDiv,
        totalPips,
        aiDifficultyStars: tier.aiStars,
        accentColor: tier.color,
        badgeClass: tier.badge,
      };
    }
    remaining -= tierSpan;
  }

  return getRankedStatus(0);
}

/**
 * Calculates updated ranked pips after a match (MTG Arena style:
 * Bronze never loses pips; Gold+ wins +1 / loses -1, protected at tier floor).
 */
export function applyRankedOutcome(currentPips: number, won: boolean): number {
  const status = getRankedStatus(currentPips);
  if (won) {
    // Bronze gives double pip speed for fast climb, just like MTG Arena!
    const gain = status.tierId === 'BRONZE' ? 2 : 1;
    return currentPips + gain;
  }
  if (status.tierId === 'BRONZE') return currentPips;
  // Never drop below 0
  return Math.max(0, currentPips - 1);
}
