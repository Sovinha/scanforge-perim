'use client';

import { useMemo, useState } from 'react';
import { ArrowUp, Lock, LockOpen, RefreshCw } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  buyCareerMarketOffer,
  CAREER_MARKET_REFRESH_COST,
  CAREER_SCOUT_COST,
  CAREER_SCOUT_DUELS,
  dismissCareerScout,
  getCareerDailyDeal,
  getCareerDuplicateSale,
  getCareerMarketOffers,
  getCareerScoutPicks,
  getCareerScoutWait,
  getCareerSpareCopies,
  getCareerUpgradeFinder,
  getMaxCopiesForCard,
  getRecycleGoldForCard,
  refreshCareerMarket,
  sellCareerCard,
  sellCareerDuplicates,
  sendCareerScout,
  signCareerScoutPick,
  toggleCareerKeep,
  type CareerMarketOffer,
  type CareerSave,
} from '@/engine/career';
import { getCardPower, getDeckShape, type DeckSwap } from '@/engine/deckRating';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { CardDef } from '@/engine/types';
import { CardArt, CardInspector, cardTypeLine, ManaCost } from '@/components/deckbuilder/deckUi';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { CareerAuction } from './CareerAuction';
import { CareerDialog } from './CareerDialog';
import { CareerTrades } from './CareerTrades';
import { CareerWishlist } from './CareerWishlist';
import { Gold, PANEL, RARITY_COLOR, RARITY_LABEL, SectionTitle } from './careerUi';

interface CareerMarketProps {
  save: CareerSave;
  onSave: (next: CareerSave) => void;
  notify: (message: string) => void;
  onOpenBoosters: () => void;
}

type MarketResult = { ok: boolean; save?: CareerSave; error?: string };

const PAGE = 24;

/** What the card would do for the deck, in one line. */
function DeckFit({ card, swap, inColors, spare }: { card: CardDef; swap: DeckSwap | null; inColors: boolean; spare: boolean }) {
  const out = swap && CARDS_BY_ID.get(swap.outId);
  if (!out && spare) return <>Você já tem uma no banco</>;
  if (!out) return <>{inColors ? 'Não supera as cartas do seu deck' : 'Fora das cores do deck'}</>;
  return (
    <span className="text-emerald-300">
      <ArrowUp className="mr-0.5 inline h-3.5 w-3.5" aria-hidden="true" />
      No lugar de {out.name}, força {getCardPower(out)} para {getCardPower(card)}
    </span>
  );
}

/** A card with its strength and how it compares with what the deck runs today. */
function OfferCard({ card, fit, onInspect, children }: { card: CardDef; fit?: React.ReactNode; onInspect: () => void; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-2">
      <button type="button" onClick={onInspect} aria-label={`Ler ${card.name}`} className="overflow-hidden rounded-[4.6%/3.4%] shadow-[0_8px_20px_rgba(0,0,0,0.65)] transition hover:-translate-y-1">
        <RealMtgCard card={card} size="normal" />
      </button>
      <p className="flex justify-between text-[13px]">
        <span style={{ color: RARITY_COLOR[card.tierCap] }}>{RARITY_LABEL[card.tierCap]}</span>
        <span className="text-slate-300">
          Força <strong className="font-display text-white">{getCardPower(card)}</strong>
        </span>
      </p>
      {fit && <p className="flex-1 text-[13px] leading-snug text-slate-400">{fit}</p>}
      {children}
    </li>
  );
}

