'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Crown,
  Eye,
  FlaskConical,
  Layers,
  Library,
  Minus,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ALL_CARDS,
  CARDS_BY_ID,
  TOP200_ARCHETYPES,
} from '@/engine/catalog';
import { getCardBanInfo } from '@/engine/banlist';
import {
  MTG_FORMATS,
  validateDeckForFormat,
  type MtgFormatId,
} from '@/engine/formats';
import { isOfficialMtgCard } from '@/engine/scryfallArt';
import {
  BASIC_LAND_IDS,
  getDeckOwnershipIssues,
  isBasicLandId,
} from '@/engine/collection';
import { playSfx } from '@/engine/sfx';
import type { CardDef, ManaColor } from '@/engine/types';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { DeckImportExportModal } from '@/components/deckbuilder/DeckImportExportModal';
import { TestDecksModal } from '@/components/deckbuilder/TestDecksModal';
import {
  ENGINE_TEST_DECKS,
  TEST_DECKS_SEED_ATTEMPT_KEY,
  resolveEngineTestDeck,
} from '@/engine/testDecks';
import {
  ArenaAdvancedFiltersModal,
  ArenaCardPreviewModal,
  EMPTY_ARENA_FILTERS,
  type ArenaDeckFilterState,
} from '@/components/deckbuilder/ArenaDeckModals';
import { CollectionBrowser } from '@/components/collection/CollectionBrowser';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

type BuilderTab = 'EDITOR' | 'COLLECTION' | 'TOP200';

const CARD_TYPE_PT: Record<string, string> = {
  LAND: 'Terreno',
  CREATURE: 'Criatura',
  INSTANT: 'Instantânea',
  SORCERY: 'Feitiço',
  ARTIFACT: 'Artefato',
  ENCHANTMENT: 'Encantamento',
};

const MANA_FILTERS: Array<{ id: ManaColor | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'W', label: 'Branco' },
  { id: 'U', label: 'Azul' },
  { id: 'B', label: 'Preto' },
  { id: 'R', label: 'Vermelho' },
  { id: 'G', label: 'Verde' },
  { id: 'C', label: 'Incolor' },
];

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

let testDecksAutoSeedStarted = false;

