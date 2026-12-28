'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Info,
  Lock,
  PackageOpen,
  RefreshCw,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { SETS_INDEX } from '@/engine/fullCatalog';
import { MTG_FORMATS_BY_ID } from '@/engine/formats';
import {
  buyCareerMarketOffer,
  CAREER_BOOSTER_COST,
  CAREER_MARKET_REFRESH_COST,
  getCareerEditionAvailability,
  getCareerMarketOffers,
  getMaxCopiesForCard,
  refreshCareerMarket,
  type CareerMarketOffer,
  type CareerSave,
} from '@/engine/career';
import { playSfx } from '@/engine/sfx';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton, GamePanel } from '@/components/ui/GameControls';

interface CareerMarketProps {
  save: CareerSave;
  onSave: (next: CareerSave) => void;
  onOpenBooster: () => void;
  notify: (message: string) => void;
}

const RARITY_STYLE: Record<string, string> = {
  COMMON: 'border-slate-400/50 bg-slate-900/80 text-slate-200',
  UNCOMMON: 'border-sky-400/55 bg-sky-950/70 text-sky-200',
  RARE: 'border-[#c99a45]/70 bg-[#2b200c]/85 text-[#f2cf84]',
  MYTHIC: 'border-orange-400/70 bg-orange-950/80 text-orange-200',
  RELIC: 'border-fuchsia-400/65 bg-fuchsia-950/80 text-fuchsia-200',
};

const RARITY_LABEL: Record<string, string> = {
  COMMON: 'Comum',
  UNCOMMON: 'Incomum',
  RARE: 'Rara',
  MYTHIC: 'Mítica',
  RELIC: 'Relíquia',
};