export function CareerMarket({ save, onSave, notify, onOpenBoosters }: CareerMarketProps) {
  const [inspected, setInspected] = useState<CardDef | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const singles = useMemo(() => getCareerMarketOffers(save), [save]);
  const deal = useMemo(() => getCareerDailyDeal(save), [save]);
  const upgrade = useMemo(() => getCareerUpgradeFinder(save), [save]);
  const deckColors = useMemo(() => new Set<string>(getDeckShape(save.deck.entries).colors), [save.deck.entries]);
  const duplicates = useMemo(() => getCareerDuplicateSale(save), [save]);
  const [clearing, setClearing] = useState(false);
  const picks = useMemo(() => getCareerScoutPicks(save), [save]);
  const wait = getCareerScoutWait(save);
  const spares = useMemo(
    () =>
      Object.keys(save.collection)
        .map((id) => ({ card: CARDS_BY_ID.get(id), spare: getCareerSpareCopies(save, id), price: getRecycleGoldForCard(id) }))
        .filter((r): r is { card: CardDef; spare: number; price: number } => Boolean(r.card) && r.spare > 0)
        .sort((a, b) => b.price - a.price || b.spare - a.spare || a.card.name.localeCompare(b.card.name)),
    [save]
  );

  const apply = (result: MarketResult, message: string) => {
    if (!result.ok || !result.save) {
      playSfx('SCAN_ALERT');
      notify(result.error ?? 'Não deu certo.');
      return;
    }
    playSfx('QUEST_CLAIM');
    onSave(result.save);
    notify(message);
  };
  const sell = (card: CardDef, qty: number) => {
    playSfx('QUEST_CLAIM');
    onSave(sellCareerCard(save, card.id, qty));
    notify(`${qty === 1 ? card.name : `${qty} cópias de ${card.name}`} por ${qty * getRecycleGoldForCard(card.id)} Gold.`);
  };

  const fitOf = (card: CardDef) => <DeckFit card={card} swap={upgrade(card)} spare={getCareerSpareCopies(save, card.id) > 0} inColors={card.colors.every((c) => c === 'C' || deckColors.has(c))} />;
  const buy = (offerId: string, name: string) => apply(buyCareerMarketOffer(save, offerId), `${name} entrou na sua coleção.`);
  const buyButton = (offer: CareerMarketOffer) => {
    const sold = offer.stock <= 0;
    const full = (save.collection[offer.cardId] ?? 0) >= getMaxCopiesForCard(offer.cardId, save.formatId);
    const poor = save.gold < offer.price;
    const closed = sold || full || poor;
    return (
      <GameButton variant={closed ? 'secondary' : 'primary'} disabled={closed} aria-label={closed ? undefined : `Comprar ${offer.name} por ${offer.price} Gold`} onClick={() => buy(offer.offerId, offer.name)}>
        {sold ? 'Vendida' : full ? 'Já tem todas' : poor ? `Faltam ${offer.price - save.gold} Gold` : `${offer.price} Gold`}
      </GameButton>
    );
  };
  const dealCard = deal && CARDS_BY_ID.get(deal.cardId);

  return (
    <div className="space-y-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#fbeecb]">Mercado de cartas</h1>
          <p className="mt-1 text-[15px] text-slate-300">Reforce o deck com a carta certa e venda o que sobra no banco.</p>
        </div>
        <Gold value={save.gold} className="text-3xl" />
      </div>

      <CareerAuction save={save} onSave={onSave} onInspect={setInspected} onOpenBoosters={onOpenBoosters} notify={notify} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {deal && dealCard && (
          <section className={PANEL}>
            <SectionTitle aside="Troca à meia-noite">Oferta do dia</SectionTitle>
            <div className="flex gap-4 sm:gap-5">
              <button type="button" onClick={() => setInspected(dealCard)} aria-label={`Ler ${dealCard.name}`} className="w-36 shrink-0 self-start overflow-hidden rounded-[4.6%/3.4%] shadow-[0_8px_20px_rgba(0,0,0,0.65)] transition hover:-translate-y-1 sm:w-44">
                <RealMtgCard card={dealCard} size="normal" />
              </button>
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <h3 className="break-words font-display text-xl font-extrabold leading-tight text-[#fbeecb]">{dealCard.name}</h3>
                <p className="text-sm text-slate-300">
                  <span style={{ color: RARITY_COLOR[dealCard.tierCap] }}>{RARITY_LABEL[dealCard.tierCap]}</span>, força {getCardPower(dealCard)}
                </p>
                <p className="text-sm leading-snug text-slate-300">{fitOf(dealCard)}</p>
                <p className="flex flex-wrap items-baseline gap-x-2.5">
                  <Gold value={deal.price} className="text-2xl" />
                  <s className="text-sm tabular-nums text-slate-400">
                    <span className="sr-only">Antes: </span>
                    {deal.fullPrice}
                  </s>
                </p>
                <div className="mt-auto [&>button]:w-full">
                  {buyButton(deal)}
                </div>
              </div>
            </div>
          </section>
        )}
        <CareerWishlist save={save} onSave={onSave} onInspect={setInspected} onBuy={buy} />
      </div>

      <section className="art-tile p-5 sm:p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getScryfallArtCropByExactName('Tireless Tracker')} alt="" decoding="async" className="art-tile-img" style={{ objectPosition: '50% 20%' }} />
        <div className="flex flex-wrap items-end justify-between gap-4 pt-16">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-extrabold text-[#fbeecb] [text-shadow:0_2px_12px_#000]">Olheiro</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-slate-200 [text-shadow:0_1px_6px_#000]">
              {wait === null
                ? `Viaja por ${CAREER_SCOUT_DUELS} duelos e volta com três cartas das cores do seu deck. Você fica com uma.`
                : wait > 0
                  ? wait === 1
                    ? 'Em viagem. Volta depois do próximo duelo.'
                    : `Em viagem. Volta depois de ${wait} duelos.`
                  : picks.length > 0
                    ? 'De volta com três cartas. Escolha uma.'
                    : 'Não achou nenhuma carta que falte na sua coleção.'}
            </p>
          </div>
          {wait === null && (
            <GameButton
              variant="primary"
              size="lg"
              disabled={save.gold < CAREER_SCOUT_COST}
              onClick={() => apply(sendCareerScout(save), 'O olheiro partiu.')}
            >
              {save.gold < CAREER_SCOUT_COST ? `Faltam ${CAREER_SCOUT_COST - save.gold} Gold` : `Enviar por ${CAREER_SCOUT_COST}`}
            </GameButton>
          )}
          {wait === 0 && picks.length === 0 && <GameButton onClick={() => onSave(dismissCareerScout(save))}>Encerrar viagem</GameButton>}
        </div>
        {picks.length > 0 && (
          <ul className="stagger mt-6 grid max-w-2xl grid-cols-3 gap-4">
            {picks.map((card) => (
              <OfferCard key={card.id} card={card} fit={fitOf(card)} onInspect={() => setInspected(card)}>
                <GameButton variant="primary" onClick={() => apply(signCareerScoutPick(save, card.id), `${card.name} entrou na sua coleção.`)}>
                  Ficar com esta
                </GameButton>
              </OfferCard>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionTitle
          aside={
            <GameButton
              size="sm"
              variant="ghost"
              disabled={save.gold < CAREER_MARKET_REFRESH_COST}
              onClick={() => apply(refreshCareerMarket(save), 'Ofertas novas no mercado e no balcão de boosters.')}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Trocar ofertas por {CAREER_MARKET_REFRESH_COST}
            </GameButton>
          }
        >
          À venda nesta semana
        </SectionTitle>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {singles.map((offer) => {
            const card = CARDS_BY_ID.get(offer.cardId);
            if (!card) return null;
            return (
              <OfferCard
                key={offer.offerId}
                card={card}
                fit={
                  <>
                    {fitOf(card)}
                    {offer.stock > 0 && <span className="mt-0.5 block text-slate-300">{offer.stock === 1 ? 'Última cópia' : `${offer.stock} cópias`}</span>}
                    {offer.takenBy && <span className="mt-0.5 block text-slate-300">{offer.takenBy.split(' ')[0]} levou uma</span>}
                  </>
                }
                onInspect={() => setInspected(card)}
              >
                {buyButton(offer)}
              </OfferCard>
            );
          })}
        </ul>
      </section>

      <section>
        <SectionTitle aside="O que está no deck não aparece aqui">Vender cartas do banco</SectionTitle>
        {spares.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-sm leading-snug text-slate-300">
              O cadeado protege uma carta: ela não entra em venda, troca nem presente.
            </p>
            {duplicates.cards > 0 && (
              <GameButton onClick={() => setClearing(true)}>
                Vender repetidas por {duplicates.gold}
              </GameButton>
            )}
          </div>
        )}
        {spares.length === 0 ? (
          <p className="rounded-xl bg-panel px-6 py-10 text-center text-[15px] text-slate-300">Nada sobrando. Toda a sua coleção está no deck.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 2xl:grid-cols-3">
            {spares.slice(0, limit).map(({ card, spare, price }) => {
              const kept = save.keep?.includes(card.id) ?? false;
              return (
              <li key={card.id} className="mtg-frame flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 p-2 sm:flex-nowrap sm:pr-3">
                <button type="button" onClick={() => setInspected(card)} aria-label={`Ler ${card.name}`} className="h-14 w-20 shrink-0 overflow-hidden rounded-lg">
                  <CardArt card={card} className="h-full w-full" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-semibold text-white">
                    <span className="truncate">{card.name}</span> <ManaCost card={card} className="text-[13px]" />
                  </p>
                  <p className="truncate text-[13px] text-slate-400">
                    <span style={{ color: RARITY_COLOR[card.tierCap] }}>{RARITY_LABEL[card.tierCap]}</span>, {cardTypeLine(card).toLowerCase()}, {spare} no banco
                  </p>
                </div>
                <button
                  type="button"
                  aria-pressed={kept}
                  aria-label={`Proteger ${card.name}`}
                  title={kept ? 'Protegida' : 'Proteger'}
                  onClick={() => {
                    playSfx('CLICK');
                    onSave(toggleCareerKeep(save, card.id));
                  }}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-white/10 ${kept ? 'text-[#f2cf84]' : 'text-slate-400 hover:text-white'}`}
                >
                  {kept ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
                </button>
                {kept ? (
                  <span className="hidden shrink-0 text-[13px] font-semibold text-[#f2cf84] sm:inline">Protegida</span>
                ) : (
                  <div className="flex w-full shrink-0 gap-2 [&>button]:flex-1 sm:w-auto sm:gap-1">
                    <GameButton size="sm" onClick={() => sell(card, 1)}>Vender por {price}</GameButton>
                    {spare > 1 && <GameButton size="sm" variant="ghost" onClick={() => sell(card, spare)}>Todas por {price * spare}</GameButton>}
                  </div>
                )}
              </li>
              );
            })}
          </ul>
        )}
        {spares.length > limit && (
          <div className="mt-4 text-center">
            <GameButton variant="ghost" onClick={() => setLimit(limit + PAGE)}>Mostrar mais</GameButton>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <CareerTrades save={save} onSave={onSave} notify={notify} />
      </section>

      {clearing && duplicates.cards > 0 && (
        <CareerDialog title="Vender repetidas" onClose={() => setClearing(false)}>
          <p className="text-[15px] leading-relaxed text-slate-200">
            {duplicates.cards === 1 ? 'Uma cópia comum ou incomum' : `${duplicates.cards} cópias comuns e incomuns`} que o deck não usa. Fica sempre uma cópia de cada, e raras, protegidas e desejadas não entram.
          </p>
          <ul className="my-4 max-h-64 space-y-1 overflow-y-auto pr-2 text-sm text-slate-200">
            {duplicates.rows.map(({ card, qty }) => (
              <li key={card.id} className="flex justify-between gap-3">
                <span className="truncate">{card.name}</span>
                <span className="tabular-nums text-slate-300">{qty}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <GameButton
              variant="primary"
              onClick={() => {
                playSfx('QUEST_CLAIM');
                onSave(sellCareerDuplicates(save));
                setClearing(false);
                notify(`Repetidas vendidas por ${duplicates.gold} Gold.`);
              }}
            >
              Vender por {duplicates.gold} Gold
            </GameButton>
            <GameButton variant="ghost" onClick={() => setClearing(false)}>Cancelar</GameButton>
          </div>
        </CareerDialog>
      )}
      {inspected && <CardInspector card={inspected} owned={save.collection[inspected.id] ?? 0} onClose={() => setInspected(null)} />}
    </div>
  );
}
