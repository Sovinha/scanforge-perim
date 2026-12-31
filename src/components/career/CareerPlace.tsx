'use client';

import { getColorsMana } from '@/components/ui/manaTheme';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gift, Heart, Lock, MessageCircle, PackageOpen, Swords, UserPlus, X } from 'lucide-react';
import {
  CAREER_HEART_REWARDS,
  CAREER_PARTNER_HEARTS,
  CAREER_PLACES,
  canGiftCareerCast,
  canTalkToCareerCast,
  getCareerBond,
  getCareerBossOpponent,
  describeCareerEditionPrize,
  getCareerCastOpponent,
  getCareerEventById,
  getCareerEventTerms,
  getCareerFriendlyEventId,
  getCareerGiftOptions,
  getCareerGiftPoints,
  getCareerHearts,
  getCareerPeopleAt,
  getCareerStoryBosses,
  giftCareerCast,
  rateCareerOpponent,
  setCareerPartner,
  talkToCareerCast,
  type CareerCastMember,
  type CareerPlaceId,
  type CareerSave,
  type CareerStoryBoss,
} from '@/engine/career';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { CardArt, PowerBadge } from '@/components/deckbuilder/deckUi';
import { GameButton } from '@/components/ui/GameControls';
import { BossPoster, EventPoster } from './CareerHub';
import { CareerDialog } from './CareerDialog';
import { RoundPoster } from './CareerRanking';
import { CupPoster, SeasonGoals } from './CareerSeason';
import { CareerTrades } from './CareerTrades';
import { TourPoster } from './CareerTour';
import { TowerPoster } from './TowerPoster';
import { OccasionPanel, WeekendPoster } from './CareerDatedEvents';
import { WeeklyBoard } from './WeeklyBoard';
import { FightBadge, Gold, ProgressBar, RARITY_COLOR, RARITY_LABEL, SectionTitle } from './careerUi';

export const PLACE_ART: Record<CareerPlaceId, string> = {
  PLAZA: 'Transguild Promenade',
  ARENA: 'Grand Coliseum',
  TAVERN: 'Prosperous Innkeeper',
  SHOP: 'Trading Post',
  MARKET: 'Night Market',
  LIBRARY: 'Study Hall',
};

export interface CareerPlaceActions {
  onSave: (next: CareerSave) => void;
  notify: (message: string) => void;
  onStartEvent: (eventId: string) => void;
  onOpenTable: () => void;
  onResumeMatch: () => void;
  onClaimWeekly: (index: number) => void;
  onClaimWeeklyBonus: () => void;
  onSwapWeekly: (index: number) => void;
  onClaimOccasion: (index: number) => void;
  onClaimOccasionPrize: () => void;
  onOpenTab: (tab: 'market' | 'cards' | 'circuit' | 'tower' | 'tour') => void;
}

interface CareerPlaceProps extends CareerPlaceActions {
  save: CareerSave;
  place: CareerPlaceId;
  storyDone: ReadonlyArray<string>;
  onLeave: () => void;
}