export function CareerMarket({
  save,
  onSave,
  onOpenBooster,
  notify,
}: CareerMarketProps) {
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);
  const format = MTG_FORMATS_BY_ID.get(save.formatId);
  const maxCopies = format?.maxCopies ?? 4;
  const offers = useMemo(() => getCareerMarketOffers(save), [save]);
  const editionsInFormat = useMemo(
    () => getCareerEditionAvailability(save.formatId).size,
    [save.formatId]
  );

  const canBuyBooster = save.gold >= CAREER_BOOSTER_COST;

  const handleBuy = (offer: CareerMarketOffer) => {
    setBusyOfferId(offer.offerId);
    const res = buyCareerMarketOffer(save, offer.offerId);
    setBusyOfferId(null);
    if (!res.ok || !res.save) {
      playSfx('SCAN_ALERT');
      notify(res.error ?? 'Não foi possível comprar a carta.');
      return;
    }
    playSfx('QUEST_CLAIM');
    onSave(res.save);
    notify(`Compraste ${offer.name}!`);
  };

  const handleRefresh = () => {
    const res = refreshCareerMarket(save);
    if (!res.ok || !res.save) {
      playSfx('SCAN_ALERT');
      notify(res.error ?? 'Não foi possível renovar as ofertas.');
      return;
    }
    playSfx('SCAN_SWEEP');
    onSave(res.save);
    notify('Ofertas renovadas! Confira o novo balcão.');
  };

  const renderOffer = (offer: CareerMarketOffer) => {
    const card = CARDS_BY_ID.get(offer.cardId);
    const owned = save.collection[offer.cardId] ?? 0;
    const maxCopiesForCard = getMaxCopiesForCard(offer.cardId, save.formatId);
    const atMax = owned >= maxCopiesForCard;
    const affordable = save.gold >= offer.price;
    const canBuy = !atMax && affordable;

    return (
      <div
        key={offer.offerId}
        className="flex flex-col gap-2 rounded-[8px] border border-[#6f5322]/55 bg-gradient-to-b from-[#141a26] to-[#0a0d13] p-2.5 shadow-[0_8px_18px_rgba(0,0,0,0.45)]"
      >
        <div className="relative overflow-hidden rounded-[6px] border border-white/10 bg-black/40">
          {card ? (
            <RealMtgCard card={card} size="small" />
          ) : (
            <div className="flex aspect-[5/7] items-center justify-center p-2 text-center font-display text-xs font-bold text-slate-200">
              {offer.name}
            </div>
          )}
          <span
            className={`absolute left-1.5 top-1.5 rounded border px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase ${
              RARITY_STYLE[offer.rarity] ?? RARITY_STYLE.COMMON
            }`}
          >
            {RARITY_LABEL[offer.rarity] ?? offer.rarity}
          </span>
          <span className="absolute right-1.5 top-1.5 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-200">
            Você tem {owned}/{maxCopiesForCard}
          </span>
        </div>

        <div className="min-w-0">
          <p className="truncate font-display text-[12px] font-bold text-[#f6e4ba]">
            {offer.name}
          </p>
          <p className="font-mono text-[10px] text-slate-400">
            Custo no mercado
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-mono text-sm font-black text-[#f2cf84]">
            <Coins className="h-3.5 w-3.5" />
            {offer.price}G
          </span>
          <GameButton
            variant={canBuy ? 'primary' : 'secondary'}
            size="sm"
            disabled={!canBuy || busyOfferId === offer.offerId}
            onClick={() => handleBuy(offer)}
            title={
              atMax
                ? `Limite de ${maxCopiesForCard} cópia(s) atingido`
                : !affordable
                  ? `Você precisa de ${offer.price - save.gold}G a mais`
                  : `Comprar ${offer.name}`
            }
          >
            {atMax ? (
              <>
                <Check className="h-3 w-3" /> Máx.
              </>
            ) : !affordable ? (
              <>
                <Lock className="h-3 w-3" /> Sem Gold
              </>
            ) : (
              <>
                <ShoppingCart className="h-3 w-3" /> Comprar
              </>
            )}
          </GameButton>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-3">
      <GamePanel
        tone="gold"
        className="flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div className="flex items-center gap-3">
          <div className="game-chamfer-sm flex h-11 w-11 items-center justify-center border border-[#c99a45]/80 bg-gradient-to-b from-[#3d2d12] to-[#1a1409] text-[#f2cf84]">
            <ShoppingCart className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-extrabold tracking-wide text-[#f6e4ba]">
              Mercado de Carreira
            </h1>
            <p className="text-xs text-slate-300">
              Compre boosters e cartas com o Gold da carreira. Tudo respeita o
              formato{' '}
              <strong className="text-[#f2cf84]">
                {format?.label ?? save.formatId}
              </strong>
              .
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-[#c99a45]/50 bg-black/50 px-3 py-1.5 font-mono text-[11px] text-[#f2cf84]">
            <Coins className="h-4 w-4" />
            <strong className="text-lg">{save.gold}</strong> Gold
          </div>
          <GameButton
            variant="arcane"
            size="sm"
            onClick={() => {
              playSfx('QUEST_CLAIM');
              onSave({ ...save, gold: save.gold + 1000 });
              notify('+1000 Gold de teste adicionados à banca da carreira.');
            }}
            title="Adiciona 1000 Gold para testar boosters"
          >
            <Coins className="h-3.5 w-3.5" />
            +1000G (teste)
          </GameButton>
        </div>
      </GamePanel>

      {/* BOOSTER STORE + HOW IT WORKS */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <GamePanel
          tone="gold"
          className="flex flex-col justify-between gap-3 p-4 lg:col-span-7"
        >
          <div className="flex items-start gap-3">
            <div className="game-chamfer-sm flex h-12 w-12 shrink-0 items-center justify-center border border-[#c99a45]/80 bg-gradient-to-b from-[#3d2d12] to-[#1a1409] text-[#f2cf84]">
              <PackageOpen className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-extrabold text-[#f6e4ba]">
                Boosters Oficiais por Edição
              </h2>
              <p className="text-xs text-slate-300">
                Todas as {SETS_INDEX.length} edições (1993–2026) disponíveis:
                escolha a coleção, rasgue o pacote físico e receba 15 cartas na
                coleção da carreira (10 comuns, 3 incomuns, 1 rara/mítica e 1
                foil), com preferência por edições que você já coleciona.
                Duplicatas acima do limite ({maxCopies}x,
                ou 1x em singleton) viram Gold automaticamente.
              </p>
              <p className="font-mono text-[10.5px] text-slate-400">
                {editionsInFormat} edição(ões) com cartas no seu formato · pool
                filtrado por banlist, legalidade e quarentena de cartas com
                efeito não suportado.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-sm font-black text-[#f2cf84]">
              <Coins className="h-4 w-4" /> {CAREER_BOOSTER_COST}G
            </span>
            <GameButton
              variant={canBuyBooster ? 'primary' : 'secondary'}
              size="lg"
              disabled={!canBuyBooster}
              onClick={() => {
                playSfx('BOOSTER');
                onOpenBooster();
              }}
              title={
                canBuyBooster
                  ? 'Escolher edição e rasgar booster'
                  : `Faltam ${CAREER_BOOSTER_COST - save.gold}G`
              }
            >
              <PackageOpen className="h-4 w-4" />
              {canBuyBooster
                ? 'Escolher Edição & Abrir'
                : 'Gold insuficiente'}
            </GameButton>
          </div>
        </GamePanel>

        <GamePanel
          tone="obsidian"
          className="space-y-2 p-4 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-[#f2cf84]" />
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
              Como funciona
            </h2>
          </div>
          <ul className="space-y-1.5 text-[11px] leading-snug text-slate-300">
            <li className="flex gap-2">
              <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-[#f2cf84]" />
              O balcão oferece <strong>6 cartas</strong> legais no formato e
              renova a cada semana ou quando você paga a renovação.
            </li>
            <li className="flex gap-2">
              <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
              Cada carta mostra quantas cópias você já tem e o limite do
              formato antes de comprar.
            </li>
            <li className="flex gap-2">
              <Coins className="mt-0.5 h-3 w-3 shrink-0 text-[#f2cf84]" />
              Todo o Gold usado aqui é o da carreira — a carteira global não é
              afetada.
            </li>
          </ul>
        </GamePanel>
      </div>

      {/* MARKET OFFERS */}
      <GamePanel tone="obsidian" className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-[#f2cf84]" />
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
              Balcão de Cartas
            </h2>
            <span className="font-mono text-[10px] text-slate-400">
              Semana {save.weekKey} · rotação {save.marketRotation ?? 0}
            </span>
          </div>
          <GameButton
            variant="arcane"
            size="sm"
            disabled={save.gold < CAREER_MARKET_REFRESH_COST}
            onClick={handleRefresh}
            title={`Renovar as 6 ofertas por ${CAREER_MARKET_REFRESH_COST}G`}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Renovar ofertas ({CAREER_MARKET_REFRESH_COST}G)
          </GameButton>
        </div>

        {offers.length === 0 ? (
          <p className="rounded border border-dashed border-white/15 py-8 text-center text-xs text-slate-400">
            Nenhuma carta disponível no balcão para este formato.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {offers.map(renderOffer)}
          </div>
        )}

        <p className="font-mono text-[10px] text-slate-500">
          Cartas banidas do formato ou em quarentena nunca aparecem aqui nem nos
          boosters.
        </p>
      </GamePanel>
    </div>
  );
}