export default function DeckbuilderPage() {
  const decks = useGameStore((s) => s.decks);
  const scans = useGameStore((s) => s.scans);
  const activeDeckId = useGameStore((s) => s.activeDeckId);
  const selectActiveDeck = useGameStore((s) => s.selectActiveDeck);
  const saveDeck = useGameStore((s) => s.saveDeck);
  const deleteDeck = useGameStore((s) => s.deleteDeck);
  const cloneArchetypeToDeck = useGameStore((s) => s.cloneArchetypeToDeck);
  const setActiveDeckCommander = useGameStore((s) => s.setActiveDeckCommander);
  const deckBuilderMode = useGameStore((s) => s.deckBuilderMode);
  const setDeckBuilderMode = useGameStore((s) => s.setDeckBuilderMode);
  const careerMode = deckBuilderMode === 'CAREER';

  const [tab, setTab] = useState<BuilderTab>('EDITOR');
  const [selectedFormat, setSelectedFormat] = useState<MtgFormatId>('STANDARD');
  const [showImportModal, setShowImportModal] = useState(false);
  const [showTestDecksModal, setShowTestDecksModal] = useState(false);
  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const [showManaCurve, setShowManaCurve] = useState(false);
  const [previewCard, setPreviewCard] = useState<CardDef | null>(null);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorResult, setDoctorResult] = useState<{
    provider: string;
    grade: string;
    summary: string;
    cuts: Array<{ cardName: string; reason: string }>;
    additions: Array<{ cardName: string; reason: string }>;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isDragOverDeck, setIsDragOverDeck] = useState(false);
  const [showRefs, setShowRefs] = useState(true);
  const [deckViewMode, setDeckViewMode] = useState<
    'CATALOG' | 'VISUAL_GRID' | 'CURVE_STACKS'
  >('CATALOG');
  const [addTarget, setAddTarget] = useState<'MAIN' | 'SIDEBOARD'>('MAIN');
  const [sidebarSection, setSidebarSection] = useState<'ALL' | 'MAIN' | 'SIDEBOARD'>('ALL');

  // Filters (Editor)
  const [cardSearch, setCardSearch] = useState('');
  const [cardColor, setCardColor] = useState<ManaColor | 'ALL'>('ALL');
  const [advFilters, setAdvFilters] = useState<ArenaDeckFilterState>(
    EMPTY_ARENA_FILTERS
  );

  // Live Scryfall Search
  const [scryfallResults, setScryfallResults] = useState<
    Array<{ id: string; name: string; imageUrl: string }>
  >([]);
  const [searchingScryfall, setSearchingScryfall] = useState(false);

  // Archetypes Search
  const [archSearch, setArchSearch] = useState('');

  const ownedCountByCardId = useMemo(() => {
    const map = new Map<string, number>();
    for (const sc of scans) {
      map.set(sc.cardId, (map.get(sc.cardId) ?? 0) + 1);
    }
    return map;
  }, [scans]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null,
    [decks, activeDeckId]
  );

  // Auto-seed the 5 engine stress-test decks once (cards resolved from Scryfall).
  useEffect(() => {
    if (testDecksAutoSeedStarted) return;
    testDecksAutoSeedStarted = true;
    if (decks.some((d) => d.id.startsWith('deck-test-'))) return;
    try {
      if (window.localStorage.getItem(TEST_DECKS_SEED_ATTEMPT_KEY)) return;
    } catch {
      return;
    }
    const previousActiveDeckId = activeDeckId;
    void (async () => {
      let imported = 0;
      for (const testDeck of ENGINE_TEST_DECKS) {
        try {
          const resolved = await resolveEngineTestDeck(testDeck);
          saveDeck(resolved.deck);
          imported += 1;
        } catch {
          // Offline or Scryfall unavailable: user can retry from the "Testes" panel.
        }
      }
      if (imported === ENGINE_TEST_DECKS.length) {
        try {
          window.localStorage.setItem(TEST_DECKS_SEED_ATTEMPT_KEY, '1');
        } catch {
          // ignore storage errors
        }
        selectActiveDeck(previousActiveDeckId);
        setStatusMsg(`🧪 ${imported} decks de teste do motor importados!`);
        window.setTimeout(() => setStatusMsg(null), 3500);
      }
    })();
  }, [activeDeckId, decks, saveDeck, selectActiveDeck]);

  // Auto-select Commander format when viewing a Commander or 99-100 card deck
  useEffect(() => {
    if (!activeDeck) return;
    const total = activeDeck.entries.reduce((acc, e) => acc + e.qty, 0);
    const fmt = (activeDeck.format ?? '').toLowerCase();
    if (fmt.includes('commander') || total >= 99) {
      setSelectedFormat('COMMANDER');
    } else if (fmt.includes('pauper')) {
      setSelectedFormat('PAUPER');
    } else if (fmt.includes('modern')) {
      setSelectedFormat('MODERN');
    } else if (fmt.includes('legacy')) {
      setSelectedFormat('LEGACY');
    }
  }, [activeDeck?.id, activeDeck?.format]);

  const officialCards = useMemo(
    () => ALL_CARDS.filter((c) => isOfficialMtgCard(c.id)),
    []
  );

  const activeAdvFilterCount =
    advFilters.colors.length +
    advFilters.cmcs.length +
    advFilters.types.length +
    advFilters.rarities.length +
    (advFilters.onlyOwned ? 1 : 0);

  const filteredCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return officialCards.filter((c) => {
      if (
        careerMode &&
        !isBasicLandId(c.id) &&
        (ownedCountByCardId.get(c.id) ?? 0) === 0
      ) {
        return false;
      }
      if (cardColor !== 'ALL' && !c.colors.includes(cardColor)) return false;
      if (
        advFilters.colors.length > 0 &&
        !advFilters.colors.some((col) => c.colors.includes(col))
      ) {
        return false;
      }
      if (advFilters.cmcs.length > 0) {
        const bucket = Math.min(7, c.cmc);
        if (!advFilters.cmcs.includes(bucket)) return false;
      }
      if (advFilters.types.length > 0 && !advFilters.types.includes(c.type)) {
        return false;
      }
      if (
        advFilters.rarities.length > 0 &&
        !advFilters.rarities.includes(c.tierCap)
      ) {
        return false;
      }
      if (advFilters.onlyOwned && (ownedCountByCardId.get(c.id) ?? 0) === 0) {
        return false;
      }
      if (q && !c.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [officialCards, cardSearch, cardColor, advFilters, ownedCountByCardId, careerMode]);

  const filteredArchetypes = useMemo(() => {
    const q = archSearch.trim().toLowerCase();
    return TOP200_ARCHETYPES.filter((a) => {
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.format.toLowerCase().includes(q)
      );
    }).slice(0, 36);
  }, [archSearch]);

  const sortedDeckEntries = useMemo(() => {
    if (!activeDeck) return [];
    return [...activeDeck.entries].sort((a, b) => {
      const ca = CARDS_BY_ID.get(a.cardId);
      const cb = CARDS_BY_ID.get(b.cardId);
      if (!ca || !cb) return 0;
      const aLand = ca.type === 'LAND' ? 1 : 0;
      const bLand = cb.type === 'LAND' ? 1 : 0;
      if (aLand !== bLand) return aLand - bLand;
      if (ca.cmc !== cb.cmc) return ca.cmc - cb.cmc;
      return ca.name.localeCompare(cb.name);
    });
  }, [activeDeck]);

  const deckStats = useMemo(() => {
    let playable = 0;
    let creatures = 0;
    let spells = 0;
    let lands = 0;
    if (activeDeck) {
      for (const e of activeDeck.entries) {
        playable += e.qty;
        const c = CARDS_BY_ID.get(e.cardId);
        if (!c) continue;
        if (c.type === 'LAND') lands += e.qty;
        else if (c.type === 'CREATURE') creatures += e.qty;
        else spells += e.qty;
      }
    }
    const refs = (activeDeck?.externalRefs ?? []).reduce((s, r) => s + r.qty, 0);
    const sb = (activeDeck?.sideboard ?? []).reduce((s, r) => s + r.qty, 0);
    const curve = [0, 0, 0, 0, 0, 0, 0]; // 0,1,2,3,4,5,6+
    if (activeDeck) {
      for (const e of activeDeck.entries) {
        const c = CARDS_BY_ID.get(e.cardId);
        if (!c || c.type === 'LAND') continue;
        curve[Math.min(6, c.cmc)] += e.qty;
      }
    }
    const maxCurve = Math.max(1, ...curve);
    return {
      playable,
      creatures,
      spells,
      lands,
      refs,
      sb,
      total: playable + refs,
      curve,
      maxCurve,
    };
  }, [activeDeck]);

  const deckLegality = useMemo(
    () =>
      activeDeck
        ? validateDeckForFormat(activeDeck.entries, selectedFormat)
        : validateDeckForFormat([], selectedFormat),
    [activeDeck, selectedFormat]
  );

  // Booster-only collection: which cards in the active deck are not owned yet?
  const deckOwnershipIssues = useMemo(() => {
    if (!activeDeck) return [];
    const owned = new Map(ownedCountByCardId);
    for (const basic of BASIC_LAND_IDS) owned.set(basic, 999);
    return getDeckOwnershipIssues(activeDeck.entries, owned);
  }, [activeDeck, ownedCountByCardId]);

  const toast = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 2200);
  };

  const mutateEntry = (cardId: string, delta: number) => {
    if (!activeDeck) return;
    const card = CARDS_BY_ID.get(cardId);
    if (!card) return;
    const maxCopy = card.type === 'LAND' ? 24 : 4;
    const existing = activeDeck.entries.find((e) => e.cardId === cardId);
    const currentQty = existing?.qty ?? 0;
    // Booster-only collection rule (career mode): basic lands are unlimited,
    // everything else is capped by the copies the player actually owns.
    if (careerMode && delta > 0 && !isBasicLandId(cardId)) {
      const ownedQty = ownedCountByCardId.get(cardId) ?? 0;
      if (currentQty >= ownedQty) {
        toast(
          `🔒 Você possui ${ownedQty} cópia(s) de ${card.name}. Abra boosters para conseguir mais!`
        );
        return;
      }
    }
    const ownedCap = !careerMode
      ? maxCopy
      : isBasicLandId(cardId)
        ? maxCopy
        : Math.min(maxCopy, ownedCountByCardId.get(cardId) ?? 0);
    const cap = delta > 0 ? Math.min(maxCopy, ownedCap) : maxCopy;
    const nextQty = Math.min(cap, Math.max(0, currentQty + delta));

    const nextEntries =
      nextQty === 0
        ? activeDeck.entries.filter((e) => e.cardId !== cardId)
        : existing
          ? activeDeck.entries.map((e) =>
              e.cardId === cardId ? { ...e, qty: nextQty } : e
            )
          : [...activeDeck.entries, { cardId, qty: nextQty }];

    saveDeck({ ...activeDeck, entries: nextEntries });
  };

  const mutateSideboard = (cardIdOrName: string, delta: number, explicitCardId?: string) => {
    if (!activeDeck) return;
    const card =
      (explicitCardId ? CARDS_BY_ID.get(explicitCardId) : undefined) ??
      CARDS_BY_ID.get(cardIdOrName) ??
      officialCards.find((c) => c.name.toLowerCase() === cardIdOrName.toLowerCase());
    const matchName = card?.name ?? cardIdOrName;
    const matchCardId = card?.id ?? explicitCardId;
    const curSb = activeDeck.sideboard ?? [];
    const totalSb = curSb.reduce((s, r) => s + r.qty, 0);
    if (delta > 0 && totalSb >= 15) {
      toast('Sideboard cheio (máximo 15 cartas).');
      return;
    }

    const existing = curSb.find(
      (r) =>
        (matchCardId && r.cardId === matchCardId) ||
        r.name.toLowerCase() === matchName.toLowerCase()
    );

    if (careerMode && delta > 0 && matchCardId && !isBasicLandId(matchCardId)) {
      const ownedQty = ownedCountByCardId.get(matchCardId) ?? 0;
      const mainQty =
        activeDeck.entries.find((e) => e.cardId === matchCardId)?.qty ?? 0;
      if (mainQty + (existing?.qty ?? 0) >= ownedQty) {
        toast(
          `🔒 Você possui ${ownedQty} cópia(s) de ${matchName}. Abra boosters para conseguir mais!`
        );
        return;
      }
    }

    const nextQty = Math.min(
      card?.type === 'LAND' ? 15 : 4,
      Math.max(0, (existing?.qty ?? 0) + delta)
    );
    const nextSb =
      nextQty === 0
        ? curSb.filter((r) => r !== existing)
        : existing
          ? curSb.map((r) =>
              r === existing ? { ...r, qty: nextQty, cardId: r.cardId ?? matchCardId } : r
            )
          : [...curSb, { name: matchName, qty: nextQty, cardId: matchCardId }];

    saveDeck({ ...activeDeck, sideboard: nextSb });
  };

  const moveMainToSideboard = (cardId: string) => {
    if (!activeDeck) return;
    const card = CARDS_BY_ID.get(cardId);
    if (!card) return;
    const curSb = activeDeck.sideboard ?? [];
    const totalSb = curSb.reduce((s, r) => s + r.qty, 0);
    if (totalSb >= 15) {
      toast('Sideboard cheio (máximo 15 cartas).');
      return;
    }
    const existingMain = activeDeck.entries.find((e) => e.cardId === cardId);
    if (!existingMain || existingMain.qty <= 0) return;

    const nextEntries =
      existingMain.qty <= 1
        ? activeDeck.entries.filter((e) => e.cardId !== cardId)
        : activeDeck.entries.map((e) =>
            e.cardId === cardId ? { ...e, qty: e.qty - 1 } : e
          );
    const existingSb = curSb.find(
      (r) => r.cardId === cardId || r.name.toLowerCase() === card.name.toLowerCase()
    );
    const nextSb = existingSb
      ? curSb.map((r) =>
          r === existingSb ? { ...r, qty: r.qty + 1, cardId } : r
        )
      : [...curSb, { name: card.name, qty: 1, cardId }];

    saveDeck({ ...activeDeck, entries: nextEntries, sideboard: nextSb });
    toast(`↓ ${card.name} movida para o Sideboard`);
  };

  const moveSideboardToMain = (sbName: string, sbCardId?: string) => {
    if (!activeDeck) return;
    const card =
      (sbCardId ? CARDS_BY_ID.get(sbCardId) : undefined) ??
      officialCards.find((c) => c.name.toLowerCase() === sbName.toLowerCase());
    if (!card) {
      toast(`"${sbName}" ainda não está resolvida no catálogo.`);
      return;
    }
    const curSb = activeDeck.sideboard ?? [];
    const existingSb = curSb.find(
      (r) =>
        (sbCardId && r.cardId === sbCardId) ||
        r.name.toLowerCase() === sbName.toLowerCase()
    );
    if (!existingSb || existingSb.qty <= 0) return;

    if (careerMode && !isBasicLandId(card.id)) {
      const ownedQty = ownedCountByCardId.get(card.id) ?? 0;
      if (ownedQty === 0) {
        toast(
          `🔒 ${card.name} não está na sua coleção. Abra boosters para conseguir esta carta!`
        );
        return;
      }
    }

    const nextSb =
      existingSb.qty <= 1
        ? curSb.filter((r) => r !== existingSb)
        : curSb.map((r) => (r === existingSb ? { ...r, qty: r.qty - 1 } : r));

    const maxCopy = card.type === 'LAND' ? 24 : 4;
    const existingMain = activeDeck.entries.find((e) => e.cardId === card.id);
    const nextEntries = existingMain
      ? activeDeck.entries.map((e) =>
          e.cardId === card.id ? { ...e, qty: Math.min(maxCopy, e.qty + 1) } : e
        )
      : [...activeDeck.entries, { cardId: card.id, qty: 1 }];

    saveDeck({ ...activeDeck, entries: nextEntries, sideboard: nextSb });
    toast(`↑ ${card.name} movida para o Deck Principal`);
  };

  const addByName = (name: string) => {
    if (!activeDeck) return;
    const localMatch = officialCards.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (localMatch) {
      mutateEntry(localMatch.id, 1);
      toast(`+1 ${localMatch.name}`);
      return;
    }
    if (careerMode) {
      toast(
        `🔒 Modo Carreira: "${name}" não está na sua coleção. Abra boosters para conseguir cartas!`
      );
      return;
    }
    const curRefs = activeDeck.externalRefs ?? [];
    const ex = curRefs.find((r) => r.name.toLowerCase() === name.toLowerCase());
    const nextRefs = ex
      ? curRefs.map((r) =>
          r.name.toLowerCase() === name.toLowerCase()
            ? { ...r, qty: Math.min(4, r.qty + 1) }
            : r
        )
      : [...curRefs, { name, qty: 1 }];
    saveDeck({ ...activeDeck, externalRefs: nextRefs });
    toast(`+1 ${name} (ref.)`);
  };

  const mutateRef = (name: string, delta: number) => {
    if (!activeDeck) return;
    if (careerMode && delta > 0) {
      toast('🔒 Modo Carreira não permite cartas de referência. Abra boosters!');
      return;
    }
    const nextRefs = (activeDeck.externalRefs ?? [])
      .map((r) =>
        r.name === name ? { ...r, qty: Math.min(4, r.qty + delta) } : r
      )
      .filter((r) => r.qty > 0);
    saveDeck({ ...activeDeck, externalRefs: nextRefs });
  };

  const runScryfallSearch = async () => {
    const q = cardSearch.trim();
    if (q.length < 2) return;
    setSearchingScryfall(true);
    try {
      const res = await fetch(
        `/api/scryfall?q=${encodeURIComponent(q)}&unique=cards`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) {
        setScryfallResults([]);
        return;
      }
      const data = (await res.json()) as {
        data?: Array<{
          id: string;
          name: string;
          image_uris?: { normal?: string };
          card_faces?: Array<{ image_uris?: { normal?: string } }>;
        }>;
      };
      setScryfallResults(
        (data.data ?? []).slice(0, 15).map((raw) => ({
          id: raw.id,
          name: raw.name,
          imageUrl:
            raw.image_uris?.normal ??
            raw.card_faces?.[0]?.image_uris?.normal ??
            '',
        }))
      );
    } catch {
      setScryfallResults([]);
    } finally {
      setSearchingScryfall(false);
    }
  };

  const handleDropOnDeck = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverDeck(false);
    const raw = e.dataTransfer.getData('application/x-scanforge-card');
    if (!raw || !activeDeck) return;
    try {
      const payload = JSON.parse(raw) as {
        kind: 'LOCAL' | 'SCRYFALL';
        cardId?: string;
        name: string;
      };
      playSfx('CLICK');
      if (payload.kind === 'LOCAL' && payload.cardId) {
        mutateEntry(payload.cardId, 1);
        toast(`+1 ${payload.name}`);
      } else {
        addByName(payload.name);
      }
    } catch {
      // ignore invalid drag payload
    }
  };

  const renderCatalogCard = (card: CardDef) => {
    const inDeck =
      activeDeck?.entries.find((e) => e.cardId === card.id)?.qty ?? 0;
    const maxDiamonds = card.type === 'LAND' ? 4 : 4;
    const filledDiamonds = Math.min(maxDiamonds, inDeck);
    return (
      <div
        key={card.id}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(
            'application/x-scanforge-card',
            JSON.stringify({ kind: 'LOCAL', cardId: card.id, name: card.name })
          );
          e.dataTransfer.effectAllowed = 'copy';
        }}
        onClick={() => {
          playSfx('CLICK');
          if (addTarget === 'SIDEBOARD') {
            mutateSideboard(card.id, 1, card.id);
          } else {
            mutateEntry(card.id, 1);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          playSfx('CLICK');
          setPreviewCard(card);
        }}
        title="Clique para adicionar (+1) · Clique direito para ampliar · Arraste para o deck"
        className="group relative flex cursor-pointer flex-col items-center gap-1 select-none"
      >
        {/* MTG Arena Copy Diamonds above card */}
        <div className="flex items-center justify-center gap-1 py-0.5">
          {Array.from({ length: maxDiamonds }).map((_, i) => (
            <span
              key={i}
              className={`h-2 w-2 rotate-45 border transition ${
                i < filledDiamonds
                  ? 'border-[#f6dc9c] bg-[#f2cf84] shadow-[0_0_6px_rgba(242,207,132,0.85)]'
                  : 'border-white/30 bg-black/50 group-hover:border-white/55'
              }`}
            />
          ))}
          {inDeck > 4 && (
            <span className="ml-0.5 font-mono text-[9px] font-bold text-[#f2cf84]">
              ×{inDeck}
            </span>
          )}
        </div>

        {/* Clean Borderless MTG Card Frame */}
        <div className="relative w-full overflow-hidden rounded-[6px] shadow-[0_8px_20px_rgba(0,0,0,0.65)] transition duration-150 group-hover:-translate-y-1 group-hover:shadow-[0_14px_28px_rgba(0,0,0,0.85),0_0_16px_rgba(242,207,132,0.35)]">
          <RealMtgCard card={card} size="small" />
          {/* Quick inspect button on hover */}
          <button
            type="button"
            aria-label={`Ampliar ${card.name}`}
            onClick={(e) => {
              e.stopPropagation();
              playSfx('CLICK');
              setPreviewCard(card);
            }}
            className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-black/80 text-slate-200 opacity-0 transition hover:border-[#f2cf84] hover:text-[#f2cf84] group-hover:opacity-100"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {/* ONE CLEAN, SIMPLE TOP BAR */}
      <header className="game-surface-gold flex flex-wrap items-center justify-between gap-2 rounded-[8px] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'EDITOR', label: 'Editar Deck', icon: Layers },
              {
                id: 'COLLECTION',
                label: careerMode ? 'Minha Coleção' : 'Coleção (1.070)',
                icon: Library,
              },
              { id: 'TOP200', label: 'Arquétipos', icon: Sparkles },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playSfx('CLICK');
                setTab(id);
              }}
              className={`inline-flex items-center gap-1.5 rounded-[5px] border px-3 py-1.5 font-display text-xs font-bold transition ${
                tab === id
                  ? 'border-[#e8be6c] bg-[#2e2310] text-[#f6dc9c]'
                  : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}

          <div
            role="group"
            aria-label="Modo de construção de deck"
            title="Modo Carreira: o deck usa apenas cartas da coleção (Terrenos Básicos + boosters). Modo Completo: todas as cartas liberadas."
            className="ml-1 flex items-center gap-0.5 rounded-[6px] border border-[#6f5322]/70 bg-black/50 p-0.5"
          >
            {(
              [
                { id: 'CAREER', label: 'Carreira' },
                { id: 'FULL', label: 'Completo' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  setDeckBuilderMode(m.id);
                  toast(
                    m.id === 'CAREER'
                      ? '🎯 Modo Carreira: deck só com cartas da coleção (boosters).'
                      : '🧪 Modo Completo: todas as cartas liberadas para o deck.'
                  );
                }}
                className={`rounded-[4px] px-2 py-1 font-display text-[11px] font-bold transition ${
                  deckBuilderMode === m.id
                    ? m.id === 'CAREER'
                      ? 'bg-emerald-600/85 text-white shadow'
                      : 'bg-[#c99a45] text-[#140e04] shadow'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Deck ativo"
            value={activeDeck?.id ?? ''}
            onChange={(e) => selectActiveDeck(e.target.value)}
            className="max-w-[230px] rounded-[5px] border border-[#6f5322]/80 bg-[#090c12] px-2.5 py-1.5 font-display text-xs font-bold text-[#f6e4ba] focus:border-[#e8be6c] focus:outline-none"
          >
            {decks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} (
                {d.entries.reduce((s, x) => s + x.qty, 0) +
                  (d.externalRefs ?? []).reduce((s, x) => s + x.qty, 0)}
                )
              </option>
            ))}
          </select>

          {activeDeck && (
            <GameButton
              variant="arcane"
              size="sm"
              disabled={doctorLoading}
              onClick={async () => {
                playSfx('CLICK');
                setDoctorLoading(true);
                try {
                  const deckLines = activeDeck.entries.map((e) => {
                    const c = CARDS_BY_ID.get(e.cardId);
                    return `${e.qty}x ${c?.name ?? e.cardId}`;
                  });
                  const res = await fetch('/api/ai-deck-doctor', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      deckName: activeDeck.name,
                      format: selectedFormat,
                      totalCards: deckStats.total,
                      landsCount: deckStats.lands,
                      creaturesCount: deckStats.creatures,
                      spellsCount: deckStats.spells,
                      deckLines,
                      availablePoolNames: officialCards
                        .filter((c) => c.type !== 'LAND')
                        .slice(0, 85)
                        .map((c) => c.name),
                    }),
                  });
                  if (res.ok) {
                    const data = await res.json();
                    setDoctorResult(data);
                  }
                } finally {
                  setDoctorLoading(false);
                }
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {doctorLoading ? 'Analisando...' : 'Deck Doctor IA'}
            </GameButton>
          )}

          {decks.length > 1 && activeDeck && (
            <GameButton
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => deleteDeck(activeDeck.id)}
              title="Excluir deck"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </GameButton>
          )}

          <GameButton
            variant="arcane"
            size="sm"
            onClick={() => {
              playSfx('CLICK');
              setShowImportModal(true);
            }}
          >
            <Upload className="h-3.5 w-3.5" />
            Importar
          </GameButton>

          <GameButton
            variant="arcane"
            size="sm"
            onClick={() => {
              playSfx('CLICK');
              setShowTestDecksModal(true);
            }}
            title="Importar os 5 decks de teste do motor (60 cartas cada)"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Testes
          </GameButton>

          {activeDeck && (
            <GameButton
              variant="primary"
              size="sm"
              onClick={() => {
                playSfx('QUEST_CLAIM');
                saveDeck(activeDeck);
                toast(`Deck salvo (${deckStats.total} cartas)`);
              }}
            >
              <Save className="h-3.5 w-3.5" />
              Salvar
            </GameButton>
          )}
        </div>
      </header>

      {/* CLEAN 2-COLUMN DECK EDITOR */}
      {tab === 'EDITOR' && activeDeck && (
        <div className="grid grid-cols-1 gap-3 lg:h-[calc(100dvh-132px)] lg:min-h-[560px] lg:grid-cols-12">
          {/* LEFT (65%): Search & Pick Real Cards */}
          <section className="game-surface flex min-h-0 flex-col overflow-hidden rounded-[8px] lg:col-span-8">
            {careerMode ? (
              <div className="border-b border-emerald-500/25 bg-emerald-950/30 px-3 py-1.5 text-[10.5px] text-emerald-200">
                🎯 <strong>Modo Carreira</strong> — você só pode usar as cartas da
                sua coleção ({ownedCountByCardId.size} tipo(s)). Abra boosters na
                Loja para conseguir mais. Troque para <strong>Completo</strong> para
                liberar todas as cartas.
              </div>
            ) : (
              <div className="border-b border-[#c99a45]/25 bg-[#2e2310]/60 px-3 py-1.5 text-[10.5px] text-[#f6dc9c]">
                🧪 <strong>Modo Completo</strong> — todas as cartas do catálogo
                estão liberadas para montar o deck.
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 border-b border-[#c99a45]/25 bg-black/40 p-2.5">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#b48a3e]" />
                <input
                  type="text"
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void runScryfallSearch();
                  }}
                  placeholder="Buscar carta (Enter pesquisa no Scryfall)..."
                  className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#e8be6c] focus:outline-none"
                />
              </div>

              <GameButton
                variant="arcane"
                size="sm"
                disabled={searchingScryfall || cardSearch.trim().length < 2}
                onClick={() => void runScryfallSearch()}
              >
                {searchingScryfall ? '...' : 'Scryfall'}
              </GameButton>

              <div className="flex items-center gap-1">
                {MANA_FILTERS.map((mf) => (
                  <button
                    key={mf.id}
                    type="button"
                    title={mf.label}
                    onClick={() => setCardColor(mf.id)}
                    className={`flex h-7 items-center justify-center rounded-full border transition ${
                      mf.id === 'ALL'
                        ? 'px-2 text-[10px] font-bold uppercase'
                        : 'w-7'
                    } ${
                      cardColor === mf.id
                        ? 'border-[#f2cf84] bg-[#2e2412] text-[#f6dc9c]'
                        : 'border-white/15 bg-black/45 text-slate-400 opacity-75 hover:opacity-100'
                    }`}
                  >
                    {mf.id === 'ALL' ? (
                      'Todas'
                    ) : (
                      <MtgManaIcon color={mf.id} size="sm" />
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  setShowFiltersModal(true);
                }}
                title="Filtros Avançados (CMC, Raridade, Tipo, Formato)"
                className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 font-display text-[11px] font-bold transition ${
                  activeAdvFilterCount > 0
                    ? 'border-[#f2cf84] bg-[#36260f] text-[#f6dc9c] shadow-[0_0_12px_rgba(242,207,132,0.35)]'
                    : 'border-white/20 bg-black/50 text-slate-200 hover:border-[#f2cf84]/70 hover:text-[#f6e4ba]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filtros</span>
                {activeAdvFilterCount > 0 && (
                  <span className="rounded-full bg-[#f2cf84] px-1.5 font-mono text-[10px] font-black text-black">
                    {activeAdvFilterCount}
                  </span>
                )}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {scryfallResults.length > 0 && (
                <div className="space-y-2 border-b border-sky-400/25 pb-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-sky-300">
                      Scryfall ({scryfallResults.length}) — arraste ou clique em +
                    </span>
                    <button
                      type="button"
                      onClick={() => setScryfallResults([])}
                      className="text-[11px] text-slate-400 hover:text-white"
                    >
                      Limpar
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
                    {scryfallResults.map((sc) => (
                      <div
                        key={sc.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            'application/x-scanforge-card',
                            JSON.stringify({ kind: 'SCRYFALL', name: sc.name })
                          );
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        className="flex cursor-grab flex-col gap-1 rounded-[7px] border border-sky-400/35 bg-black/50 p-1.5 active:cursor-grabbing"
                      >
                        {sc.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={sc.imageUrl}
                            alt={sc.name}
                            loading="lazy"
                            decoding="async"
                            className="aspect-[5/7] w-full rounded-[4px] object-cover"
                          />
                        )}
                        <p className="truncate font-display text-[11px] font-bold text-white">
                          {sc.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('CLICK');
                            addByName(sc.name);
                          }}
                          className="flex h-6 items-center justify-center gap-1 rounded border border-sky-400/55 bg-sky-950/60 font-display text-[10px] font-bold text-sky-200"
                        >
                          <Plus className="h-3 w-3" />
                          Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {deckViewMode === 'CATALOG' && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                  {filteredCards.map(renderCatalogCard)}
                </div>
              )}

              {deckViewMode === 'VISUAL_GRID' && (
                <div className="space-y-5">
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="font-display text-sm font-extrabold text-[#f6e4ba]">
                        Deck Principal ({deckStats.playable} cartas)
                      </h3>
                      <span className="font-mono text-[10.5px] text-slate-400">
                        Mouse 2s para ampliar · Use - / + ou ↓SB em cada carta
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                      {sortedDeckEntries.map((entry) => {
                        const card = CARDS_BY_ID.get(entry.cardId);
                        if (!card) return null;
                        return (
                          <div key={entry.cardId} className="group relative flex flex-col gap-1">
                            <div className="relative overflow-hidden rounded-[7px] shadow-lg">
                              <RealMtgCard card={card} size="normal" />
                              <span className="absolute right-1.5 top-1.5 rounded-md border border-[#f2cf84]/75 bg-black/85 px-1.5 py-0.5 font-mono text-[11px] font-black text-[#f6dc9c] shadow">
                                ×{entry.qty}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  playSfx('CLICK');
                                  mutateEntry(entry.cardId, -1);
                                }}
                                className="flex h-6 flex-1 items-center justify-center rounded border border-white/15 bg-black/60 text-slate-200 hover:border-rose-400 hover:text-rose-300"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playSfx('CLICK');
                                  mutateEntry(entry.cardId, 1);
                                }}
                                className="flex h-6 flex-1 items-center justify-center rounded border border-white/15 bg-black/60 text-slate-200 hover:border-emerald-400 hover:text-emerald-300"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                title="Mover 1 cópia para o Sideboard"
                                onClick={() => {
                                  playSfx('CLICK');
                                  moveMainToSideboard(entry.cardId);
                                }}
                                className="flex h-6 items-center justify-center rounded border border-sky-400/45 bg-sky-950/60 px-2 font-mono text-[9.5px] font-bold text-sky-200 hover:bg-sky-900/70"
                              >
                                ↓SB
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Visual Sideboard Grid */}
                  <div className="border-t border-sky-400/25 pt-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="font-display text-sm font-extrabold text-sky-300">
                        Sideboard ({deckStats.sb}/15)
                      </h3>
                    </div>
                    {(activeDeck.sideboard ?? []).length === 0 ? (
                      <p className="rounded-lg border border-dashed border-white/15 py-6 text-center text-xs text-slate-400">
                        Nenhuma carta no Sideboard. Use ↓SB nas cartas do deck ou adicione pelo catálogo.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                        {(activeDeck.sideboard ?? []).map((sb) => {
                          const card =
                            (sb.cardId ? CARDS_BY_ID.get(sb.cardId) : undefined) ??
                            officialCards.find(
                              (c) => c.name.toLowerCase() === sb.name.toLowerCase()
                            );
                          return (
                            <div key={sb.name} className="flex flex-col gap-1">
                              <div className="relative overflow-hidden rounded-[7px] shadow-lg">
                                {card ? (
                                  <RealMtgCard card={card} size="normal" />
                                ) : (
                                  <div className="flex aspect-[5/7] items-center justify-center rounded-[7px] border border-sky-400/30 bg-sky-950/30 p-2 text-center font-display text-xs font-bold text-sky-100">
                                    {sb.name}
                                  </div>
                                )}
                                <span className="absolute right-1.5 top-1.5 rounded-md border border-sky-300/75 bg-black/85 px-1.5 py-0.5 font-mono text-[11px] font-black text-sky-200 shadow">
                                  ×{sb.qty}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSfx('CLICK');
                                    mutateSideboard(sb.name, -1, sb.cardId);
                                  }}
                                  className="flex h-6 flex-1 items-center justify-center rounded border border-white/15 bg-black/60 text-slate-200 hover:border-rose-400"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSfx('CLICK');
                                    mutateSideboard(sb.name, 1, sb.cardId);
                                  }}
                                  className="flex h-6 flex-1 items-center justify-center rounded border border-white/15 bg-black/60 text-slate-200 hover:border-emerald-400"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Mover 1 cópia para o Deck Principal"
                                  onClick={() => {
                                    playSfx('CLICK');
                                    moveSideboardToMain(sb.name, sb.cardId);
                                  }}
                                  className="flex h-6 items-center justify-center rounded border border-emerald-400/45 bg-emerald-950/60 px-2 font-mono text-[9.5px] font-bold text-emerald-200 hover:bg-emerald-900/70"
                                >
                                  ↑Deck
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {deckViewMode === 'CURVE_STACKS' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-extrabold text-[#f6e4ba]">
                      Visualização por Curva de Mana (Estilo MTG Arena)
                    </h3>
                    <span className="font-mono text-[10.5px] text-slate-400">
                      Clique para remover (-1) · Mouse 2s para ampliar
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                    {(
                      [
                        { label: 'CMC 0–1', match: (c: CardDef) => c.type !== 'LAND' && c.cmc <= 1 },
                        { label: 'CMC 2', match: (c: CardDef) => c.type !== 'LAND' && c.cmc === 2 },
                        { label: 'CMC 3', match: (c: CardDef) => c.type !== 'LAND' && c.cmc === 3 },
                        { label: 'CMC 4', match: (c: CardDef) => c.type !== 'LAND' && c.cmc === 4 },
                        { label: 'CMC 5+', match: (c: CardDef) => c.type !== 'LAND' && c.cmc >= 5 },
                        { label: 'Terrenos', match: (c: CardDef) => c.type === 'LAND' },
                      ] as const
                    ).map((col) => {
                      const colEntries = sortedDeckEntries.filter((e) => {
                        const c = CARDS_BY_ID.get(e.cardId);
                        return c ? col.match(c) : false;
                      });
                      const colTotal = colEntries.reduce((s, e) => s + e.qty, 0);
                      return (
                        <div
                          key={col.label}
                          className="flex flex-col rounded-xl border border-white/10 bg-black/40 p-2"
                        >
                          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1 font-mono text-[10px] font-bold">
                            <span className="text-[#f2cf84]">{col.label}</span>
                            <span className="text-slate-400">{colTotal}</span>
                          </div>
                          <div className="flex flex-col">
                            {colEntries.map((entry, idx) => {
                              const card = CARDS_BY_ID.get(entry.cardId);
                              if (!card) return null;
                              return (
                                <div
                                  key={entry.cardId}
                                  style={{ marginTop: idx === 0 ? 0 : -112 }}
                                  onClick={() => {
                                    playSfx('CLICK');
                                    mutateEntry(entry.cardId, -1);
                                  }}
                                  className="relative cursor-pointer transition-transform hover:z-30 hover:-translate-y-2"
                                >
                                  <RealMtgCard card={card} size="small" />
                                  <span className="absolute right-1 top-1 rounded bg-black/85 px-1 font-mono text-[9.5px] font-black text-[#f6dc9c]">
                                    ×{entry.qty}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* RIGHT (35%): Your Deck (Simple Fast Edit + Drop Zone) */}
          <aside
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              if (!isDragOverDeck) setIsDragOverDeck(true);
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

            {/* MTG Arena Deck Header + View Modes + Target Toggle */}
            <div className="space-y-2 border-b border-[#c99a45]/30 bg-gradient-to-b from-[#171d29] to-[#0d1119] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-extrabold text-[#f6e4ba]">
                    {activeDeck.name}
                  </h2>
                  <p className="font-mono text-[11px] text-slate-300">
                    {deckStats.total}/
                    {deckLegality.format.hasCommanderZone ? 100 : 60} Cartas ·{' '}
                    <span className="text-sky-300">SB {deckStats.sb}/15</span> ·{' '}
                    <span className="text-[#f2cf84]">
                      {deckLegality.format.shortLabel}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  title="Mostrar / Ocultar Curva de Mana"
                  onClick={() => {
                    playSfx('CLICK');
                    setShowManaCurve((v) => !v);
                  }}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition ${
                    showManaCurve
                      ? 'border-[#f2cf84] bg-[#2e2310] text-[#f2cf84]'
                      : 'border-white/15 bg-black/50 text-amber-300 hover:border-[#f2cf84]/70'
                  }`}
                >
                  <BarChart3 className="h-4 w-4" />
                </button>
              </div>

              {/* 3 Visualização Modes */}
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-black/50 p-0.5 font-display text-[10px] font-bold">
                {(
                  [
                    ['CATALOG', '📋 Catálogo'],
                    ['VISUAL_GRID', '🃏 Grade Deck'],
                    ['CURVE_STACKS', '📊 Curva'],
                  ] as const
                ).map(([vm, label]) => (
                  <button
                    key={vm}
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      setDeckViewMode(vm);
                    }}
                    className={`rounded-md py-1 transition ${
                      deckViewMode === vm
                        ? 'bg-[#d6a954] text-[#0a0d13]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Add Target + Sidebar Section Filter (Deck Principal vs Sideboard) */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="grid flex-1 grid-cols-2 gap-1 rounded-lg border border-white/10 bg-black/50 p-0.5 font-mono text-[9.5px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      setAddTarget('MAIN');
                    }}
                    className={`rounded py-1 transition ${
                      addTarget === 'MAIN'
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    + Add Deck
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      setAddTarget('SIDEBOARD');
                    }}
                    className={`rounded py-1 transition ${
                      addTarget === 'SIDEBOARD'
                        ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    + Add SB ({deckStats.sb}/15)
                  </button>
                </div>

                <select
                  aria-label="Filtrar lista lateral"
                  value={sidebarSection}
                  onChange={(e) =>
                    setSidebarSection(e.target.value as 'ALL' | 'MAIN' | 'SIDEBOARD')
                  }
                  className="rounded-md border border-white/15 bg-black/60 px-1.5 py-1 font-mono text-[9.5px] font-bold text-slate-200"
                >
                  <option value="ALL">Tudo</option>
                  <option value="MAIN">Só Deck</option>
                  <option value="SIDEBOARD">Só SB</option>
                </select>
              </div>

              {showManaCurve && (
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
                            height: `${Math.max(4, Math.round((cnt / deckStats.maxCurve) * 34))}px`,
                          }}
                        />
                        <span className="font-mono text-[9px] font-bold text-slate-300">
                          {idx === 6 ? '6+' : idx}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-1.5 text-center font-mono text-[10px] text-slate-400">
                    {deckStats.creatures} Criat · {deckStats.spells} Mág ·{' '}
                    {deckStats.lands} Terr
                  </p>
                </div>
              )}

              {deckLegality.violations.length > 0 && (
                <p
                  title={deckLegality.violations
                    .map((v) => `${v.cardName}: ${v.reasonPt}`)
                    .join('\n')}
                  className="inline-flex items-center gap-1 rounded border border-amber-500/45 bg-amber-950/50 px-2 py-1 text-[10.5px] font-semibold text-amber-200"
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  {deckLegality.violations.length} regra(s) de{' '}
                  {deckLegality.format.shortLabel}
                </p>
              )}

              {careerMode && deckOwnershipIssues.length > 0 && (
                <p
                  title={deckOwnershipIssues
                    .map(
                      (i) =>
                        `${CARDS_BY_ID.get(i.cardId)?.name ?? i.cardId}: falta(m) ${i.missing} cópia(s) — abra boosters`
                    )
                    .join('\n')}
                  className="inline-flex items-center gap-1 rounded border border-rose-500/45 bg-rose-950/50 px-2 py-1 text-[10.5px] font-semibold text-rose-200"
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  🔒 {deckOwnershipIssues.length} carta(s) fora da coleção (abra boosters)
                </p>
              )}
            </div>

            {/* MTG Arena Color-Coded Deck Strips */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {sortedDeckEntries.length === 0 && deckStats.refs === 0 && (
                <p className="py-12 text-center text-xs text-slate-400">
                  Clique em qualquer carta à esquerda ou arraste-a para cá.
                </p>
              )}

              {sidebarSection !== 'SIDEBOARD' && sortedDeckEntries.map((entry) => {
                const card = CARDS_BY_ID.get(entry.cardId);
                if (!card) return null;
                const isCom = activeDeck.commanderCardId === card.id;
                const banned = getCardBanInfo(card.id).bannedInCommander;
                const stripStyle = getDeckStripStyle(card);
                return (
                  <div
                    key={entry.cardId}
                    data-hover-card-id={entry.cardId}
                    onClick={() => {
                      playSfx('CLICK');
                      mutateEntry(entry.cardId, -1);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      playSfx('CLICK');
                      setPreviewCard(card);
                    }}
                    title="Clique para remover (-1) · Clique direito para ampliar"
                    className={`group flex cursor-pointer items-center justify-between gap-1.5 rounded-[5px] border px-1.5 py-1 shadow-sm transition hover:brightness-115 ${
                      isCom
                        ? 'border-[#f2cf84] ring-1 ring-[#f2cf84]/70'
                        : ''
                    } ${stripStyle}`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span className="flex h-5 w-6 shrink-0 items-center justify-center rounded bg-black/75 font-mono text-[11px] font-extrabold text-white">
                        {isCom ? (
                          <Crown className="h-3 w-3 text-[#f2cf84]" />
                        ) : (
                          `${entry.qty}x`
                        )}
                      </span>
                      <span className="truncate font-display text-xs font-bold drop-shadow">
                        {card.name}
                      </span>
                      {banned && (
                        <span className="shrink-0 rounded bg-rose-950/90 px-1 font-mono text-[9px] font-bold text-rose-300">
                          BAN
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {card.manaCost && (
                        <span className="font-mono text-[10.5px] font-extrabold text-white/90 group-hover:hidden">
                          {card.manaCost.replace(/[{}]/g, '')}
                        </span>
                      )}
                      <div className="hidden items-center gap-0.5 group-hover:flex">
                        {selectedFormat === 'COMMANDER' &&
                          card.type === 'CREATURE' && (
                            <button
                              type="button"
                              title="Definir como Comandante"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDeckCommander(card.id);
                              }}
                              className={`rounded p-0.5 ${
                                isCom
                                  ? 'bg-[#e8be6c] text-black'
                                  : 'bg-black/60 text-slate-300 hover:text-[#f2cf84]'
                              }`}
                            >
                              <Crown className="h-3 w-3" />
                            </button>
                          )}
                        <button
                          type="button"
                          title="Mover 1 cópia para o Sideboard"
                          onClick={(e) => {
                            e.stopPropagation();
                            playSfx('CLICK');
                            moveMainToSideboard(entry.cardId);
                          }}
                          className="flex h-5 items-center justify-center rounded bg-sky-950/90 px-1 font-mono text-[9px] font-bold text-sky-200 hover:bg-sky-800"
                        >
                          ↓SB
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playSfx('CLICK');
                            mutateEntry(entry.cardId, -1);
                          }}
                          className="flex h-5 w-5 items-center justify-center rounded bg-black/70 text-slate-200 hover:text-rose-300"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playSfx('CLICK');
                            mutateEntry(entry.cardId, 1);
                          }}
                          className="flex h-5 w-5 items-center justify-center rounded bg-black/70 text-slate-200 hover:text-emerald-300"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Compact Reference Cards Section */}
              {(activeDeck.externalRefs ?? []).length > 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowRefs((v) => !v)}
                    className="mb-1.5 flex w-full items-center justify-between border-t border-[#c99a45]/25 px-1 pt-2 font-display text-[10.5px] font-bold uppercase text-amber-300"
                  >
                    <span>Referências ({deckStats.refs})</span>
                    <span>{showRefs ? 'Ocultar' : 'Mostrar'}</span>
                  </button>
                  {showRefs && (
                    <div className="space-y-1">
                      {(activeDeck.externalRefs ?? []).map((ref) => (
                        <div
                          key={ref.name}
                          className="flex items-center justify-between gap-2 rounded-[5px] border border-amber-500/20 bg-amber-950/20 px-2.5 py-1 text-xs"
                        >
                          <span className="truncate text-slate-200">
                            {ref.name}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => mutateRef(ref.name, -1)}
                              className="flex h-5 w-5 items-center justify-center rounded border border-white/10 bg-black/45 text-slate-300 hover:border-rose-400"
                            >
                              <Minus className="h-2.5 w-2.5" />
                            </button>
                            <span className="w-5 text-center font-mono text-[11px] font-bold text-amber-300">
                              {ref.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => mutateRef(ref.name, 1)}
                              className="flex h-5 w-5 items-center justify-center rounded border border-white/10 bg-black/45 text-slate-300 hover:border-emerald-400"
                            >
                              <Plus className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Full Interactive Sideboard Section */}
              {sidebarSection !== 'MAIN' && (
                <div className="border-t border-sky-400/25 pt-2">
                  <div className="mb-1.5 flex items-center justify-between px-1">
                    <p className="font-display text-[10.5px] font-bold uppercase text-sky-300">
                      Sideboard ({deckStats.sb}/15)
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        setAddTarget((t) => (t === 'SIDEBOARD' ? 'MAIN' : 'SIDEBOARD'));
                      }}
                      className="font-mono text-[9.5px] font-bold text-sky-300/90 hover:text-white"
                    >
                      {addTarget === 'SIDEBOARD' ? '✓ Adicionando aqui' : '+ Add pelo catálogo'}
                    </button>
                  </div>
                  {(activeDeck.sideboard ?? []).length === 0 ? (
                    <p className="rounded border border-dashed border-sky-400/20 bg-sky-950/10 py-3 text-center text-[10.5px] text-slate-400">
                      Sideboard vazio (opcional, máx. 15). Use ↓SB ou &quot;+ Add SB&quot;.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {(activeDeck.sideboard ?? []).map((sb) => {
                        const resolvedCard =
                          (sb.cardId ? CARDS_BY_ID.get(sb.cardId) : undefined) ??
                          officialCards.find(
                            (c) => c.name.toLowerCase() === sb.name.toLowerCase()
                          );
                        return (
                          <div
                            key={sb.name}
                            data-hover-card-id={resolvedCard?.id}
                            onContextMenu={(e) => {
                              if (!resolvedCard) return;
                              e.preventDefault();
                              setPreviewCard(resolvedCard);
                            }}
                            className="group flex items-center justify-between gap-1.5 rounded-[5px] border border-sky-400/25 bg-sky-950/25 px-2 py-1 text-xs transition hover:border-sky-300/60 hover:bg-sky-950/45"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-1.5">
                              <span className="flex h-5 w-6 shrink-0 items-center justify-center rounded bg-black/70 font-mono text-[10.5px] font-extrabold text-sky-200">
                                {sb.qty}x
                              </span>
                              <span className="truncate font-semibold text-slate-100">
                                {sb.name}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                title="Mover 1 cópia para o Deck Principal"
                                onClick={() => {
                                  playSfx('CLICK');
                                  moveSideboardToMain(sb.name, sb.cardId ?? resolvedCard?.id);
                                }}
                                className="flex h-5 items-center justify-center rounded bg-emerald-950/90 px-1.5 font-mono text-[9px] font-bold text-emerald-200 hover:bg-emerald-800"
                              >
                                ↑Deck
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playSfx('CLICK');
                                  mutateSideboard(sb.name, -1, sb.cardId ?? resolvedCard?.id);
                                }}
                                className="flex h-5 w-5 items-center justify-center rounded bg-black/70 text-slate-200 hover:text-rose-300"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playSfx('CLICK');
                                  mutateSideboard(sb.name, 1, sb.cardId ?? resolvedCard?.id);
                                }}
                                className="flex h-5 w-5 items-center justify-center rounded bg-black/70 text-slate-200 hover:text-emerald-300"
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
              )}
            </div>

            {/* MTG Arena Glowing "Concluído" Footer CTA */}
            <div className="border-t border-[#c99a45]/30 bg-black/60 p-2.5">
              <button
                type="button"
                onClick={() => {
                  saveDeck(activeDeck);
                  playSfx('QUEST_CLAIM');
                  toast(`Deck "${activeDeck.name}" salvo (${deckStats.total} cartas)!`);
                }}
                className="w-full rounded-full border-b-[3px] border-[#9a3412] bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#c2410c] py-2 font-display text-sm font-extrabold tracking-wide text-white shadow-[0_0_22px_rgba(234,88,12,0.45)] transition hover:brightness-110 active:translate-y-[1px]"
              >
                Concluído
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: FULL 1,070-SET COLLECTION */}
      {tab === 'COLLECTION' && <CollectionBrowser />}

      {/* TAB 3: ARCHETYPES */}
      {tab === 'TOP200' && (
        <section className="game-surface space-y-3 rounded-[8px] p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#b48a3e]" />
            <input
              type="text"
              value={archSearch}
              onChange={(e) => setArchSearch(e.target.value)}
              placeholder="Buscar arquétipo..."
              className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] py-1.5 pl-8 pr-3 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredArchetypes.map((arch) => (
              <div
                key={arch.id}
                className="flex items-center justify-between gap-2 rounded-[6px] border border-[#6f5322]/55 bg-black/45 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-[#f6e4ba]">
                    {arch.name}
                  </p>
                  <p className="font-mono text-[10px] text-slate-400">
                    {arch.format} · {arch.tier}
                  </p>
                </div>
                <GameButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const res = cloneArchetypeToDeck(arch.id, true);
                    if (res.ok && res.deck) {
                      playSfx('QUEST_CLAIM');
                      selectActiveDeck(res.deck.id);
                      setTab('EDITOR');
                      toast(`Clonado: ${arch.name}`);
                    }
                  }}
                >
                  Usar
                </GameButton>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Floating Toast */}
      {statusMsg && (
        <div className="game-hud-glass fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-[6px] px-4 py-2 font-display text-xs font-bold text-[#f6e4ba]">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="ml-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {showTestDecksModal && (
        <TestDecksModal
          onClose={() => setShowTestDecksModal(false)}
          onImportDeck={(importedDeck) => {
            saveDeck(importedDeck);
            toast(`Importado: ${importedDeck.name}`);
          }}
        />
      )}

      {showImportModal && (
        <DeckImportExportModal
          activeDeck={activeDeck}
          onClose={() => setShowImportModal(false)}
          onImportDeck={(importedDeck) => {
            saveDeck(importedDeck);
            selectActiveDeck(importedDeck.id);
            setShowImportModal(false);
            setTab('EDITOR');
            toast(`Importado: ${importedDeck.name}`);
          }}
        />
      )}

      {showFiltersModal && (
        <ArenaAdvancedFiltersModal
          filters={advFilters}
          selectedFormat={selectedFormat}
          onChangeFilters={setAdvFilters}
          onChangeFormat={setSelectedFormat}
          onClose={() => setShowFiltersModal(false)}
        />
      )}

      {previewCard && activeDeck && (
        <ArenaCardPreviewModal
          card={previewCard}
          inDeckQty={
            activeDeck.entries.find((e) => e.cardId === previewCard.id)?.qty ?? 0
          }
          ownedQty={ownedCountByCardId.get(previewCard.id) ?? 0}
          onAdd={() => mutateEntry(previewCard.id, 1)}
          onRemove={() => mutateEntry(previewCard.id, -1)}
          onClose={() => setPreviewCard(null)}
        />
      )}

      {doctorResult && activeDeck && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setDoctorResult(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060a]/85 p-3 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-pop game-surface-gold w-full max-w-2xl space-y-4 rounded-xl p-5"
          >
            <div className="flex items-center justify-between border-b border-[#c99a45]/30 pb-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#f2cf84] bg-[#2e2310] font-mono text-xl font-black text-[#f2cf84]">
                  {doctorResult.grade}
                </span>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#f6e4ba]">
                    Deck Doctor — {doctorResult.provider.toUpperCase()}
                  </h2>
                  <p className="text-xs text-slate-300">{activeDeck.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDoctorResult(null)}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="font-readable text-xs leading-relaxed text-slate-200">
              {doctorResult.summary}
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/30 p-3">
                <p className="font-mono text-[10.5px] font-bold uppercase text-emerald-300">
                  + Adições Sugeridas
                </p>
                <ul className="mt-1.5 space-y-1.5 text-xs text-slate-200">
                  {doctorResult.additions.map((a, idx) => (
                    <li key={idx}>
                      <strong className="text-white">{a.cardName}</strong>:{' '}
                      <span className="text-slate-300">{a.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-rose-400/35 bg-rose-950/30 p-3">
                <p className="font-mono text-[10.5px] font-bold uppercase text-rose-300">
                  - Cortes Opcionais
                </p>
                {doctorResult.cuts.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-400">
                    Nenhum corte obrigatório detectado.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1.5 text-xs text-slate-200">
                    {doctorResult.cuts.map((c, idx) => (
                      <li key={idx}>
                        <strong className="text-white">{c.cardName}</strong>:{' '}
                        <span className="text-slate-300">{c.reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <GameButton
                variant="secondary"
                size="sm"
                onClick={() => setDoctorResult(null)}
              >
                Fechar
              </GameButton>
              <GameButton
                variant="primary"
                size="sm"
                onClick={() => {
                  playSfx('QUEST_CLAIM');
                  let nextEntries = [...activeDeck.entries];
                  for (const add of doctorResult.additions) {
                    const card = officialCards.find(
                      (c) => c.name.toLowerCase() === add.cardName.toLowerCase()
                    );
                    if (!card) continue;
                    const existing = nextEntries.find(
                      (e) => e.cardId === card.id
                    );
                    nextEntries = existing
                      ? nextEntries.map((e) =>
                          e.cardId === card.id
                            ? { ...e, qty: Math.min(4, e.qty + 1) }
                            : e
                        )
                      : [...nextEntries, { cardId: card.id, qty: 1 }];
                  }
                  saveDeck({ ...activeDeck, entries: nextEntries });
                  setDoctorResult(null);
                  toast('Sugestões do Deck Doctor aplicadas ao deck!');
                }}
              >
                <Check className="h-3.5 w-3.5" />
                Aplicar Adições (1 Clique)
              </GameButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