export function CareerPlace(props: CareerPlaceProps) {
  const { save, place, onLeave, onResumeMatch } = props;
  const def = CAREER_PLACES.find((p) => p.id === place)!;
  const people = getCareerPeopleAt(save, place);
  const [talking, setTalking] = useState<CareerCastMember | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: 'start' });
  }, []);

  return (
    <div ref={top} className="page-enter scroll-mt-20 space-y-7">
      <section className="city-scene">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getScryfallArtCropByExactName(PLACE_ART[place])} alt="" className="city-scene-art" />
        <button type="button" onClick={onLeave} className="absolute left-3 top-3 z-10 inline-flex h-11 items-center gap-2 rounded-lg bg-black/70 px-4 text-sm text-slate-100 transition hover:bg-black sm:left-5 sm:top-5">
          <ArrowLeft className="h-4 w-4" /> Mapa
        </button>
        <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5 p-4 pt-20 sm:p-6 sm:pt-28">
          <div className="max-w-sm">
            <h2 ref={title} tabIndex={-1} className="font-display text-3xl font-extrabold leading-tight text-[#fbeecb] outline-none [text-shadow:0_2px_14px_#000]">
              {def.name}
            </h2>
            <p className="mt-1 text-[15px] text-slate-100 [text-shadow:0_1px_8px_#000]">{def.description}</p>
          </div>
          <ul className="flex flex-wrap gap-3">
            {people.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('CLICK');
                    setTalking(person);
                  }}
                  className="city-figure"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={getCharacterPortraitUrl(person.id)} alt="" decoding="async" />
                  <span className="city-figure-name">
                    {person.name}
                    <Hearts value={getCareerHearts(save, person.id)} />
                  </span>
                  {canTalkToCareerCast(save, person.id) && <MessageCircle className="absolute right-2 top-2 h-5 w-5 fill-black/50 text-[#f2cf84]" aria-label="Tem assunto novo" />}
                </button>
              </li>
            ))}
            {people.length === 0 && <li className="text-sm text-slate-200 [text-shadow:0_1px_6px_#000]">Ninguém por aqui agora. Volte depois do próximo duelo.</li>}
          </ul>
        </div>
      </section>

      {save.pendingMatch ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#2a2112] p-5">
          <p className="text-[15px] text-slate-100">
            <strong className="font-display text-[#fbeecb]">{save.pendingMatch.opponent?.name ?? 'Seu adversário'}</strong> já está na mesa: {save.pendingMatch.label}.
          </p>
          <GameButton variant="primary" size="lg" onClick={onResumeMatch}>
            Continuar duelo
          </GameButton>
        </div>
      ) : (
        <PlaceTables {...props} />
      )}
      {place === 'PLAZA' && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <OccasionPanel save={save} onClaim={props.onClaimOccasion} onPrize={props.onClaimOccasionPrize} />
          <WeeklyBoard save={save} onClaim={props.onClaimWeekly} onBonus={props.onClaimWeeklyBonus} onSwap={props.onSwapWeekly} />
          <SeasonGoals save={save} />
        </div>
      )}
      {place === 'MARKET' && (
        <>
          <CareerTrades save={save} onSave={props.onSave} notify={props.notify} />
          <GameButton onClick={() => props.onOpenTab('cards')}>Comprar, vender e enviar o olheiro</GameButton>
        </>
      )}

      {talking && <Conversation {...props} person={talking} onClose={() => setTalking(null)} />}
    </div>
  );
}

function PlaceTables({ save, place, storyDone, onStartEvent, onOpenTable, onOpenTab }: CareerPlaceProps) {
  const find = (type: string) => save.events.find((e) => e.type === type);
  const posters = (types: string[]) =>
    types.flatMap((type) => {
      const event = find(type);
      return event ? [<EventPoster key={event.id} save={save} event={event} onStart={() => onStartEvent(event.id)} />] : [];
    });
  if (place === 'ARENA') {
    const rival = find('RIVAL_BOSS');
    return (
      <div className="stagger grid gap-3.5 lg:grid-cols-[1fr_1fr_300px]">
        <div className="lg:col-span-3">
          <RoundPoster save={save} onStart={onStartEvent} onOpenTable={onOpenTable} />
        </div>
        <CupPoster save={save} onStart={onStartEvent} />
        {rival && <BossPoster save={save} event={rival} onStart={() => onStartEvent(rival.id)} />}
        {posters(['DUEL_1V1'])}
        <div className="lg:col-span-3">
          <WeekendPoster save={save} onStart={onStartEvent} />
        </div>
        <div className="lg:col-span-3">
          <TourPoster save={save} onOpen={() => onOpenTab('tour')} />
        </div>
        <div className="lg:col-span-3">
          <TowerPoster save={save} onOpen={() => onOpenTab('tower')} />
        </div>
      </div>
    );
  }
  if (place === 'TAVERN') return <div className="stagger grid gap-3.5 sm:grid-cols-2">{posters(['DUEL_2V2', 'DUEL_FFA4'])}</div>;
  if (place === 'SHOP') {
    return (
      <div className="stagger grid gap-3.5 sm:grid-cols-2">
        {posters(['SHOP_TABLE'])}
        <article className="art-tile is-live flex min-h-[330px] flex-col justify-end p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getScryfallArtCropByExactName('Bazaar of Baghdad')} alt="" loading="lazy" decoding="async" className="art-tile-img" />
          <h3 className="mtg-plate font-display text-lg font-bold">Balcão de boosters</h3>
          <p className="mb-4 mt-2 text-[13px] leading-snug text-slate-300">Escolha a edição, abra os grátis e troque vitórias da história por pacotes.</p>
          <GameButton variant="arcane" onClick={() => onOpenTab('market')}>
            <PackageOpen className="h-4 w-4" /> Ver boosters
          </GameButton>
        </article>
      </div>
    );
  }
  if (place === 'LIBRARY') return <Bosses save={save} storyDone={storyDone} onStartEvent={onStartEvent} />;
  return null;
}

const BOSS_PAGE = 6;

