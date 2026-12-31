'use client';

import { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Swords } from 'lucide-react';
import {
  CAREER_LEAGUES,
  CAREER_PLAYER_ID,
  CAREER_PROMOTED,
  CAREER_SEASON_DAYS,
  CAREER_SEASON_DUELS,
  CAREER_SEASON_MINIMUM,
  formatCareerDay,
  getCareerEventOpponent,
  getCareerEventTerms,
  getCareerLeague,
  getCareerRoundEvent,
  getCareerRoundEventId,
  getCareerSeasonName,
  getCareerSeasonPrize,
  getCareerSeasonView,
  rateCareerOpponent,
  type CareerSave,
  type CareerSeasonDeck,
  type CareerSeasonView,
  type CareerStanding,
} from '@/engine/career';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getPlayerPortraitUrl } from '@/engine/playerAvatar';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { useGameStore } from '@/store/useGameStore';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { GameButton } from '@/components/ui/GameControls';
import { getColorsMana } from '@/components/ui/manaTheme';
import { CareerDialog } from './CareerDialog';
import { FightBadge, Gold, PANEL, RewardChips, SectionTitle } from './careerUi';

function Face({ id, size }: { id: string; size: string }) {
  const avatar = useGameStore((s) => s.playerAvatarId);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={id === CAREER_PLAYER_ID ? getPlayerPortraitUrl(avatar) : getCharacterPortraitUrl(id)} alt="" loading="lazy" decoding="async" className={`${size} shrink-0 rounded-full object-cover object-top ring-1 ring-[#c99a45]/60`} />
  );
}

function DeckLine({ deck, className = '' }: { deck: CareerSeasonDeck; className?: string }) {
  return (
    <span className={`flex min-w-0 items-center gap-1.5 ${className}`}>
      <span className="flex shrink-0 gap-0.5">
        {deck.colors.map((c) => (
          <MtgManaIcon key={c} color={c} size="sm" />
        ))}
      </span>
      <span className="truncate">{deck.name}</span>
    </span>
  );
}

function Form({ form }: { form: boolean[] }) {
  return (
    <span className="flex gap-1" role="img" aria-label={form.length ? `Últimos resultados, do mais novo: ${form.map((w) => (w ? 'vitória' : 'derrota')).join(', ')}` : 'Ainda não jogou'}>
      {form.map((won, i) => (
        <span key={i} className={`h-2.5 w-2.5 rounded-full ${won ? 'bg-emerald-400' : 'bg-transparent ring-2 ring-inset ring-rose-400'}`} />
      ))}
    </span>
  );
}

const zoneOf = (row: CareerStanding, total: number, league: number): 'UP' | 'DOWN' | null =>
  row.place <= CAREER_PROMOTED && league < CAREER_LEAGUES.length - 1 ? 'UP' : row.place > total - CAREER_PROMOTED && league > 0 ? 'DOWN' : null;

function Zone({ zone }: { zone: ReturnType<typeof zoneOf> }) {
  if (zone === 'UP') return <ChevronUp className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Sobe de liga" />;
  if (zone === 'DOWN') return <ChevronDown className="h-4 w-4 shrink-0 text-rose-400" aria-label="Cai de liga" />;
  return <span className="w-4 shrink-0" />;
}

