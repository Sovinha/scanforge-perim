'use client';

import { Check, Trophy } from 'lucide-react';
import { CAREER_ACHIEVEMENTS, isAchievementReady, type CareerSave } from '@/engine/career';
import { PageHero } from '@/components/ui/PageHero';
import { GameButton } from '@/components/ui/GameControls';
import { PANEL, ProgressBar, RewardChips, SectionTitle } from './careerUi';

export function CareerAchievements({ save, onClaim }: { save: CareerSave; onClaim: (id: string) => void }) {
  const claimed = new Set(save.claimedAchievements ?? []);
  const state = (id: string, ready: boolean) => (ready ? 0 : claimed.has(id) ? 2 : 1);
  const list = CAREER_ACHIEVEMENTS.map((a) => ({ a, value: Math.min(a.target, a.progress(save)), ready: isAchievementReady(save, a) })).sort(
    (x, y) => state(x.a.id, x.ready) - state(y.a.id, y.ready) || y.value / y.a.target - x.value / x.a.target
  );
  // The same event is won many times: show each trophy once, with its count.
  const shelf = new Map<string, { count: number; season: boolean; last: string }>();
  for (const t of save.trophies) {
    const item = shelf.get(t.label);
    shelf.set(t.label, { count: (item?.count ?? 0) + 1, season: t.eventId === 'SEASON', last: t.earnedAt });
  }

  return (
    <div className="space-y-7">
      <PageHero art="Hall of Triumph" title="Conquistas" description={`${claimed.size} de ${CAREER_ACHIEVEMENTS.length} concluídas. Sua melhor sequência é de ${save.bestStreak} ${save.bestStreak === 1 ? 'vitória' : 'vitórias'}.`} />
      <ul className="stagger grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {list.map(({ a, value, ready }) => {
          const done = claimed.has(a.id);
          return (
            <li key={a.id} className={`${PANEL} flex flex-col justify-between gap-3 ${done ? 'opacity-60' : ''} ${ready ? 'claim-glow' : ''}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#fbeecb]">{a.title}</h3>
                  <p className="mt-0.5 text-sm text-slate-300">{a.description}</p>
                </div>
                {done ? <Check className="h-6 w-6 shrink-0 text-emerald-400" aria-label="Concluída" /> : <RewardChips reward={a.reward} className="shrink-0" />}
              </div>
              {ready ? (
                <GameButton variant="primary" size="sm" onClick={() => onClaim(a.id)}>Coletar</GameButton>
              ) : (
                !done && (
                  <div className="flex items-center gap-3">
                    <ProgressBar value={value} max={a.target} label={a.title} className="h-1.5 flex-1" />
                    <span className="text-[13px] tabular-nums text-slate-400">{value}/{a.target}</span>
                  </div>
                )
              )}
            </li>
          );
        })}
      </ul>
      <section>
        <SectionTitle>Estante de troféus</SectionTitle>
        {shelf.size === 0 ? (
          <p className="text-sm text-slate-400">Vença um evento do circuito para ganhar o primeiro troféu.</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {[...shelf].sort((a, b) => Number(b[1].season) - Number(a[1].season) || b[1].count - a[1].count).map(([label, item]) => (
              <li key={label} className={`flex items-center gap-3 rounded-xl px-4 py-3 ring-1 ${item.season ? 'bg-[#2a2112] ring-[#f2cf84]/60' : 'bg-[#10141d] ring-white/10'}`}>
                <Trophy className={`h-6 w-6 ${item.season ? 'fill-[#f2cf84]/40 text-[#f2cf84]' : 'text-[#c99a45]'}`} aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-white">{label}</span>
                  <span className="text-[13px] text-slate-400">
                    {item.count > 1 ? `${item.count} vezes, a última em ` : 'Em '}
                    {new Date(item.last).toLocaleDateString('pt-BR')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
