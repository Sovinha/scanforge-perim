'use client';

import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Flag, Gavel, MoonStar, Sparkles, Swords, Tag, Trophy, type LucideIcon } from 'lucide-react';
import {
  addCareerDays,
  CAREER_SKIP_MAX,
  formatCareerDay,
  getCareerClock,
  getCareerDayEvents,
  getCareerSkipLosses,
  getCareerToday,
  getCareerWeekday,
  type CareerDayEventKind,
  type CareerSave,
} from '@/engine/career';
import { GameButton } from '@/components/ui/GameControls';
import { CareerDialog } from './CareerDialog';

const LOOK: Record<CareerDayEventKind, { icon: LucideIcon; color: string }> = {
  ROUND: { icon: Swords, color: 'text-rose-300' },
  SEASON: { icon: Flag, color: 'text-[#f2cf84]' },
  TOURNAMENT: { icon: Trophy, color: 'text-[#f2cf84]' },
  AUCTION: { icon: Gavel, color: 'text-orange-300' },
  FAIR: { icon: Tag, color: 'text-emerald-300' },
  TRAINING: { icon: Dumbbell, color: 'text-sky-300' },
  WEEK: { icon: Flag, color: 'text-slate-200' },
  OCCASION: { icon: Sparkles, color: 'text-fuchsia-300' },
};
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const weekdayOf = (key: string) => WEEKDAYS[getCareerWeekday(key)];
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const monthName = (month: string) => capital(new Date(`${month}-15T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }));

/** Date of the career, what is on today and tomorrow, and the way to the calendar. */
export function CareerDayBar({ save, onOpen }: { save: CareerSave; onOpen: () => void }) {
  const today = getCareerToday(save);
  const next = getCareerDayEvents(addCareerDays(today, 1), save)[0];
  const now = getCareerDayEvents(today, save);
  return (
    <section aria-label="Dia da carreira" className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-panel px-4 py-2.5 ring-1 ring-white/10">
      <p className="flex items-center gap-2.5 font-display font-bold text-[#fbeecb]">
        <CalendarDays className="h-5 w-5 text-[#f2cf84]" aria-hidden="true" />
        {capital(weekdayOf(today))}, {formatCareerDay(today)}
        <span className="font-sans text-sm font-normal text-slate-300">{getCareerClock(save).label.toLowerCase()}</span>
      </p>
      <ul aria-label="Hoje" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-100">
        {now.map((e) => {
          const { icon: Icon, color } = LOOK[e.kind];
          return (
            <li key={e.kind} className="inline-flex items-center gap-1.5">
              <Icon className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" /> {e.title}
            </li>
          );
        })}
      </ul>
      <div className="flex w-full items-center justify-between gap-x-4 sm:w-auto sm:flex-1 sm:justify-end">
        {next && next.kind !== 'OCCASION' && <p className="text-sm text-slate-300">Amanhã: {next.title}</p>}
        <GameButton size="sm" className="ml-auto shrink-0 sm:ml-0" onClick={onOpen}>
          Calendário
        </GameButton>
      </div>
    </section>
  );
}

/** Month view. The player picks a day ahead, sees what stays behind and goes there. */
export function CareerCalendar({ save, onSkip, onClose }: { save: CareerSave; onSkip: (target: string) => void; onClose: () => void }) {
  const today = getCareerToday(save);
  const limit = addCareerDays(today, CAREER_SKIP_MAX);
  const [picked, setPicked] = useState(() => addCareerDays(today, 1));
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const first = `${month}-01`;
  const next = addCareerDays(first, 32).slice(0, 7);
  const before = addCareerDays(first, -1).slice(0, 7);
  const blanks = (getCareerWeekday(first) + 6) % 7;
  const size = Number(addCareerDays(`${next}-01`, -1).slice(8));
  const events = getCareerDayEvents(picked, save);
  const losses = getCareerSkipLosses(save, picked);
  const ahead = picked > today;
  const jump = Math.round((Date.parse(picked) - Date.parse(today)) / 86_400_000);

  return (
    <CareerDialog title="Calendário" onClose={onClose} wide>
      <p className="mb-4 max-w-2xl text-sm leading-relaxed text-slate-200">O dia só passa quando você quer. Jogue tudo o que ele oferece ou pule para a data que preferir. Não dá para voltar.</p>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <button type="button" aria-label="Mês anterior" disabled={month <= today.slice(0, 7)} onClick={() => setMonth(before)} className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 disabled:opacity-30">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h3 aria-live="polite" className="font-display text-lg font-bold text-[#fbeecb]">{monthName(month)}</h3>
            <button type="button" aria-label="Próximo mês" disabled={next > limit.slice(0, 7)} onClick={() => setMonth(next)} className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 disabled:opacity-30">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div aria-hidden="true" className="mb-1 grid grid-cols-7 gap-1 text-center text-xs text-slate-400">
            {['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {Array.from({ length: size }, (_, i) => {
              const key = `${month}-${String(i + 1).padStart(2, '0')}`;
              const list = getCareerDayEvents(key, save);
              const isToday = key === today;
              const open = key >= today && key <= limit;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!open}
                  aria-pressed={key === picked}
                  aria-label={`${capital(weekdayOf(key))}, ${formatCareerDay(key)}${isToday ? ', hoje' : ''}${list.length > 0 ? `: ${list.map((e) => e.title).join(', ')}` : ''}`}
                  onClick={() => setPicked(key)}
                  className={`flex min-h-[52px] flex-col items-center justify-between rounded-lg py-1.5 ring-1 transition sm:min-h-[60px] ${
                    key === picked ? 'bg-[#3a2c11] ring-2 ring-[#f2cf84]' : isToday ? 'bg-white/10 ring-white/50' : open ? 'bg-black/35 ring-white/10 hover:ring-white/40' : 'opacity-35 ring-transparent'
                  }`}
                >
                  <span className={`font-display text-sm font-bold tabular-nums ${isToday ? 'text-[#f2cf84]' : 'text-white'}`}>{i + 1}</span>
                  <span className="flex h-4 items-center gap-0.5" aria-hidden="true">
                    {list.slice(0, 2).map((e) => {
                      const { icon: Icon, color } = LOOK[e.kind];
                      return <Icon key={e.kind} className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${color}`} />;
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div aria-live="polite" className="flex min-w-0 flex-col gap-4">
          <div>
            <h3 className="font-display text-xl font-extrabold text-[#fbeecb]">
              {capital(weekdayOf(picked))}, {formatCareerDay(picked)}
            </h3>
            <p className="text-sm text-slate-300">{!ahead ? 'Hoje' : jump === 1 ? 'Amanhã' : `Daqui a ${jump} dias`}</p>
          </div>
          <ul className="space-y-3">
            {events.map((e) => {
              const { icon: Icon, color } = LOOK[e.kind];
              return (
                <li key={e.kind} className="flex gap-3">
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${color}`} aria-hidden="true" />
                  <p className="text-sm leading-snug text-slate-200">
                    <strong className="block font-display text-[15px] text-white">{e.title}</strong>
                    {e.detail}
                  </p>
                </li>
              );
            })}
            {events.length === 0 && <li className="text-sm text-slate-300">Dia comum: missões, oferta do dia e trocas novas.</li>}
          </ul>
          {ahead && (
            <div className="space-y-3 border-t border-white/10 pt-4">
              {losses.length > 0 ? (
                <div className="text-sm text-amber-100">
                  <p className="font-semibold">Se for agora, você perde:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {losses.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-emerald-200">Você não perde nada de hoje.</p>
              )}
              <GameButton variant="primary" size="lg" className="w-full" disabled={Boolean(save.pendingMatch)} onClick={() => onSkip(picked)}>
                <MoonStar className="h-4 w-4" aria-hidden="true" /> {jump === 1 ? 'Passar para amanhã' : `Pular para ${formatCareerDay(picked)}`}
              </GameButton>
              {save.pendingMatch && <p className="text-sm text-slate-300">Termine o duelo aberto antes de passar o dia.</p>}
              <p className="text-[13px] leading-snug text-slate-400">Prêmios que você já ganhou são coletados sozinhos.</p>
            </div>
          )}
        </div>
      </div>
    </CareerDialog>
  );
}