/** The duel of the season waiting for the player, or when the next one opens. */
export function RoundPoster({ save, onStart, onOpenTable }: { save: CareerSave; onStart: (eventId: string) => void; onOpenTable: () => void }) {
  const { waiting, next, day, daysLeft, index, place, wins, losses } = getCareerSeasonView(save);
  const [first, ...others] = waiting;
  const event = first && getCareerRoundEvent(save, getCareerRoundEventId(save, first.npcId));
  const opponent = event && getCareerEventOpponent(save, event);
  const terms = event && getCareerEventTerms(save, event);
  const rating = opponent && rateCareerOpponent(opponent, save.formatId);
  return (
    <article data-mana={rating ? getColorsMana(rating.shape.colors) : undefined} className={`art-tile flex min-h-[320px] flex-col justify-end p-5 sm:p-6 ${event ? 'is-live' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={first ? getCharacterPortraitUrl(first.npcId) : getScryfallArtCropByExactName('Arena of Glory')} alt="" decoding="async" className="art-tile-img" style={{ objectPosition: first ? '50% 0%' : '50% 55%' }} />
      <p className="text-sm font-semibold text-[#f2cf84] [text-shadow:0_1px_6px_#000]">
        Temporada {index}, dia {day} de {CAREER_SEASON_DAYS}
      </p>
      {first && opponent && terms && rating ? (
        <>
          <h3 className="mt-0.5 font-display text-2xl font-extrabold leading-tight text-[#fbeecb] [text-shadow:0_2px_12px_#000]">
            Rodada {first.round + 1}: {first.name}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] text-slate-100 [text-shadow:0_1px_6px_#000]">
            <DeckLine deck={first.deck} />
            <PowerBadge size="sm" value={rating.overall} />
            <FightBadge level={terms.difficulty} formatId={save.formatId} />
            <span>
              Vale 3 pontos e <Gold value={terms.rewardGold} />
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <GameButton variant="primary" size="lg" onClick={() => onStart(event.id)}>
              <Swords className="h-4 w-4" aria-hidden="true" /> Jogar a rodada
            </GameButton>
            <GameButton onClick={onOpenTable}>Ver a tabela</GameButton>
          </div>
        </>
      ) : (
        <>
          <h3 className="mt-0.5 font-display text-2xl font-extrabold leading-tight text-[#fbeecb] [text-shadow:0_2px_12px_#000]">
            {next ? `Próxima rodada: ${next.name}` : 'Você jogou todas as rodadas'}
          </h3>
          <p className="mt-1.5 text-[15px] text-slate-100 [text-shadow:0_1px_6px_#000]">
            {next ? `Abre em ${formatCareerDay(next.date)}. Passe o dia no calendário quando quiser.` : `${place}º lugar, com ${wins} vitórias e ${losses} derrotas. A temporada termina ${daysLeft === 0 ? 'hoje' : daysLeft === 1 ? 'amanhã' : `em ${daysLeft} dias`}.`}
          </p>
          <div className="mt-4">
            <GameButton onClick={onOpenTable}>Ver a tabela</GameButton>
          </div>
        </>
      )}
      {others.length > 0 && (
        <div className="mt-4 border-t border-white/15 pt-3">
          <p className="mb-2 text-sm text-slate-200">
            {others.length === 1 ? 'Mais 1 duelo aberto' : `Mais ${others.length} duelos abertos`}. O que ficar sem jogar até o último dia conta como derrota.
          </p>
          <ul className="flex flex-wrap gap-2">
            {others.map((d) => (
              <li key={d.npcId}>
                <button type="button" onClick={() => onStart(getCareerRoundEventId(save, d.npcId))} className="flex min-h-11 items-center gap-2 rounded-lg bg-black/65 py-1.5 pl-1.5 pr-3 text-sm text-white ring-1 ring-white/15 transition hover:bg-black hover:ring-[#f2cf84]">
                  <Face id={d.npcId} size="h-8 w-8" /> {d.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

/** The top of the table and who is around the player. */
export function SeasonLadder({ save, onOpenTable, onOpenRecaps }: { save: CareerSave; onOpenTable: () => void; onOpenRecaps: () => void }) {
  const { standings, place, index, daysLeft } = getCareerSeasonView(save);
  const league = getCareerLeague(save).index;
  const rows = standings.filter((s) => s.place <= 4 || Math.abs(s.place - place) <= 1);
  return (
    <section className={PANEL}>
      <SectionTitle aside={daysLeft === 0 ? 'Último dia' : daysLeft === 1 ? 'Falta 1 dia' : `Faltam ${daysLeft} dias`}>Tabela da Temporada {index}</SectionTitle>
      <ol className="space-y-0.5">
        {rows.map((row, i) => (
          <li key={row.id} className={i > 0 && rows[i - 1].place < row.place - 1 ? 'mt-2 border-t border-dashed border-white/15 pt-2' : ''}>
            <div className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 ${row.isPlayer ? 'bg-[#c99a45]/20 text-white' : 'text-slate-200'}`}>
              <span className="w-6 text-right font-display text-base font-bold tabular-nums text-slate-300">{row.place}</span>
              <Zone zone={zoneOf(row, standings.length, league)} />
              <Face id={row.id} size="h-8 w-8" />
              <span className={`min-w-0 flex-1 truncate text-sm ${row.isPlayer ? 'font-bold' : ''}`}>{row.name}</span>
              <span className="text-[13px] tabular-nums text-slate-300">
                {row.wins}V {row.losses}D
              </span>
              <span className="w-8 text-right font-display text-base font-bold tabular-nums">{row.points}</span>
            </div>
          </li>
        ))}
      </ol>
      <GameButton className="mt-3 w-full" onClick={onOpenTable}>
        Ver os 21 e os decks
      </GameButton>
      {(save.recaps?.length ?? 0) > 0 && (
        <button type="button" onClick={onOpenRecaps} className="mt-2 min-h-10 text-sm font-semibold text-[#f2cf84] underline-offset-4 hover:underline">
          Ver temporadas anteriores
        </button>
      )}
    </section>
  );
}

