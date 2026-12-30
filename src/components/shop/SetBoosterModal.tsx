'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Eye,
  PackageOpen,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SETS_INDEX, type SetIndexEntry } from '@/engine/fullCatalog';
import {
  getSetBoosterCostGold,
  openVirtualSetBooster,
  type BoosterSlotCard,
  type OpenedSetBooster,
} from '@/engine/boosterEngine';
import { recordBoosterPulls } from '@/engine/collectionAlbum';
import { CARDS_BY_ID } from '@/engine/catalog';
import { rollScan } from '@/engine/scanner';
import type { ScanInstance } from '@/engine/types';
import { playSfx } from '@/engine/sfx';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

interface SetBoosterModalProps {
  onClose: () => void;
}

const SLOT_STYLE: Record<string, string> = {
  MYTHIC: 'border-orange-400 booster-mythic-burst',
  RARE: 'border-[#f2cf84] shadow-[0_0_20px_rgba(242,207,132,0.55)]',
  FOIL: 'border-sky-300 shadow-[0_0_22px_rgba(94,194,230,0.65)]',
  UNCOMMON: 'border-sky-400/70',
  COMMON: 'border-white/20',
  LAND: 'border-emerald-400/55',
};

const SLOT_LABEL: Record<string, string> = {
  MYTHIC: 'Mítica',
  RARE: 'Rara',
  FOIL: 'Foil',
  UNCOMMON: 'Incomum',
  COMMON: 'Comum',
  LAND: 'Terreno',
};

const YEARS = Array.from(new Set(SETS_INDEX.map((s) => s.year))).sort(
  (a, b) => b - a
);

