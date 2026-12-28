'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Eye,
  PackageOpen,
  Recycle,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SETS_INDEX, type SetIndexEntry } from '@/engine/fullCatalog';
import {
  CAREER_BOOSTER_COST,
  getCareerEditionAvailability,

  prepareRemoteCareerBooster,
  type CareerBoosterOutcome,
  type CareerBoosterPull,
  type CareerSave,
} from '@/engine/career';
import { dynamicPersistFailed } from '@/engine/dynamicCards';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { GameButton } from '@/components/ui/GameControls';
import type { CardDef } from '@/engine/types';

interface CareerBoosterModalProps {
  save: CareerSave;
  onPurchase: (
    setCode: string,
    setName: string,
    remotePool?: CardDef[]
  ) => { ok: boolean; error?: string; outcome?: CareerBoosterOutcome };
  onClose: () => void;
}

type Stage = 'SELECT' | 'RIPPING' | 'REVEAL';

const RARITY_STYLE: Record<string, string> = {
  MYTHIC: 'border-orange-400 booster-mythic-burst',
  RELIC: 'border-fuchsia-400 booster-mythic-burst',
  RARE: 'border-[#f2cf84] shadow-[0_0_20px_rgba(242,207,132,0.55)]',
  UNCOMMON: 'border-sky-400/70',
  COMMON: 'border-white/20',
};

const RARITY_LABEL: Record<string, string> = {
  COMMON: 'Comum',
  UNCOMMON: 'Incomum',
  RARE: 'Rara',
  MYTHIC: 'Mítica',
  RELIC: 'Relíquia',
};

const YEARS = Array.from(new Set(SETS_INDEX.map((s) => s.year))).sort(
  (a, b) => b - a
);

const FEATURED_SET_CODES = ['fdn', 'war', 'blb', 'dmu'];

