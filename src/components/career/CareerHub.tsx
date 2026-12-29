'use client';

import { Check, ChevronDown, ChevronUp, Gift, Lock, Target, Users } from 'lucide-react';
import {
  CAREER_DAILY_WIN_BONUS,
  CAREER_FANS_BONUS,
  getCareerChallenge,
  rateCareerOpponent,
  type CareerAdviceAction,
  type CareerSponsorId,
  CAREER_LEAGUES,
  CAREER_SEASON_PRIZES,
  CAREER_SEASON_ROUNDS,
  getCareerToday,
  getCareerEventLock,
  getCareerEventOpponent,
  getCareerEventTerms,
  getCareerLeague,
  getCareerLevel,
  getCareerLevelReward,
  getCareerNemesis,
  isCareerSeasonFinale,
  getCareerSeasonView,
  getCareerWeekendEvent,
  MISSION_XP,
  type CareerEventDef,
  type CareerEventType,
  type CareerSave,
} from '@/engine/career';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { GameButton } from '@/components/ui/GameControls';
import { getColorsMana } from '@/components/ui/manaTheme';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { AdviceBoard } from './AdviceBoard';
import { OccasionPanel, WeekendPoster } from './CareerDatedEvents';
import { WeeklyBoard } from './WeeklyBoard';
import { NextWinBonus, TowerPoster } from './TowerPoster';
import { PvpPoster } from './PvpPoster';
import { CupPoster, Finances, SeasonGoals, SponsorPicker } from './CareerSeason';
import { Gold, LeagueEmblem, PANEL, ProgressBar, RewardChips, SectionTitle } from './careerUi';

interface CareerHubProps {
  save: CareerSave;
  onAdvice: (action: CareerAdviceAction) => void;
  onStartEvent: (eventId: string) => void;
  onResumeMatch: () => void;
  onClaimMission: (index: number) => void;
  onClaimDailyBonus: () => void;
  onSignSponsor: (id: CareerSponsorId) => void;
  onOpenRecaps: () => void;
  onOpenTower: () => void;
  onClaimWeekly: (index: number) => void;
  onClaimWeeklyBonus: () => void;
  onSwapWeekly: (index: number) => void;
  onClaimOccasion: (index: number) => void;
  onClaimOccasionPrize: () => void;
}

const EVENT_ART: Partial<Record<CareerEventType, string>> = {
  SHOP_TABLE: 'Trading Post',
  DUEL_1V1: "Duelist's Heritage",
  DUEL_2V2: 'Regna, the Redeemer',
  DUEL_FFA4: 'Fight to the Death',
};

function eventButtonLabel(save: CareerSave, cost: number, verb = 'Jogar'): string {
  if (save.gold < cost) return `Faltam ${cost - save.gold} Gold`;
  return cost === 0 ? 'Jogar grátis' : `${verb} por ${cost}`;
}

/** What a scout would whisper: how strong the deck is and which colours it plays. */
function OpponentDeck({ save, opponent }: { save: CareerSave; opponent: ReturnType<typeof getCareerEventOpponent> }) {
  const rating = rateCareerOpponent(opponent, save.formatId);
  return (
    <span className="flex items-center gap-2.5">
      <PowerBadge size="sm" value={rating.overall} />
      <span className="flex gap-0.5">
        {rating.shape.colors.map((c) => (
          <MtgManaIcon key={c} color={c} size="sm" />
        ))}
      </span>
    </span>
  );
}

function Challenge({ save, event, rewardGold }: { save: CareerSave; event: CareerEventDef; rewardGold: number }) {
  const challenge = getCareerChallenge(save, event, rewardGold);
  return (
    <p className="flex items-start gap-1.5 text-[13px] leading-snug text-sky-200">
      <Target className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {challenge.label}: <strong className="whitespace-nowrap text-[#f2cf84]">+{challenge.gold}</strong>
      </span>
    </p>
  );
}

