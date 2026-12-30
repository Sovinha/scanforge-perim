'use client';

import { useMemo, useState } from 'react';
import { Heart, Search, X } from 'lucide-react';
import { getCardPower } from '@/engine/deckRating';
import { CAREER_WISH_MAX, getCareerNewCardPool, getCareerCardPrice, getCareerWishes, getMaxCopiesForCard, toggleCareerWish, type CareerSave } from '@/engine/career';
import type { CardDef } from '@/engine/types';
import { CardArt } from '@/components/deckbuilder/deckUi';
import { GameButton } from '@/components/ui/GameControls';
import { CareerDialog } from './CareerDialog';
import { Gold, PANEL, RARITY_COLOR, RARITY_LABEL, SectionTitle } from './careerUi';

const RESULTS = 30;
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function WishSearch({ save, onSave, onClose }: { save: CareerSave; onSave: (next: CareerSave) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const pool = useMemo(
    () =>
      getCareerNewCardPool(save.formatId)
        .filter((c) => c.type !== 'LAND' && (save.collection[c.id] ?? 0) < getMaxCopiesForCard(c.id, save.formatId))
        .map((card) => ({ card, name: plain(card.name), power: getCardPower(card) }))
        .sort((a, b) => b.power - a.power || a.name.localeCompare(b.name)),
    [save.formatId, save.collection]
  );
  const wanted = plain(query.trim());
  const found = wanted ? pool.filter((r) => r.name.includes(wanted)) : pool;
  const wishes = save.wishlist ?? [];
  const full = wishes.length >= CAREER_WISH_MAX;
  return (
    <CareerDialog title="Escolher cartas desejadas" onClose={onClose}>
      <label className="relative block">
        <span className="sr-only">Buscar carta pelo nome</span>
        <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nome da carta"
          className="h-11 w-full rounded-lg bg-panel-2 pl-9 pr-3 text-base text-white outline-none ring-1 ring-white/10 placeholder:text-slate-400 focus:ring-[#f2cf84]"
        />
      </label>
      <p className="my-3 text-sm text-slate-300" aria-live="polite">
        {full ? 'Lista cheia. Tire uma carta para marcar outra.' : `${wishes.length} de ${CAREER_WISH_MAX} marcadas.`}
        {found.length > RESULTS && ` Mostrando as ${RESULTS} mais fortes de ${found.length}.`}
      </p>
      {found.length === 0 && <p className="py-6 text-center text-sm text-slate-300">Nenhuma carta com esse nome no seu formato.</p>}
      <ul className="space-y-1.5">
        {found.slice(0, RESULTS).map(({ card, power }) => {
          const on = wishes.includes(card.id);
          return (
            <li key={card.id} className="flex items-center gap-3 rounded-lg bg-white/[0.04] p-1.5 pr-2.5">
              <CardArt card={card} className="h-11 w-16 shrink-0 rounded" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{card.name}</p>
                <p className="text-[13px] text-slate-300">
                  <span style={{ color: RARITY_COLOR[card.tierCap] }}>{RARITY_LABEL[card.tierCap]}</span>, força {power}, <Gold value={getCareerCardPrice(card)} />
                </p>
              </div>
              <GameButton size="sm" variant={on ? 'primary' : 'secondary'} disabled={!on && full} aria-pressed={on} aria-label={`${on ? 'Tirar' : 'Marcar'} ${card.name}`} onClick={() => onSave(toggleCareerWish(save, card.id))}>
                <Heart className={`h-4 w-4 ${on ? 'fill-current' : ''}`} aria-hidden="true" /> {on ? 'Marcada' : 'Marcar'}
              </GameButton>
            </li>
          );
        })}
      </ul>
    </CareerDialog>
  );
}

export function CareerWishlist({ save, onSave, onInspect, onBuy }: { save: CareerSave; onSave: (next: CareerSave) => void; onInspect: (card: CardDef) => void; onBuy: (offerId: string, name: string) => void }) {
  const [searching, setSearching] = useState(false);
  const wishes = useMemo(() => getCareerWishes(save), [save]);
  return (
    <section className={`${PANEL} flex flex-col`}>
      <SectionTitle aside={`${wishes.length} de ${CAREER_WISH_MAX}`}>Cartas que você quer</SectionTitle>
      <ul className="space-y-2.5">
        {wishes.map(({ card, price, owned, full, offer }) => (
          <li key={card.id} className="flex items-center gap-3">
            <button type="button" onClick={() => onInspect(card)} aria-label={`Ler ${card.name}`} className="h-14 w-20 shrink-0 overflow-hidden rounded-lg">
              <CardArt card={card} className="h-full w-full" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-white">{card.name}</p>
              <p className="text-[13px] leading-snug text-slate-300">
                {full
                  ? 'Você já tem todas as cópias.'
                  : save.gold >= price
                    ? `Custa ${price} Gold. ${offer ? 'À venda agora.' : 'Seu Gold já dá: falta ela aparecer.'}`
                    : `Custa ${price} Gold. Faltam ${price - save.gold}.`}
                {!full && owned > 0 && ` Você tem ${owned}.`}
              </p>
            </div>
            {offer && !full && save.gold >= price && (
              <GameButton size="sm" variant="primary" onClick={() => onBuy(offer.offerId, offer.name)}>
                Comprar
              </GameButton>
            )}
            <button type="button" onClick={() => onSave(toggleCareerWish(save, card.id))} aria-label={`Tirar ${card.name} da lista`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <p className={`text-sm leading-snug text-slate-300 ${wishes.length > 0 ? 'mt-4' : ''}`}>
        {wishes.length > 0
          ? 'Elas têm mais chance de aparecer nas próximas ofertas e na próxima viagem do olheiro.'
          : `Marque até ${CAREER_WISH_MAX} cartas. Elas passam a ter mais chance de aparecer nas ofertas e na viagem do olheiro.`}
      </p>
      <div className="mt-auto pt-4">
        <GameButton variant={wishes.length === 0 ? 'primary' : 'secondary'} onClick={() => setSearching(true)}>
          <Heart className="h-4 w-4" aria-hidden="true" /> {wishes.length === 0 ? 'Escolher cartas' : 'Mudar a lista'}
        </GameButton>
      </div>
      {searching && <WishSearch save={save} onSave={onSave} onClose={() => setSearching(false)} />}
    </section>
  );
}
