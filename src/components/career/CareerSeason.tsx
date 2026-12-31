'use client';

import { useState } from 'react';
import { Check, ChevronRight, Trophy, X } from 'lucide-react';
import {
  CAREER_CUP_STAGES,
  CAREER_LEAGUES,
  CAREER_LEDGER_LABEL,
  CAREER_SAVINGS_MAX,
  CAREER_SPONSOR_WINDOW,
  canSignCareerSponsor,
  ensureCareerClub,
  getCareerCupEvent,
  getCareerCupState,
  getCareerEventOpponent,
  getCareerEventTerms,
  getCareerGoalProgress,
  getCareerSavingsBonus,
  getCareerSeasonView,
  getCareerSponsorOffers,
  rateCareerOpponent,
  sumCareerLedger,
  type CareerLedgerCategory,
  type CareerSave,
  type CareerSeasonRecap,
  type CareerSponsorId,
} from '@/engine/career';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { GameButton } from '@/components/ui/GameControls';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { CareerDialog } from './CareerDialog';
import { FightBadge, Gold, LeagueEmblem, PANEL, ProgressBar, RewardChips, SectionTitle } from './careerUi';

const SPONSOR_ART: Record<CareerSponsorId, string> = {
  SAFE: 'Smothering Tithe',
  WINS: 'Forging the Tyrite Sword',
  BOLD: 'Gamble',
};