export function EventPoster({ save, event, onStart }: { save: CareerSave; event: CareerEventDef; onStart: () => void }) {
  const terms = getCareerEventTerms(save, event);
  const opponent = getCareerEventOpponent(save, event);
  const poor = save.gold < terms.entryCost;
  const art = EVENT_ART[event.type] ?? 'Trading Post';
  return (
    <article
      data-mana={getColorsMana(rateCareerOpponent(opponent, save.formatId).shape.colors)}
      className="art-tile is-live flex min-h-[330px] flex-col justify-end p-3.5"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName(art)} alt="" loading="lazy" decoding="async" className="art-tile-img" />
      <div className="absolute right-3 top-3 rounded-md bg-black/70 px-2.5 py-1 text-base">
        <Gold value={terms.rewardGold} />
      </div>
      <h3 className="mtg-plate font-display text-lg font-bold">{event.label}</h3>
      <p className="mt-2 text-[13px] leading-snug text-slate-300">{event.description}</p>
      <div className="my-3 flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getCharacterPortraitUrl(opponent.id, opponent.portrait)}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-[#c99a45]/70"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{opponent.name}</p>
          <OpponentDeck save={save} opponent={opponent} />
        </div>
      </div>
      <div className="mb-3 min-h-9">
        <Challenge save={save} event={event} rewardGold={terms.rewardGold} />
      </div>
      <GameButton variant={poor ? 'secondary' : 'primary'} disabled={poor} onClick={onStart} className="w-full">
        {eventButtonLabel(save, terms.entryCost)}
      </GameButton>
    </article>
  );
}

export function BossPoster({ save, event, onStart }: { save: CareerSave; event: CareerEventDef; onStart: () => void }) {
  const terms = getCareerEventTerms(save, event);
  const opponent = getCareerEventOpponent(save, event);
  const lock = getCareerEventLock(save, event);
  const nemesis = getCareerNemesis(save);
  const poor = save.gold < terms.entryCost;
  return (
    <article
      data-mana={getColorsMana(rateCareerOpponent(opponent, save.formatId).shape.colors)}
      className={`art-tile flex min-h-[260px] flex-col justify-end p-5 sm:p-6 ${lock ? 'is-locked' : 'is-live'}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getCharacterPortraitUrl(opponent.id, opponent.portrait)} alt="" decoding="async" className="art-tile-img" style={{ objectPosition: '50% 6%' }} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-md">
          <h3 className="font-display text-2xl font-extrabold leading-tight text-[#fbeecb] [text-shadow:0_2px_12px_#000]">
            {event.label}: {opponent.name}
          </h3>
          <p className="mt-1 text-sm leading-snug text-slate-200 [text-shadow:0_1px_6px_#000]">
            {lock ??
              (isCareerSeasonFinale(save)
                ? 'Último duelo da temporada: a decisão vale 5 pontos e um booster.'
                : 'Um duelo por semana. Vencer vale 5 pontos na temporada e um booster.')}
          </p>
          <p className="mt-2 text-[15px] italic leading-snug text-[#fbeecb] [text-shadow:0_1px_6px_#000]">“{nemesis.line}”</p>
          <p className="mt-1 text-[13px] text-slate-300 [text-shadow:0_1px_6px_#000]">{nemesis.stage}. O deck dele melhora junto com o seu.</p>
          <div className="mt-2.5 flex items-center gap-4 text-lg">
            <RewardChips reward={{ gold: terms.rewardGold, boosters: 1 }} />
            <OpponentDeck save={save} opponent={opponent} />
          </div>
        </div>
        {lock ? (
          <Lock className="h-7 w-7 text-slate-400" aria-hidden="true" />
        ) : (
          <GameButton variant={poor ? 'secondary' : 'danger'} size="lg" disabled={poor} onClick={onStart}>
            {eventButtonLabel(save, terms.entryCost, 'Desafiar')}
          </GameButton>
        )}
      </div>
    </article>
  );
}

function SeasonLadder({ save, onOpenRecaps }: { save: CareerSave; onOpenRecaps: () => void }) {
  const season = getCareerSeasonView(save);
  const league = getCareerLeague(save);
  const left = CAREER_SEASON_ROUNDS - season.round;
  return (
    <section className={PANEL}>
      <SectionTitle aside={left === 1 ? 'Último duelo' : `Faltam ${left} duelos`}>Temporada {season.index}</SectionTitle>
      <ol className="space-y-1">
        {season.standings.map((row, i) => {
          const promoted = i < 2 && league.index < CAREER_LEAGUES.length - 1;
          const relegated = i === season.standings.length - 1 && league.index > 0;
          return (
            <li
              key={row.name}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 ${
                row.isPlayer ? 'bg-[#c99a45]/20 text-white' : 'text-slate-300'
              }`}
            >
              <span className="w-4 font-display text-base font-bold tabular-nums text-slate-400">{i + 1}</span>
              <span className={`min-w-0 flex-1 truncate text-sm ${row.isPlayer ? 'font-bold' : ''}`}>{row.name}</span>
              {promoted && <ChevronUp className="h-4 w-4 text-emerald-400" aria-label="Sobe de liga" />}
              {relegated && <ChevronDown className="h-4 w-4 text-rose-400" aria-label="Cai de liga" />}
              <span className="text-[13px]">
                <RewardChips reward={CAREER_SEASON_PRIZES[i]} className="opacity-90" />
              </span>
              <span className="w-8 text-right font-display text-base font-bold tabular-nums">{row.points}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[13px] leading-snug text-slate-400">
        Vitória vale 3 pontos. Os dois primeiros sobem de liga, onde prêmios, taxas e rivais crescem.
      </p>
      {(save.recaps?.length ?? 0) > 0 && (
        <button type="button" onClick={onOpenRecaps} className="mt-2 min-h-10 text-sm font-semibold text-[#f2cf84] underline-offset-4 hover:underline">
          Ver temporadas anteriores
        </button>
      )}
    </section>
  );
}

