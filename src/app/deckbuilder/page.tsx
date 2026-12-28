'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Crown, FlaskConical, Layers, Library, Minus, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { ALL_CARDS, CARDS_BY_ID, TOP200_ARCHETYPES } from '@/engine/catalog';
import { getCardBanInfo } from '@/engine/banlist';
import { MTG_FORMATS, MTG_FORMATS_BY_ID, isLegalCommanderCard, validateDeckForFormat, type MtgFormatId } from '@/engine/formats';
import { isOfficialMtgCard } from '@/engine/scryfallArt';
import { BASIC_LAND_IDS, getDeckOwnershipIssues, isBasicLandId } from '@/engine/collection';
import { rateDeck, rebalanceBasicLands } from '@/engine/deckRating';
import { playSfx } from '@/engine/sfx';
import type { CardDef, DeckArchetype } from '@/engine/types';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { DeckImportExportModal } from '@/components/deckbuilder/DeckImportExportModal';
import { TestDecksModal } from '@/components/deckbuilder/TestDecksModal';
import {
  ENGINE_TEST_DECKS,
  TEST_DECKS_SEED_ATTEMPT_KEY,
  resolveEngineTestDeck,
} from '@/engine/testDecks';
import { DeckEditor } from '@/components/deckbuilder/DeckEditor';
import { DeckRow, StepButton } from '@/components/deckbuilder/deckUi';
import { CareerDialog } from '@/components/career/CareerDialog';
import { CollectionBrowser } from '@/components/collection/CollectionBrowser';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

type BuilderTab = 'EDITOR' | 'COLLECTION' | 'TOP200';