function Profile({ save, view, id, onBack }: { save: CareerSave; view: CareerSeasonView; id: string; onBack: () => void }) {
  const row = view.standings.find((s) => s.id === id)!;
  const games = view.results.filter((r) => r.winner === id || r.loser === id);
  const mine = view.duels.find((d) => d.npcId === id);
  const event = mine?.open && mine.won === undefined ? getCareerRoundEvent(save, getCareerRoundEventId(save, id)) : undefined;
  const opponent = event && getCareerEventOpponent(save, event);
  return (
    <div>
      <button type="button" onClick={onBack} className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#f2cf84]">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar à tabela
      </button>
      <div className="flex flex-wrap items-center gap-4">
        <Face id={id} size="h-20 w-20" />
        <div className="min-w-0">
          <h3 className="font-display text-2xl font-extrabold text-[#fbeecb]">{row.name}</h3>
          <p className="text-[15px] text-slate-200">
            {row.place}º lugar, {row.wins} {row.wins === 1 ? 'vitória' : 'vitórias'} e {row.losses} {row.losses === 1 ? 'derrota' : 'derrotas'}
          </p>
          {row.deck && <DeckLine deck={row.deck} className="mt-1 text-[15px] text-slate-200" />}
          {row.deck?.commander && <p className="mt-1 text-[15px] text-slate-200">Comandante: {CARDS_BY_ID.get(row.deck.commander)?.name}</p>}
        </div>
        {opponent && <PowerBadge value={rateCareerOpponent(opponent, save.formatId).overall} label="Força do deck" />}
      </div>
      {mine && (
        <p className="mt-4 text-[15px] text-slate-100">
          {mine.won === true ? 'Você já venceu este duelo.' : mine.won === false ? 'Você perdeu este duelo.' : mine.open ? 'O duelo contra você já está aberto.' : `Vocês se enfrentam em ${formatCareerDay(mine.date)}.`}
        </p>
      )}
      <h4 className="mb-2 mt-6 font-display text-base font-bold text-[#f6e4ba]">Resultados</h4>
      {games.length === 0 ? (
        <p className="text-sm text-slate-300">Ainda não jogou nesta temporada.</p>
      ) : (
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {games.map((g) => {
            const won = g.winner === id;
            const other = won ? g.loser : g.winner;
            return (
              <li key={g.round} className="flex items-center gap-2.5 border-b border-white/[0.07] py-2 text-sm">
                <span className={`w-16 font-display font-bold ${won ? 'text-emerald-300' : 'text-rose-300'}`}>{won ? 'Vitória' : 'Derrota'}</span>
                <Face id={other} size="h-7 w-7" />
                <span className="min-w-0 flex-1 truncate text-slate-100">{getCareerSeasonName(other)}</span>
                <span className="text-[13px] text-slate-400">rodada {g.round + 1}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function LatestRound({ view }: { view: CareerSeasonView }) {
  const round = view.results.find((r) => r.winner !== CAREER_PLAYER_ID && r.loser !== CAREER_PLAYER_ID)?.round;
  if (round === undefined) return null;
  const games = view.results.filter((r) => r.round === round);
  return (
    <section className="mt-7">
      <h3 className="mb-2 font-display text-base font-bold text-[#f6e4ba]">
        Rodada {round + 1}, {formatCareerDay(games[0].date)}
      </h3>
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {games.map((g) => (
          <li key={g.winner} className="flex items-center gap-2 border-b border-white/[0.07] py-2 text-sm">
            <Face id={g.winner} size="h-7 w-7" />
            <span className="min-w-0 flex-1 text-slate-200">
              <strong className="text-white">{getCareerSeasonName(g.winner)}</strong> venceu {getCareerSeasonName(g.loser)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The whole table, the last round and a page for each person. */
export function RankingDialog({ save, onClose }: { save: CareerSave; onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const view = getCareerSeasonView(save);
  const league = getCareerLeague(save).index;
  return (
    <CareerDialog title={`Temporada ${view.index}`} onClose={onClose} wide>
      {picked ? (
        <Profile save={save} view={view} id={picked} onBack={() => setPicked(null)} />
      ) : (
        <>
          <p className="mb-4 max-w-2xl text-sm leading-relaxed text-slate-200">
            Todos jogam contra todos uma vez, {CAREER_SEASON_DUELS} duelos cada, até {formatCareerDay(view.lastDate)}. Vitória vale 3 pontos. Os {CAREER_PROMOTED} primeiros sobem de liga e os {CAREER_PROMOTED} últimos caem. No empate, vale mais ter vencido quem está bem na tabela. Para receber os prêmios do fim, jogue pelo menos {CAREER_SEASON_MINIMUM}. Na próxima temporada todos trocam de deck.
          </p>
          <div aria-hidden="true" className="flex items-center gap-2.5 px-2 pb-1 text-xs text-slate-400">
            <span className="w-6 text-right">Pos.</span>
            <span className="w-4" />
            <span className="flex-1">Jogador e deck</span>
            <span className="hidden w-20 sm:block">Últimos</span>
            <span className="hidden w-28 text-right md:block">Prêmio</span>
            <span className="hidden w-7 text-right sm:block">V</span>
            <span className="hidden w-7 text-right sm:block">D</span>
            <span className="w-9 text-right">Pts</span>
          </div>
          <ol>
            {view.standings.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => setPicked(row.id)}
                  aria-label={`${row.place}º, ${row.name}, ${row.wins} vitórias, ${row.losses} derrotas, ${row.points} pontos. Ver ficha`}
                  className={`flex min-h-[52px] w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/10 ${row.isPlayer ? 'bg-[#c99a45]/20' : ''}`}
                >
                  <span className="w-6 text-right font-display text-base font-bold tabular-nums text-slate-300">{row.place}</span>
                  <Zone zone={zoneOf(row, view.standings.length, league)} />
                  <Face id={row.id} size="h-9 w-9" />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm text-white ${row.isPlayer ? 'font-bold' : ''}`}>{row.name}</span>
                    {row.deck && <DeckLine deck={row.deck} className="max-sm:hidden text-[13px] text-slate-300" />}
                    <span className="flex items-center gap-1.5 text-[13px] tabular-nums text-slate-300 sm:hidden">
                      {row.deck?.colors.map((c) => <MtgManaIcon key={c} color={c} size="sm" />)}
                      {row.wins}V {row.losses}D
                    </span>
                  </span>
                  <span className="hidden w-20 sm:block">
                    <Form form={row.form} />
                  </span>
                  <span className="hidden w-28 justify-end text-[13px] md:flex">
                    <RewardChips reward={getCareerSeasonPrize(row.place)} />
                  </span>
                  <span className="hidden w-7 text-right text-sm tabular-nums text-emerald-300 sm:block">{row.wins}</span>
                  <span className="hidden w-7 text-right text-sm tabular-nums text-rose-300 sm:block">{row.losses}</span>
                  <span className="w-9 text-right font-display text-base font-bold tabular-nums text-white">{row.points}</span>
                </button>
              </li>
            ))}
          </ol>
          <LatestRound view={view} />
        </>
      )}
    </CareerDialog>
  );
}