export function CareerBoosterModal({
  save,
  onPurchase,
  onClose,
}: CareerBoosterModalProps) {
  const availability = useMemo(
    () => getCareerEditionAvailability(save.formatId),
    [save.formatId]
  );

  const defaultSet = useMemo(() => {
    for (const code of FEATURED_SET_CODES) {
      if ((availability.get(code) ?? 0) > 0) {
        const found = SETS_INDEX.find((s) => s.code === code);
        if (found) return found;
      }
    }
    return (
      SETS_INDEX.find((s) => (availability.get(s.code.toLowerCase()) ?? 0) > 0) ??
      SETS_INDEX.find((s) => s.code === 'war') ??
      SETS_INDEX[0]
    );
  }, [availability]);

  const [stage, setStage] = useState<Stage>('SELECT');
  const [selectedYear, setSelectedYear] = useState<number>(defaultSet.year);
  const [search, setSearch] = useState('');
  const [mainOnly, setMainOnly] = useState(true);
  const [selectedSet, setSelectedSet] = useState<SetIndexEntry>(defaultSet);
  const [outcome, setOutcome] = useState<CareerBoosterOutcome | null>(null);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [inspectIdx, setInspectIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);

  useEffect(() => {
    if (stage !== 'RIPPING') return;
    const timer = window.setTimeout(() => setStage('REVEAL'), 900);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SETS_INDEX.filter((s) => {
      if (mainOnly && !s.isMainOrUb) return false;
      if (!q && s.year !== selectedYear && (availability.get(s.code.toLowerCase()) ?? 0) === 0) {
        return false;
      }
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).slice(0, 80);
  }, [availability, mainOnly, search, selectedYear]);

  const selectedAvailable = availability.get(selectedSet.code.toLowerCase()) ?? 0;
  const canAfford = save.gold >= CAREER_BOOSTER_COST;
  // Editions with zero local cards can still be opened remotely when they
  // exist in the full Scryfall index (e.g. Fallout/PIP): the pack is fetched,
  // resolved into playable dynamic cards and registered on the fly.
  const remoteCandidate = useMemo(
    () =>
      selectedAvailable < 15 &&
      SETS_INDEX.some(
        (s) => s.code.toLowerCase() === selectedSet.code.toLowerCase()
      ),
    [selectedAvailable, selectedSet.code]
  );

  const handleOpenPack = async () => {
    if (selectedAvailable < 15) {
      if (!remoteCandidate) {
        playSfx('SCAN_ALERT');
        setErrorMsg(
          `${selectedSet.name} (${selectedSet.code.toUpperCase()}) não tem cartas no pool deste formato — escolha outra edição.`
        );
        return;
      }
      if (loadingRemote) return;
      if (!canAfford) {
        playSfx('SCAN_ALERT');
        setErrorMsg(`Gold insuficiente (${CAREER_BOOSTER_COST}G por booster).`);
        return;
      }
      setErrorMsg(null);
      setLoadingRemote(true);
      try {
        const prep = await prepareRemoteCareerBooster(selectedSet.code);
        if (!prep.ok || prep.pool.length === 0) {
          playSfx('SCAN_ALERT');
          setErrorMsg(prep.error ?? 'Falha ao preparar o booster remoto.');
          return;
        }
        playSfx('BOOSTER');
        const res = onPurchase(
          selectedSet.code,
          prep.setName ?? selectedSet.name,
          prep.pool
        );
        if (!res.ok || !res.outcome) {
          playSfx('SCAN_ALERT');
          setErrorMsg(res.error ?? 'Falha ao abrir o booster.');
          return;
        }
        setOutcome(res.outcome);
        setRevealed(new Set());
        setInspectIdx(null);
        setStage('RIPPING');
      } finally {
        setLoadingRemote(false);
      }
      return;
    }
    if (!canAfford) {
      playSfx('SCAN_ALERT');
      setErrorMsg(`Gold insuficiente (${CAREER_BOOSTER_COST}G por booster).`);
      return;
    }
    setErrorMsg(null);
    playSfx('BOOSTER');
    const res = onPurchase(selectedSet.code, selectedSet.name);
    if (!res.ok || !res.outcome) {
      playSfx('SCAN_ALERT');
      setErrorMsg(res.error ?? 'Falha ao abrir o booster.');
      return;
    }
    setOutcome(res.outcome);
    setRevealed(new Set());
    setInspectIdx(null);
    setStage('RIPPING');
  };

  const revealCard = (idx: number) => {
    if (revealed.has(idx)) {
      setInspectIdx(idx);
      return;
    }
    setRevealed((prev) => {
      const next = new Set(prev);
      next.add(idx);
      return next;
    });
    const pull = outcome?.pulls[idx];
    playSfx(
      pull && (pull.rarity === 'RARE' || pull.rarity === 'MYTHIC' || pull.rarity === 'RELIC')
        ? 'QUEST_CLAIM'
        : 'CLICK'
    );
  };

  const revealAll = () => {
    if (!outcome) return;
    setRevealed(new Set(outcome.pulls.map((_, i) => i)));
    playSfx('QUEST_CLAIM');
  };

  const backToSelect = () => {
    setStage('SELECT');
    setOutcome(null);
    setRevealed(new Set());
    setInspectIdx(null);
    setErrorMsg(null);
  };

  const spotlight = useMemo(
    () =>
      (outcome?.pulls ?? [])
        .map((pull, idx) => ({ pull, idx }))
        .filter(
          ({ pull }) =>
            pull.rarity === 'RARE' ||
            pull.rarity === 'MYTHIC' ||
            pull.rarity === 'RELIC' ||
            pull.foil
        ),
    [outcome]
  );

  const coreCards = useMemo(
    () =>
      (outcome?.pulls ?? [])
        .map((pull, idx) => ({ pull, idx }))
        .filter(
          ({ pull }) =>
            pull.rarity !== 'RARE' &&
            pull.rarity !== 'MYTHIC' &&
            pull.rarity !== 'RELIC' &&
            !pull.foil
        ),
    [outcome]
  );

  const renderFlipCard = (pull: CareerBoosterPull, idx: number, large = false) => {
    const isOpen = revealed.has(idx);
    const borderCls = RARITY_STYLE[pull.rarity] ?? RARITY_STYLE.COMMON;
    const imageUrl = getScryfallCardImageUrl(pull.cardId, 'normal') ?? '';
    return (
      <div
        key={`${pull.cardId}_${idx}`}
        style={{ animationDelay: `${Math.min(idx * 45, 480)}ms` }}
        className={`booster-card-deal booster-flip-scene ${
          large ? 'mx-auto aspect-[5/7] w-full max-w-[190px]' : 'aspect-[5/7] w-full'
        }`}
      >
        <button
          type="button"
          onClick={() => revealCard(idx)}
          className="block h-full w-full cursor-pointer focus:outline-none"
        >
          <div className={`booster-flip-inner ${isOpen ? 'is-open' : ''}`}>
            <div className="booster-flip-face flex flex-col items-center justify-center gap-1.5 border-2 border-[#c99a45]/75 bg-gradient-to-br from-[#332712] via-[#131722] to-[#0a0d13] p-2 shadow-lg transition hover:border-[#f2cf84]">
              <Sparkles
                className={`${large ? 'h-7 w-7' : 'h-5 w-5'} text-[#f2cf84]/80`}
              />
              <span className="font-display text-[10px] font-extrabold uppercase tracking-wider text-[#f6dc9c]">
                {RARITY_LABEL[pull.rarity] ?? pull.rarity}
              </span>
              <span className="font-mono text-[8.5px] text-slate-400">
                Virar
              </span>
            </div>

            <div
              className={`booster-flip-face booster-flip-front border-2 bg-[#0a0d13] overflow-hidden ${borderCls}`}
            >
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt={pull.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-2 text-center font-display text-[11px] font-bold text-slate-100">
                  {pull.name}
                </div>
              )}
              {pull.foil && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 prismatic-glow opacity-55 mix-blend-screen"
                />
              )}
              <span className="absolute left-1 top-1 z-10 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-[#f6dc9c]">
                {RARITY_LABEL[pull.rarity] ?? pull.rarity}
                {pull.foil ? ' ✦' : ''}
              </span>
              {pull.fromEdition === false && (
                <span className="absolute bottom-1 right-1 z-10 rounded border border-white/20 bg-slate-950/80 px-1 py-0.5 font-mono text-[7.5px] font-black uppercase text-slate-300">
                  Circuito
                </span>
              )}
              {pull.recycled ? (
                <span className="absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded bg-amber-950/90 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-amber-200">
                  <Recycle className="h-2.5 w-2.5" /> +{pull.recycledGold}G
                </span>
              ) : (
                <span className="absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded bg-emerald-950/90 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-emerald-200">
                  <CheckCircle2 className="h-2.5 w-2.5" /> Nova
                </span>
              )}
            </div>
          </div>
        </button>
      </div>
    );
  };

  const inspectPull = inspectIdx !== null ? outcome?.pulls[inspectIdx] : undefined;
  const inspectUrl = inspectPull
    ? getScryfallCardImageUrl(inspectPull.cardId, 'normal')
    : null;

  const sealedPack = (
    <div className="relative flex h-56 w-44 shrink-0 flex-col items-center justify-between overflow-hidden rounded-[12px] border-2 border-[#f2cf84] bg-gradient-to-br from-[#3b2c12] via-[#1b160d] to-[#0a0d13] p-2.5 shadow-[0_0_40px_rgba(242,207,132,0.45)]">
      <div className="h-3 w-full rounded-t-[6px] border-b border-black/50 bg-[repeating-linear-gradient(90deg,#c99a45_0,#c99a45_2px,#2a2112_2px,#2a2112_5px)]" />
      <div className="flex flex-col items-center gap-1.5 px-2 text-center">
        {selectedSet.iconUri && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={selectedSet.iconUri}
            alt=""
            className="h-9 w-9 invert opacity-90"
          />
        )}
        <span className="font-display text-[11px] font-extrabold uppercase leading-tight tracking-wider text-[#f6e4ba]">
          {selectedSet.name}
        </span>
        <span className="rounded border border-[#c99a45]/60 bg-black/50 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#f2cf84]">
          {selectedSet.code} · {selectedSet.year}
        </span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <PackageOpen className="h-7 w-7 text-[#f2cf84]" />
        <span className="font-mono text-[8.5px] uppercase tracking-widest text-slate-400">
          Booster de Carreira
        </span>
      </div>
      <div className="h-3 w-full rounded-b-[6px] border-t border-black/50 bg-[repeating-linear-gradient(90deg,#c99a45_0,#c99a45_2px,#2a2112_2px,#2a2112_5px)]" />
    </div>
  );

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
        <div className="flex items-center justify-between gap-2 border-b border-[#c99a45]/35 bg-black/45 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <PackageOpen className="h-5 w-5 text-[#f2cf84]" />
            <div>
              <h2 className="font-display text-sm font-extrabold text-[#f6e4ba] sm:text-base">
                Boosters Oficiais — {SETS_INDEX.length} Edições (1993–2026)
              </h2>
              <p className="text-[11px] text-slate-400">
                Escolha a edição, abra o pacote físico e leve as cartas para a sua coleção da carreira.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 p-4">
          {/* SELECT STAGE */}
          {stage === 'SELECT' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar edição (ex: fdn, war, blb, mh2, lea)..."
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#e8be6c] focus:outline-none"
                  />
                </div>
                <select
                  value={selectedYear}
                  onChange={(e) => {
                    setSearch('');
                    setSelectedYear(Number(e.target.value));
                  }}
                  className="rounded-[5px] border border-[#6f5322]/70 bg-[#090c12] px-2.5 py-1.5 font-mono text-xs text-[#f2cf84]"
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
                  const count = availability.get(s.code.toLowerCase()) ?? 0;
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
                        {count > 0 ? (
                          <span className="rounded border border-emerald-400/50 bg-emerald-950/50 px-1 py-0.5 font-bold text-emerald-200">
                            {count} no formato
                          </span>
                        ) : (
                          <span className="text-slate-500">pool do circuito</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="game-parchment-dark flex flex-wrap items-center justify-between gap-3 rounded-[8px] p-4">
                <div className="flex items-center gap-3">
                  {sealedPack}
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-extrabold text-[#f6e4ba]">
                      {selectedSet.name} ({selectedSet.year})
                    </h3>
                    <p className="text-xs text-slate-300">
                      {selectedAvailable >= 15
                        ? `${selectedAvailable} carta(s) desta edição disponíveis no formato — o booster sai 100% desta edição.`
                        : selectedAvailable > 0
                          ? `${selectedAvailable} carta(s) desta edição no formato — o booster puxa desta edição (até 4 cópias por carta) e completa o pacote com cartas do circuito.`
                          : remoteCandidate
                            ? `Sem pool local — o booster será baixado via Scryfall (${selectedSet.cardCount} cartas na edição) e as cartas viram jogáveis na hora.`
                            : 'Esta edição não tem cartas locais no seu formato; o booster usará o pool do circuito.'}
                    </p>
                    <p className="font-mono text-[11px] text-slate-400">
                      15 cartas por pacote (10 comuns, 3 incomuns, 1 rara/mítica e 1 foil) · banlist e quarentena aplicadas · duplicatas reciclam em Gold
                    </p>
                    <p className="font-mono text-[11px] text-[#f2cf84]">
                      Saldo da carreira: <strong>{save.gold}G</strong>
                    </p>
                    {dynamicPersistFailed() && (
                      <p className='font-mono text-[11px] text-amber-300'>
                        Atencao: cota do navegador cheia — cartas dinamicas novas nao estao sendo salvas.
                      </p>
                    )}
                  </div>
                </div>

                <GameButton
                  variant="primary"
                  size="lg"
                  disabled={
                    !canAfford ||
                    (selectedAvailable === 0 && !remoteCandidate) ||
                    loadingRemote
                  }
                  onClick={handleOpenPack}
                  className="arena-cta-shimmer"
                >
                  <Sparkles className="h-4 w-4" />
                  {loadingRemote
                    ? 'Baixando edição...'
                    : selectedAvailable === 0
                      ? remoteCandidate
                        ? `Baixar e Abrir (${CAREER_BOOSTER_COST}G)`
                        : 'Edição sem pool neste formato'
                      : canAfford
                        ? `Rasgar Booster (${CAREER_BOOSTER_COST}G)`
                        : `Gold insuficiente (${CAREER_BOOSTER_COST}G)`}
                </GameButton>
              </div>

              {errorMsg && (
                <p className="text-center text-xs font-semibold text-rose-300">
                  {errorMsg}
                </p>
              )}
            </>
          )}

          {/* RIPPING STAGE (physical pack shake) */}
          {stage === 'RIPPING' && (
            <div className="flex flex-col items-center gap-4 py-14 text-center">
              <div className="booster-pack-shake flex h-44 w-32 flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-[#f2cf84] bg-gradient-to-br from-[#3b2c12] via-[#1b160d] to-[#0a0d13] shadow-[0_0_40px_rgba(242,207,132,0.55)]">
                <PackageOpen className="h-10 w-10 text-[#f2cf84]" />
                <span className="px-2 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#f6e4ba]">
                  {selectedSet.code.toUpperCase()}
                </span>
              </div>
              <p className="font-display text-base font-bold text-[#f6e4ba]">
                Rasgando o booster de {selectedSet.name}...
              </p>
            </div>
          )}

          {/* REVEAL STAGE */}
          {stage === 'REVEAL' && outcome && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#f6e4ba]">
                    {outcome.setName ?? selectedSet.name} ({selectedSet.year})
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {outcome.pulls.length} carta(s) · {outcome.recycledCount} reciclada(s) ·
                    +{outcome.goldGained}G · clique para virar a carta
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <GameButton variant="arcane" size="sm" onClick={revealAll}>
                    <Eye className="h-3.5 w-3.5" />
                    Revelar Todas
                  </GameButton>
                  <GameButton variant="secondary" size="sm" onClick={backToSelect}>
                    Trocar Edição
                  </GameButton>
                  <GameButton
                    variant="primary"
                    size="sm"
                    disabled={!canAfford}
                    onClick={handleOpenPack}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {canAfford
                      ? `Abrir Outro (${CAREER_BOOSTER_COST}G)`
                      : 'Sem Gold'}
                  </GameButton>
                </div>
              </div>

              {spotlight.length > 0 && (
                <div className="game-parchment-dark space-y-2.5 rounded-[8px] p-3.5">
                  <p className="text-center font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#f2cf84]">
                    ★ Destaques do Booster (Rara / Mítica / Relíquia & Foil) ★
                  </p>
                  <div className="grid grid-cols-2 gap-4 sm:flex sm:justify-center sm:gap-6">
                    {spotlight.map(({ pull, idx }) =>
                      renderFlipCard(pull, idx, true)
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="font-display text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Incomuns & Comuns ({coreCards.length})
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                  {coreCards.map(({ pull, idx }) =>
                    renderFlipCard(pull, idx, false)
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#f2cf84]">
                  <Coins className="h-3.5 w-3.5" />
                  Duplicatas acima do limite viraram Gold automaticamente.
                </span>
                <GameButton variant="primary" size="sm" onClick={onClose}>
                  Continuar
                </GameButton>
              </div>

              {errorMsg && (
                <p className="text-center text-xs font-semibold text-rose-300">
                  {errorMsg}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* CARD INSPECT OVERLAY */}
      {inspectPull && (
        <div
          onClick={() => setInspectIdx(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="game-surface-gold flex max-w-sm flex-col items-center gap-3 rounded-[9px] p-4"
          >
            {inspectUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={inspectUrl}
                alt={inspectPull.name}
                className="w-full max-w-[280px] rounded-[8px] shadow-2xl"
              />
            ) : (
              <div className="flex aspect-[5/7] w-full max-w-[280px] items-center justify-center rounded-[8px] border border-white/15 bg-black/50 p-4 text-center font-display text-sm font-bold text-slate-100">
                {inspectPull.name}
              </div>
            )}
            <div className="text-center">
              <p className="font-display text-sm font-extrabold text-[#f6e4ba]">
                {inspectPull.name}
              </p>
              <p className="font-mono text-[11px] text-[#f2cf84]">
                {RARITY_LABEL[inspectPull.rarity] ?? inspectPull.rarity}
                {inspectPull.foil ? ' · Foil' : ''}
                {inspectPull.recycled
                  ? ` · Reciclada (+${inspectPull.recycledGold}G)`
                  : ' · Nova cópia'}
              </p>
            </div>
            <GameButton
              variant="secondary"
              size="sm"
              onClick={() => setInspectIdx(null)}
            >
              Fechar
            </GameButton>
          </div>
        </div>
      )}
    </div>
  );
}
