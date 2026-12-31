'use client';

import { useState } from 'react';
import { Check, Heart, Layers, Lock, Swords, Trophy } from 'lucide-react';
import {
  CAREER_TOUR_CUT,
  CAREER_TOUR_STAGES,
  describeCareerTourMythics,
  describeCareerTourPlace,
  getCareerDeckPower,
  getCareerEventOpponent,
  getCareerEventTerms,
  getCareerTour,
  getCareerTourEvent,
  getCareerTourExtraLife,
  getCareerTourPrize,
  getCareerTourView,
  isCareerTourStarted,
  rateCareerOpponent,
  type CareerSave,
  type CareerTourView,
} from '@/engine/career';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { GameButton } from '@/components/ui/GameControls';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { PageHero } from '@/components/ui/PageHero';
import { FightBadge, Gold, PANEL, SectionTitle } from './careerUi';

interface CareerTourProps {
  save: CareerSave;
  onStart: (eventId: string) => void;
  onResumeMatch: () => void;
  onQuit: () => void;
  onOpenDeck: () => void;
}

const boostersText = (n: number) => `${n} boosters`;

/** "Rodada 3 de 7", "Semifinal, jogo 2" */
function stepText({ phase, tour, rounds, games }: CareerTourView): string {
  if (phase === 'ROUND') return `Rodada ${tour.results.length + 1} de ${rounds}`;
  return `${phase === 'SEMI' ? 'Semifinal' : 'Final'}, jogo ${games.length + 1}`;
}

/** The tournament ladder: five championships in points, with the first four going on. */
export function CareerTour({ save, onStart, onResumeMatch, onQuit, onOpenDeck }: CareerTourProps) {
  const view = getCareerTourView(save);
  const { tour, stage } = view;
  const [shown, setShown] = useState<number | null>(null);
  const prizeStage = shown ?? tour.stage;
  return (
    <div className="space-y-6">
      <PageHero
        art={stage.art}
        title="Torneios"
        description={`Do bairro ao mundo, em cinco campeonatos. Todos jogam contra todos e cada vitória vale 3 pontos. Os ${CAREER_TOUR_CUT} primeiros passam para o próximo e ainda disputam o título.`}
      >
        <Ladder save={save} shown={prizeStage} onShow={setShown} />
      </PageHero>

      {tour.last && !isCareerTourStarted(tour) && <LastResult save={save} />}

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_420px] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          <NextDuel save={save} view={view} onStart={onStart} onResumeMatch={onResumeMatch} onOpenDeck={onOpenDeck} />
        </div>
        <div className="min-w-0 lg:row-span-2">
          <Table view={view} busy={save.pendingMatch?.type === 'TOUR'} onQuit={onQuit} />
        </div>
        <Prizes save={save} stage={prizeStage} />
      </div>
    </div>
  );
}

