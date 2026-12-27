'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  Coins,
  Download,
  ExternalLink,
  Heart,
  Layers,
  Library,
  Loader2,
  Plus,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  SETS_INDEX,
  getOfflineCachedSetCodes,
  getOfflineLocalCatalogCards,
  loadSetCards,
  type CatalogCardView,
} from '@/engine/fullCatalog';
import {
  getAlbumEntriesForSet,
  type AlbumPullEntry,
} from '@/engine/collectionAlbum';
import { playSfx } from '@/engine/sfx';
import type { ManaColor } from '@/engine/types';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { GameButton, GamePanel } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

const ALL_YEARS = Array.from(new Set(SETS_INDEX.map((s) => s.year))).sort(
  (a, b) => b - a
);

const MANA_FILTER_OPTIONS: Array<{ color: ManaColor; label: string }> = [
  { color: 'W', label: 'Branco' },
  { color: 'U', label: 'Azul' },
  { color: 'B', label: 'Preto' },
  { color: 'R', label: 'Vermelho' },
  { color: 'G', label: 'Verde' },
];

const RARITY_BADGE: Record<string, string> = {
  common: 'border-slate-500/50 bg-slate-900/80 text-slate-300',
  uncommon: 'border-sky-400/50 bg-sky-950/80 text-sky-200',
  rare: 'border-[#c99a45]/60 bg-[#2b200c]/85 text-[#f2cf84]',
  mythic: 'border-orange-400/70 bg-orange-950/85 text-orange-200',
  relic: 'border-fuchsia-400/70 bg-fuchsia-950/85 text-fuchsia-200',
};

const TYPE_OPTIONS: Array<{
  value: 'ALL' | CatalogCardView['primaryType'];
  label: string;
}> = [
  { value: 'ALL', label: 'Todos Tipos' },
  { value: 'CREATURE', label: 'Criatura' },
  { value: 'INSTANT', label: 'Instantânea' },
  { value: 'SORCERY', label: 'Feitiço' },
  { value: 'ARTIFACT', label: 'Artefato' },
  { value: 'ENCHANTMENT', label: 'Encantamento' },
  { value: 'PLANESWALKER', label: 'Planeswalker' },
  { value: 'LAND', label: 'Terreno' },
];

