'use client';

import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  buyCareerMarketOffer,
  CAREER_MARKET_REFRESH_COST,
  CAREER_SCOUT_COST,
  CAREER_SCOUT_DUELS,
  dismissCareerScout,
  getCareerMarketOffers,
  getCareerScoutPicks,
  getCareerScoutWait,
  getCareerSpareCopies,
  getMaxCopiesForCard,
  getRecycleGoldForCard,
  refreshCareerMarket,
  sellCareerCard,
  sendCareerScout,
  signCareerScoutPick,
  type CareerSave,
} from '@/engine/career';
import { getCardPower } from '@/engine/deckRating';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { CardDef } from '@/engine/types';
import { CardArt, CardInspector, cardTypeLine, ManaCost } from '@/components/deckbuilder/deckUi';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { Gold, RARITY_COLOR, RARITY_LABEL, SectionTitle } from './careerUi';

interface CareerMarketProps {
  save: CareerSave;
  onSave: (next: CareerSave) => void;
  notify: (message: string) => void;
}

type MarketResult = { ok: boolean; save?: CareerSave; error?: string };

const PAGE = 24;

/** A card with its strength and how it compares with what the deck runs today. */
function OfferCard({ card, onInspect, children }: { card: CardDef; onInspect: () => void; children: React.ReactNode }) {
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
      {children}
    </li>
  );
}

export function CareerMarket({ save, onSave, notify }: CareerMarketProps) {
  const [inspected, setInspected] = useState<CardDef | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const singles = useMemo(() => getCareerMarketOffers(save), [save]);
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

  return (
    <div className="space-y-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#fbeecb]">Mercado de cartas</h1>
          <p className="mt-1 text-[15px] text-slate-300">Reforce o deck com a carta certa e venda o que sobra no banco.</p>
        </div>
        <Gold value={save.gold} className="text-3xl" />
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
              <OfferCard key={card.id} card={card} onInspect={() => setInspected(card)}>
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
            const owned = save.collection[offer.cardId] ?? 0;
            const full = owned >= getMaxCopiesForCard(offer.cardId, save.formatId);
            const poor = save.gold < offer.price;
            return (
              <OfferCard key={offer.offerId} card={card} onInspect={() => setInspected(card)}>
                <GameButton
                  variant={full || poor ? 'secondary' : 'primary'}
                  disabled={full || poor}
                  onClick={() => apply(buyCareerMarketOffer(save, offer.offerId), `${offer.name} entrou na sua coleção.`)}
                >
                  {full ? 'Já tem todas' : `${offer.price} Gold`}
                </GameButton>
              </OfferCard>
            );
          })}
        </ul>
      </section>

      <section>
        <SectionTitle aside="O que está no deck não aparece aqui">Vender cartas do banco</SectionTitle>
        {spares.length === 0 ? (
          <p className="rounded-xl bg-[#10141d] px-6 py-10 text-center text-[15px] text-slate-300">Nada sobrando. Toda a sua coleção está no deck.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
            {spares.slice(0, limit).map(({ card, spare, price }) => (
              <li key={card.id} className="flex items-center gap-3 rounded-xl bg-[#10141d] p-2 pr-3 ring-1 ring-white/[0.07]">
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
                <div className="flex shrink-0 flex-col items-stretch gap-1 sm:flex-row">
                  <GameButton size="sm" onClick={() => sell(card, 1)}>Vender por {price}</GameButton>
                  {spare > 1 && <GameButton size="sm" variant="ghost" onClick={() => sell(card, spare)}>Todas por {price * spare}</GameButton>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {spares.length > limit && (
          <div className="mt-4 text-center">
            <GameButton variant="ghost" onClick={() => setLimit(limit + PAGE)}>Mostrar mais</GameButton>
          </div>
        )}
      </section>

      {inspected && <CardInspector card={inspected} owned={save.collection[inspected.id] ?? 0} onClose={() => setInspected(null)} />}
    </div>
  );
}