/** Three offers at the start of a season. Signing is final. */
export function SponsorPicker({ save, onSign }: { save: CareerSave; onSign: (id: CareerSponsorId) => void }) {
  if (!canSignCareerSponsor(save)) return null;
  const left = CAREER_SPONSOR_WINDOW - getCareerSeasonView(save).day + 1;
  return (
    <section>
      <SectionTitle aside={left === 1 ? 'As propostas vencem hoje' : `As propostas valem por ${left} dias`}>
        Escolha o patrocinador da temporada
      </SectionTitle>
      <div className="stagger grid gap-3.5 md:grid-cols-3">
        {getCareerSponsorOffers(save).map((offer) => (
          <button key={offer.id} type="button" onClick={() => onSign(offer.id)} className="art-tile group flex min-h-[180px] flex-col justify-end p-4 text-left">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={getScryfallArtCropByExactName(SPONSOR_ART[offer.id])} alt="" loading="lazy" decoding="async" className="art-tile-img" />
            <span className="font-display text-lg font-bold text-[#fbeecb]">{offer.name}</span>
            <span className="mt-1 text-sm leading-snug text-slate-200">{offer.terms}</span>
            <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#f2cf84]">
              Assinar <ChevronRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function SeasonGoals({ save }: { save: CareerSave }) {
  const club = ensureCareerClub(save);
  const { place } = getCareerSeasonView(save);
  return (
    <section className={PANEL}>
      <SectionTitle aside="O prêmio chega por mensagem">Metas da diretoria</SectionTitle>
      <ul className="space-y-4">
        {club.goals.map((goal) => {
          const value = getCareerGoalProgress(save, goal, place);
          return (
            <li key={goal.kind}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className={goal.done ? 'text-slate-400' : 'text-slate-100'}>{goal.label}</span>
                {goal.done ? <Check className="h-5 w-5 shrink-0 text-emerald-400" aria-label="Cumprida" /> : <RewardChips reward={goal} className="shrink-0" />}
              </div>
              {goal.kind === 'PLACE' ? (
                <p className={`text-[13px] ${place <= goal.target ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {goal.done ? '' : `Você está em ${place}º. Vale a posição do último dia.`}
                </p>
              ) : (
                <ProgressBar value={goal.done ? goal.target : value} max={goal.target} label={goal.label} className="h-1.5" />
              )}
            </li>
          );
        })}
      </ul>
      {club.sponsor && (
        <p className="mt-4 border-t border-white/[0.07] pt-3 text-sm text-slate-300">
          Patrocínio de <strong className="text-white">{club.sponsor.name}</strong>
          {club.sponsor.perWin > 0 && <>: <Gold value={club.sponsor.perWin} /> por vitória na tabela</>}
          {club.sponsor.podium > 0 && <>: <Gold value={club.sponsor.podium} /> se terminar entre os 3 primeiros</>}
        </p>
      )}
    </section>
  );
}

/** Knockout cup as a wide poster: the three rounds and, when open, the next match. */
export function CupPoster({ save, onStart }: { save: CareerSave; onStart: (eventId: string) => void }) {
  const cup = getCareerCupState(save);
  const event = getCareerCupEvent(save);
  const opponent = event ? getCareerEventOpponent(save, event) : null;
  const closed = cup.status !== 'ALIVE';
  return (
    <article className={`art-tile flex min-h-[260px] flex-col justify-end p-5 sm:p-6 ${event ? 'is-live' : cup.status === 'OUT' ? 'is-locked' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={opponent ? getCharacterPortraitUrl(opponent.id, opponent.portrait) : getScryfallArtCropByExactName('Coliseum Behemoth')}
        alt=""
        decoding="async"
        className="art-tile-img"
        style={{ objectPosition: opponent ? '50% 6%' : '50% 40%' }}
      />
      <h3 className="flex items-center gap-2 font-display text-2xl font-extrabold leading-tight text-[#fbeecb] [text-shadow:0_2px_12px_#000]">
        <Trophy className="h-6 w-6 text-[#f2cf84]" aria-hidden="true" /> Copa de Perim
      </h3>
      <ol className="mt-3 flex items-stretch gap-1.5">
        {CAREER_CUP_STAGES.map((stage, i) => {
          const won = i < cup.stage;
          const now = i === cup.stage && cup.status === 'ALIVE';
          const lost = i === cup.stage && cup.status === 'OUT';
          return (
            <li
              key={stage.label}
              className={`flex-1 rounded-lg px-2.5 py-2 text-[13px] leading-tight ${
                won ? 'bg-[#f2cf84] text-[#140e04]' : now ? 'bg-black/75 text-white ring-1 ring-[#f2cf84]' : 'bg-black/60 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1 font-semibold">
                {stage.label}
                {won && <Check className="h-3.5 w-3.5" aria-label="Vencida" />}
                {lost && <X className="h-3.5 w-3.5 text-rose-400" aria-label="Eliminado aqui" />}
              </span>
              {!won && <RewardChips reward={{ gold: Math.round(stage.gold * (CAREER_LEAGUES[save.league ?? 0]?.prizeMultiplier ?? 1)), boosters: stage.boosters }} className="mt-0.5 !gap-1.5" />}
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-200 [text-shadow:0_1px_6px_#000]">
          {cup.status === 'CHAMPION'
            ? 'A taça é sua. A próxima copa começa na outra temporada.'
            : cup.status === 'OUT'
              ? 'Eliminado. Você volta na próxima temporada.'
              : event && opponent
                ? `${opponent.name} está na sua frente. Sem taxa, mas perder elimina.`
                : cup.opensIn === 1
                  ? 'Abre amanhã.'
                  : `Abre daqui a ${cup.opensIn} dias.`}
        </p>
        {event && opponent && !closed && (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <PowerBadge size="sm" value={rateCareerOpponent(opponent, save.formatId).overall} />
            <FightBadge level={getCareerEventTerms(save, event).difficulty} formatId={save.formatId} />
            <GameButton variant="primary" size="lg" onClick={() => onStart(event.id)}>
              Jogar por {getCareerEventTerms(save, event).rewardGold}
            </GameButton>
          </span>
        )}
      </div>
    </article>
  );
}

function LedgerSide({ title, book, tone }: { title: string; book: Partial<Record<CareerLedgerCategory, number>>; tone: string }) {
  const rows = (Object.entries(book) as Array<[CareerLedgerCategory, number]>).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  return (
    <div>
      <p className="flex justify-between text-sm font-semibold text-white">
        {title} <span className={`font-display tabular-nums ${tone}`}>{sumCareerLedger(book)}</span>
      </p>
      <ul className="mt-1 space-y-1 text-[13px] text-slate-300">
        {rows.length === 0 && <li className="text-slate-500">Nada ainda</li>}
        {rows.map(([category, value]) => (
          <li key={category} className="flex justify-between gap-3">
            {CAREER_LEDGER_LABEL[category]} <span className="tabular-nums">{value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Finances({ save }: { save: CareerSave }) {
  const { ledger } = ensureCareerClub(save);
  const balance = sumCareerLedger(ledger.income) - sumCareerLedger(ledger.spend);
  return (
    <section className={PANEL}>
      <SectionTitle
        aside={
          <span className={balance >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
            {balance >= 0 ? `Saldo de +${balance}` : `Saldo de ${balance}`}
          </span>
        }
      >
        Contas da temporada
      </SectionTitle>
      <div className="space-y-4">
        <LedgerSide title="Entrou" book={ledger.income} tone="text-emerald-300" />
        <LedgerSide title="Saiu" book={ledger.spend} tone="text-rose-300" />
      </div>
      <p className="mt-4 border-t border-white/[0.07] pt-3 text-sm leading-snug text-slate-300">
        Quem guarda Gold ganha 20% dele no fim da temporada, até {CAREER_SAVINGS_MAX}. Se ela acabasse agora: <strong className="text-emerald-300">+{getCareerSavingsBonus(save.gold)}</strong>
      </p>
    </section>
  );
}

function Delta({ label, from, to }: { label: string; from: number; to: number }) {
  const diff = to - from;
  return (
    <div className="text-center">
      <p className="text-sm text-slate-300">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-white">{to}</p>
      <p className={`text-sm font-semibold tabular-nums ${diff > 0 ? 'text-emerald-300' : diff < 0 ? 'text-rose-300' : 'text-slate-400'}`}>
        {diff === 0 ? 'igual ao começo' : `${diff > 0 ? '+' : ''}${diff} na temporada`}
      </p>
    </div>
  );
}

const cupText = (recap: CareerSeasonRecap) =>
  recap.cup.status === 'CHAMPION'
    ? 'Campeão da Copa de Perim'
    : recap.cup.status === 'OUT'
      ? `Copa: caiu na fase ${CAREER_CUP_STAGES[recap.cup.stage]?.label.toLowerCase() ?? ''}`
      : recap.cup.stage === 0
        ? 'Copa: não jogou'
        : 'Copa: não terminou';

const recapName = (r: CareerSeasonRecap) => (r.old ? `Temporada antiga ${r.index}` : `Temporada ${r.index}`);

/** End-of-season report, also used as the history of past seasons. */
export function SeasonRecapDialog({ recaps, onClose }: { recaps: ReadonlyArray<CareerSeasonRecap>; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const recap = recaps[at];
  if (!recap) return null;
  const moved = recap.leagueAfter - recap.leagueBefore;
  return (
    <CareerDialog title={recapName(recap)} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-5">
        <LeagueEmblem league={recap.leagueAfter} size={88} />
        <div>
          <p className="font-display text-4xl font-extrabold text-[#fbeecb]">{recap.place}º lugar</p>
          <p className="mt-1 text-[15px] text-slate-200">
            {recap.wins} vitórias e {recap.losses} derrotas.{' '}
            {moved > 0
              ? `Subiu para a Liga ${CAREER_LEAGUES[recap.leagueAfter].name}.`
              : moved < 0
                ? `Caiu para a Liga ${CAREER_LEAGUES[recap.leagueAfter].name}.`
                : `Segue na Liga ${CAREER_LEAGUES[recap.leagueAfter].name}.`}
          </p>
          <p className="text-[15px] text-slate-200">{cupText(recap)}.</p>
          {recap.absent && <p className="mt-1 text-[15px] text-amber-200">Você jogou poucos duelos da tabela, então esta temporada não pagou prêmio.</p>}
        </div>
      </div>
      {recap.podium && (
        <ol className="mt-6 grid gap-2 sm:grid-cols-3">
          {recap.podium.map((p, i) => (
            <li key={p.name} className={`flex items-center gap-3 rounded-lg px-4 py-3 ${i === 0 ? 'bg-[#2a2112] ring-1 ring-[#f2cf84]/60' : 'bg-panel-2'}`}>
              <span className="font-display text-2xl font-extrabold text-[#f2cf84]">{i + 1}º</span>
              <span className="min-w-0">
                <span className="block truncate font-semibold text-white">{p.name}</span>
                <span className="text-[13px] text-slate-300">
                  {p.wins} vitórias, {p.losses} derrotas
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-7 grid grid-cols-3 gap-3 border-y border-white/10 py-5">
        <Delta label="Força do deck" from={recap.powerStart} to={recap.powerEnd} />
        <Delta label="Cartas diferentes" from={recap.cardsStart} to={recap.cardsEnd} />
        <Delta label="Gold" from={recap.goldStart} to={recap.goldEnd} />
      </div>
      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        <div>
          <h3 className="font-display text-base font-bold text-[#f6e4ba]">Metas</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-200">
            {recap.goals.map((g) => (
              <li key={g.label} className="flex items-start gap-2">
                {g.done ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-label="Cumprida" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-label="Não cumprida" />}
                {g.label}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-display text-base font-bold text-[#f6e4ba]">Contas</h3>
          <p className="mt-2 text-sm text-slate-200">Entraram <Gold value={recap.income} /></p>
          <p className="mt-1.5 text-sm text-slate-200">Saíram <Gold value={recap.spend} /></p>
        </div>
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <GameButton variant="primary" size="lg" onClick={onClose}>Seguir em frente</GameButton>
        {recaps.length > 1 && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            Ver outra
            <select value={at} onChange={(e) => setAt(Number(e.target.value))} className="h-10 rounded-lg bg-panel-2 px-3 text-slate-100 ring-1 ring-white/10">
              {recaps.map((r, i) => (
                <option key={i} value={i}>{recapName(r)}</option>
              ))}
            </select>
          </label>
        )}
      </div>
    </CareerDialog>
  );
}