function Ladder({ save, shown, onShow }: { save: CareerSave; shown: number; onShow: (stage: number) => void }) {
  const tour = getCareerTour(save);
  return (
    <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Campeonatos">
      {CAREER_TOUR_STAGES.map(({ short }, i) => {
        const here = i === tour.stage;
        const done = i < tour.stage;
        const Icon = done ? Check : here ? Swords : Lock;
        const titles = tour.titles[i];
        return (
          <li key={short} aria-current={here ? 'step' : undefined}>
            <button
              type="button"
              aria-pressed={shown === i}
              onClick={() => onShow(i)}
              className={`flex h-full min-h-[60px] w-full flex-col justify-center rounded-lg px-2.5 py-2 text-left sm:px-3 transition ${
                here ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-black/65 text-slate-100 hover:bg-black/85'
              } ${shown === i ? 'ring-2 ring-white/80' : 'ring-1 ring-white/15'}`}
            >
              <span className="flex items-center gap-1.5 font-display text-[15px] font-bold">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {short}
              </span>
              <span className={`text-[13px] ${here ? 'text-[#3b2a0b]' : 'text-slate-300'}`}>
                {titles > 0 ? `${titles} ${titles === 1 ? 'título' : 'títulos'}` : here ? 'Você está aqui' : done ? 'Classificado' : 'Fechado'}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function LastResult({ save }: { save: CareerSave }) {
  const tour = getCareerTour(save);
  const last = tour.last!;
  const stage = CAREER_TOUR_STAGES[last.stage];
  const passed = last.place <= CAREER_TOUR_CUT && last.stage !== tour.stage;
  return (
    <p role="status" className={`rounded-lg px-4 py-3 text-[15px] leading-relaxed ring-1 ${last.place <= CAREER_TOUR_CUT ? 'bg-[#2a2112] text-[#f6e4ba] ring-[#f2cf84]/40' : 'bg-black/45 text-slate-200 ring-white/10'}`}>
      <strong className="text-white">{stage.name}: {describeCareerTourPlace(last.place).toLowerCase()}.</strong>{' '}
      {last.place > 1 && `O título foi de ${last.champion}. `}
      {last.place <= CAREER_TOUR_CUT && 'O prêmio está nas mensagens. '}
      {passed ? `Você chegou ao ${CAREER_TOUR_STAGES[tour.stage].name}.` : last.place <= CAREER_TOUR_CUT ? 'Falta o título para fechar o circuito.' : 'Os rivais voltam com outros decks na próxima tentativa.'}
    </p>
  );
}

function NextDuel({ save, view, onStart, onResumeMatch, onOpenDeck }: Omit<CareerTourProps, 'onQuit'> & { view: CareerTourView }) {
  const event = getCareerTourEvent(save);
  const terms = getCareerEventTerms(save, event);
  const rival = getCareerEventOpponent(save, event);
  const rating = rateCareerOpponent(rival, save.formatId);
  const poor = save.gold < terms.entryCost;
  const extraLife = getCareerTourExtraLife(save, event) ?? 0;
  const { phase, games, me, stage, alive } = view;
  const wins = games.filter(Boolean).length;
  return (
    <section className="art-tile flex min-h-[440px] flex-col justify-end p-5 sm:p-7">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getCharacterPortraitUrl(rival.id, rival.portrait)} alt="" decoding="async" className="art-tile-img" />
      <p className="font-display text-[15px] font-bold text-[#f2cf84]">
        {stage.name}. {stepText(view)}
      </p>
      <h2 className="font-display text-3xl font-extrabold text-white sm:text-4xl">{rival.name}</h2>
      <p className="text-[15px] text-slate-200">{rival.title}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] text-slate-200">
        <PowerBadge value={rating.overall} />
        <span className="flex items-center gap-1.5">
          {rating.shape.colors.map((c) => <MtgManaIcon key={c} color={c} size="md" />)}
        </span>
        <FightBadge level={terms.difficulty} formatId={save.formatId} />
        {extraLife > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <Heart className="h-4 w-4 text-rose-400" aria-hidden="true" /> {(save.formatId === 'COMMANDER' ? 40 : 20) + extraLife} de vida, {extraLife} a mais que você
          </span>
        )}
        <span>Vencer paga <Gold value={terms.rewardGold} /></span>
      </div>
      <p className="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-slate-100">
        {phase === 'ROUND'
          ? !isCareerTourStarted(view.tour)
            ? `A inscrição é paga uma vez e vale para as ${view.rounds} rodadas. Quem fica entre os ${CAREER_TOUR_CUT} primeiros passa.`
            : alive
              ? `Você está em ${me.place}º, com ${me.points} pontos.`
              : 'Já não dá para chegar aos quatro primeiros. As vitórias que faltam ainda pagam Gold.'
          : `Você terminou a tabela em ${me.place}º e já está ${view.tour.stage < CAREER_TOUR_STAGES.length - 1 ? 'classificado' : 'na disputa do título mundial'}. Melhor de três: ${wins} a ${games.length - wins}. Dá para ajustar o deck entre os jogos.`}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        {save.pendingMatch ? (
          <GameButton variant="primary" size="lg" onClick={onResumeMatch}>
            <Swords className="h-4 w-4" /> Continuar: {save.pendingMatch.label}
          </GameButton>
        ) : (
          <GameButton variant={poor ? 'secondary' : 'primary'} size="lg" disabled={poor} onClick={() => onStart(event.id)}>
            <Swords className="h-4 w-4" />
            {poor ? `Faltam ${terms.entryCost - save.gold} Gold` : terms.entryCost > 0 ? `Inscrever-se por ${terms.entryCost}` : 'Jogar'}
          </GameButton>
        )}
        <GameButton size="lg" onClick={onOpenDeck}>
          <Layers className="h-4 w-4" /> Ajustar deck ({getCareerDeckPower(save)})
        </GameButton>
      </div>
    </section>
  );
}

function Table({ view, busy, onQuit }: { view: CareerTourView; busy: boolean; onQuit: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const { standings, stage, tour, rounds, phase, rival } = view;
  const started = isCareerTourStarted(tour);
  return (
    <aside className={PANEL}>
      <SectionTitle aside={started ? `${tour.results.length} de ${rounds} rodadas` : `${rounds + 1} participantes`}>{stage.name}</SectionTitle>
      <table className="w-full text-[15px]">
        <thead>
          <tr className="text-left text-[13px] text-slate-300">
            <th scope="col" className="w-8 pb-1.5 text-right font-semibold">Nº</th>
            <th scope="col" className="pb-1.5 pl-3 font-semibold">Jogador</th>
            <th scope="col" className="w-9 pb-1.5 text-right font-semibold"><abbr title="Vitórias" className="no-underline">V</abbr></th>
            <th scope="col" className="w-9 pb-1.5 text-right font-semibold"><abbr title="Derrotas" className="no-underline">D</abbr></th>
            <th scope="col" className="w-14 pb-1.5 pr-2 text-right font-semibold"><abbr title="Pontos" className="no-underline">Pts</abbr></th>
          </tr>
        </thead>
        <tbody>
          {standings.map((s) => {
            const mine = s.seat === -1;
            const next = s.seat === rival.seat;
            const inside = started && s.place <= CAREER_TOUR_CUT;
            return (
              <tr key={s.id} className={`${mine ? 'bg-[#f2cf84]/15' : ''} ${s.place === CAREER_TOUR_CUT ? 'border-b-2 border-emerald-400/70' : ''}`}>
                <td className={`py-1.5 text-right font-display font-bold tabular-nums ${inside ? 'text-emerald-300' : 'text-slate-400'}`}>{s.place}</td>
                <td className="py-1.5 pl-3">
                  <span className="flex items-center gap-2.5">
                    {!mine && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={getCharacterPortraitUrl(s.id, s.portrait)} alt="" loading="lazy" decoding="async" className="h-9 w-9 shrink-0 rounded-md object-cover object-top" />
                    )}
                    <span className="min-w-0 leading-tight">
                      <span className={`block font-semibold ${mine ? 'text-[#f2cf84]' : 'text-white'}`}>{s.name}</span>
                      {s.deck && <span className="block text-[13px] text-slate-300">{next ? 'Próximo rival, ' : ''}{s.deck.style}</span>}
                    </span>
                  </span>
                </td>
                <td className="py-1.5 text-right tabular-nums text-slate-200">{s.wins}</td>
                <td className="py-1.5 text-right tabular-nums text-slate-200">{s.losses}</td>
                <td className="py-1.5 pr-2 text-right font-display font-bold tabular-nums text-white">{s.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-[13px] leading-relaxed text-slate-300">
        A linha verde marca quem passa. No empate, fica na frente quem venceu adversários com mais pontos.
        {phase !== 'ROUND' && ' O 1º enfrenta o 4º e o 2º enfrenta o 3º.'}
      </p>
      {started && phase === 'ROUND' && !busy && (
        confirm ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-200">
            <span className="w-full">Você perde a campanha e paga outra inscrição para recomeçar.</span>
            <GameButton size="sm" variant="danger" onClick={() => { setConfirm(false); onQuit(); }}>Abandonar</GameButton>
            <GameButton size="sm" variant="ghost" onClick={() => setConfirm(false)}>Continuar jogando</GameButton>
          </div>
        ) : (
          <GameButton size="sm" variant="ghost" className="mt-2" onClick={() => setConfirm(true)}>Abandonar campeonato</GameButton>
        )
      )}
    </aside>
  );
}

function Prizes({ save, stage }: { save: CareerSave; stage: number }) {
  const { name, fee, win, bonus, mythics } = CAREER_TOUR_STAGES[stage];
  return (
    <section className={PANEL}>
      <SectionTitle aside={`Inscrição ${getCareerEventTerms(save, { ...getCareerTourEvent(save), entryCost: fee }).entryCost}`}>Prêmios: {name}</SectionTitle>
      <ul className="divide-y divide-white/10">
        {[1, 2, 3].map((place) => {
          const prize = getCareerTourPrize(save, stage, place)!;
          return (
            <li key={place} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-[15px]">
              <span className="font-display font-bold text-white">{place === 3 ? 'Semifinalistas' : describeCareerTourPlace(place)}</span>
              <span className="flex flex-wrap items-center gap-x-4 text-slate-100">
                <Gold value={prize.gold} />
                <span>{boostersText(prize.boosters)}</span>
                {place === 1 && <span className="inline-flex items-center gap-1.5 text-[#f2cf84]"><Trophy className="h-4 w-4" aria-hidden="true" /> Troféu e {describeCareerTourMythics(mythics)}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[15px] leading-relaxed text-slate-200">
        Cada duelo vencido paga <Gold value={getCareerEventTerms(save, { ...getCareerTourEvent(save), rewardGold: win }).rewardGold} />. Quem passa ainda guarda +{bonus}% de Gold para uma vitória seguinte.
      </p>
    </section>
  );
}

/** Invitation to the tournaments shown at the arena and on the season page. */
export function TourPoster({ save, onOpen }: { save: CareerSave; onOpen: () => void }) {
  const view = getCareerTourView(save);
  const { stage, me, rival, tour } = view;
  const best = getCareerTourPrize(save, tour.stage, 1)!;
  return (
    <section data-mana="W" className="mtg-frame relative isolate overflow-hidden p-4 sm:p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName(stage.art)} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30" />
      <NamePlate aside={isCareerTourStarted(tour) ? stepText(view) : 'Inscrição aberta'}>{stage.name}</NamePlate>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getCharacterPortraitUrl(rival.id, rival.portrait)} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-full object-cover object-top ring-2 ring-[#c99a45]/70" />
          <div className="min-w-0">
            <p className="font-display text-lg font-bold text-white">
              {isCareerTourStarted(tour) ? `Você está em ${me.place}º. Próximo: ${rival.name}` : 'Do bairro ao Mundial, passam os 4 primeiros'}
            </p>
            <p className="text-[15px] text-slate-200">
              Campeão leva <strong className="text-[#f2cf84]">{best.gold} Gold e {boostersText(best.boosters)}</strong>
            </p>
          </div>
        </div>
        <GameButton variant="primary" size="lg" onClick={onOpen}>
          <Trophy className="h-4 w-4" /> Ver o campeonato
        </GameButton>
      </div>
    </section>
  );
}