export function CollectionBrowser() {
  const scans = useGameStore((s) => s.scans);
  const decks = useGameStore((s) => s.decks);
  const activeDeckId = useGameStore((s) => s.activeDeckId);
  const selectActiveDeck = useGameStore((s) => s.selectActiveDeck);
  const saveDeck = useGameStore((s) => s.saveDeck);
  const favoriteCardIds = useGameStore((s) => s.favoriteCardIds);
  const toggleFavoriteCard = useGameStore((s) => s.toggleFavoriteCard);
  const careerMode = useGameStore((s) => s.deckBuilderMode) === 'CAREER';

  const ownedCardIds = useMemo(
    () => new Set(scans.map((sc) => sc.cardId)),
    [scans]
  );

  const ownedCountByCardId = useMemo(() => {
    const map = new Map<string, number>();
    for (const sc of scans) {
      map.set(sc.cardId, (map.get(sc.cardId) ?? 0) + 1);
    }
    return map;
  }, [scans]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null,
    [activeDeckId, decks]
  );

  const [mainAndUbOnly, setMainAndUbOnly] = useState(true);
  const [selectedYear, setSelectedYear] = useState<number>(
    ALL_YEARS.includes(2019) ? 2019 : ALL_YEARS[0] ?? 2024
  );
  const [selectedSetCode, setSelectedSetCode] = useState<string>('war');
  const [cachedSetCodes, setCachedSetCodes] = useState<Set<string>>(new Set());

  const [cards, setCards] = useState<CatalogCardView[]>([]);
  const [dataSource, setDataSource] = useState<
    'INDEXED_DB' | 'SCRYFALL' | 'LOCAL_FALLBACK' | 'LOCAL_BASE'
  >('LOCAL_BASE');
  const [loading, setLoading] = useState(false);
  const [downloadingOffline, setDownloadingOffline] = useState(false);
  const [loadNotice, setLoadNotice] = useState<string | null>(null);

  // Filters
  const [query, setQuery] = useState('');
  const [colorFilter, setColorFilter] = useState<ManaColor[]>([]);
  const [typeFilter, setTypeFilter] =
    useState<'ALL' | CatalogCardView['primaryType']>('ALL');
  const [rarityFilter, setRarityFilter] = useState<string>('ALL');
  const [ownershipFilter, setOwnershipFilter] = useState<'ALL' | 'OWNED'>('ALL');
  const [selectedCard, setSelectedCard] = useState<CatalogCardView | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [albumMap, setAlbumMap] = useState<Map<string, AlbumPullEntry>>(
    new Map()
  );

  useEffect(() => {
    if (!selectedSetCode || selectedSetCode === '__local__') {
      setAlbumMap(new Map());
      return;
    }
    getAlbumEntriesForSet(selectedSetCode).then((entries) => {
      const m = new Map<string, AlbumPullEntry>();
      for (const e of entries) m.set(e.cardId, e);
      setAlbumMap(m);
    });
  }, [selectedSetCode]);

  useEffect(() => {
    getOfflineCachedSetCodes().then((codes) => {
      setCachedSetCodes(new Set(codes.map((c) => c.toLowerCase())));
    });
  }, []);

  const visibleSetsForYear = useMemo(() => {
    return SETS_INDEX.filter(
      (s) => s.year === selectedYear && (!mainAndUbOnly || s.isMainOrUb)
    ).sort((a, b) => a.releasedAt.localeCompare(b.releasedAt));
  }, [mainAndUbOnly, selectedYear]);

  const activeSetEntry = useMemo(
    () => SETS_INDEX.find((s) => s.code === selectedSetCode) ?? null,
    [selectedSetCode]
  );

  // Ensure selected set stays inside filtered year list when toggling year/mode
  useEffect(() => {
    if (visibleSetsForYear.length === 0) return;
    if (!visibleSetsForYear.some((s) => s.code === selectedSetCode)) {
      setSelectedSetCode(visibleSetsForYear[0].code);
    }
  }, [selectedSetCode, visibleSetsForYear]);

  const fetchSelectedSet = useCallback(
    async (setCode: string, forceRefresh = false, maxPages = 3) => {
      if (setCode === '__local__') {
        setCards(getOfflineLocalCatalogCards());
        setDataSource('LOCAL_BASE');
        setLoadNotice('Exibindo as 98 cartas jogáveis offline.');
        return;
      }

      setLoading(true);
      setLoadNotice(null);
      const res = await loadSetCards(setCode, { forceRefresh, maxPages });
      setCards(res.cards);
      setDataSource(res.source);
      if (res.source === 'INDEXED_DB' || res.source === 'SCRYFALL') {
        setCachedSetCodes((prev) => new Set(prev).add(setCode.toLowerCase()));
      }
      if (res.source === 'LOCAL_FALLBACK') {
        setLoadNotice(
          `Modo offline: ${res.error ?? 'sem conexão'} — exibindo base local de 98 cartas.`
        );
      } else if (res.source === 'INDEXED_DB') {
        setLoadNotice('Carregado instantaneamente do cache offline (IndexedDB).');
      } else {
        setLoadNotice(
          `${res.cards.length} cartas sincronizadas via Scryfall e salvas no IndexedDB.`
        );
      }
      setLoading(false);
    },
    []
  );

  useEffect(() => {
    if (careerMode) {
      setCards(getOfflineLocalCatalogCards());
      setDataSource('LOCAL_BASE');
      setLoadNotice(null);
      setLoading(false);
      return;
    }
    if (!selectedSetCode) return;
    void fetchSelectedSet(selectedSetCode, false, 2);
  }, [careerMode, fetchSelectedSet, selectedSetCode]);

  const handleDownloadOffline = async () => {
    if (!selectedSetCode || selectedSetCode === '__local__') return;
    playSfx('CLICK');
    setDownloadingOffline(true);
    await fetchSelectedSet(selectedSetCode, true, 6);
    setDownloadingOffline(false);
  };

  const toggleManaColor = (color: ManaColor) => {
    playSfx('CLICK');
    setColorFilter((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((card) => {
      if (q && !card.name.toLowerCase().includes(q) && !card.typeLine.toLowerCase().includes(q)) {
        return false;
      }
      if (typeFilter !== 'ALL' && card.primaryType !== typeFilter) return false;
      if (rarityFilter !== 'ALL' && card.rarity.toLowerCase() !== rarityFilter) {
        return false;
      }
      if (
        colorFilter.length > 0 &&
        !colorFilter.every((c) => card.colors.includes(c))
      ) {
        return false;
      }
      if (ownershipFilter === 'OWNED' || careerMode) {
        if (!card.localCardId || !ownedCardIds.has(card.localCardId)) {
          return false;
        }
      }
      return true;
    });
  }, [cards, careerMode, colorFilter, ownedCardIds, ownershipFilter, query, rarityFilter, typeFilter]);

  const showToast = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => setActionToast(null), 2600);
  };

  const handleAddToActiveDeck = (card: CatalogCardView) => {
    if (!activeDeck) return;

    if (careerMode) {
      if (!card.playableInEngine || !card.localCardId) {
        showToast(
          '🔒 Modo Carreira: apenas cartas da sua coleção podem entrar no deck.'
        );
        return;
      }
      const owned = ownedCountByCardId.get(card.localCardId) ?? 0;
      const mainQty =
        activeDeck.entries.find((e) => e.cardId === card.localCardId)?.qty ?? 0;
      const sbQty = (activeDeck.sideboard ?? [])
        .filter(
          (r) =>
            r.cardId === card.localCardId ||
            r.name.toLowerCase() === card.name.toLowerCase()
        )
        .reduce((sum, r) => sum + r.qty, 0);
      const maxCopy = card.primaryType === 'LAND' ? 24 : 4;
      if (mainQty + sbQty >= owned) {
        showToast(
          `🔒 Você possui ${owned} cópia(s) de ${card.name}. Abra boosters para conseguir mais!`
        );
        return;
      }
      if (mainQty + sbQty >= maxCopy) {
        showToast(`Limite de ${maxCopy} cópias de ${card.name} atingido.`);
        return;
      }
    }

    if (card.playableInEngine && card.localCardId) {
      const maxCopy = card.primaryType === 'LAND' ? 24 : 4;
      const existing = activeDeck.entries.find(
        (e) => e.cardId === card.localCardId
      );
      const nextEntries = existing
        ? activeDeck.entries.map((e) =>
            e.cardId === card.localCardId
              ? { ...e, qty: Math.min(maxCopy, e.qty + 1) }
              : e
          )
        : [...activeDeck.entries, { cardId: card.localCardId, qty: 1 }];

      saveDeck({ ...activeDeck, entries: nextEntries });
      playSfx('CLICK');
      showToast(`+1 ${card.name} adicionada a "${activeDeck.name}"!`);
      return;
    }

    if (careerMode) {
      showToast(
        '🔒 Modo Carreira: apenas cartas da sua coleção podem entrar no deck.'
      );
      return;
    }

    // Full mode: any card from the 1,070 expansions can be added as external reference!
    const currentRefs = activeDeck.externalRefs ?? [];
    const existingRef = currentRefs.find(
      (r) => r.name.toLowerCase() === card.name.toLowerCase()
    );
    const nextRefs = existingRef
      ? currentRefs.map((r) =>
          r.name.toLowerCase() === card.name.toLowerCase()
            ? { ...r, qty: Math.min(4, r.qty + 1) }
            : r
        )
      : [...currentRefs, { name: card.name, qty: 1 }];

    saveDeck({ ...activeDeck, externalRefs: nextRefs });
    playSfx('CLICK');
    showToast(`+1 ${card.name} adicionada (ref.) a "${activeDeck.name}"!`);
  };

  const handleToggleFavorite = (card: CatalogCardView) => {
    const favKey = card.localCardId ?? card.id;
    toggleFavoriteCard(favKey);
    playSfx('CLICK');
  };

  const isSelectedCardFav = selectedCard
    ? favoriteCardIds.includes(selectedCard.localCardId ?? selectedCard.id)
    : false;

  return (
    <div className="space-y-4">
      {/* GRIMOIRE HEADER */}
      <GamePanel
        tone="gold"
        className="flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div className="flex items-center gap-3">
          <div className="game-chamfer-sm flex h-11 w-11 items-center justify-center border border-[#c99a45]/80 bg-gradient-to-b from-[#3d2d12] to-[#1a1409] text-[#f2cf84]">
            <Library className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-extrabold tracking-wide text-[#f6e4ba] sm:text-xl">
              {careerMode ? 'Minha Coleção (Modo Carreira)' : 'Grimório & Coleção Completa'}
            </h1>
            <p className="text-xs text-slate-300">
              {careerMode
                ? `Você possui ${ownedCardIds.size} carta(s) única(s). Abra boosters na Loja para conseguir mais cartas.`
                : `${SETS_INDEX.length} expansões (1993–2026) · Cache híbrido sob demanda em IndexedDB + base offline de 98 cartas`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!careerMode && (
            <>
              <GameButton
                variant={mainAndUbOnly ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setMainAndUbOnly((v) => !v)}
              >
                <BookOpen className="h-3.5 w-3.5" />
                {mainAndUbOnly ? 'Principais & UB' : 'Mostrar Tudo'}
              </GameButton>

              <GameButton
                variant="ghost"
                size="sm"
                onClick={() => setSelectedSetCode('__local__')}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#5ec2e6]" />
                Base Offline (98)
              </GameButton>

              {selectedSetCode !== '__local__' && (
                <GameButton
                  variant="arcane"
                  size="sm"
                  disabled={downloadingOffline || loading}
                  onClick={handleDownloadOffline}
                >
                  {downloadingOffline ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Baixar para Offline
                </GameButton>
              )}
            </>
          )}
        </div>
      </GamePanel>

      {/* YEAR TIMELINE STRIP (1993 -> 2026) */}
      {!careerMode && (
      <GamePanel tone="obsidian" className="p-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {ALL_YEARS.map((year) => {
            const active = year === selectedYear && selectedSetCode !== '__local__';
            return (
              <button
                key={year}
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  setSelectedYear(year);
                }}
                className={`shrink-0 rounded-[5px] border px-2.5 py-1 font-display text-xs font-bold transition ${
                  active
                    ? 'border-[#e8be6c] bg-gradient-to-b from-[#3d2e14] to-[#1e170b] text-[#f6dc9c] shadow-[0_0_12px_rgba(201,154,69,0.28)]'
                    : 'border-white/[0.08] bg-black/35 text-slate-400 hover:border-[#6f5322] hover:text-slate-200'
                }`}
              >
                {year}
              </button>
            );
          })}
        </div>

        {/* Expansions for Selected Year */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {visibleSetsForYear.map((setEntry) => {
            const active = setEntry.code === selectedSetCode;
            const isCached = cachedSetCodes.has(setEntry.code.toLowerCase());
            return (
              <button
                key={setEntry.code}
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  setSelectedSetCode(setEntry.code);
                }}
                className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 text-left text-xs transition ${
                  active
                    ? 'border-[#e8be6c] bg-[#2a2112] text-[#f6e4ba] shadow-inner'
                    : 'border-[#6f5322]/45 bg-[#0c1018]/85 text-slate-300 hover:border-[#c99a45]/75'
                }`}
              >
                {setEntry.iconUri && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={setEntry.iconUri}
                    alt=""
                    loading="lazy"
                    className="h-3.5 w-3.5 shrink-0 opacity-85 invert"
                  />
                )}
                <span className="font-display font-semibold">
                  {setEntry.name}
                </span>
                <span className="font-mono text-[10px] uppercase text-slate-400">
                  {setEntry.code} · {setEntry.cardCount}
                </span>
                {isCached && (
                  <CheckCircle2
                    aria-label="Salvo em IndexedDB"
                    className="h-3 w-3 text-emerald-400"
                  />
                )}
              </button>
            );
          })}
          {visibleSetsForYear.length === 0 && (
            <p className="px-1 py-2 text-xs text-slate-400">
              Nenhuma expansão principal neste ano com o filtro atual. Ative &quot;Mostrar Tudo&quot; para ver promos e extras.
            </p>
          )}
        </div>
      </GamePanel>
      )}

      {/* FILTERS BAR */}
      <GamePanel
        tone="obsidian"
        className="flex flex-wrap items-center justify-between gap-2.5 p-3"
      >
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar carta por nome ou tipo..."
            className="w-full rounded-[5px] border border-[#6f5322]/60 bg-[#090c12] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#c99a45] focus:outline-none"
          />
        </div>

        {/* Clickable Mana Color Medallions */}
        <div className="flex items-center gap-1">
          {MANA_FILTER_OPTIONS.map(({ color, label }) => {
            const active = colorFilter.includes(color);
            return (
              <button
                key={color}
                type="button"
                title={label}
                onClick={() => toggleManaColor(color)}
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                  active
                    ? 'scale-110 border-[#f2cf84] bg-[#2f2514] shadow-[0_0_10px_rgba(242,207,132,0.45)]'
                    : 'border-white/15 bg-black/45 opacity-60 hover:opacity-100'
                }`}
              >
                <MtgManaIcon color={color} size="sm" />
              </button>
            );
          })}
        </div>

        <select
          value={typeFilter}
          onChange={(e) =>
            setTypeFilter(e.target.value as 'ALL' | CatalogCardView['primaryType'])
          }
          className="rounded-[5px] border border-[#6f5322]/60 bg-[#090c12] px-2.5 py-1.5 text-xs text-slate-200 focus:border-[#c99a45] focus:outline-none"
        >
          {TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={rarityFilter}
          onChange={(e) => setRarityFilter(e.target.value)}
          className="rounded-[5px] border border-[#6f5322]/60 bg-[#090c12] px-2.5 py-1.5 text-xs text-slate-200 focus:border-[#c99a45] focus:outline-none"
        >
          <option value="ALL">Todas Raridades</option>
          <option value="common">Comum</option>
          <option value="uncommon">Incomum</option>
          <option value="rare">Rara</option>
          <option value="mythic">Mítica</option>
          <option value="relic">Relíquia</option>
        </select>

        <div className="flex overflow-hidden rounded-[5px] border border-[#6f5322]/60">
          {!careerMode && (
            <button
              type="button"
              onClick={() => setOwnershipFilter('ALL')}
              className={`px-2.5 py-1.5 font-display text-[11px] font-bold ${
                ownershipFilter === 'ALL'
                  ? 'bg-[#c99a45] text-[#140e04]'
                  : 'bg-[#090c12] text-slate-300 hover:bg-[#171d29]'
              }`}
            >
              Todas
            </button>
          )}
          <button
            type="button"
            onClick={() => setOwnershipFilter('OWNED')}
            className={`px-2.5 py-1.5 font-display text-[11px] font-bold ${
              ownershipFilter === 'OWNED' || careerMode
                ? 'bg-[#c99a45] text-[#140e04]'
                : 'bg-[#090c12] text-slate-300 hover:bg-[#171d29]'
            }`}
          >
            Minhas ({ownedCardIds.size})
          </button>
        </div>
      </GamePanel>

      {/* STATUS LINE */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className="font-display font-bold text-[#f2cf84]">
            {careerMode
              ? 'Minha Coleção'
              : selectedSetCode === '__local__'
                ? 'Base Offline (107 cartas)'
                : activeSetEntry?.name ?? selectedSetCode.toUpperCase()}
          </span>
          <span>·</span>
          <span>{filteredCards.length} carta(s) exibidas</span>
          {!careerMode && selectedSetCode !== '__local__' && activeSetEntry && (
            <>
              <span>·</span>
              <span className="rounded border border-[#c99a45]/45 bg-[#2a2112]/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#f2cf84]">
                Álbum: {albumMap.size}/{activeSetEntry.cardCount}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          {dataSource === 'LOCAL_FALLBACK' && (
            <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-950/50 px-2 py-0.5 text-[11px] text-amber-200">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
          {loadNotice && <span className="text-[11px]">{loadNotice}</span>}
        </div>
      </div>

      {/* ALBUM GRID */}
      {loading ? (
        <GamePanel tone="parchment" className="flex flex-col items-center gap-3 py-16">
          <Loader2 className="h-8 w-8 animate-spin text-[#f2cf84]" />
          <p className="font-display text-sm font-semibold text-[#f4e8ca]">
            Abrindo páginas do Grimório...
          </p>
        </GamePanel>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {filteredCards.map((card) => {
            const owned = Boolean(
              card.localCardId && ownedCardIds.has(card.localCardId)
            );
            const isFav = favoriteCardIds.includes(card.localCardId ?? card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  setSelectedCard(card);
                }}
                className="game-surface group flex flex-col overflow-hidden rounded-[7px] text-left transition hover:-translate-y-1 hover:border-[#e8be6c]"
              >
                <div className="relative aspect-[5/7] w-full overflow-hidden bg-[#0a0d13]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.imageUrl}
                    alt={card.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                  />

                  <span
                    className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase shadow ${
                      card.playableInEngine
                        ? 'bg-emerald-600/90 text-white'
                        : 'bg-black/75 text-slate-300 border border-white/15'
                    }`}
                  >
                    {card.playableInEngine ? 'Jogável' : 'Visual'}
                  </span>

                  {isFav && (
                    <Heart className="absolute right-1.5 top-1.5 h-4 w-4 fill-rose-500 text-rose-400 drop-shadow" />
                  )}

                  {(owned || albumMap.has(card.id)) && (
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-[#0c1018]/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#f2cf84] border border-[#c99a45]/60">
                      {albumMap.has(card.id)
                        ? `Álbum ×${albumMap.get(card.id)!.qty}${
                            albumMap.get(card.id)!.foilQty > 0 ? ' ✦' : ''
                          }`
                        : 'Possuída'}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-1 p-2">
                  <p className="truncate font-display text-xs font-bold text-[#f4e8ca]">
                    {card.name}
                  </p>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono uppercase ${
                        RARITY_BADGE[card.rarity.toLowerCase()] ?? RARITY_BADGE.common
                      }`}
                    >
                      {card.rarity}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[#f2cf84]">
                      <Coins className="h-2.5 w-2.5" />
                      {card.goldPrice}G
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {!loading && filteredCards.length === 0 && (
        <GamePanel tone="parchment" className="py-12 text-center text-sm text-slate-300">
          Nenhuma carta encontrada para os filtros selecionados.
        </GamePanel>
      )}

      {/* CARD DETAIL MODAL */}
      {selectedCard && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedCard(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="game-surface-gold grid w-full max-w-2xl grid-cols-1 gap-4 rounded-[9px] p-4 sm:grid-cols-[260px_1fr] sm:p-5"
          >
            <div className="relative overflow-hidden rounded-[8px] border border-[#c99a45]/60 bg-black shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedCard.imageUrl}
                alt={selectedCard.name}
                className="w-full object-contain"
              />
            </div>

            <div className="flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[#f6e4ba]">
                      {selectedCard.name}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {selectedCard.typeLine} · {selectedCard.setName} (
                      {selectedCard.year})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCard(null)}
                    className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      selectedCard.playableInEngine
                        ? 'border-emerald-400/60 bg-emerald-950/70 text-emerald-200'
                        : 'border-slate-500/50 bg-slate-900/80 text-slate-300'
                    }`}
                  >
                    {selectedCard.playableInEngine
                      ? 'Jogável no Motor'
                      : 'Referência Visual'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-[#c99a45]/60 bg-[#2b200c]/85 px-2 py-0.5 font-mono text-[11px] font-bold text-[#f2cf84]">
                    <Coins className="h-3 w-3" />
                    {selectedCard.goldPrice} Gold
                  </span>
                  {selectedCard.power && selectedCard.toughness && (
                    <span className="rounded border border-white/15 bg-black/50 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                      {selectedCard.power}/{selectedCard.toughness}
                    </span>
                  )}
                </div>

                <div className="game-parchment-dark max-h-44 overflow-y-auto rounded-[6px] p-3 text-xs leading-relaxed text-slate-200">
                  {selectedCard.oracleText || 'Sem texto de regra disponível.'}
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                {decks.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Layers className="h-3.5 w-3.5 shrink-0 text-[#f2cf84]" />
                    <select
                      aria-label="Deck de destino"
                      value={activeDeck?.id ?? ''}
                      onChange={(e) => selectActiveDeck(e.target.value)}
                      className="flex-1 rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2.5 py-1.5 text-xs font-semibold text-[#f4e8ca] focus:border-[#e8be6c] focus:outline-none"
                    >
                      {decks.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} (
                          {d.entries.reduce((s, x) => s + x.qty, 0) +
                            (d.externalRefs ?? []).reduce((s, x) => s + x.qty, 0)}{' '}
                          cartas)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <GameButton
                    variant={selectedCard.playableInEngine ? 'primary' : 'arcane'}
                    size="md"
                    disabled={!activeDeck}
                    onClick={() => handleAddToActiveDeck(selectedCard)}
                  >
                    <Plus className="h-4 w-4" />
                    {selectedCard.playableInEngine
                      ? 'Adicionar ao Deck'
                      : 'Adicionar (Ref. no Deck)'}
                  </GameButton>

                  <GameButton
                    variant={isSelectedCardFav ? 'danger' : 'secondary'}
                    size="md"
                    onClick={() => handleToggleFavorite(selectedCard)}
                  >
                    <Heart
                      className={`h-4 w-4 ${isSelectedCardFav ? 'fill-current' : ''}`}
                    />
                    {isSelectedCardFav ? 'Favoritada' : 'Favoritar'}
                  </GameButton>

                  <Link
                    href="/deckbuilder"
                    className="inline-flex items-center gap-1 rounded-[5px] border border-white/15 bg-black/40 px-2.5 py-2 text-[11px] font-semibold text-slate-200 transition hover:border-[#c99a45] hover:text-[#f2cf84]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Abrir Deck
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACTION TOAST */}
      {actionToast && (
        <div className="game-hud-glass fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-[6px] px-4 py-2 font-display text-xs font-bold text-[#f6e4ba]">
          {actionToast}
        </div>
      )}
    </div>
  );
}
