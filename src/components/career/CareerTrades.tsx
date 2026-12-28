'use client';

import { useMemo, useState } from 'react';
import { ArrowLeftRight, Check } from 'lucide-react';
import { getCareerTradePayment, getCareerTrades, getMaxCopiesForCard, makeCareerTrade, type CareerSave, type CareerTrade } from '@/engine/career';
import { getCardPower } from '@/engine/deckRating';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { CardDef } from '@/engine/types';
import { CardArt, CardInspector } from '@/components/deckbuilder/deckUi';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { CareerDialog } from './CareerDialog';
import { RARITY_COLOR, RARITY_LABEL, SectionTitle } from './careerUi';

const RARITY_PLURAL: Record<string, [string, string]> = {
  COMMON: ['comum', 'comuns'],
  UNCOMMON: ['incomum', 'incomuns'],
  RARE: ['rara', 'raras'],
  MYTHIC: ['mítica', 'míticas'],
  RELIC: ['relíquia', 'relíquias'],
};
const asking = ({ count, tier }: CareerTrade) => `${count} ${RARITY_PLURAL[tier][count === 1 ? 0 : 1]}`;

interface CareerTradesProps {
  save: CareerSave;
  onSave: (next: CareerSave) => void;
  notify: (message: string) => void;
}

/** Card for cards: pick which spare copies go away, then confirm. */
export function CareerTrades({ save, onSave, notify }: CareerTradesProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [inspected, setInspected] = useState<CardDef | null>(null);
  const trades = useMemo(() => getCareerTrades(save), [save]);
  const open = trades.find((t) => t.id === openId);

  return (
    <section>
      <SectionTitle aside="A carta em destaque muda toda semana; as outras, todo dia">Trocas da feira</SectionTitle>
      <ul className="stagger grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {trades.map((trade) => {
          const payment = getCareerTradePayment(save, trade).reduce((n, row) => n + row.spare, 0);
          const full = (save.collection[trade.card.id] ?? 0) >= getMaxCopiesForCard(trade.card.id, save.formatId);
          return (
            <li key={trade.id} className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setInspected(trade.card)}
                aria-label={`Ler ${trade.card.name}`}
                className={`overflow-hidden rounded-[4.6%/3.4%] shadow-[0_8px_20px_rgba(0,0,0,0.65)] transition hover:-translate-y-1 ${trade.featured ? 'ring-2 ring-[#f2cf84]' : ''} ${trade.done ? 'opacity-45' : ''}`}
              >
                <RealMtgCard card={trade.card} size="normal" />
              </button>
              <p className="flex flex-wrap justify-between gap-x-3 text-[13px]">
                <span style={{ color: RARITY_COLOR[trade.card.tierCap] }}>
                  {trade.featured ? 'Destaque da semana' : RARITY_LABEL[trade.card.tierCap]}
                </span>
                <span className="text-slate-300">
                  Força <strong className="font-display text-white">{getCardPower(trade.card)}</strong>
                </span>
              </p>
              <p className="flex items-center gap-2 text-[13px] leading-snug text-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getCharacterPortraitUrl(trade.npc.id)} alt="" loading="lazy" decoding="async" className="h-9 w-9 shrink-0 rounded-full object-cover object-top ring-2 ring-[#c99a45]/60" />
                <span>
                  {trade.npc.name} pede <strong className="text-white">{asking(trade)}</strong>
                  {trade.discount && <span className="text-emerald-300">, preço de amigo</span>}
                </span>
              </p>
              <GameButton
                variant={trade.done || full || payment < trade.count ? 'secondary' : 'primary'}
                disabled={trade.done || full || payment < trade.count}
                onClick={() => {
                  playSfx('CLICK');
                  setOpenId(trade.id);
                }}
                className="mt-auto"
              >
                {trade.done ? 'Troca feita' : full ? 'Já tem todas' : payment < trade.count ? `Faltam ${trade.count - payment} no banco` : 'Trocar'}
              </GameButton>
            </li>
          );
        })}
      </ul>

      {open && !open.done && (
        <TradeDialog
          save={save}
          trade={open}
          onClose={() => setOpenId(null)}
          onConfirm={(paid) => {
            const result = makeCareerTrade(save, open.id, paid);
            if (!result.ok) {
              playSfx('SCAN_ALERT');
              notify(result.error);
              return;
            }
            playSfx('QUEST_CLAIM');
            onSave(result.save);
            setOpenId(null);
            notify(`${open.card.name} entrou na sua coleção.`);
          }}
        />
      )}
      {inspected && <CardInspector card={inspected} owned={save.collection[inspected.id] ?? 0} onClose={() => setInspected(null)} />}
    </section>
  );
}