function Missions({ save, onClaim, onBonus }: { save: CareerSave; onClaim: (i: number) => void; onBonus: () => void }) {
  const daily = save.daily;
  if (!daily) return null;
  const claimed = daily.missions.filter((m) => m.claimed).length;
  return (
    <section className={PANEL}>
      <SectionTitle aside={`Cada uma dá ${MISSION_XP} XP`}>Missões de hoje</SectionTitle>
      <ul className="space-y-3.5">
        {daily.missions.map((mission, i) => {
          const ready = !mission.claimed && mission.progress >= mission.target;
          return (
            <li key={mission.label} className={mission.claimed ? 'opacity-50' : ''}>
              <div className="mb-1.5 flex min-h-8 items-center justify-between gap-3">
                <span className="text-sm text-slate-100">{mission.label}</span>
                {mission.claimed ? (
                  <Check className="h-5 w-5 text-emerald-400" aria-label="Concluída" />
                ) : ready ? (
                  <GameButton size="sm" variant="primary" className="claim-glow" onClick={() => onClaim(i)}>
                    Coletar {mission.reward}
                  </GameButton>
                ) : (
                  <Gold value={mission.reward} className="text-sm" />
                )}
              </div>
              <ProgressBar value={mission.progress} max={mission.target} label={mission.label} className="h-1.5" />
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex min-h-9 items-center justify-between gap-3 border-t border-white/[0.07] pt-3 text-sm text-slate-300">
        <span className="inline-flex items-center gap-2">
          <Gift className="h-4 w-4 text-sky-300" aria-hidden="true" />
          As três juntas dão um booster
        </span>
        {daily.bonusClaimed ? (
          <Check className="h-5 w-5 text-emerald-400" aria-label="Coletado" />
        ) : claimed === 3 ? (
          <GameButton size="sm" variant="arcane" className="claim-glow" onClick={onBonus}>
            Coletar
          </GameButton>
        ) : (
          <span className="tabular-nums">{claimed}/3</span>
        )}
      </div>
    </section>
  );
}

function LevelTrack({ save }: { save: CareerSave }) {
  const { level } = getCareerLevel(save.xp ?? 0);
  const claimed = save.claimedLevel ?? 1;
  return (
    <section>
      <SectionTitle aside="Jogar e cumprir missões dá XP, mesmo quando você perde">Trilha de níveis</SectionTitle>
      <ol className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {Array.from({ length: 8 }, (_, i) => Math.max(2, level) + i).map((n) => {
          const reached = n <= level;
          const collected = n <= claimed;
          return (
            <li
              key={n}
              className={`flex h-[92px] flex-col items-center justify-between rounded-xl px-2 py-2.5 text-center ring-1 ${
                reached
                  ? 'bg-[#2a2112] ring-[#f2cf84]/60'
                  : n % 5 === 0
                    ? 'bg-[#122232] ring-sky-400/40'
                    : 'bg-panel ring-white/[0.07]'
              }`}
            >
              <span className="text-[13px] font-semibold text-slate-300">Nível {n}</span>
              <RewardChips reward={getCareerLevelReward(n)} className="flex-wrap justify-center !gap-x-2 !gap-y-0 text-base leading-tight sm:text-lg" />
              <span className="h-4 text-xs text-emerald-300">{collected ? 'Coletado' : reached ? 'Pronto' : ''}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function RecentDuels({ save }: { save: CareerSave }) {
  return (
    <section className={PANEL}>
      <SectionTitle aside={`${save.wins} vitórias, ${save.losses} derrotas`}>Últimos duelos</SectionTitle>
      {save.history.length === 0 ? (
        <p className="py-4 text-sm text-slate-400">Seu histórico aparece aqui depois do primeiro duelo.</p>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {save.history.slice(0, 5).map((match) => (
            <li key={match.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className={`w-16 font-display font-bold ${match.won ? 'text-emerald-300' : 'text-rose-300'}`}>
                {match.won ? 'Vitória' : 'Derrota'}
              </span>
              <span className="min-w-0 flex-1 truncate text-slate-200">{match.label}</span>
              <span className="hidden text-slate-400 sm:inline">
                {match.turns > 0 ? `${match.turns} turnos` : 'desistência'}
              </span>
              {match.won ? (
                <Gold value={match.goldGained} />
              ) : (
                <span className="tabular-nums text-slate-500">-{match.goldSpent}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Fans({ save }: { save: CareerSave }) {
  const fans = save.fans ?? 20;
  return (
    <section className={PANEL}>
      <SectionTitle aside={`${fans} de 100`}>Torcida</SectionTitle>
      <ProgressBar value={fans} max={100} label="Torcida" className="h-2.5" color="linear-gradient(90deg,#be3455,#fb923c)" />
      <p className="mt-3 flex gap-2 text-sm leading-snug text-slate-300">
        <Users className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" aria-hidden="true" />
        {fans >= 50
          ? `Torcida em festa: cada vitória paga ${Math.round(CAREER_FANS_BONUS * 100)}% a mais. Derrotas esfriam a torcida.`
          : `Vencer aumenta a torcida. Com 50, cada vitória passa a pagar ${Math.round(CAREER_FANS_BONUS * 100)}% a mais.`}
      </p>
    </section>
  );
}

export function CareerHub({ save, onAdvice, onStartEvent, onResumeMatch, onClaimMission, onClaimDailyBonus, onSignSponsor, onOpenRecaps, onOpenTower, onClaimWeekly, onClaimWeeklyBonus, onSwapWeekly, onClaimOccasion, onClaimOccasionPrize }: CareerHubProps) {
  const boss = save.events.find((e) => e.type === 'RIVAL_BOSS');
  const others = save.events.filter((e) => e.type !== 'RIVAL_BOSS');
  const dailyBonus = save.lastDailyBonusDate !== getCareerToday(save);
  const pending = save.pendingMatch;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-7">
        <AdviceBoard save={save} onAct={onAdvice} />
        {!pending && (
          <div id="patrocinio" className="scroll-mt-20 empty:hidden">
            <SponsorPicker save={save} onSign={onSignSponsor} />
          </div>
        )}
        <section>
          <SectionTitle
            aside={
              dailyBonus && (
                <span className="text-emerald-300">
                  Primeira vitória do dia: +{CAREER_DAILY_WIN_BONUS} Gold
                </span>
              )
            }
          >
            Próximo duelo
          </SectionTitle>
          <NextWinBonus save={save} className="mb-3.5" />
          {pending ? (
            <article className="art-tile flex min-h-[260px] flex-col justify-end p-5 sm:p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={getCharacterPortraitUrl(pending.opponent?.id ?? '', pending.opponent?.portrait)} alt="" className="art-tile-img" style={{ objectPosition: '50% 6%' }} />
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-extrabold text-[#fbeecb]">
                    {pending.opponent?.name ?? pending.label} está esperando
                  </h3>
                  <p className="mt-1 text-sm text-slate-200">
                    {pending.label}, valendo <Gold value={pending.rewardGold} />
                  </p>
                </div>
                <GameButton variant="primary" size="lg" onClick={onResumeMatch}>
                  Continuar
                </GameButton>
              </div>
            </article>
          ) : (
            <div className="stagger grid gap-3.5 sm:grid-cols-2 2xl:grid-cols-4">
              <div className="sm:col-span-2">
                <CupPoster save={save} onStart={onStartEvent} />
              </div>
              {boss && (
                <div className="sm:col-span-2">
                  <BossPoster save={save} event={boss} onStart={() => onStartEvent(boss.id)} />
                </div>
              )}
              <div className={`sm:col-span-2 2xl:col-span-4 ${getCareerWeekendEvent(save) ? 'order-first' : ''}`}>
                <WeekendPoster save={save} onStart={onStartEvent} />
              </div>
              <div className="sm:col-span-2 2xl:col-span-4">
                <PvpPoster save={save} />
              </div>
              <div className="sm:col-span-2 2xl:col-span-4">
                <TowerPoster save={save} onOpen={onOpenTower} />
              </div>
              {others.map((event) => (
                <EventPoster key={event.id} save={save} event={event} onStart={() => onStartEvent(event.id)} />
              ))}
            </div>
          )}
        </section>
        <LevelTrack save={save} />
        <RecentDuels save={save} />
      </div>

      <aside className="space-y-4">
        <OccasionPanel save={save} onClaim={onClaimOccasion} onPrize={onClaimOccasionPrize} />
        <SeasonLadder save={save} onOpenRecaps={onOpenRecaps} />
        <SeasonGoals save={save} />
        <Missions save={save} onClaim={onClaimMission} onBonus={onClaimDailyBonus} />
        <WeeklyBoard save={save} onClaim={onClaimWeekly} onBonus={onClaimWeeklyBonus} onSwap={onSwapWeekly} />
        <Finances save={save} />
        <Fans save={save} />
        <LeagueStrip current={getCareerLeague(save).index} />
      </aside>
    </div>
  );
}

function LeagueStrip({ current }: { current: number }) {
  return (
    <ol className="flex items-end justify-between px-2">
      {CAREER_LEAGUES.map((league) => (
        <li
          key={league.index}
          title={`Liga ${league.name}: prêmios ${Math.round(league.prizeMultiplier * 100)}%`}
          className={`flex flex-col items-center gap-1 text-xs ${
            league.index === current ? 'text-white' : 'text-slate-500 opacity-60'
          }`}
        >
          <LeagueEmblem league={league.index} size={league.index === current ? 48 : 34} />
          {league.name}
        </li>
      ))}
    </ol>
  );
}
