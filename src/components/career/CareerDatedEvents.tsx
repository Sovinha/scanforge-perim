'use client';

import { CalendarDays, Check, Heart, Trophy } from 'lucide-react';
import {
  CAREER_WEEKEND_LOSSES,
  CAREER_WEEKEND_WINS,
  formatCareerDay,
  getCareerEventOpponent,
  getCareerEventTerms,
  getCareerNow,
  getCareerOccasions,
  getCareerOccasion,
  getCareerWeekend,
  getCareerWeekendEvent,
  getCareerWeekendPrize,
  isCareerWeekendOver,
  rateCareerOpponent,
  type CareerSave,
} from '@/engine/career';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { GameButton } from '@/components/ui/GameControls';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { FightBadge, Gold, PANEL, ProgressBar, RewardChips, SectionTitle } from './careerUi';

const untilOpen = (days: number) => (days === 1 ? 'Abre amanhã' : `Abre em ${days} dias`);
const untilEnd = (days: number) => (days === 0 ? 'Último dia' : days === 1 ? 'Termina amanhã' : `Faltam ${days} dias`);

/** Five wins or two losses, from Friday to Sunday. Outside the weekend it says when it comes back. */
export function WeekendPoster({ save, onStart }: { save: CareerSave; onStart: (eventId: string) => void }) {
  const { open, daysLeft, theme } = getCareerWeekend(getCareerNow(save));
  // Between midnight and the next refresh the save may still hold the old run.
  const run = open ? save.weekend : undefined;
  const event = run ? getCareerWeekendEvent(save) : null;
  const terms = event && getCareerEventTerms(save, event);
  const opponent = event && getCareerEventOpponent(save, event);
  const wins = run?.wins ?? 0;
  const over = Boolean(run && isCareerWeekendOver(run));
  const poor = Boolean(terms && save.gold < terms.entryCost);
  return (
    <section data-mana={theme.colors[0]} className="mtg-frame relative isolate overflow-hidden p-4 sm:p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName(theme.art)} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30" />
      <SectionTitle aside={open ? 'Hoje' : untilOpen(daysLeft)}>{theme.name}</SectionTitle>
      <p className="max-w-2xl text-[15px] leading-snug text-slate-100">
        {theme.description} {open ? '' : 'Todo sábado. '}Jogue até {CAREER_WEEKEND_WINS} vitórias ou {CAREER_WEEKEND_LOSSES} derrotas; a taxa é paga uma vez só.
      </p>

      <ol aria-label="Prêmios por número de vitórias" className="mt-4 grid grid-cols-5 gap-1.5">
        {Array.from({ length: CAREER_WEEKEND_WINS }, (_, i) => i + 1).map((n) => {
          const won = n <= wins;
          return (
            <li
              key={n}
              className={`flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-center ring-1 ${won ? 'bg-[#3a2c11]/90 ring-[#f2cf84]' : 'bg-black/55 ring-white/15'}`}
            >
              <span className={`flex items-center gap-1 text-[13px] font-semibold ${won ? 'text-[#f2cf84]' : 'text-slate-200'}`}>
                {won && <Check className="h-3.5 w-3.5" aria-label="feita" />}
                {n}
                <span className="sr-only sm:not-sr-only">{n === 1 ? 'vitória' : 'vitórias'}</span>
              </span>
              <RewardChips reward={getCareerWeekendPrize(save, n)} className="flex-wrap justify-center !gap-x-2 !gap-y-0 text-sm" />
              {n === CAREER_WEEKEND_WINS && <Trophy className="h-4 w-4 text-[#f2cf84]" aria-label="e um troféu" />}
            </li>
          );
        })}
      </ol>

      {run && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          {over ? (
            <p className="text-[15px] text-slate-100">
              <strong className="font-display text-[#fbeecb]">{wins >= CAREER_WEEKEND_WINS ? 'Você é o campeão deste sábado.' : `Campanha encerrada com ${wins} ${wins === 1 ? 'vitória' : 'vitórias'}.`}</strong>{' '}
              {wins > 0 && 'O prêmio está nas mensagens. '}O próximo torneio é no outro sábado.
            </p>
          ) : (
            event &&
            terms &&
            opponent && (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={getCharacterPortraitUrl(opponent.id, opponent.portrait)} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-full object-cover object-top ring-2 ring-[#c99a45]/70" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate font-display text-lg font-bold text-white">
                      {opponent.name}
                      {rateCareerOpponent(opponent, save.formatId).shape.colors.map((c) => (
                        <MtgManaIcon key={c} color={c} size="sm" />
                      ))}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm text-slate-200" aria-label={`Restam ${CAREER_WEEKEND_LOSSES - run.losses} derrotas`}>
                      Rodada {wins + run.losses + 1}
                      {Array.from({ length: CAREER_WEEKEND_LOSSES }, (_, i) => (
                        <Heart key={i} className={`h-4 w-4 ${i < CAREER_WEEKEND_LOSSES - run.losses ? 'fill-rose-400 text-rose-400' : 'text-slate-500'}`} aria-hidden="true" />
                      ))}
                    </p>
                    {terms && <FightBadge level={terms.difficulty} formatId={save.formatId} />}
                  </div>
                </div>
                <GameButton variant={poor ? 'secondary' : 'primary'} size="lg" disabled={poor} onClick={() => onStart(event.id)}>
                  {poor ? `Faltam ${terms.entryCost - save.gold} Gold` : run.entered ? 'Próxima rodada' : `Entrar por ${terms.entryCost}`}
                </GameButton>
              </>
            )
          )}
        </div>
      )}
    </section>
  );
}