function Bosses({ save, storyDone, onStartEvent }: { save: CareerSave; storyDone: ReadonlyArray<string>; onStartEvent: (id: string) => void }) {
  const [limit, setLimit] = useState(BOSS_PAGE);
  const bosses = getCareerStoryBosses(save, storyDone);
  return (
    <section>
      <SectionTitle aside={`${save.bossesBeaten?.length ?? 0} derrotados nesta carreira`}>Chefes da história</SectionTitle>
      <p className="mb-4 max-w-2xl text-[15px] leading-relaxed text-slate-300">
        Um chefe visita a cidade por semana. Para enfrentar os outros aqui, vença o capítulo deles no modo história.
      </p>
      <div className="stagger grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {bosses.slice(0, limit).map((boss) => (
          <StoryBossPoster key={boss.chapter.id} save={save} boss={boss} onStart={() => onStartEvent(boss.event.id)} />
        ))}
      </div>
      {bosses.length > limit && (
        <div className="mt-4 text-center">
          <GameButton variant="ghost" onClick={() => setLimit(limit + BOSS_PAGE)}>
            Mostrar mais
          </GameButton>
        </div>
      )}
    </section>
  );
}

function StoryBossPoster({ save, boss, onStart }: { save: CareerSave; boss: CareerStoryBoss; onStart: () => void }) {
  const foe = getCareerBossOpponent(save, boss);
  const terms = getCareerEventTerms(save, boss.event);
  const poor = save.gold < terms.entryCost;
  return (
    <article
      data-mana={getColorsMana(rateCareerOpponent(foe, save.formatId).shape.colors)}
      className="art-tile is-live flex min-h-[340px] flex-col justify-end p-3.5"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getCharacterPortraitUrl(foe.id, foe.portrait)} alt="" loading="lazy" decoding="async" className="art-tile-img" style={{ objectPosition: '50% 12%' }} />
      <div className="absolute inset-x-3 top-3 flex justify-between gap-2 text-sm">
        <span className={`rounded-md px-2.5 py-1 font-semibold ${boss.visiting ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-black/70 text-slate-200'}`}>
          {boss.beaten ? 'Já derrotado' : boss.visiting ? 'Visita da semana' : 'Da sua história'}
        </span>
        <span className="rounded-md bg-black/70 px-2.5 py-1 text-base">
          <Gold value={terms.rewardGold} />
        </span>
      </div>
      <h3 className="mtg-plate font-display text-lg font-bold">{foe.name}</h3>
      <p className="mt-2 text-[13px] text-slate-300">{boss.chapter.title}</p>
      <div className="my-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-200">
        <PowerBadge size="sm" value={rateCareerOpponent(foe, save.formatId).overall} />
        <FightBadge level={terms.difficulty} formatId={save.formatId} />
        <span>+{boss.extraLife} de vida</span>
        {!boss.beaten && <span className="text-sky-200">1 {describeCareerEditionPrize(boss.setCode, save.formatId)}</span>}
      </div>
      <GameButton variant={poor ? 'secondary' : 'danger'} disabled={poor} onClick={onStart}>
        {poor ? `Faltam ${terms.entryCost - save.gold} Gold` : `Desafiar por ${terms.entryCost}`}
      </GameButton>
    </article>
  );
}

function Hearts({ value }: { value: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`${value} de 5 corações`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Heart key={i} className={`h-3.5 w-3.5 ${i < value ? 'fill-rose-400 text-rose-400' : 'text-white/40'}`} aria-hidden="true" />
      ))}
    </span>
  );
}

