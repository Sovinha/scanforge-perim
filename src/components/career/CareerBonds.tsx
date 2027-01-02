'use client';

import { useMemo } from 'react';
import { Award, Crown, Flame, Heart, MapPin, MessageCircle, Swords, Trophy, Users } from 'lucide-react';
import {
  CAREER_CAST,
  CAREER_HEART_REWARDS,
  CAREER_NEMESIS_ID,
  CAREER_PARTNER_HEARTS,
  CAREER_PLACES,
  canTalkToCareerCast,
  getCareerEventLock,
  getCareerHearts,
  getCareerNemesis,
  getCareerPartner,
  getCareerPeopleAt,
  getCareerSeasonView,
  setCareerPartner,
  type CareerPlaceId,
  type CareerSave,
} from '@/engine/career';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { PANEL, SectionTitle } from './careerUi';

interface CareerBondsProps {
  save: CareerSave;
  onSave: (next: CareerSave) => void;
  onChallengeNemesis?: (eventId: string) => void;
  onOpenCity?: () => void;
  notify: (msg: string) => void;
}

/** Signature Card ("Meu Legado"), Nemesis Rivalry tracker, and all 10 City Residents' Heart bonds in one place. */
export function CareerBonds({ save, onSave, onChallengeNemesis, onOpenCity, notify }: CareerBondsProps) {
  const nemesis = useMemo(() => getCareerNemesis(save), [save]);
  const season = useMemo(() => getCareerSeasonView(save), [save]);
  const partner = useMemo(() => getCareerPartner(save), [save]);
  const bossEvent = save.events.find((e) => e.type === 'RIVAL_BOSS');
  const bossLock = bossEvent ? getCareerEventLock(save, bossEvent) : 'Indisponível';

  // Where each resident is right now (Morning/Afternoon/Night)
  const locationById = useMemo(() => {
    const map = new Map<string, { id: CareerPlaceId; name: string }>();
    for (const p of CAREER_PLACES) {
      for (const person of getCareerPeopleAt(save, p.id)) {
        map.set(person.id, { id: p.id, name: p.name });
      }
    }
    return map;
  }, [save]);

  const kaelenRow = season.standings.find((r) => r.id === CAREER_NEMESIS_ID);
  const kaelenPlace = kaelenRow ? season.standings.indexOf(kaelenRow) + 1 : null;

  // Signature Card: the non-land card with the highest career victories!
  const signature = useMemo(() => {
    const entries = Object.entries(save.cardWins ?? {})
      .filter(([, w]) => w > 0)
      .sort((a, b) => b[1] - a[1]);
    for (const [cardId, wins] of entries) {
      const card = CARDS_BY_ID.get(cardId);
      if (card && card.type !== 'LAND') return { card, wins };
    }
    return null;
  }, [save.cardWins]);

  return (
    <div className="space-y-6">
      {/* Legacy Row: Signature Card + Nemesis Rivalry */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Signature Card & Trophy Shelf */}
        <section className={PANEL}>
          <SectionTitle aside={`${save.trophies.length} ${save.trophies.length === 1 ? 'troféu' : 'troféus'}`}>
            Meu Legado
          </SectionTitle>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {signature ? (
              <div className="relative mx-auto w-32 shrink-0 sm:mx-0">
                <div className="relative overflow-hidden rounded-[6%] ring-2 ring-[#f2cf84] shadow-[0_0_26px_rgba(242,207,132,0.45)]">
                  <RealMtgCard card={signature.card} size="normal" disableHoverZoom />
                  <span aria-hidden="true" className="duel-foil-sweep pointer-events-none absolute inset-0" />
                </div>
                <span className="mt-1.5 flex items-center justify-center gap-1 rounded-full bg-[#2a1d08] px-2 py-0.5 font-mono text-[11px] font-bold text-[#fbeecb] ring-1 ring-[#f2cf84]/50">
                  <Crown className="h-3 w-3 text-[#f2cf84]" /> {signature.wins} {signature.wins === 1 ? 'vitória' : 'vitórias'}
                </span>
              </div>
            ) : (
              <div className="flex h-40 w-28 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/30 p-3 text-center text-xs text-slate-400">
                <Award className="mb-1.5 h-6 w-6 text-[#f2cf84]/60" />
                Vença seu próximo duelo para coroar sua Carta Assinatura
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#f2cf84]">Carta Assinatura</p>
                <h3 className="font-display text-lg font-extrabold text-white">
                  {signature ? signature.card.name : 'Ainda em disputa'}
                </h3>
                <p className="text-xs leading-relaxed text-slate-300">
                  {signature
                    ? `A carta que mais venceu batalhas ao seu lado nesta carreira (${signature.wins} ${signature.wins === 1 ? 'vitória' : 'vitórias'}).`
                    : 'Cada vitória soma pontos para as cartas do seu deck ativo.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-950/60 px-2.5 py-1 font-display font-bold text-orange-200 ring-1 ring-orange-400/30">
                  <Flame className="h-3.5 w-3.5" /> Melhor sequência: {save.bestStreak}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-950/60 px-2.5 py-1 font-display font-bold text-sky-200 ring-1 ring-sky-400/30">
                  <Trophy className="h-3.5 w-3.5" /> {save.wins}V / {save.losses}D
                </span>
              </div>
              {save.trophies.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {save.trophies.slice(-6).reverse().map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1 rounded-md border border-[#f2cf84]/35 bg-[#241a08] px-2 py-0.5 text-[11px] font-semibold text-[#fbeecb]"
                    >
                      🏆 {t.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Living Nemesis Rivalry */}
        <section className={PANEL}>
          <SectionTitle aside={nemesis.stage}>Rivalidade: {nemesis.opponent.name}</SectionTitle>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getCharacterPortraitUrl(nemesis.opponent.id)}
              alt={nemesis.opponent.name}
              className="mx-auto h-24 w-24 shrink-0 rounded-full object-cover object-top ring-2 ring-rose-400/75 shadow-xl sm:mx-0"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="font-display text-sm font-bold text-rose-200">{nemesis.opponent.title}</p>
              <p className="text-sm italic leading-snug text-[#fbeecb]">“{nemesis.line}”</p>
              {kaelenPlace !== null && (
                <p className="text-xs text-slate-300">
                  Na tabela da Temporada: <strong className="text-white">Kaelen está em {kaelenPlace}º</strong> · você está em{' '}
                  <strong className="text-[#f2cf84]">{season.place}º</strong>
                  {kaelenPlace < season.place ? ` (${season.place - kaelenPlace} ${season.place - kaelenPlace === 1 ? 'posição' : 'posições'} à sua frente!)` : kaelenPlace > season.place ? ' (você está na frente!)' : ''}.
                </p>
              )}
              <div className="pt-1">
                {bossEvent && !bossLock && onChallengeNemesis ? (
                  <GameButton size="sm" variant="danger" onClick={() => onChallengeNemesis(bossEvent.id)}>
                    <Swords className="h-3.5 w-3.5" /> Desafiar Kaelen agora
                  </GameButton>
                ) : (
                  <span className="text-xs text-slate-400">{bossLock}</span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* All 10 City Residents & Bonds */}
      <section className={PANEL}>
        <SectionTitle
          aside={
            partner ? (
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Users className="h-4 w-4" /> Dupla 2v2: {partner.name}
              </span>
            ) : (
              `${CAREER_PARTNER_HEARTS}♥ desbloqueia Dupla 2v2`
            )
          }
        >
          Moradores de Perim ({CAREER_CAST.length})
        </SectionTitle>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {CAREER_CAST.map((person) => {
            const hearts = getCareerHearts(save, person.id);
            const where = locationById.get(person.id);
            const hasTalk = canTalkToCareerCast(save, person.id);
            const isPartner = save.partner === person.id;
            const canPartner = hearts >= CAREER_PARTNER_HEARTS;
            return (
              <li
                key={person.id}
                className={`flex flex-col justify-between gap-2 rounded-xl border p-3 ${
                  isPartner
                    ? 'border-emerald-400/60 bg-emerald-950/25'
                    : 'border-white/10 bg-black/35'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getCharacterPortraitUrl(person.id)}
                    alt={person.name}
                    loading="lazy"
                    className="h-11 w-11 shrink-0 rounded-full object-cover object-top ring-1 ring-[#f2cf84]/50"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-white">{person.name}</p>
                    <p className="flex items-center gap-0.5 text-rose-400" aria-label={`${hearts} de ${CAREER_HEART_REWARDS.length} corações`}>
                      {Array.from({ length: CAREER_HEART_REWARDS.length }, (_, i) => (
                        <Heart key={i} className={`h-3 w-3 ${i < hearts ? 'fill-rose-400 text-rose-400' : 'text-slate-600'}`} />
                      ))}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1 text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="h-3 w-3 shrink-0 text-[#f2cf84]" />
                    {where ? where.name : 'Circulando'}
                  </span>
                  {hasTalk && <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[#f2cf84]" aria-label="Tem conversa nova" />}
                </div>
                {canPartner ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      onSave(setCareerPartner(save, isPartner ? undefined : person.id));
                      notify(isPartner ? `${person.name} saiu da sua dupla.` : `${person.name} agora é sua dupla no 2v2!`);
                    }}
                    className={`min-h-8 w-full rounded-lg border px-2 font-display text-xs font-bold transition ${
                      isPartner
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:border-[#f2cf84]'
                    }`}
                  >
                    {isPartner ? '✓ Sua Dupla 2v2' : 'Chamar p/ 2v2'}
                  </button>
                ) : onOpenCity ? (
                  <button
                    type="button"
                    onClick={onOpenCity}
                    className="min-h-8 w-full rounded-lg border border-white/10 bg-white/[0.04] px-2 text-[11px] font-semibold text-slate-300 hover:border-white/25 hover:text-white"
                  >
                    Visitar na Cidade
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
