'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ArrowDown, ArrowUp, Check, Crown, FlaskConical, Layers, Library, Minus, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { ALL_CARDS, CARDS_BY_ID, TOP200_ARCHETYPES } from '@/engine/catalog';
import { fetchOfficialCards } from '@/engine/cardLookup';
import { getDynamicCardRecord, getDynamicCardsVersion, isBuiltInCard, subscribeDynamicCards } from '@/engine/dynamicCards';
import {
  MTG_FORMATS,
  MTG_FORMATS_BY_ID,
  fitsCommander,
  getDeckFormatIssue,
  getMinDeckSize,
  getPlayableArchetype,
  guessDeckFormat,
  isCardLegalInFormat,
  isLegalCommanderCard,
  validateDeckForFormat,
  withoutCommander,
  type MtgFormatId,
  copyLimit,
} from '@/engine/formats';
import { isOfficialMtgCard } from '@/engine/scryfallArt';
import { isBasicLandId } from '@/engine/collection';
import { rateDeck, rebalanceBasicLands } from '@/engine/deckRating';
import { playSfx } from '@/engine/sfx';
import type { CardDef, DeckArchetype } from '@/engine/types';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { DeckImportExportModal } from '@/components/deckbuilder/DeckImportExportModal';
import { TestDecksModal } from '@/components/deckbuilder/TestDecksModal';
import {
  ENGINE_TEST_DECKS,
  TEST_DECKS_SEED_ATTEMPT_KEY,
  getTestDeckMissingNames,
  resolveEngineTestDeck,
} from '@/engine/testDecks';
import { DeckEditor } from '@/components/deckbuilder/DeckEditor';
import { DeckRow, StepButton } from '@/components/deckbuilder/deckUi';
import { CareerDialog } from '@/components/career/CareerDialog';
import { CollectionBrowser } from '@/components/collection/CollectionBrowser';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

type BuilderTab = 'EDITOR' | 'COLLECTION' | 'TOP200';

const MAX_BASICS = 60;

let testDecksAutoSeedStarted = false;