/** Visual novel style talk: portrait, line, and what can be done with this person. */
function Conversation({ save, person, onSave, onStartEvent, onClose }: CareerPlaceProps & { person: CareerCastMember; onClose: () => void }) {
  const [line, setLine] = useState(person.hello);
  const [gifting, setGifting] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const hearts = getCareerHearts(save, person.id);
  const bond = getCareerBond(save, person.id);
  const partner = save.partner === person.id;
  const event = getCareerEventById(save, getCareerFriendlyEventId(person.id));
  const foe = getCareerCastOpponent(save, person.id);
  const fresh = canTalkToCareerCast(save, person.id);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !gifting && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gifting, onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 sm:p-6" onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={`Conversa com ${person.name}`} tabIndex={-1} onClick={(e) => e.stopPropagation()} className="talk-box modal-pop">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getCharacterPortraitUrl(person.id)} alt="" className="talk-portrait" />
        <button type="button" onClick={onClose} aria-label="Encerrar conversa" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-lg bg-black/60 text-slate-200 hover:bg-black">
          <X className="h-5 w-5" />
        </button>
        <div className="relative flex min-w-0 flex-1 flex-col gap-4 p-5 sm:p-6">
          <div className="pr-12">
            <h3 className="font-display text-2xl font-extrabold leading-tight text-[#fbeecb]">{person.name}</h3>
            <p className="text-sm text-slate-300">
              {person.role}, joga de {person.style.toLowerCase()}
            </p>
          </div>
          <p key={line} aria-live="polite" className="rise-in min-h-[4.5rem] text-lg leading-relaxed text-white">
            “{line}”
          </p>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-[13px] text-slate-300">
              <Hearts value={hearts} />
              <span>{hearts < 5 ? `Próximo coração: ${CAREER_HEART_REWARDS[hearts]}` : 'Amizade completa'}</span>
            </div>
            <ProgressBar value={hearts < 5 ? bond % 20 : 20} max={20} label="Amizade até o próximo coração" className="h-1.5" color="linear-gradient(90deg,#be3455,#fb7185)" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <GameButton
              variant={fresh ? 'primary' : 'secondary'}
              disabled={!fresh}
              onClick={() => {
                playSfx('CLICK');
                setLine(person.talks[hearts]);
                onSave(talkToCareerCast(save, person.id));
              }}
            >
              <MessageCircle className="h-4 w-4" /> {fresh ? 'Conversar' : 'Já conversaram'}
            </GameButton>
            <GameButton disabled={!event || Boolean(save.pendingMatch)} onClick={() => event && onStartEvent(event.id)}>
              <Swords className="h-4 w-4" /> Duelar{foe ? `, força ${rateCareerOpponent(foe, save.formatId).overall}` : ''}
            </GameButton>
            <GameButton disabled={!canGiftCareerCast(save, person.id)} onClick={() => setGifting(true)}>
              <Gift className="h-4 w-4" /> {canGiftCareerCast(save, person.id) ? 'Presentear' : 'Já ganhou hoje'}
            </GameButton>
            <GameButton
              variant={partner ? 'arcane' : 'secondary'}
              disabled={hearts < CAREER_PARTNER_HEARTS}
              onClick={() => {
                playSfx('QUEST_CLAIM');
                onSave(setCareerPartner(save, partner ? undefined : person.id));
                setLine(partner ? 'Tudo bem. Quando precisar, me chame de novo.' : 'Dupla fechada. Me encontre na taverna.');
              }}
            >
              {hearts < CAREER_PARTNER_HEARTS ? <Lock className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {partner ? 'Desfazer dupla' : hearts < CAREER_PARTNER_HEARTS ? `Dupla com ${CAREER_PARTNER_HEARTS} corações` : 'Chamar para dupla'}
            </GameButton>
          </div>
        </div>
      </div>
      {gifting && (
        <div onClick={(e) => e.stopPropagation()}>
          <GiftDialog
            save={save}
            person={person}
            onClose={() => setGifting(false)}
            onGive={(cardId) => {
              playSfx('QUEST_CLAIM');
              onSave(giftCareerCast(save, person.id, cardId));
              setLine(person.thanks);
              setGifting(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

const COLOR_NAME = { W: 'brancas', U: 'azuis', B: 'pretas', R: 'vermelhas', G: 'verdes' } as const;

function GiftDialog({ save, person, onGive, onClose }: { save: CareerSave; person: CareerCastMember; onGive: (cardId: string) => void; onClose: () => void }) {
  const cards = getCareerGiftOptions(save, person);
  return (
    <CareerDialog title={`Presente para ${person.name}`} onClose={onClose}>
      <p className="text-[15px] text-slate-200">Prefere cartas {COLOR_NAME[person.likes]}. Quanto mais rara, mais aproxima. A carta sai da sua coleção.</p>
      {cards.length === 0 ? (
        <p className="py-8 text-center text-[15px] text-slate-300">Nada sobrando no banco. Abra boosters e volte.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {cards.slice(0, 30).map((card) => (
            <li key={card.id} className="flex items-center gap-3 rounded-xl bg-panel-2 p-2 pr-3">
              <CardArt card={card} className="h-12 w-[68px] shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{card.name}</p>
                <p className="flex items-center gap-2 text-[13px]" style={{ color: RARITY_COLOR[card.tierCap] }}>
                  {RARITY_LABEL[card.tierCap]}
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <Heart className="h-3.5 w-3.5 fill-rose-400" aria-hidden="true" />+{getCareerGiftPoints(person, card)}
                  </span>
                </p>
              </div>
              <GameButton size="sm" className="min-h-10" onClick={() => onGive(card.id)}>
                Dar
              </GameButton>
            </li>
          ))}
        </ul>
      )}
    </CareerDialog>
  );
}
