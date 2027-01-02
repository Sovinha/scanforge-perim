'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Flame, Heart, Mail, Moon, Settings, Sun, Sunset, Users } from 'lucide-react';
import {
  CAREER_PLACES,
  canSignCareerSponsor,
  countCareerOccasionReady,
  countCareerWeeklyReady,
  getCareerOccasion,
  getCareerWeekendEvent,
  getCareerClock,
  getCareerCupEvent,
  getCareerEventLock,
  getCareerFestival,
  getCareerLeague,
  getCareerPartner,
  getCareerPeopleAt,
  getCareerSeasonView,
  getCareerTradePayment,
  getCareerTrades,
  getCareerVisitingBoss,
  getStoryBoosterClaims,
  isCareerEmailClaimable,
  type CareerAdviceAction,
  type CareerPlaceId,
  type CareerSave,
} from '@/engine/career';
import { getPlayerPortraitUrl } from '@/engine/playerAvatar';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { useGameStore } from '@/store/useGameStore';
import { AdviceBoard } from './AdviceBoard';
import { CareerPlace, PLACE_ART, type CareerPlaceActions } from './CareerPlace';
import { Gold, LeagueEmblem } from './careerUi';

interface CareerCityProps extends CareerPlaceActions {
  save: CareerSave;
  onAdvice?: (action: CareerAdviceAction) => void;
  onOpenInbox: () => void;
  onOpenSettings: () => void;
}

/** Where each place stands, in % of the map: wide screens, then phones held upright. */
const SPOTS: Record<CareerPlaceId, { wide: [number, number]; tall: [number, number] }> = {
  ARENA: { wide: [50, 22], tall: [50, 10] },
  LIBRARY: { wide: [17, 27], tall: [22, 33] },
  TAVERN: { wide: [83, 27], tall: [78, 33] },
  PLAZA: { wide: [50, 63], tall: [50, 57] },
  MARKET: { wide: [20, 74], tall: [22, 80] },
  SHOP: { wide: [80, 74], tall: [78, 80] },
};

const ROADS: ReadonlyArray<[CareerPlaceId, CareerPlaceId]> = [
  ['PLAZA', 'ARENA'],
  ['PLAZA', 'LIBRARY'],
  ['PLAZA', 'TAVERN'],
  ['PLAZA', 'MARKET'],
  ['PLAZA', 'SHOP'],
  ['ARENA', 'LIBRARY'],
  ['ARENA', 'TAVERN'],
];

const PERIOD_ICON = { MORNING: Sun, AFTERNOON: Sunset, NIGHT: Moon } as const;
const spotStyle = (id: CareerPlaceId): CSSProperties =>
  ({ '--x': `${SPOTS[id].wide[0]}%`, '--y': `${SPOTS[id].wide[1]}%`, '--tx': `${SPOTS[id].tall[0]}%`, '--ty': `${SPOTS[id].tall[1]}%` }) as CSSProperties;

