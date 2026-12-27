'use client';

import { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Eye,
  Layers,
  Minus,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { isBasicLandId } from '@/engine/collection';
import {
  MTG_FORMATS_BY_ID,
  validateDeckForFormat,
} from '@/engine/formats';
import type { CareerDeckState, CareerSave } from '@/engine/career';
import { playSfx } from '@/engine/sfx';
import type { CardDef, ManaColor } from '@/engine/types';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { ArenaCardPreviewModal } from '@/components/deckbuilder/ArenaDeckModals';
import { GameButton, GamePanel } from '@/components/ui/GameControls';

interface CareerDeckbuilderProps {
  save: CareerSave;
  onUpdateDeck: (deck: CareerDeckState) => void;
}

const BASIC_LANDS = ['plains', 'island', 'swamp', 'mountain', 'forest'];
const MAX_BASIC_LAND_COPIES = 24;
const BASIC_LAND_LABEL: Record<string, string> = {
  plains: 'Planície',
  island: 'Ilha',
  swamp: 'Pântano',
  mountain: 'Montanha',
  forest: 'Floresta',
};

const COLOR_FILTERS: Array<{ id: ManaColor | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'W', label: 'Branco' },
  { id: 'U', label: 'Azul' },
  { id: 'B', label: 'Preto' },
  { id: 'R', label: 'Vermelho' },
  { id: 'G', label: 'Verde' },
  { id: 'C', label: 'Incolor' },
];

const TYPE_OPTIONS: Array<{ value: 'ALL' | CardDef['type']; label: string }> = [
  { value: 'ALL', label: 'Todos os tipos' },
  { value: 'CREATURE', label: 'Criatura' },
  { value: 'INSTANT', label: 'Instantânea' },
  { value: 'SORCERY', label: 'Feitiço' },
  { value: 'ARTIFACT', label: 'Artefato' },
  { value: 'ENCHANTMENT', label: 'Encantamento' },
  { value: 'LAND', label: 'Terreno' },
];

const CARD_TYPE_PT: Record<string, string> = {
  LAND: 'Terreno',
  CREATURE: 'Criatura',
  INSTANT: 'Instantânea',
  SORCERY: 'Feitiço',
  ARTIFACT: 'Artefato',
  ENCHANTMENT: 'Encantamento',
};

function getDeckStripStyle(card: CardDef): string {
  const colors = card.colors.filter((c) => c !== 'C');
  if (colors.length > 1) {
    return 'border-[#f2cf84]/70 bg-gradient-to-r from-[#5a4519]/90 via-[#3d2e11]/90 to-[#221909]/95 text-[#fff4d6]';
  }
  switch (colors[0]) {
    case 'G':
      return 'border-emerald-400/55 bg-gradient-to-r from-[#134e2a]/90 via-[#0e381f]/90 to-[#082012]/95 text-emerald-50';
    case 'U':
      return 'border-sky-400/55 bg-gradient-to-r from-[#103b66]/90 via-[#0c2a4a]/90 to-[#081a30]/95 text-sky-50';
    case 'R':
      return 'border-rose-400/55 bg-gradient-to-r from-[#681f1a]/90 via-[#4a1613]/90 to-[#290c0a]/95 text-rose-50';
    case 'B':
      return 'border-purple-400/50 bg-gradient-to-r from-[#2e1e3d]/90 via-[#20142b]/90 to-[#130b1a]/95 text-purple-50';
    case 'W':
      return 'border-[#f5e6c8]/65 bg-gradient-to-r from-[#5b503b]/90 via-[#3e3628]/90 to-[#231f17]/95 text-amber-50';
    default:
      return 'border-slate-300/45 bg-gradient-to-r from-[#3a424d]/90 via-[#262c35]/90 to-[#151920]/95 text-slate-100';
  }
}