/** The event of the calendar: three goals and a trophy with the year. Between events, what comes next. */
export function OccasionPanel({ save, onClaim, onPrize }: { save: CareerSave; onClaim: (index: number) => void; onPrize: () => void }) {
  const { current, next } = getCareerOccasions(getCareerNow(save));
  const run = save.occasion;
  const occasion = getCareerOccasion(run);
  const upcoming = (
    <p className="flex items-start gap-2 text-sm leading-snug text-slate-300">
      <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
      <span>
        A seguir: <strong className="text-slate-100">{next.occasion.name}</strong>, a partir de {formatCareerDay(next.startsOn)}
      </span>
    </p>
  );
  if (!run || !occasion) return <section className={PANEL}>{upcoming}</section>;
  const claimed = run.goals.filter((g) => g.claimed).length;
  return (
    <section className={`${PANEL} relative isolate overflow-hidden`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName(occasion.art)} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" />
      <SectionTitle aside={current?.key === run.key ? untilEnd(current.days) : 'Terminou'}>{occasion.name}</SectionTitle>
      <p className="mb-4 text-sm leading-snug text-slate-100">{occasion.description}</p>
      <ul className="space-y-3.5">
        {run.goals.map((goal, i) => (
          <li key={goal.label} className={goal.claimed ? 'opacity-60' : ''}>
            <div className="mb-1.5 flex min-h-8 items-center justify-between gap-3">
              <span className="text-sm text-slate-100">{goal.label}</span>
              {goal.claimed ? (
                <Check className="h-5 w-5 text-emerald-400" aria-label="Concluído" />
              ) : goal.progress >= goal.target ? (
                <GameButton size="sm" variant="primary" className="claim-glow shrink-0" onClick={() => onClaim(i)}>
                  Coletar {goal.reward}
                </GameButton>
              ) : (
                <span className="flex shrink-0 items-center gap-3 text-sm">
                  <span className="tabular-nums text-slate-300">
                    {goal.progress}/{goal.target}
                  </span>
                  <Gold value={goal.reward} />
                </span>
              )}
            </div>
            <ProgressBar value={goal.progress} max={goal.target} label={goal.label} className="h-1.5" />
          </li>
        ))}
      </ul>
      <div className="my-4 flex min-h-9 flex-wrap items-center justify-between gap-3 border-y border-white/10 py-3 text-sm text-slate-100">
        <span className="inline-flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#f2cf84]" aria-hidden="true" />
          Os três dão um troféu e <RewardChips reward={occasion.prize} />
        </span>
        {run.prizeClaimed ? (
          <Check className="h-5 w-5 text-emerald-400" aria-label="Coletado" />
        ) : claimed === run.goals.length ? (
          <GameButton size="sm" variant="arcane" className="claim-glow" onClick={onPrize}>
            Coletar
          </GameButton>
        ) : (
          <span className="tabular-nums">
            {claimed}/{run.goals.length}
          </span>
        )}
      </div>
      {upcoming}
    </section>
  );
}