export function SetBoosterModal({ onClose }: SetBoosterModalProps) {
  const gold = useGameStore((s) => s.gold);
  const boosterTokens = useGameStore((s) => s.boosterTokens);
  const spendGold = useGameStore((s) => s.spendGold);
  const addGold = useGameStore((s) => s.addGold);
  const addBoosterTokens = useGameStore((s) => s.addBoosterTokens);
  const consumeBoosterToken = useGameStore((s) => s.consumeBoosterToken);
  const addScans = useGameStore((s) => s.addScans);

  const [selectedYear, setSelectedYear] = useState<number>(
    YEARS.includes(2019) ? 2019 : YEARS[0] ?? 2024
  );
  const [search, setSearch] = useState('');
  const [mainOnly, setMainOnly] = useState(true);
  const [selectedSet, setSelectedSet] = useState<SetIndexEntry>(
    () => SETS_INDEX.find((s) => s.code === 'war') ?? SETS_INDEX[0]
  );

  const [opening, setOpening] = useState(false);
  const [openedPack, setOpenedPack] = useState<OpenedSetBooster | null>(null);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [inspectCard, setInspectCard] = useState<BoosterSlotCard | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addedPlayableCount, setAddedPlayableCount] = useState(0);

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SETS_INDEX.filter((s) => {
      if (mainOnly && !s.isMainOrUb) return false;
      if (!q && s.year !== selectedYear) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).slice(0, 60);
  }, [mainOnly, search, selectedYear]);

  const packCost = getSetBoosterCostGold(selectedSet);

  const handleOpenPack = async (useToken = false) => {
    setErrorMsg(null);
    if (useToken) {
      if (!consumeBoosterToken()) {
        setErrorMsg('Você não possui Tickets de Booster.');
        return;
      }
    } else {
      if (gold < packCost) {
        setErrorMsg(`Gold insuficiente (${packCost}G necessários).`);
        return;
      }
      if (!spendGold(packCost)) return;
    }

    playSfx('SCAN_SWEEP');
    setOpening(true);
    setOpenedPack(null);
    setRevealed(new Set());
    setInspectCard(null);
    setAddedPlayableCount(0);

    try {
      const [pack] = await Promise.all([
        openVirtualSetBooster(selectedSet.code),
        new Promise((r) => window.setTimeout(r, 700)),
      ]);
      setOpenedPack(pack);

      await recordBoosterPulls(
        pack.set.code,
        pack.cards.map((c) => ({ cardId: c.id, foil: c.foil }))
      );

      const newScans: ScanInstance[] = [];
      for (const c of pack.cards) {
        if (c.localCardId) {
          const localCard = CARDS_BY_ID.get(c.localCardId);
          if (localCard) {
            const scan = rollScan(localCard, 'NEUTRAL');
            const finalScan = c.foil ? { ...scan, quality: 'PRISMATIC' as const } : scan;
            newScans.push(finalScan);
          }
        }
      }
      addScans(newScans);
      setAddedPlayableCount(newScans.length);
      playSfx('SCAN_SUCCESS');
    } catch {
      // Paid before opening: nothing came out, so it goes back.
      if (useToken) addBoosterTokens(1);
      else addGold(packCost);
      setErrorMsg('Falha ao abrir o booster. Nada foi cobrado. Tente de novo ou escolha outra edição.');
    } finally {
      setOpening(false);
    }
  };

  const revealCard = (index: number, card: BoosterSlotCard) => {
    if (revealed.has(index)) {
      setInspectCard(card);
      return;
    }
    setRevealed((prev) => {
      const next = new Set(prev);
      next.add(index);
      return next;
    });
    playSfx(card.slot === 'MYTHIC' || card.slot === 'RARE' ? 'QUEST_CLAIM' : 'CLICK');
  };

  const revealAll = () => {
    if (!openedPack) return;
    setRevealed(new Set(openedPack.cards.map((_, i) => i)));
    playSfx('QUEST_CLAIM');
  };

  // Organize pack into Spotlight (Rare/Mythic/Foil) and Core Slots (Uncommons/Commons/Land)
  const indexedCards = useMemo(() => {
    if (!openedPack) return { spotlight: [], rest: [] };
    const mapped = openedPack.cards.map((card, idx) => ({ card, idx }));
    const spotlight = mapped.filter(
      (x) =>
        x.card.slot === 'MYTHIC' ||
        x.card.slot === 'RARE' ||
        x.card.slot === 'FOIL'
    );
    const rest = mapped.filter(
      (x) =>
        x.card.slot !== 'MYTHIC' &&
        x.card.slot !== 'RARE' &&
        x.card.slot !== 'FOIL'
    );
    return { spotlight, rest };
  }, [openedPack]);

  const renderFlipCard = (card: BoosterSlotCard, idx: number, large = false) => {
    const isOpen = revealed.has(idx);
    const borderCls = SLOT_STYLE[card.slot] ?? SLOT_STYLE.COMMON;

    return (
      <div
        key={`${card.id}_${idx}`}
        style={{ animationDelay: `${Math.min(idx * 35, 420)}ms` }}
        className={`booster-card-deal booster-flip-scene ${
          large ? 'aspect-[5/7] w-full max-w-[185px] mx-auto' : 'aspect-[5/7] w-full'
        }`}
      >
        <button
          type="button"
          onClick={() => revealCard(idx, card)}
          className="block h-full w-full focus:outline-none cursor-pointer"
        >
          <div className={`booster-flip-inner ${isOpen ? 'is-open' : ''}`}>
            {/* Back Face (Sealed Pack Card Back) */}
            <div className="booster-flip-face flex flex-col items-center justify-center gap-1.5 border-2 border-[#c99a45]/75 bg-gradient-to-br from-[#332712] via-[#131722] to-well p-2 shadow-lg transition hover:border-[#f2cf84]">
              <Sparkles
                className={`${large ? 'h-7 w-7' : 'h-5 w-5'} text-[#f2cf84]/80`}
              />
              <span className="font-display text-[10px] font-extrabold uppercase tracking-wider text-[#f6dc9c]">
                {SLOT_LABEL[card.slot]}
              </span>
              <span className="font-mono text-[8.5px] text-slate-400">
                Virar
              </span>
            </div>

            {/* Front Face (Real Scryfall Card) */}
            <div
              className={`booster-flip-face booster-flip-front border-2 bg-well ${borderCls}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={card.imageUrl}
                alt={card.name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              {card.foil && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 prismatic-glow opacity-55 mix-blend-screen"
                />
              )}
              <span className="absolute left-1 top-1 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-[#f6dc9c]">
                {SLOT_LABEL[card.slot]}
                {card.foil ? ' ✦' : ''}
              </span>
              <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#f2cf84]">
                <Coins className="h-2.5 w-2.5" />
                {card.goldPrice}G
              </span>
            </div>
          </div>
        </button>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/86 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-surface-gold flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[10px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#c99a45]/35 bg-black/45 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <PackageOpen className="h-5 w-5 text-[#f2cf84]" />
            <div>
              <h2 className="font-display text-sm font-extrabold text-[#f6e4ba] sm:text-base">
                Boosters Oficiais — {SETS_INDEX.length} Coleções (1993–2026)
              </h2>
              <p className="text-[11px] text-slate-400">
                1 Rara/Mítica · 1 Foil · 3 Incomuns · 9 Comuns · 1 Terreno — salvo no Álbum Vivo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!openedPack && !opening && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar expansão (ex: war, lea, mh3, fin, ecl)..."
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-well py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#e8be6c] focus:outline-none"
                  />
                </div>
                <select
                  value={selectedYear}
                  onChange={(e) => {
                    setSearch('');
                    setSelectedYear(Number(e.target.value));
                  }}
                  className="rounded-[5px] border border-[#6f5322]/70 bg-well px-2.5 py-1.5 font-mono text-xs text-[#f2cf84]"
                >
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      Ano {y}
                    </option>
                  ))}
                </select>
                <GameButton
                  variant={mainOnly ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setMainOnly((v) => !v)}
                >
                  {mainOnly ? 'Principais & UB' : 'Mostrar Tudo'}
                </GameButton>
              </div>

              <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
                {filteredSets.map((s) => {
                  const active = s.code === selectedSet.code;
                  const cost = getSetBoosterCostGold(s);
                  return (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        setSelectedSet(s);
                      }}
                      className={`flex flex-col justify-between gap-1 rounded-[6px] border p-2.5 text-left transition ${
                        active
                          ? 'border-[#e8be6c] bg-[#2f2514] shadow-[0_0_12px_rgba(232,190,108,0.28)]'
                          : 'border-white/[0.08] bg-black/40 hover:border-[#6f5322]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {s.iconUri && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={s.iconUri}
                            alt=""
                            loading="lazy"
                            className="h-3.5 w-3.5 shrink-0 opacity-85 invert"
                          />
                        )}
                        <span className="truncate font-display text-xs font-bold text-[#f6e4ba]">
                          {s.name}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="uppercase text-slate-400">
                          {s.code} · {s.year}
                        </span>
                        <span className="font-bold text-[#f2cf84]">{cost}G</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="game-parchment-dark flex flex-wrap items-center justify-between gap-3 rounded-[8px] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-[7px] border border-[#f2cf84] bg-gradient-to-br from-[#3b2c12] to-[#131722] text-[#f2cf84] shadow-lg">
                    <PackageOpen className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-extrabold text-[#f6e4ba]">
                      {selectedSet.name} ({selectedSet.year})
                    </h3>
                    <p className="text-xs text-slate-300">
                      {selectedSet.cardCount} cartas · Saldo:{' '}
                      <strong className="text-[#f2cf84]">{gold}G</strong>
                      {boosterTokens > 0 && (
                        <span className="ml-2 font-bold text-emerald-300">
                          · {boosterTokens} Ticket(s) Grátis
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {boosterTokens > 0 && (
                    <GameButton
                      variant="arcane"
                      size="lg"
                      onClick={() => handleOpenPack(true)}
                    >
                      <PackageOpen className="h-4 w-4" />
                      Usar 1 Ticket Grátis
                    </GameButton>
                  )}
                  <GameButton
                    variant="primary"
                    size="lg"
                    disabled={gold < packCost}
                    onClick={() => handleOpenPack(false)}
                    className="arena-cta-shimmer"
                  >
                    <Sparkles className="h-4 w-4" />
                    Abrir por {packCost} Gold
                  </GameButton>
                </div>
              </div>

              {errorMsg && (
                <p className="text-center text-xs font-semibold text-rose-300">
                  {errorMsg}
                </p>
              )}
            </>
          )}

          {/* Shaking Foil Pack Rip Stage */}
          {opening && (
            <div className="flex flex-col items-center gap-4 py-14 text-center">
              <div className="booster-pack-shake flex h-44 w-32 flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-[#f2cf84] bg-gradient-to-br from-[#3b2c12] via-[#1b160d] to-well shadow-[0_0_40px_rgba(242,207,132,0.55)]">
                <PackageOpen className="h-10 w-10 text-[#f2cf84]" />
                <span className="px-2 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#f6e4ba]">
                  {selectedSet.code.toUpperCase()}
                </span>
              </div>
              <p className="font-display text-base font-bold text-[#f6e4ba]">
                Abrindo booster de {selectedSet.name}...
              </p>
            </div>
          )}

          {/* Organized Reveal Stage */}
          {openedPack && !opening && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#f6e4ba]">
                    {openedPack.set.name} ({openedPack.set.year})
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Clique para virar em 3D (ou clique na carta aberta para ampliar).
                    {addedPlayableCount > 0 && (
                      <span className="ml-2 inline-flex items-center gap-1 font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />+{addedPlayableCount}{' '}
                        adicionadas à sua coleção!
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <GameButton variant="arcane" size="sm" onClick={revealAll}>
                    <Eye className="h-3.5 w-3.5" />
                    Revelar Todas
                  </GameButton>
                  <GameButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setOpenedPack(null)}
                  >
                    Trocar Coleção
                  </GameButton>
                  <GameButton
                    variant="primary"
                    size="sm"
                    disabled={gold < packCost && boosterTokens <= 0}
                    onClick={() => handleOpenPack(boosterTokens > 0)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {boosterTokens > 0
                      ? 'Abrir Outro (Ticket)'
                      : `Abrir Outro (${packCost}G)`}
                  </GameButton>
                </div>
              </div>

              {/* Dedicated Spotlight Row: Rare / Mythic & Foil */}
              <div className="game-parchment-dark space-y-2.5 rounded-[8px] p-3.5">
                <p className="text-center font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#f2cf84]">
                  ★ Destaques do Booster (Rara / Mítica & Foil) ★
                </p>
                <div className="grid grid-cols-2 gap-4 sm:flex sm:justify-center sm:gap-6">
                  {indexedCards.spotlight.map(({ card, idx }) =>
                    renderFlipCard(card, idx, true)
                  )}
                </div>
              </div>

              {/* Core Pack Grid: Uncommons, Commons & Land */}
              <div className="space-y-2">
                <p className="font-display text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Incomuns, Comuns & Terreno ({indexedCards.rest.length})
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                  {indexedCards.rest.map(({ card, idx }) =>
                    renderFlipCard(card, idx, false)
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Enlarged Card Inspect Overlay */}
      {inspectCard && (
        <div
          onClick={() => setInspectCard(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="game-surface-gold flex max-w-sm flex-col items-center gap-3 rounded-[9px] p-4"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={inspectCard.imageUrl}
              alt={inspectCard.name}
              className="w-full max-w-[280px] rounded-[8px] shadow-2xl"
            />
            <div className="text-center">
              <p className="font-display text-sm font-extrabold text-[#f6e4ba]">
                {inspectCard.name}
              </p>
              <p className="font-mono text-[11px] text-[#f2cf84]">
                {SLOT_LABEL[inspectCard.slot]} · {inspectCard.goldPrice}G
              </p>
            </div>
            <GameButton
              variant="secondary"
              size="sm"
              onClick={() => setInspectCard(null)}
            >
              Fechar
            </GameButton>
          </div>
        </div>
      )}
    </div>
  );
}