export function CareerDeckbuilder({
  save,
  onUpdateDeck,
}: CareerDeckbuilderProps) {
  const [search, setSearch] = useState('');
  const [color, setColor] = useState<ManaColor | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | CardDef['type']>('ALL');
  const [sortMode, setSortMode] = useState<'CMC' | 'NAME'>('CMC');
  const [previewCard, setPreviewCard] = useState<CardDef | null>(null);
  const [isDragOverDeck, setIsDragOverDeck] = useState(false);
  const [showCurve, setShowCurve] = useState(true);

  const format = MTG_FORMATS_BY_ID.get(save.formatId);
  const maxCopies = format?.maxCopies ?? 4;
  const deckSizeTarget = format?.hasCommanderZone ? 99 : 60;

  const ownedCards = useMemo(() => {
    const ids = new Set<string>(BASIC_LANDS);
    for (const [cardId, qty] of Object.entries(save.collection)) {
      if (qty > 0) ids.add(cardId);
    }
    const cards = Array.from(ids)
      .map((id) => CARDS_BY_ID.get(id))
      .filter((card): card is CardDef => Boolean(card));
    return cards.sort((a, b) => {
      const landRank = (c: CardDef) => (c.type === 'LAND' ? 1 : 0);
      if (landRank(a) !== landRank(b)) return landRank(a) - landRank(b);
      if (sortMode === 'CMC') {
        if (a.cmc !== b.cmc) return a.cmc - b.cmc;
      }
      return a.name.localeCompare(b.name);
    });
  }, [save.collection, sortMode]);

  const inDeckQty = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of save.deck.entries) map.set(entry.cardId, entry.qty);
    return map;
  }, [save.deck.entries]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ownedCards.filter((card) => {
      if (q && !card.name.toLowerCase().includes(q) && !card.id.includes(q)) {
        return false;
      }
      if (color !== 'ALL' && !card.colors.includes(color)) return false;
      if (typeFilter !== 'ALL' && card.type !== typeFilter) return false;
      return true;
    });
  }, [ownedCards, search, color, typeFilter]);

  const deckEntries = useMemo(() => {
    return [...save.deck.entries]
      .filter((e) => e.qty > 0)
      .sort((a, b) => {
        const ca = CARDS_BY_ID.get(a.cardId);
        const cb = CARDS_BY_ID.get(b.cardId);
        if (!ca || !cb) return 0;
        const landRank = (c: CardDef) => (c.type === 'LAND' ? 1 : 0);
        if (landRank(ca) !== landRank(cb)) return landRank(ca) - landRank(cb);
        if (ca.cmc !== cb.cmc) return ca.cmc - cb.cmc;
        return ca.name.localeCompare(cb.name);
      });
  }, [save.deck.entries]);

  const deckStats = useMemo(() => {
    let lands = 0;
    let creatures = 0;
    let spells = 0;
    const curve = [0, 0, 0, 0, 0, 0, 0];
    for (const entry of save.deck.entries) {
      const card = CARDS_BY_ID.get(entry.cardId);
      if (!card) continue;
      if (card.type === 'LAND') lands += entry.qty;
      else if (card.type === 'CREATURE') creatures += entry.qty;
      else spells += entry.qty;
      if (card.type !== 'LAND') {
        curve[Math.min(6, card.cmc)] += entry.qty;
      }
    }
    const total = lands + creatures + spells;
    return { lands, creatures, spells, total, curve, maxCurve: Math.max(1, ...curve) };
  }, [save.deck.entries]);

  const legality = useMemo(
    () => validateDeckForFormat(save.deck.entries, save.formatId),
    [save.deck.entries, save.formatId]
  );

  const ownedQtyOf = (cardId: string): number =>
    isBasicLandId(cardId)
      ? MAX_BASIC_LAND_COPIES
      : (save.collection[cardId] ?? 0);

  const limitOf = (cardId: string): number =>
    isBasicLandId(cardId)
      ? MAX_BASIC_LAND_COPIES
      : Math.min(maxCopies, save.collection[cardId] ?? 0);

  const addCard = (cardId: string) => {
    const current = inDeckQty.get(cardId) ?? 0;
    if (current >= limitOf(cardId)) return;
    playSfx('CLICK');
    onUpdateDeck({
      ...save.deck,
      entries: save.deck.entries.some((e) => e.cardId === cardId)
        ? save.deck.entries.map((e) =>
            e.cardId === cardId ? { ...e, qty: e.qty + 1 } : e
          )
        : [...save.deck.entries, { cardId, qty: 1 }],
    });
  };

  const removeCard = (cardId: string) => {
    const current = inDeckQty.get(cardId) ?? 0;
    if (current <= 0) return;
    playSfx('CLICK');
    onUpdateDeck({
      ...save.deck,
      entries:
        current <= 1
          ? save.deck.entries.filter((e) => e.cardId !== cardId)
          : save.deck.entries.map((e) =>
              e.cardId === cardId ? { ...e, qty: e.qty - 1 } : e
            ),
    });
  };

  const handleDropOnDeck = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverDeck(false);
    const cardId = e.dataTransfer.getData('text/plain');
    if (!cardId) return;
    addCard(cardId);
  };

  return (
    <div className="space-y-3">
      <GamePanel
        tone="gold"
        className="flex flex-wrap items-center justify-between gap-2 p-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="game-chamfer-sm flex h-9 w-9 items-center justify-center border border-[#c99a45]/80 bg-gradient-to-b from-[#3d2d12] to-[#1a1409] text-[#f2cf84]">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold tracking-wide text-[#f6e4ba]">
              Editor de Deck — Carreira
            </h2>
            <p className="font-mono text-[10px] text-slate-300">
              {format?.label ?? save.formatId} · só cartas da sua coleção · alterações salvas automaticamente
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
          <span
            className={`rounded border px-2 py-0.5 font-bold ${
              deckStats.total === deckSizeTarget
                ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200'
                : 'border-amber-400/50 bg-amber-950/50 text-amber-200'
            }`}
          >
            {deckStats.total}/{deckSizeTarget} cartas
          </span>
          <span className="rounded border border-[#c99a45]/50 bg-[#2a2112]/80 px-2 py-0.5 text-[#f6dc9c]">
            Limite: {maxCopies} cópia(s)
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <Check className="h-3 w-3" /> salvo
          </span>
        </div>
      </GamePanel>

      <div className="grid grid-cols-1 gap-3 lg:h-[calc(100dvh-210px)] lg:min-h-[560px] lg:grid-cols-12">
        {/* LEFT: owned collection catalog */}
        <section className="game-surface flex min-h-0 flex-col overflow-hidden rounded-[8px] lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#c99a45]/25 bg-black/40 p-2.5">
            <div className="relative min-w-[170px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#b48a3e]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar carta na sua coleção..."
                className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#e8be6c] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1">
              {COLOR_FILTERS.map((cf) => (
                <button
                  key={cf.id}
                  type="button"
                  title={cf.label}
                  onClick={() => setColor(cf.id)}
                  className={`flex h-7 items-center justify-center rounded-full border transition ${
                    cf.id === 'ALL' ? 'px-2 text-[10px] font-bold uppercase' : 'w-7'
                  } ${
                    color === cf.id
                      ? 'border-[#f2cf84] bg-[#2e2412] text-[#f6dc9c]'
                      : 'border-white/15 bg-black/45 text-slate-400 opacity-75 hover:opacity-100'
                  }`}
                >
                  {cf.id === 'ALL' ? (
                    'Todas'
                  ) : (
                    <MtgManaIcon color={cf.id} size="sm" />
                  )}
                </button>
              ))}
            </div>

            <select
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as 'ALL' | CardDef['type'])
              }
              className="rounded-[5px] border border-[#6f5322]/60 bg-[#090c12] px-2 py-1.5 text-[11px] text-slate-200 focus:border-[#e8be6c] focus:outline-none"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as 'CMC' | 'NAME')}
              className="rounded-[5px] border border-[#6f5322]/60 bg-[#090c12] px-2 py-1.5 text-[11px] text-slate-200 focus:border-[#e8be6c] focus:outline-none"
            >
              <option value="CMC">Ordenar: CMC</option>
              <option value="NAME">Ordenar: Nome</option>
            </select>
          </div>

          <div className="flex items-center justify-between border-b border-white/[0.06] bg-black/25 px-3 py-1.5 font-mono text-[10px] text-slate-400">
            <span>
              {filteredCards.length} carta(s) disponíveis na coleção
            </span>
            <span className="hidden sm:inline">
              Clique para adicionar · direito para ampliar · arraste até o deck
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {filteredCards.length === 0 ? (
              <p className="rounded border border-dashed border-white/15 py-10 text-center text-xs text-slate-400">
                Nenhuma carta encontrada com esses filtros. Abra boosters no
                Mercado para ampliar sua coleção.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                {filteredCards.map((card) => {
                  const owned = ownedQtyOf(card.id);
                  const inDeck = inDeckQty.get(card.id) ?? 0;
                  const limit = limitOf(card.id);
                  const atLimit = inDeck >= limit;
                  return (
                    <div
                      key={card.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', card.id);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => {
                        if (!atLimit) addCard(card.id);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        playSfx('CLICK');
                        setPreviewCard(card);
                      }}
                      title={
                        atLimit
                          ? owned > 0
                            ? `Limite atingido (${limit} cópia(s))`
                            : 'Você não possui esta carta'
                          : `Clique para adicionar (+1) · direito para ampliar`
                      }
                      className={`group relative flex cursor-pointer flex-col gap-1 select-none ${
                        atLimit ? 'opacity-80' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between px-0.5 font-mono text-[9.5px] font-bold">
                        <span className="text-[#f2cf84]">
                          {isBasicLandId(card.id)
                            ? '∞'
                            : `${inDeck}/${limit}`}
                        </span>
                        <span className="text-slate-400">
                          {isBasicLandId(card.id)
                            ? 'Ilimitado'
                            : `tem ${owned}`}
                        </span>
                      </div>

                      <div
                        className={`relative w-full overflow-hidden rounded-[6px] border shadow-[0_8px_20px_rgba(0,0,0,0.65)] transition duration-150 ${
                          inDeck > 0
                            ? 'border-[#f2cf84]/80'
                            : 'border-transparent'
                        } ${atLimit ? 'grayscale-[35%]' : 'group-hover:-translate-y-1'}`}
                      >
                        <RealMtgCard card={card} size="small" />
                        {inDeck > 0 && (
                          <span className="absolute left-1 top-1 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[10px] font-black text-[#f6dc9c]">
                            ×{inDeck} no deck
                          </span>
                        )}
                        {atLimit && (
                          <span className="absolute right-1 top-1 rounded bg-black/85 px-1 py-0.5 font-mono text-[8px] font-bold uppercase text-amber-300">
                            limite
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label={`Ampliar ${card.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            playSfx('CLICK');
                            setPreviewCard(card);
                          }}
                          className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-black/80 text-slate-200 opacity-0 transition hover:border-[#f2cf84] hover:text-[#f2cf84] group-hover:opacity-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT: deck panel (drop zone) */}
        <aside
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            setIsDragOverDeck(true);
          }}
          onDragLeave={() => setIsDragOverDeck(false)}
          onDrop={handleDropOnDeck}
          className={`game-surface-gold relative flex min-h-0 flex-col overflow-hidden rounded-[8px] lg:col-span-4 ${
            isDragOverDeck
              ? 'ring-2 ring-dashed ring-[#f2cf84] shadow-[0_0_26px_rgba(242,207,132,0.45)]'
              : ''
          }`}
        >
          {isDragOverDeck && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#2e2310]/70 backdrop-blur-[2px]">
              <span className="rounded-[7px] border-2 border-dashed border-[#f2cf84] bg-black/85 px-4 py-2 font-display text-sm font-extrabold text-[#f6e4ba]">
                Solte para adicionar ao Deck
              </span>
            </div>
          )}

          <div className="space-y-2 border-b border-[#c99a45]/30 bg-gradient-to-b from-[#171d29] to-[#0d1119] p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-extrabold text-[#f6e4ba]">
                  Seu Deck
                </h3>
                <p className="font-mono text-[10.5px] text-slate-300">
                  {format?.shortLabel ?? save.formatId} · {deckStats.total}/
                  {deckSizeTarget} · {deckStats.creatures} criaturas ·{' '}
                  {deckStats.spells} mágicas · {deckStats.lands} terrenos
                </p>
              </div>
              <button
                type="button"
                title="Mostrar / Ocultar Curva de Mana"
                onClick={() => {
                  playSfx('CLICK');
                  setShowCurve((v) => !v);
                }}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition ${
                  showCurve
                    ? 'border-[#f2cf84] bg-[#2e2310] text-[#f2cf84]'
                    : 'border-white/15 bg-black/50 text-amber-300 hover:border-[#f2cf84]/70'
                }`}
              >
                <BarChart3 className="h-4 w-4" />
              </button>
            </div>

            {save.deck.commanderCardId && (
              <div className="rounded border border-[#c99a45]/45 bg-[#2a2112]/70 px-2 py-1 font-mono text-[10px] text-[#f6dc9c]">
                👑 Comandante:{' '}
                <strong>
                  {CARDS_BY_ID.get(save.deck.commanderCardId)?.name ??
                    save.deck.commanderCardId}
                </strong>
              </div>
            )}

            {legality.violations.length > 0 && (
              <div className="rounded border border-rose-500/45 bg-rose-950/50 px-2 py-1 text-[10px] text-rose-200">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <ShieldAlert className="h-3 w-3" />
                  {legality.violations.length} regra(s) do formato
                </span>
                <p className="mt-0.5 text-[9.5px] opacity-85">
                  {legality.violations[0].reasonPt}
                </p>
              </div>
            )}

            {showCurve && (
              <div className="rounded-md border border-white/10 bg-black/55 p-2">
                <div className="flex h-14 items-end gap-1.5">
                  {deckStats.curve.map((cnt, idx) => (
                    <div
                      key={idx}
                      className="flex flex-1 flex-col items-center gap-0.5"
                    >
                      <span className="font-mono text-[9px] text-slate-400">
                        {cnt > 0 ? cnt : ''}
                      </span>
                      <div
                        className="w-full rounded-t bg-gradient-to-t from-[#c2410c] via-[#ea580c] to-[#facc15] transition-all"
                        style={{
                          height: `${Math.max(
                            4,
                            Math.round(
                              (cnt / deckStats.maxCurve) * 34
                            )
                          )}px`,
                        }}
                      />
                      <span className="font-mono text-[9px] font-bold text-slate-300">
                        {idx === 6 ? '6+' : idx}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1">
              <span className="font-mono text-[9.5px] text-slate-400">
                Terrenos básicos:
              </span>
              {BASIC_LANDS.map((landId) => {
                const card = CARDS_BY_ID.get(landId);
                if (!card) return null;
                return (
                  <button
                    key={landId}
                    type="button"
                    onClick={() => addCard(landId)}
                    title={`Adicionar ${card.name}`}
                    className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-950/40 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-emerald-200 transition hover:bg-emerald-900/60"
                  >
                    <Plus className="h-2.5 w-2.5" />
                    {BASIC_LAND_LABEL[landId] ?? card.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {deckEntries.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">
                Clique em uma carta à esquerda (ou arraste-a) para montar seu
                deck.
              </p>
            ) : (
              <div className="space-y-1">
                {deckEntries.map((entry) => {
                  const card = CARDS_BY_ID.get(entry.cardId);
                  if (!card) return null;
                  return (
                    <div
                      key={entry.cardId}
                      className={`flex items-center justify-between gap-2 rounded-[6px] border px-2.5 py-1.5 ${getDeckStripStyle(
                        card
                      )}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-[11.5px] font-bold">
                          {card.name}
                        </p>
                        <p className="font-mono text-[9px] opacity-75">
                          {CARD_TYPE_PT[card.type] ?? card.type} · CMC{' '}
                          {card.cmc}
                          {card.power !== undefined &&
                          card.toughness !== undefined
                            ? ` · ${card.power}/${card.toughness}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Remover 1 ${card.name}`}
                          onClick={() => removeCard(entry.cardId)}
                          className="flex h-6 w-6 items-center justify-center rounded border border-white/20 bg-black/50 text-slate-200 transition hover:border-rose-400 hover:text-rose-300"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center font-mono text-[11px] font-black text-[#f6dc9c]">
                          ×{entry.qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Adicionar 1 ${card.name}`}
                          onClick={() => addCard(entry.cardId)}
                          className="flex h-6 w-6 items-center justify-center rounded border border-white/20 bg-black/50 text-slate-200 transition hover:border-emerald-400 hover:text-emerald-300"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-[#c99a45]/25 bg-black/40 p-2 text-center font-mono text-[9.5px] text-slate-400">
            <Sparkles className="mr-1 inline h-3 w-3 text-[#f2cf84]" />
            Modelo do editor de deck completo · cartas banidas e em quarentena
            não entram no deck
          </div>
        </aside>
      </div>

      {previewCard && (
        <ArenaCardPreviewModal
          card={previewCard}
          inDeckQty={inDeckQty.get(previewCard.id) ?? 0}
          ownedQty={ownedQtyOf(previewCard.id)}
          onAdd={() => addCard(previewCard.id)}
          onRemove={() => removeCard(previewCard.id)}
          onClose={() => setPreviewCard(null)}
        />
      )}
    </div>
  );
}