export default function DeckbuilderPage() {
  const decks = useGameStore((s) => s.decks);
  const scans = useGameStore((s) => s.scans);
  const activeDeckId = useGameStore((s) => s.activeDeckId);
  const selectActiveDeck = useGameStore((s) => s.selectActiveDeck);
  const saveDeck = useGameStore((s) => s.saveDeck);
  const deleteDeck = useGameStore((s) => s.deleteDeck);
  const cloneArchetypeToDeck = useGameStore((s) => s.cloneArchetypeToDeck);
  const deckBuilderMode = useGameStore((s) => s.deckBuilderMode);
  const setDeckBuilderMode = useGameStore((s) => s.setDeckBuilderMode);
  /** Only a filter: outside the career every card may be used. */
  const onlyMine = deckBuilderMode === 'CAREER';
  const cardsVersion = useSyncExternalStore(subscribeDynamicCards, getDynamicCardsVersion, () => 0);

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
    Array<{ id: string; name: string; label: string; imageUrl: string }>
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
    void (async () => {
      // One request brings the cards of all five; the decks are then saved in one go, so none of them
      // takes the place of a deck the player opens or imports meanwhile.
      await fetchOfficialCards(getTestDeckMissingNames());
      if (getTestDeckMissingNames().length > 0) return;
      const chosenDeckId = useGameStore.getState().activeDeckId;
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
      selectActiveDeck(chosenDeckId);
      if (imported === ENGINE_TEST_DECKS.length) {
        try {
          window.localStorage.setItem(TEST_DECKS_SEED_ATTEMPT_KEY, '1');
        } catch {
          // ignore storage errors
        }
        setStatusMsg(`${imported} decks de teste do motor importados!`);
        window.setTimeout(() => setStatusMsg(null), 3500);
      }
    })();
  }, [decks, saveDeck, selectActiveDeck]);

  // Decks open in the format they were made for.
  useEffect(() => {
    if (!activeDeck) return;
    const label = (activeDeck.format ?? '').toLowerCase();
    const named = MTG_FORMATS.find((f) => f.id !== 'STANDARD' && label.includes(f.shortLabel.toLowerCase()));
    setSelectedFormat(named?.id ?? guessDeckFormat(activeDeck.entries, activeDeck.commanderCardId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeck?.id]);

  const officialCards = useMemo(
    () => ALL_CARDS.filter((c) => isOfficialMtgCard(c.id) && (cardsVersion > 0 || !getDynamicCardRecord(c.id) || isBuiltInCard(c.id))),
    [cardsVersion]
  );

  const isCommander = selectedFormat === 'COMMANDER';
  const commander = isCommander ? CARDS_BY_ID.get(activeDeck?.commanderCardId ?? '') : undefined;
  /** The 99, or the whole deck when the format has no commander. */
  const entries = useMemo(
    () => (commander ? withoutCommander(activeDeck?.entries ?? [], commander.id) : (activeDeck?.entries ?? [])),
    [activeDeck?.entries, commander]
  );

  const pool = useMemo(
    () =>
      officialCards.filter(
        (c) =>
          (!onlyMine || ownedCountByCardId.has(c.id)) &&
          isCardLegalInFormat(c.id, selectedFormat) &&
          (!commander || (c.id !== commander.id && fitsCommander(c.id, commander.id)))
      ),
    [commander, officialCards, onlyMine, ownedCountByCardId, selectedFormat]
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
  const targetSize = getMinDeckSize(selectedFormat);
  const maxCopies = MTG_FORMATS_BY_ID.get(selectedFormat)?.maxCopies ?? 4;
  const issue = activeDeck ? getDeckFormatIssue(entries, selectedFormat, activeDeck.commanderCardId) : undefined;

  const toast = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 2200);
  };

  const mutateEntry = (cardId: string, delta: number) => {
    if (!activeDeck || !CARDS_BY_ID.has(cardId)) return;
    const currentQty = entries.find((e) => e.cardId === cardId)?.qty ?? 0;
    const nextQty = Math.max(0, delta > 0 ? Math.max(currentQty, Math.min(limitOf(cardId), currentQty + delta)) : currentQty + delta);
    const nextEntries =
      currentQty > 0
        ? entries.map((e) => (e.cardId === cardId ? { ...e, qty: nextQty } : e)).filter((e) => e.qty > 0)
        : [...entries, { cardId, qty: nextQty }];
    saveDeck({ ...activeDeck, entries: nextEntries });
  };

  /** The commander leaves the 99; the previous one goes back to them. */
  const chooseCommander = (cardId?: string) => {
    if (!activeDeck) return;
    const rest = cardId ? withoutCommander(entries, cardId) : entries;
    saveDeck({
      ...activeDeck,
      commanderCardId: cardId,
      entries: commander && commander.id !== cardId ? [...rest, { cardId: commander.id, qty: 1 }] : rest,
    });
    if (cardId) toast(`Comandante: ${CARDS_BY_ID.get(cardId)?.name}`);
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

    // Copies in the deck and in the sideboard count together.
    const inMain = entries.find((e) => e.cardId === matchCardId)?.qty ?? 0;
    if (delta > 0 && inMain + (existing?.qty ?? 0) >= (matchCardId ? copyLimit(matchCardId, maxCopies) : maxCopies)) {
      toast(`O deck e a reserva já têm todas as cópias permitidas de ${matchName}.`);
      return;
    }
    const nextQty = Math.max(0, (existing?.qty ?? 0) + delta);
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

    const nextSb =
      existingSb.qty <= 1
        ? curSb.filter((r) => r !== existingSb)
        : curSb.map((r) => (r === existingSb ? { ...r, qty: r.qty - 1 } : r));

    const maxCopy = isBasicLandId(card.id) ? MAX_BASICS : copyLimit(card.id, maxCopies);
    const existingMain = activeDeck.entries.find((e) => e.cardId === card.id);
    const nextEntries = existingMain
      ? activeDeck.entries.map((e) =>
          e.cardId === card.id ? { ...e, qty: Math.min(maxCopy, e.qty + 1) } : e
        )
      : [...activeDeck.entries, { cardId: card.id, qty: 1 }];

    saveDeck({ ...activeDeck, entries: nextEntries, sideboard: nextSb });
    toast(`${card.name} movida para o Deck Principal`);
  };

  const [addingName, setAddingName] = useState<string | null>(null);
  const addByName = async (name: string) => {
    if (!activeDeck || addingName) return;
    setAddingName(name);
    const known = officialCards.find((c) => c.name.toLowerCase() === name.split(' // ')[0].toLowerCase());
    const card = known ?? (await fetchOfficialCards([name])).get(name);
    setAddingName(null);
    if (!card) {
      toast(`Não consegui trazer ${name} agora. Tente de novo.`);
      return;
    }
    const why = !isCardLegalInFormat(card.id, selectedFormat)
      ? `${card.name} não vale em ${MTG_FORMATS_BY_ID.get(selectedFormat)?.shortLabel}.`
      : commander && !fitsCommander(card.id, commander.id)
        ? `${card.name} tem cor que o comandante não tem.`
        : (entries.find((e) => e.cardId === card.id)?.qty ?? 0) >= limitOf(card.id)
          ? `O deck já tem todas as cópias permitidas de ${card.name}.`
          : undefined;
    if (!why) mutateEntry(card.id, 1);
    toast(why ?? `+1 ${card.name}`);
  };

  /** Lists saved before the site could bring any card in kept the unknown ones as plain names. */
  const bringRefs = async () => {
    if (!activeDeck?.externalRefs?.length || addingName) return;
    const refs = activeDeck.externalRefs;
    setAddingName(refs[0].name);
    const found = await fetchOfficialCards(refs.map((r) => r.name));
    setAddingName(null);
    const next = new Map(entries.map((e) => [e.cardId, e.qty]));
    for (const ref of refs) {
      const card = found.get(ref.name);
      if (card) next.set(card.id, (next.get(card.id) ?? 0) + ref.qty);
    }
    saveDeck({
      ...activeDeck,
      entries: [...next].map(([cardId, qty]) => ({ cardId, qty })),
      externalRefs: refs.filter((r) => !found.has(r.name)),
    });
    toast(found.size > 0 ? `${found.size} cartas entraram no deck.` : 'Não consegui trazer as cartas agora. Tente de novo.');
  };

  const removeRef = (name: string) =>
    activeDeck &&
    saveDeck({
      ...activeDeck,
      externalRefs: (activeDeck.externalRefs ?? []).map((r) => (r.name === name ? { ...r, qty: r.qty - 1 } : r)).filter((r) => r.qty > 0),
    });

  const runScryfallSearch = async () => {
    const q = cardSearch.trim();
    if (q.length < 2) return;
    setSearchingScryfall(true);
    try {
      type Found = {
        data?: Array<{
          id: string;
          name: string;
          pt?: { name: string };
          image_uris?: { normal?: string };
          card_faces?: Array<{ image_uris?: { normal?: string } }>;
        }>;
      };
      const ask = async (query: string) => {
        const res = await fetch(`/api/scryfall?q=${encodeURIComponent(query)}&unique=cards`, { headers: { Accept: 'application/json' } });
        return res.ok ? (((await res.json()) as Found).data ?? []) : [];
      };
      let found = await ask(q);
      // Nothing in English: the player may know the card by its Portuguese name.
      if (found.length === 0) found = await ask(`lang:pt name:"${q.replace(/["\\]/g, ' ')}"`);
      setScryfallResults(
        found.slice(0, 15).map((raw) => ({
          id: raw.id,
          name: raw.name,
          label: raw.pt?.name ?? raw.name,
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
      const { shape } = rateDeck(entries, targetSize);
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
          deckLines: entries.map((e) => `${e.qty}x ${CARDS_BY_ID.get(e.cardId)?.name ?? e.cardId}`),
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
    let next = [...entries];
    let added = 0;
    for (const { cardName } of doctorResult.additions) {
      const card = pool.find((c) => c.name.toLowerCase() === cardName.toLowerCase());
      const have = next.find((e) => e.cardId === card?.id)?.qty ?? 0;
      if (!card || have >= limitOf(card.id)) continue;
      added += 1;
      next = have > 0 ? next.map((e) => (e.cardId === card.id ? { ...e, qty: have + 1 } : e)) : [...next, { cardId: card.id, qty: 1 }];
    }
    saveDeck({ ...activeDeck, entries: next });
    setDoctorResult(null);
    toast(added > 0 ? `${added} cartas sugeridas entraram no deck.` : 'Nenhuma sugestão coube no deck.');
  };

  const createDeck = () => {
    const deck: DeckArchetype = {
      id: `deck-${Date.now().toString(36)}`,
      name: `Deck novo ${decks.length + 1}`,
      format: MTG_FORMATS_BY_ID.get(selectedFormat)?.shortLabel ?? 'Padrão',
      era: 'Custom',
      tier: 'Custom',
      npcId: '',
      entries: [],
    };
    saveDeck(deck);
    selectActiveDeck(deck.id);
    toast('Deck novo criado. Escolha as cartas.');
  };

  function limitOf(cardId: string): number {
    if (isBasicLandId(cardId)) return MAX_BASICS;
    return Math.max(0, copyLimit(cardId, maxCopies) - (activeDeck?.sideboard?.find((r) => r.cardId === cardId)?.qty ?? 0));
  }

  const problems = new Map(validateDeckForFormat(entries, selectedFormat).violations.map((v) => [v.cardId, v.reasonPt]));
  if (commander) {
    for (const { cardId } of entries) {
      if (!fitsCommander(cardId, commander.id)) problems.set(cardId, 'Tem cor que o comandante não tem.');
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
          entries={entries}
          commander={commander}
          onRemoveCommander={() => chooseCommander(undefined)}
          targetSize={targetSize}
          limitOf={limitOf}
          onAdd={(id) => mutateEntry(id, 1)}
          onRemove={(id) => mutateEntry(id, -1)}
          onAutoLands={() => {
            saveDeck({ ...activeDeck, entries: rebalanceBasicLands(entries, targetSize) });
            toast('Terrenos acertados pelas cores do deck.');
          }}
          onSearchChange={(q) => {
            setCardSearch(q);
            if (!q) setScryfallResults([]);
          }}
          onSearchEnter={() => void runScryfallSearch()}
          emptyText={onlyMine ? 'Você ainda não abriu cartas deste formato. Toque em "Todas as cartas" para montar à vontade.' : 'Nenhuma carta deste formato por aqui.'}
          warningOf={(id) => problems.get(id)}
          extraIds={sideboard.flatMap((r) => r.cardId ?? [])}
          tokenArts={activeDeck.tokenArts}
          onTokenArts={(tokenArts) => saveDeck({ ...activeDeck, tokenArts })}
          toolbar={
            <div role="group" aria-label="Cartas na lista" className="flex rounded-lg bg-panel-2 p-0.5 ring-1 ring-white/10">
              {(
                [
                  { id: 'FULL', label: 'Todas as cartas' },
                  { id: 'CAREER', label: 'Só as que tenho' },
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
            cardSearch.trim().length > 1 ? (
              <section aria-label="Busca no Scryfall" className="mb-5">
                <div className="flex flex-wrap items-center gap-3">
                  <GameButton size="sm" disabled={searchingScryfall} onClick={() => void runScryfallSearch()}>
                    {searchingScryfall ? 'Buscando' : `Buscar "${cardSearch.trim()}" no Scryfall`}
                  </GameButton>
                  <span className="text-[13px] text-slate-400">Toque em qualquer carta oficial para pôr no deck.</span>
                </div>
                {scryfallResults.length > 0 && (
                  <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5 xl:grid-cols-7">
                    {scryfallResults.map((sc) => (
                      <li key={sc.id}>
                        <button type="button" disabled={Boolean(addingName)} onClick={() => void addByName(sc.name)} aria-label={`Pôr ${sc.label}`} className={`block w-full overflow-hidden rounded-lg transition hover:-translate-y-1 ${addingName === sc.name ? 'animate-pulse opacity-60' : ''}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={sc.imageUrl} alt={sc.label} loading="lazy" className="w-full" />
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
                <select aria-label="Trocar de deck" value={activeDeck.id} onChange={(e) => selectActiveDeck(e.target.value)} className="h-9 min-w-0 max-w-[170px] flex-1 rounded-md bg-panel-2 px-2 text-sm text-slate-100 ring-1 ring-white/10">
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <select aria-label="Formato" value={selectedFormat} onChange={(e) => {
                  const id = e.target.value as MtgFormatId;
                  setSelectedFormat(id);
                  saveDeck({ ...activeDeck, format: MTG_FORMATS_BY_ID.get(id)?.shortLabel ?? activeDeck.format });
                }} className="h-9 rounded-md bg-panel-2 px-2 text-sm text-slate-100 ring-1 ring-white/10">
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
            issue ? (
              <p className={`rounded-lg px-3 py-2 text-[13px] leading-snug ${problems.size > 0 ? 'bg-rose-950/50 text-rose-200' : 'bg-amber-300/10 text-amber-100'}`}>
                {issue}
                {problems.size > 1 && ` Mais ${problems.size - 1} com borda vermelha na lista.`}
              </p>
            ) : (
              <p className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-400/10 px-3 py-2 text-[13px] text-emerald-200">
                Pronto para jogar em {MTG_FORMATS_BY_ID.get(selectedFormat)?.shortLabel}.
                <Link href="/duel" className="font-semibold text-[#f2cf84] hover:text-white">Levar ao duelo</Link>
              </p>
            )
          }
          rowActions={(card) => (
            <>
              {isCommander && isLegalCommanderCard(card.id) && (
                <StepButton label={`Fazer de ${card.name} o comandante`} onClick={() => chooseCommander(card.id)}>
                  <Crown className="h-4 w-4" />
                </StepButton>
              )}
              <StepButton label={`Mandar ${card.name} para a reserva`} disabled={sideCount >= 15} onClick={() => moveMainToSideboard(card.id)}>
                <ArrowDown className="h-4 w-4" />
              </StepButton>
            </>
          )}
          inspectorExtra={(card) =>
            isBasicLandId(card.id) || card.id === commander?.id ? null : isCommander ? (
              isLegalCommanderCard(card.id) ? (
                <GameButton onClick={() => chooseCommander(card.id)}><Crown className="h-4 w-4" /> Fazer comandante</GameButton>
              ) : null
            ) : (
              <GameButton disabled={sideCount >= 15} onClick={() => mutateSideboard(card.id, 1, card.id)}>Pôr na reserva</GameButton>
            )
          }
          deckExtras={
            <>
              {(!isCommander || sideboard.length > 0) && (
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
              )}
              {refs.length > 0 && (
                <div>
                  <h3 className="text-[13px] font-semibold text-slate-300">Cartas ainda só pelo nome</h3>
                  <button type="button" disabled={Boolean(addingName)} onClick={() => void bringRefs()} className="mb-1.5 text-[13px] font-semibold text-[#f2cf84] hover:text-white disabled:opacity-60">
                    {addingName ? 'Buscando as cartas' : 'Trazer para o deck'}
                  </button>
                  <ul className="space-y-1">
                    {refs.map((r) => (
                      <NameRow key={r.name} name={r.name} qty={r.qty} onRemove={() => removeRef(r.name)} />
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
            className="h-11 w-full max-w-md rounded-lg bg-panel-2 px-4 text-[15px] text-white ring-1 ring-white/10 outline-none placeholder:text-slate-500 focus:ring-[#f2cf84]"
          />
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredArchetypes.map((arch) => {
              const playable = getPlayableArchetype(arch);
              const rating = rateDeck(playable.entries);
              return (
                <li key={arch.id} className="flex items-center gap-4 mtg-frame p-4">
                  <span className="w-9 text-center font-display text-2xl font-extrabold tabular-nums text-[#f2cf84]" title="Força do deck">{rating.overall}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-base font-bold text-white">{arch.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-slate-400">
                      {rating.shape.colors.map((c) => (
                        <MtgManaIcon key={c} color={c} size="sm" />
                      ))}
                      {MTG_FORMATS_BY_ID.get(playable.formatId)?.shortLabel}
                    </p>
                  </div>
                  <GameButton
                    onClick={() => {
                      const res = cloneArchetypeToDeck(arch.id);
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
        <div role="status" className="reward-pop fixed bottom-5 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-xl bg-panel-2 px-5 py-3 text-sm font-semibold text-white shadow-2xl ring-1 ring-[#f2cf84]/50">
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
    <li className="flex h-10 items-center gap-2.5 rounded-md bg-panel-2 pl-2.5 pr-1 text-sm">
      <span className="w-5 text-center font-display font-bold text-slate-300">{qty}</span>
      <span className="min-w-0 flex-1 truncate text-slate-200">{name}</span>
      <StepButton label={`Tirar ${name}`} onClick={onRemove}>
        <Minus className="h-4 w-4" />
      </StepButton>
    </li>
  );
}