function TradeDialog({ save, trade, onClose, onConfirm }: { save: CareerSave; trade: CareerTrade; onClose: () => void; onConfirm: (paid: string[]) => void }) {
  const rows = useMemo(() => getCareerTradePayment(save, trade), [save, trade]);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const total = Object.values(picked).reduce((a, b) => a + b, 0);
  const add = (id: string, step: number) => {
    playSfx('CLICK');
    setPicked((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + step }));
  };
  const suggest = () => {
    playSfx('CLICK');
    let left = trade.count;
    const next: Record<string, number> = {};
    for (const { card, spare } of rows) {
      if (left <= 0) break;
      next[card.id] = Math.min(spare, left);
      left -= next[card.id];
    }
    setPicked(next);
  };

  return (
    <CareerDialog title={`Trocar por ${trade.card.name}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] text-slate-200">
          Escolha {asking(trade)} do seu banco, ou de raridade maior. O que está no deck não aparece.
        </p>
        <GameButton size="sm" variant="ghost" onClick={suggest}>
          Escolher as mais fracas
        </GameButton>
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
        {rows.map(({ card, spare }) => {
          const qty = picked[card.id] ?? 0;
          return (
            <li key={card.id} className={`flex items-center gap-3 rounded-xl p-2 pr-3 ${qty > 0 ? 'bg-[#2a2112] ring-1 ring-[#f2cf84]/60' : 'bg-[#171c27]'}`}>
              <CardArt card={card} className="h-12 w-[68px] shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{card.name}</p>
                <p className="text-[13px] text-slate-400">
                  <span style={{ color: RARITY_COLOR[card.tierCap] }}>{RARITY_LABEL[card.tierCap]}</span>, {spare} no banco
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" disabled={qty === 0} onClick={() => add(card.id, -1)} aria-label={`Tirar ${card.name}`} className="h-10 w-10 rounded-lg bg-white/10 text-lg text-white disabled:opacity-30">
                  −
                </button>
                <span className="w-4 text-center font-display font-bold tabular-nums text-white">{qty}</span>
                <button type="button" disabled={qty >= spare || total >= trade.count} onClick={() => add(card.id, 1)} aria-label={`Pôr ${card.name}`} className="h-10 w-10 rounded-lg bg-white/10 text-lg text-white disabled:opacity-30">
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="sticky bottom-0 -mx-5 -mb-6 mt-5 flex items-center justify-between gap-4 bg-[#10141d] px-5 py-4 shadow-[0_-6px_10px_#10141d]">
        <span className="font-display font-bold tabular-nums text-white">
          {total} de {trade.count}
        </span>
        <GameButton
          variant="primary"
          size="lg"
          disabled={total !== trade.count}
          onClick={() => onConfirm(Object.entries(picked).flatMap(([id, qty]) => Array.from({ length: qty }, () => id)))}
        >
          {total === trade.count ? <Check className="h-4 w-4" /> : <ArrowLeftRight className="h-4 w-4" />} Fechar troca
        </GameButton>
      </div>
    </CareerDialog>
  );
}
