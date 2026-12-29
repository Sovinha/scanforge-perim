import { Check, PackageOpen, RefreshCw } from 'lucide-react';
import { getCareerWeeklyBoosters } from '@/engine/career/careerWeekly';
import type { CareerSave } from '@/engine/career/careerTypes';
import { GameButton } from '@/components/ui/GameControls';
import { Gold, PANEL, ProgressBar, SectionTitle } from './careerUi';

export function WeeklyBoard({ save, onClaim, onBonus, onSwap }: { save: CareerSave; onClaim: (index: number) => void; onBonus: () => void; onSwap: (index: number) => void }) {
  const { weekly } = save;
  if (!weekly) return null;
  const claimed = weekly.goals.filter((g) => g.claimed).length;
  const streak = weekly.streak ?? 0;
  return (
    <section className={PANEL}>
      <SectionTitle aside="Trocam toda segunda">Objetivos da semana</SectionTitle>
      <ul className="space-y-3.5">
        {weekly.goals.map((goal, i) => (
          <li key={goal.label} className={goal.claimed ? 'opacity-50' : ''}>
            <div className="mb-1.5 flex min-h-8 items-center justify-between gap-3">
              <span className="text-sm text-slate-100">{goal.label}</span>
              {goal.claimed ? (
                <Check className="h-5 w-5 text-emerald-400" aria-label="Concluído" />
              ) : goal.progress >= goal.target ? (
                <GameButton size="sm" variant="primary" className="claim-glow shrink-0" onClick={() => onClaim(i)}>
                  Coletar {goal.reward}
                </GameButton>
              ) : (
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  <span className="tabular-nums text-slate-300">
                    {goal.progress}/{goal.target}
                  </span>
                  <Gold value={goal.reward} />
                  {!weekly.swapped && (
                    <button type="button" onClick={() => onSwap(i)} aria-label={`Trocar o objetivo: ${goal.label}`} title="Trocar por outro (uma vez por semana)" className="-my-2 flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white">
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  )}
                </span>
              )}
            </div>
            <ProgressBar value={goal.progress} max={goal.target} label={goal.label} className="h-1.5" />
          </li>
        ))}
      </ul>
      <div className="mt-4 flex min-h-9 items-center justify-between gap-3 border-t border-white/[0.07] pt-3 text-sm text-slate-300">
        <span className="inline-flex items-center gap-2">
          <PackageOpen className="h-4 w-4 text-sky-300" aria-hidden="true" />
          Os quatro juntos dão {getCareerWeeklyBoosters(weekly)} boosters
        </span>
        {weekly.bonusClaimed ? (
          <Check className="h-5 w-5 text-emerald-400" aria-label="Coletado" />
        ) : claimed === weekly.goals.length ? (
          <GameButton size="sm" variant="arcane" className="claim-glow" onClick={onBonus}>
            Coletar
          </GameButton>
        ) : (
          <span className="tabular-nums">
            {claimed}/{weekly.goals.length}
          </span>
        )}
      </div>
      <p className="mt-2 text-[13px] leading-snug text-slate-300">
        {streak > 0
          ? `${streak === 1 ? 'Você completou o quadro na semana passada' : `${streak} semanas completas seguidas`}: por isso o prêmio é maior.`
          : 'Complete o quadro em semanas seguidas e ele passa a dar até 4 boosters.'}
        {!weekly.swapped && ' Um objetivo por semana pode ser trocado.'}
      </p>
    </section>
  );
}