/** Commander decks list the commander among their 100 cards here. */
const targetSizeOf = (format: MtgFormatId) => (format === 'COMMANDER' ? 100 : 60);
const MAX_BASICS = 40;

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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [doctorError, setDoctorError] = useState(false);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorResult, setDoctorResult] = useState<{
    provider: string;
    grade: string;
    summary: string;
    cuts: Array<{ cardName: string; reason: string }>;
    additions: Array<{ cardName: string; reason: string }>;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [cardSearch, setCardSearch] = useState('');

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
        setStatusMsg(`${imported} decks de teste do motor importados!`);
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

  const pool = useMemo(
    () =>
      careerMode
        ? [...ownedCountByCardId.keys()].map((id) => CARDS_BY_ID.get(id)).filter((c): c is CardDef => Boolean(c))
        : officialCards,
    [careerMode, officialCards, ownedCountByCardId]
  );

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

  const mainCount = activeDeck?.entries.reduce((sum, e) => sum + e.qty, 0) ?? 0;
  const targetSize = targetSizeOf(selectedFormat);
  const maxCopies = MTG_FORMATS_BY_ID.get(selectedFormat)?.maxCopies ?? 4;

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
    const maxCopy = isBasicLandId(cardId) ? MAX_BASICS : maxCopies;
    const existing = activeDeck.entries.find((e) => e.cardId === cardId);
    const currentQty = existing?.qty ?? 0;
    // Booster-only collection rule (career mode): basic lands are unlimited,
    // everything else is capped by the copies the player actually owns.
    if (careerMode && delta > 0 && !isBasicLandId(cardId)) {
      const ownedQty = ownedCountByCardId.get(cardId) ?? 0;
      if (currentQty >= ownedQty) {
        toast(
          `Você possui ${ownedQty} cópias de ${card.name}. Abra boosters para conseguir mais!`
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
          `Você possui ${ownedQty} cópias de ${matchName}. Abra boosters para conseguir mais!`
        );
        return;
      }
    }

    const nextQty = Math.min(
      maxCopies,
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
    toast(`${card.name} movida para o Sideboard`);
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
          `${card.name} não está na sua coleção. Abra boosters para conseguir esta carta!`
        );
        return;
      }
    }

    const nextSb =
      existingSb.qty <= 1
        ? curSb.filter((r) => r !== existingSb)
        : curSb.map((r) => (r === existingSb ? { ...r, qty: r.qty - 1 } : r));

    const maxCopy = isBasicLandId(card.id) ? MAX_BASICS : maxCopies;
    const existingMain = activeDeck.entries.find((e) => e.cardId === card.id);
    const nextEntries = existingMain
      ? activeDeck.entries.map((e) =>
          e.cardId === card.id ? { ...e, qty: Math.min(maxCopy, e.qty + 1) } : e
        )
      : [...activeDeck.entries, { cardId: card.id, qty: 1 }];

    saveDeck({ ...activeDeck, entries: nextEntries, sideboard: nextSb });
    toast(`${card.name} movida para o Deck Principal`);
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
        `"${name}" não está na sua coleção. Abra boosters para conseguir cartas!`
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
      toast('Só com a sua coleção: abra boosters para conseguir essa carta.');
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

  const askDoctor = async () => {
    if (!activeDeck) return;
    playSfx('CLICK');
    setDoctorLoading(true);
    setDoctorError(false);
    try {
      const { shape } = rateDeck(activeDeck.entries, targetSize);
      const res = await fetch('/api/ai-deck-doctor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deckName: activeDeck.name,
          format: selectedFormat,
          totalCards: shape.total,
          landsCount: shape.lands,
          creaturesCount: shape.creatures,
          spellsCount: shape.spells,
          deckLines: activeDeck.entries.map((e) => `${e.qty}x ${CARDS_BY_ID.get(e.cardId)?.name ?? e.cardId}`),
          availablePoolNames: pool.filter((c) => c.type !== 'LAND').slice(0, 85).map((c) => c.name),
        }),
      });
      if (res.ok) setDoctorResult(await res.json());
      else setDoctorError(true);
    } catch {
      setDoctorError(true);
    } finally {
      setDoctorLoading(false);
    }
  };

  const applyDoctor = () => {
    if (!activeDeck || !doctorResult) return;
    let entries = [...activeDeck.entries];
    let added = 0;
    for (const { cardName } of doctorResult.additions) {
      const card = pool.find((c) => c.name.toLowerCase() === cardName.toLowerCase());
      const have = entries.find((e) => e.cardId === card?.id)?.qty ?? 0;
      if (!card || have >= limitOf(card.id)) continue;
      added += 1;
      entries = have > 0 ? entries.map((e) => (e.cardId === card.id ? { ...e, qty: have + 1 } : e)) : [...entries, { cardId: card.id, qty: 1 }];
    }
    saveDeck({ ...activeDeck, entries });
    setDoctorResult(null);
    toast(added > 0 ? `${added} cartas sugeridas entraram no deck.` : 'Nenhuma sugestão coube no deck.');
  };

  const createDeck = () => {
    const deck: DeckArchetype = {
      id: `deck-${Date.now().toString(36)}`,
      name: `Deck novo ${decks.length + 1}`,
      format: selectedFormat,
      era: 'Custom',
      tier: 'Custom',
      npcId: '',
      entries: [],
    };
    saveDeck(deck);
    selectActiveDeck(deck.id);
    toast('Deck novo criado. Escolha as cartas.');
  };

  const limitOf = (cardId: string) =>
    isBasicLandId(cardId)
      ? MAX_BASICS
      : careerMode
        ? Math.min(maxCopies, ownedCountByCardId.get(cardId) ?? 0)
        : maxCopies;

  const problems = new Map(deckLegality.violations.map((v) => [v.cardId, v.reasonPt]));
  if (careerMode) {
    for (const issue of deckOwnershipIssues) {
      problems.set(issue.cardId, 'Você não tem todas as cópias desta carta.');
    }
  }
  const sideboard = activeDeck?.sideboard ?? [];
  const refs = activeDeck?.externalRefs ?? [];
  const sideCount = sideboard.reduce((sum, e) => sum + e.qty, 0);

  return (
    <div className="mx-auto max-w-[1700px] space-y-4 pb-10">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <nav aria-label="Seções do deckbuilder" className="no-scrollbar flex gap-1 overflow-x-auto">
          {(
            [
              { id: 'EDITOR', label: 'Montar deck', icon: Layers },
              { id: 'COLLECTION', label: 'Coleção', icon: Library },
              { id: 'TOP200', label: 'Decks prontos', icon: Sparkles },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => {
                playSfx('CLICK');
                setTab(id);
              }}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-4 font-display text-[15px] font-bold transition ${
                tab === id ? 'bg-[#f2cf84] text-[#140e04]' : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>

        {tab === 'EDITOR' && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <GameButton variant="arcane" disabled={doctorLoading || !activeDeck} onClick={() => void askDoctor()}>
              <Sparkles className="h-4 w-4" />
              {doctorLoading ? 'Analisando' : 'Opinião da IA'}
            </GameButton>
            <GameButton onClick={() => setShowImportModal(true)}>
              <Upload className="h-4 w-4" /> Importar ou exportar
            </GameButton>
            <GameButton variant="ghost" onClick={() => setShowTestDecksModal(true)} title="Cinco decks que testam as regras do jogo">
              <FlaskConical className="h-4 w-4" /> Decks de teste
            </GameButton>
          </div>
        )}
      </header>

      {doctorError && tab === 'EDITOR' && (
        <p role="alert" className="text-sm text-rose-300">A IA não respondeu agora. Tente de novo daqui a pouco.</p>
      )}

      {tab === 'EDITOR' && activeDeck && (
        <DeckEditor
          key={activeDeck.id}
          pool={pool}
          entries={activeDeck.entries}
          targetSize={targetSize}
          limitOf={limitOf}
          ownedOf={careerMode ? (id) => ownedCountByCardId.get(id) ?? 0 : undefined}
          onAdd={(id) => mutateEntry(id, 1)}
          onRemove={(id) => mutateEntry(id, -1)}
          onAutoLands={() => {
            saveDeck({ ...activeDeck, entries: rebalanceBasicLands(activeDeck.entries, targetSize) });
            toast('Terrenos acertados pelas cores do deck.');
          }}
          onSearchChange={(q) => {
            setCardSearch(q);
            if (!q) setScryfallResults([]);
          }}
          onSearchEnter={() => !careerMode && void runScryfallSearch()}
          emptyText="Sua coleção está vazia. Abra boosters ou libere todas as cartas para montar à vontade."
          warningOf={(id) => problems.get(id)}
          toolbar={
            <div role="group" aria-label="Cartas liberadas" className="flex rounded-lg bg-[#171c27] p-0.5 ring-1 ring-white/10">
              {(
                [
                  { id: 'CAREER', label: 'Minha coleção' },
                  { id: 'FULL', label: 'Todas as cartas' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={deckBuilderMode === m.id}
                  onClick={() => {
                    playSfx('CLICK');
                    setDeckBuilderMode(m.id);
                  }}
                  className={`h-9 rounded-md px-3 text-sm font-semibold ${deckBuilderMode === m.id ? 'bg-[#f2cf84] text-[#140e04]' : 'text-slate-300 hover:text-white'}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          }
          poolExtras={
            !careerMode && cardSearch.trim().length > 1 ? (
              <section aria-label="Busca no Scryfall" className="mb-5">
                <div className="flex flex-wrap items-center gap-3">
                  <GameButton size="sm" disabled={searchingScryfall} onClick={() => void runScryfallSearch()}>
                    {searchingScryfall ? 'Buscando' : `Buscar "${cardSearch.trim()}" no Scryfall`}
                  </GameButton>
                  <span className="text-[13px] text-slate-400">Cartas que o jogo não tem ficam anotadas no deck, mas não entram no duelo.</span>
                </div>
                {scryfallResults.length > 0 && (
                  <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5 xl:grid-cols-7">
                    {scryfallResults.map((sc) => (
                      <li key={sc.id}>
                        <button type="button" onClick={() => addByName(sc.name)} aria-label={`Pôr ${sc.name}`} className="block w-full overflow-hidden rounded-lg transition hover:-translate-y-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={sc.imageUrl} alt={sc.name} loading="lazy" className="w-full" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null
          }
          deckTitle={
            <div className="space-y-2">
              <label className="block">
                <span className="sr-only">Nome do deck</span>
                <input
                  value={activeDeck.name}
                  onChange={(e) => saveDeck({ ...activeDeck, name: e.target.value })}
                  maxLength={60}
                  className="-mx-2 w-full rounded-md bg-transparent px-2 py-1 font-display text-lg font-bold text-[#fbeecb] outline-none hover:bg-white/5 focus:bg-black/40 focus:ring-1 focus:ring-[#f2cf84]"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <select aria-label="Trocar de deck" value={activeDeck.id} onChange={(e) => selectActiveDeck(e.target.value)} className="h-9 min-w-0 max-w-[170px] flex-1 rounded-md bg-[#171c27] px-2 text-sm text-slate-100 ring-1 ring-white/10">
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <select aria-label="Formato" value={selectedFormat} onChange={(e) => setSelectedFormat(e.target.value as MtgFormatId)} className="h-9 rounded-md bg-[#171c27] px-2 text-sm text-slate-100 ring-1 ring-white/10">
                  {MTG_FORMATS.map((f) => (
                    <option key={f.id} value={f.id}>{f.shortLabel}</option>
                  ))}
                </select>
                <StepButton label="Criar deck novo" onClick={createDeck}><Plus className="h-4 w-4" /></StepButton>
                <StepButton label="Excluir este deck" disabled={decks.length <= 1} onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /></StepButton>
              </div>
            </div>
          }
          deckTools={
            problems.size > 0 ? (
              <p className="rounded-lg bg-rose-950/50 px-3 py-2 text-[13px] text-rose-200">
                {problems.size === 1 ? 'Uma carta não pode' : `${problems.size} cartas não podem`} ser usada{problems.size === 1 ? '' : 's'} assim. Elas estão com borda vermelha.
              </p>
            ) : null
          }
          rowActions={(card) => (
            <>
              {selectedFormat === 'COMMANDER' && isLegalCommanderCard(card.id) && !getCardBanInfo(card.id).bannedInCommander && (
                <StepButton
                  label={activeDeck.commanderCardId === card.id ? `${card.name} é o comandante` : `Fazer de ${card.name} o comandante`}
                  onClick={() => {
                    setActiveDeckCommander(card.id);
                    toast(`Comandante: ${card.name}`);
                  }}
                >
                  <Crown className={`h-4 w-4 ${activeDeck.commanderCardId === card.id ? 'fill-[#f2cf84] text-[#f2cf84]' : ''}`} />
                </StepButton>
              )}
              <StepButton label={`Mandar ${card.name} para a reserva`} disabled={sideCount >= 15} onClick={() => moveMainToSideboard(card.id)}>
                <ArrowDown className="h-4 w-4" />
              </StepButton>
            </>
          )}
          inspectorExtra={(card) =>
            isBasicLandId(card.id) ? null : (
              <GameButton disabled={sideCount >= 15} onClick={() => mutateSideboard(card.id, 1, card.id)}>Pôr na reserva</GameButton>
            )
          }
          deckExtras={
            <>
              {selectedFormat === 'COMMANDER' && (
                <p className="text-[13px] text-slate-300">
                  Comandante: <strong className="text-[#f2cf84]">{CARDS_BY_ID.get(activeDeck.commanderCardId ?? '')?.name ?? 'escolha pela coroa na lista'}</strong>
                </p>
              )}
              <div>
                <h3 className="mb-1.5 flex justify-between text-[13px] font-semibold text-slate-300">
                  Reserva (sideboard) <span className="tabular-nums">{sideCount}/15</span>
                </h3>
                {sideboard.length === 0 ? (
                  <p className="text-[13px] text-slate-500">Até 15 cartas para trocar entre as partidas de uma série.</p>
                ) : (
                  <ul className="space-y-1">
                    {sideboard.map((sb) => {
                      const card = (sb.cardId ? CARDS_BY_ID.get(sb.cardId) : undefined) ?? officialCards.find((c) => c.name.toLowerCase() === sb.name.toLowerCase());
                      return card ? (
                        <DeckRow
                          key={sb.name}
                          card={card}
                          qty={sb.qty}
                          onRemove={() => mutateSideboard(sb.name, -1, card.id)}
                          actions={
                            <StepButton label={`Mandar ${card.name} para o deck`} onClick={() => moveSideboardToMain(sb.name, card.id)}>
                              <ArrowUp className="h-4 w-4" />
                            </StepButton>
                          }
                        />
                      ) : (
                        <NameRow key={sb.name} name={sb.name} qty={sb.qty} onRemove={() => mutateSideboard(sb.name, -1, sb.cardId)} />
                      );
                    })}
                  </ul>
                )}
              </div>
              {refs.length > 0 && (
                <div>
                  <h3 className="text-[13px] font-semibold text-slate-300">Anotadas, fora do jogo</h3>
                  <p className="mb-1.5 text-[13px] text-slate-500">O jogo ainda não tem estas cartas, então elas não entram no duelo.</p>
                  <ul className="space-y-1">
                    {refs.map((r) => (
                      <NameRow key={r.name} name={r.name} qty={r.qty} onRemove={() => mutateRef(r.name, -1)} />
                    ))}
                  </ul>
                </div>
              )}
            </>
          }
        />
      )}

      {tab === 'COLLECTION' && <CollectionBrowser />}

      {tab === 'TOP200' && (
        <section className="space-y-4">
          <input
            type="search"
            value={archSearch}
            onChange={(e) => setArchSearch(e.target.value)}
            placeholder="Buscar deck por nome ou formato"
            aria-label="Buscar deck pronto"
            className="h-11 w-full max-w-md rounded-lg bg-[#171c27] px-4 text-[15px] text-white ring-1 ring-white/10 outline-none placeholder:text-slate-500 focus:ring-[#f2cf84]"
          />
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredArchetypes.map((arch) => {
              const rating = rateDeck(arch.entries);
              return (
                <li key={arch.id} className="flex items-center gap-4 rounded-xl bg-[#10141d] p-4 ring-1 ring-white/[0.07]">
                  <span className="w-9 text-center font-display text-2xl font-extrabold tabular-nums text-[#f2cf84]" title="Força do deck">{rating.overall}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-base font-bold text-white">{arch.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-slate-400">
                      {rating.shape.colors.map((c) => (
                        <MtgManaIcon key={c} color={c} size="sm" />
                      ))}
                      {arch.format}
                    </p>
                  </div>
                  <GameButton
                    onClick={() => {
                      const res = cloneArchetypeToDeck(arch.id, true);
                      if (!res.ok || !res.deck) return;
                      playSfx('QUEST_CLAIM');
                      selectActiveDeck(res.deck.id);
                      setTab('EDITOR');
                      toast(`${arch.name} copiado para os seus decks.`);
                    }}
                  >
                    Copiar
                  </GameButton>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {statusMsg && (
        <div role="status" className="reward-pop fixed bottom-5 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-xl bg-[#171c27] px-5 py-3 text-sm font-semibold text-white shadow-2xl ring-1 ring-[#f2cf84]/50">
          <Check className="h-4 w-4 text-emerald-400" />
          {statusMsg}
        </div>
      )}

      {confirmDelete && activeDeck && (
        <CareerDialog title="Excluir deck" onClose={() => setConfirmDelete(false)}>
          <p className="text-[15px] text-slate-200">
            {activeDeck.name} tem {mainCount} cartas. Excluir não tem volta.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <GameButton
              variant="danger"
              onClick={() => {
                deleteDeck(activeDeck.id);
                setConfirmDelete(false);
                toast('Deck excluído.');
              }}
            >
              Excluir deck
            </GameButton>
            <GameButton variant="ghost" onClick={() => setConfirmDelete(false)}>Manter</GameButton>
          </div>
        </CareerDialog>
      )}

      {showTestDecksModal && (
        <TestDecksModal
          onClose={() => setShowTestDecksModal(false)}
          onImportDeck={(deck) => {
            saveDeck(deck);
            toast(`Importado: ${deck.name}`);
          }}
        />
      )}
      {showImportModal && (
        <DeckImportExportModal
          activeDeck={activeDeck}
          onClose={() => setShowImportModal(false)}
          onImportDeck={(deck) => {
            saveDeck(deck);
            selectActiveDeck(deck.id);
            setShowImportModal(false);
            setTab('EDITOR');
            toast(`Importado: ${deck.name}`);
          }}
        />
      )}

      {doctorResult && activeDeck && (
        <CareerDialog title={`Opinião da IA: nota ${doctorResult.grade}`} onClose={() => setDoctorResult(null)} wide>
          <p className="max-w-3xl text-[15px] leading-relaxed text-slate-200">{doctorResult.summary}</p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            {(
              [
                ['Para entrar', doctorResult.additions, 'text-emerald-300'],
                ['Para sair', doctorResult.cuts, 'text-rose-300'],
              ] as const
            ).map(([title, list, tone]) => (
              <section key={title}>
                <h3 className={`font-display text-base font-bold ${tone}`}>{title}</h3>
                {list.length === 0 && <p className="mt-2 text-sm text-slate-400">Nada a mudar.</p>}
                <ul className="mt-2 space-y-2 text-sm leading-relaxed text-slate-300">
                  {list.map((item) => (
                    <li key={item.cardName}>
                      <strong className="text-white">{item.cardName}</strong>: {item.reason}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            {doctorResult.additions.length > 0 && (
              <GameButton variant="primary" onClick={applyDoctor}>Pôr as sugeridas no deck</GameButton>
            )}
            <GameButton variant="ghost" onClick={() => setDoctorResult(null)}>Fechar</GameButton>
          </div>
        </CareerDialog>
      )}
    </div>
  );
}

function NameRow({ name, qty, onRemove }: { name: string; qty: number; onRemove: () => void }) {
  return (
    <li className="flex h-10 items-center gap-2.5 rounded-md bg-[#171c27] pl-2.5 pr-1 text-sm">
      <span className="w-5 text-center font-display font-bold text-slate-300">{qty}</span>
      <span className="min-w-0 flex-1 truncate text-slate-200">{name}</span>
      <StepButton label={`Tirar ${name}`} onClick={onRemove}>
        <Minus className="h-4 w-4" />
      </StepButton>
    </li>
  );
}
