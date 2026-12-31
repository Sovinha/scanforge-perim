import type { ReactNode } from 'react';
import { Coins, PackageOpen, Star, Swords } from 'lucide-react';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { getFightLevel } from '@/engine/commanderBrackets';
import type { MtgFormatId } from '@/engine/formats';
import { CAREER_LEAGUES, type CareerReward } from '@/engine/career/careerProgress';

export const RARITY_LABEL: Record<string, string> = {
  COMMON: 'Comum',
  UNCOMMON: 'Incomum',
  RARE: 'Rara',
  MYTHIC: 'Mítica',
  RELIC: 'Relíquia',
};

/** Same colours as the set symbols printed on the cards. */
export const RARITY_COLOR: Record<string, string> = {
  COMMON: '#9aa5b5',
  UNCOMMON: '#a9c8dc',
  RARE: '#f2cf84',
  MYTHIC: '#ff8b3d',
  RELIC: '#ff8b3d',
};

export const isBigRarity = (rarity: string) =>
  rarity === 'RARE' || rarity === 'MYTHIC' || rarity === 'RELIC';

export function Gold({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-display font-bold tabular-nums text-[#f2cf84] ${className}`}>
      <Coins className="h-[1em] w-[1em]" aria-hidden="true" />
      {value}
      <span className="sr-only">Gold</span>
    </span>
  );
}

export function RewardChips({ reward, className = '' }: { reward: CareerReward; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {Boolean(reward.gold) && <Gold value={reward.gold ?? 0} />}
      {Boolean(reward.boosters) && (
        <span className="inline-flex items-center gap-1 font-display font-bold tabular-nums text-sky-200">
          <PackageOpen className="h-[1.1em] w-[1.1em]" aria-hidden="true" />
          {reward.boosters}
          <span className="sr-only">{reward.boosters === 1 ? 'booster' : 'boosters'}</span>
        </span>
      )}
    </span>
  );
}

export function ProgressBar({
  value,
  max,
  label,
  className = 'h-2',
  color,
}: {
  value: number;
  max: number;
  label: string;
  className?: string;
  color?: string;
}) {
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.min(value, max)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={`progress-track ${className}`}
    >
      <div className="progress-fill" style={{ transform: `scaleX(${pct})`, background: color }} />
    </div>
  );
}

export function LeagueEmblem({ league, size = 56 }: { league: number; size?: number }) {
  const { color, name } = CAREER_LEAGUES[league] ?? CAREER_LEAGUES[0];
  const id = `league-${league}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`Liga ${name}`} className="shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <path d="M32 3 57 12v20c0 15-10 24-25 29C17 56 7 47 7 32V12Z" fill="#0c1017" stroke={`url(#${id})`} strokeWidth="3.5" />
      <path d="M32 11 50 17.500v14c0 11-7 17.500-18 21.500C21 49 14 42.500 14 31.500v-14Z" fill={`url(#${id})`} opacity="0.28" />
      {/* One chevron per league, capped by the star of the top one. */}
      {Array.from({ length: Math.min(league + 1, 5) }, (_, i) => (
        <path key={i} d={`M21 ${44 - i * 6.2} 32 ${38 - i * 6.2} 43 ${44 - i * 6.2}`} fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {league >= 5 && <path d="m32 5.500 1.900 4 4.400.5-3.200 3 .8 4.300L32 15.200l-3.900 2.100.8-4.300-3.200-3 4.400-.5Z" fill="#fff" />}
    </svg>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`Dificuldade ${value} de 6`}>
      {Array.from({ length: value }, (_, i) => (
        <Star key={i} className="h-3.5 w-3.5 fill-[#f2cf84] text-[#f2cf84]" aria-hidden="true" />
      ))}
    </span>
  );
}

/** The level of a fight in one line: the official bracket in Commander, the level of the duel elsewhere. */
export function FightBadge({ level, formatId }: { level: number; formatId: MtgFormatId }) {
  const fight = getFightLevel(level, formatId);
  return (
    <span title={fight.description} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-black/70 px-2 py-0.5 text-[13px] font-semibold text-[#fbeecb] ring-1 ring-[#c99a45]/60">
      <Swords className="h-3.5 w-3.5 text-[#f2cf84]" aria-hidden="true" />
      {fight.label}
    </span>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <NamePlate aside={aside} className="mb-3.5">
      {children}
    </NamePlate>
  );
}

/** Quiet surface for career panels: no nested boxes inside. */
export const PANEL = 'mtg-frame p-4 sm:p-5';