function Roads({ layout }: { layout: 'wide' | 'tall' }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className={`city-roads city-roads-${layout}`}>
      {ROADS.map(([a, b]) => {
        const [x1, y1] = SPOTS[a][layout];
        const [x2, y2] = SPOTS[b][layout];
        // A light bend, always away from the centre of the map.
        const mx = (x1 + x2) / 2 + (y2 - y1) * 0.12;
        const my = (y1 + y2) / 2 + (x1 - x2) * 0.08;
        const d = `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
        return (
          <g key={`${a}-${b}`}>
            <path d={d} className="city-road" />
            <path d={d} className="city-road-line" />
          </g>
        );
      })}
    </svg>
  );
}

export function CareerCity({ save, onAdvice, onOpenInbox, onOpenSettings, ...actions }: CareerCityProps) {
  const avatarId = useGameStore((s) => s.playerAvatarId);
  const storyDone = useGameStore((s) => s.completedStoryChapterIds);
  const [standing, setStanding] = useState<CareerPlaceId>('PLAZA');
  const [inside, setInside] = useState<CareerPlaceId | null>(null);
  const [walking, setWalking] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const clock = getCareerClock(save);
  const festival = getCareerFestival(save.weekKey);
  const league = getCareerLeague(save);
  const season = getCareerSeasonView(save);
  const partner = getCareerPartner(save);
  const mail = (save.inbox ?? []).filter((m) => isCareerEmailClaimable(m) || !m.read).length;
  const PeriodIcon = PERIOD_ICON[clock.period];

  const news = useMemo<Partial<Record<CareerPlaceId, string>>>(() => {
    const cup = getCareerCupEvent(save);
    const boss = save.events.find((e) => e.type === 'RIVAL_BOSS');
    const rivalOpen = boss && !getCareerEventLock(save, boss);
    const boosters =
      (save.freeBoosterCredits ?? 0) +
      Object.values(save.editionBoosterCredits ?? {}).reduce((n, qty) => n + qty, 0) +
      getStoryBoosterClaims(save, storyDone).length;
    const weekly = countCareerWeeklyReady(save) + countCareerOccasionReady(save);
    const star = getCareerTrades(save)[0];
    const canPay = star && !star.done && getCareerTradePayment(save, star).reduce((n, r) => n + r.spare, 0) >= star.count;
    const visitor = getCareerVisitingBoss(save);
    return {
      ARENA: getCareerWeekendEvent(save) ? 'Torneio de sábado' : season.waiting.length > 0 ? `Rodada ${season.waiting[0].round + 1}: ${season.waiting[0].name.split(',')[0]}` : cup ? cup.label.replace('Copa de Perim: ', 'Copa: ') : rivalOpen ? 'Kaelen aceita duelo' : undefined,
      PLAZA: weekly > 0 ? `${weekly} ${weekly === 1 ? 'prêmio' : 'prêmios'} para coletar` : getCareerOccasion(save.occasion)?.name,
      SHOP: boosters > 0 ? `${boosters} ${boosters === 1 ? 'booster grátis' : 'boosters grátis'}` : undefined,
      MARKET: canPay ? 'Você pode trocar pelo destaque' : undefined,
      LIBRARY: visitor.beaten ? undefined : `${visitor.chapter.opponents[0].name.split(',')[0]} está aqui`,
    };
  }, [save, storyDone, season]);

  const visit = (place: CareerPlaceId) => {
    if (walking) return;
    playSfx('CLICK');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (place === standing || calm) {
      setStanding(place);
      setInside(place);
      return;
    }
    setStanding(place);
    setWalking(true);
    timer.current = window.setTimeout(() => {
      setWalking(false);
      setInside(place);
    }, 260);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center gap-3">
          <PeriodIcon className={`h-8 w-8 ${clock.period === 'NIGHT' ? 'text-sky-200' : 'text-[#f2cf84]'}`} aria-hidden="true" />
          <div>
            <h1 className="font-display text-xl font-extrabold leading-tight text-[#fbeecb]">Cidade de Perim</h1>
            <p className="text-sm text-slate-300">{clock.label}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-200">
          <LeagueEmblem league={league.index} size={36} />
          {season.place}º na Liga {league.name}
        </div>
        {partner && (
          <span className="inline-flex items-center gap-1.5 text-sm text-emerald-200">
            <Users className="h-4 w-4" aria-hidden="true" /> Dupla: {partner.name}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <span className="flex h-11 items-center gap-3 rounded-lg bg-panel px-4 text-lg ring-1 ring-white/10">
            <Gold value={save.gold} />
            {save.streak > 1 && (
              <span className="inline-flex items-center gap-1 font-display font-bold text-orange-300">
                <Flame className="h-[1em] w-[1em] fill-orange-400/60" aria-hidden="true" />
                {save.streak}
                <span className="sr-only">vitórias seguidas</span>
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={onOpenInbox}
            aria-label={mail > 0 ? `Mensagens, ${mail} pendentes` : 'Mensagens'}
            className={`relative flex h-11 w-11 items-center justify-center rounded-lg bg-panel text-slate-100 ring-1 ring-white/10 transition hover:text-[#f2cf84] ${mail > 0 ? 'claim-glow' : ''}`}
          >
            <Mail className="h-5 w-5" />
            {mail > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f2cf84] px-1 font-display text-xs font-extrabold text-[#140e04]">{mail}</span>
            )}
          </button>
          <button type="button" onClick={onOpenSettings} aria-label="Opções da carreira" className="flex h-11 w-11 items-center justify-center rounded-lg bg-panel text-slate-300 ring-1 ring-white/10 transition hover:text-[#f2cf84]">
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {inside ? (
        <CareerPlace key={inside} save={save} place={inside} storyDone={storyDone} onLeave={() => setInside(null)} {...actions} />
      ) : (
        <>
          <section aria-label="Mapa da cidade" className={`city-map city-${clock.period.toLowerCase()}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={getScryfallArtCropByExactName('Ravnica at War')} alt="" className="city-ground" />
            <Roads layout="wide" />
            <Roads layout="tall" />
            {CAREER_PLACES.map((place) => {
              const people = getCareerPeopleAt(save, place.id);
              return (
                <button key={place.id} type="button" onClick={() => visit(place.id)} className="city-spot group" style={spotStyle(place.id)}>
                  <span className={`city-medal ${news[place.id] ? 'has-news' : ''}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={getScryfallArtCropByExactName(PLACE_ART[place.id])} alt="" decoding="async" />
                  </span>
                  <span className="city-people" aria-hidden="true">
                    {people.map((p) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={p.id} src={getCharacterPortraitUrl(p.id)} alt="" decoding="async" />
                    ))}
                  </span>
                  <span className="city-name">{place.name}</span>
                  {news[place.id] && <span className="city-news">{news[place.id]}</span>}
                  {people.length > 0 && <span className="sr-only">Aqui agora: {people.map((p) => p.name).join(', ')}.</span>}
                </button>
              );
            })}
            <span aria-hidden="true" className={`city-player ${walking ? 'is-walking' : ''}`} style={spotStyle(standing)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={getPlayerPortraitUrl(avatarId)} alt="" />
            </span>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 text-sm">
            <p className="text-slate-200">
              <strong className="font-display text-[#f2cf84]">{festival.name}.</strong> {festival.description}
            </p>
            <p className="inline-flex items-center gap-1.5 text-slate-400">
              <Heart className="h-4 w-4 text-rose-300" aria-hidden="true" />
              Os moradores mudam de lugar a cada duelo do dia
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              manhã, tarde e noite
            </p>
          </div>

          {canSignCareerSponsor(save) && onAdvice && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f2cf84]/50 bg-[#2a2112]/90 px-4 py-3 text-sm">
              <p className="text-[#fbeecb]">
                <strong className="font-display">Patrocinador aberto até o dia 10!</strong> Escolha um contrato para ganhar Gold extra nesta temporada.
              </p>
              <button
                type="button"
                onClick={() => onAdvice({ kind: 'SPONSOR' })}
                className="rounded-lg bg-[#f2cf84] px-3.5 py-2 font-display text-xs font-extrabold uppercase text-[#140e04] hover:brightness-110"
              >
                Escolher patrocinador
              </button>
            </div>
          )}

          {onAdvice && <AdviceBoard save={save} onAct={onAdvice} />}
        </>
      )}
    </div>
  );
}
