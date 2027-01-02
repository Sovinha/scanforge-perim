'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Check, Star } from 'lucide-react';
import { getAlbumTotal, getCareerAlbum, getCareerEdition, getCareerUpgradeFinder, warmEditionCards, type CareerBoosterOutcome, type CareerBoosterPull, type CareerSave } from '@/engine/career';
import { CARDS_BY_ID } from '@/engine/catalog';
import { applyDeckSwap, getCardPower } from '@/engine/deckRating';
import { dynamicPersistFailed } from '@/engine/dynamicCards';
import { triggerHaptic } from '@/engine/haptics';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { GameButton } from '@/components/ui/GameControls';
import { CareerDialog } from './CareerDialog';
import { Gold, ProgressBar, RARITY_COLOR, RARITY_LABEL } from './careerUi';

export const CAREER_BULK_SIZE = 10;
const RARITIES = ['MYTHIC', 'RELIC', 'RARE', 'UNCOMMON', 'COMMON'];
const RETRY_MS = [3000, 8000, 20000];

interface CareerBulkOpeningProps {
  save: CareerSave;
  setCode: string;
  onOpenPack: (setCode: string) => Promise<{ ok: boolean; error?: string; outcome?: CareerBoosterOutcome }>;
  onSave?: (next: CareerSave) => void;
  onClose: () => void;
}

/** Opens up to ten packs already paid for, and shows everything that came at once. */
export function CareerBulkOpening({ save, setCode, onOpenPack, onSave, onClose }: CareerBulkOpeningProps) {
  const entry = getCareerEdition(setCode);
  const left = save.editionBoosterCredits?.[setCode] ?? 0;
  const [goal, setGoal] = useState(Math.min(CAREER_BULK_SIZE, left));
  const [packs, setPacks] = useState<CareerBoosterOutcome[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [equippedIds, setEquippedIds] = useState<ReadonlySet<string>>(new Set());
  const started = useRef(false);
  const alive = useRef(true);

  const wishes = useMemo(() => new Set(save.wishlist ?? []), [save.wishlist]);
  const upgradeFinder = useMemo(() => getCareerUpgradeFinder(save), [save]);

  const equipUpgrade = (cardId: string, outId: string) => {
    if (!onSave) return;
    const nextEntries = applyDeckSwap(save.deck.entries, { inId: cardId, outId, gain: 0 });
    playSfx('QUEST_CLAIM');
    triggerHaptic('play');
    onSave({ ...save, deck: { ...save.deck, entries: nextEntries } });
    setEquippedIds((prev) => new Set(prev).add(cardId));
  };

  const run = useCallback(
    async (count: number) => {
      setBusy(true);
      setError('');
      setGoal(count);
      setPacks([]);
      setEquippedIds(new Set());
      // A failure here only means the packs fetch their own cards.
      await warmEditionCards(setCode).catch(() => {});
      for (let i = 0; i < count && alive.current; i += 1) {
        let res = await onOpenPack(setCode);
        // Many packs in a row may ask for cards faster than the server allows.
        for (const wait of RETRY_MS) {
          if (res.ok || !alive.current) break;
          await new Promise((r) => window.setTimeout(r, wait));
          if (alive.current) res = await onOpenPack(setCode);
        }
        if (!alive.current) return;
        if (!res.ok || !res.outcome) {
          setError(res.error ?? 'Não foi possível abrir agora.');
          break;
        }
        const { outcome } = res;
        setPacks((all) => [...all, outcome]);
        if (dynamicPersistFailed()) {
          setError('O armazenamento do navegador está cheio. Parei aqui para nenhuma carta se perder.');
          break;
        }
      }
      if (!alive.current) return;
      playSfx('QUEST_CLAIM');
      setBusy(false);
    },
    [onOpenPack, setCode]
  );

  useEffect(() => {
    alive.current = true;
    // Strict Mode runs effects twice; the packs must only be opened once.
    if (!started.current) {
      started.current = true;
      void run(Math.min(CAREER_BULK_SIZE, left));
    }
    return () => {
      alive.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!entry) return null;
  const groups = new Map<string, { pull: CareerBoosterPull; qty: number; isNew: boolean }>();
  for (const pull of packs.flatMap((p) => p.pulls)) {
    const group = groups.get(pull.cardId);
    if (group) {
      group.qty += 1;
      group.isNew ||= Boolean(pull.isNew);
    } else groups.set(pull.cardId, { pull, qty: 1, isNew: Boolean(pull.isNew) });
  }
  const cards = [...groups.values()].sort(
    (a, b) =>
      Number(wishes.has(b.pull.cardId)) - Number(wishes.has(a.pull.cardId)) ||
      Number(b.isNew) - Number(a.isNew) ||
      RARITIES.indexOf(a.pull.rarity) - RARITIES.indexOf(b.pull.rarity) ||
      a.pull.name.localeCompare(b.pull.name)
  );
  const fresh = cards.filter((c) => c.isNew);
  const gold = packs.reduce((n, p) => n + p.goldGained, 0);
  const have = getCareerAlbum(save).get(entry.code)?.length ?? 0;
  const again = Math.min(CAREER_BULK_SIZE, left);

  // Best pulled upgrades for the player's active deck (ready for 1-click equip!)
  const topUpgrades = !busy && onSave
    ? cards
        .map(({ pull }) => {
          const inCard = CARDS_BY_ID.get(pull.cardId);
          const swap = inCard && !equippedIds.has(pull.cardId) ? upgradeFinder(inCard) : null;
          const outCard = swap ? CARDS_BY_ID.get(swap.outId) : undefined;
          const gain = swap && inCard && outCard ? Math.max(1, getCardPower(inCard) - getCardPower(outCard)) : 0;
          return swap && inCard && outCard ? { pull, inCard, outCard, outId: swap.outId, gain } : null;
        })
        .filter((u): u is NonNullable<typeof u> => Boolean(u))
        .sort((a, b) => b.gain - a.gain)
        .slice(0, 6)
    : [];

  return (
    <CareerDialog title={`Boosters de ${entry.name}`} onClose={onClose} wide>
      <div role="status" className="space-y-3">
        {busy ? (
          <>
            <p className="text-[15px] text-slate-100">
              {packs.length === 0 ? 'Separando as cartas. ' : ''}Abrindo {Math.min(packs.length + 1, goal)} de {goal}. Fechar agora guarda os que faltam.
            </p>
            <ProgressBar value={packs.length} max={goal} label="Boosters abertos" />
          </>
        ) : (
          <p className="text-[15px] text-slate-100">
            {packs.length === 1 ? '1 booster aberto' : `${packs.length} boosters abertos`}: {fresh.length === 1 ? '1 carta nova' : `${fresh.length} cartas novas`}. O álbum tem {have} de {Math.max(have, getAlbumTotal(entry.code, save.formatId))}.
            {gold > 0 && (
              <>
                {' '}
                Repetidas renderam <Gold value={gold} />.
              </>
            )}
          </p>
        )}
        {error && <p className="text-sm text-amber-200">{error}</p>}
      </div>
      {!busy && (
        <div className="mt-4 flex flex-wrap gap-3">
          {again > 0 && !dynamicPersistFailed() && (
            <GameButton variant="primary" onClick={() => void run(again)}>
              {again === 1 ? 'Abrir o último' : `Abrir mais ${again}`}
            </GameButton>
          )}
          <GameButton variant="ghost" onClick={onClose}>
            {left > 0 ? `Guardar os ${left} que faltam` : 'Concluir'}
          </GameButton>
        </div>
      )}

      {topUpgrades.length > 0 && (
        <section className="mt-5 rounded-xl border border-emerald-400/35 bg-emerald-950/30 p-3.5">
          <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-emerald-200">
            Melhores upgrades para o seu deck ({topUpgrades.length})
          </h3>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {topUpgrades.map(({ pull, outCard, outId, gain }) => (
              <li key={pull.cardId} className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-black/45 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pull.imageUrl ?? getScryfallCardImageUrl(pull.cardId, 'normal') ?? '/mtg-card-back.webp'}
                  alt={pull.name}
                  className="aspect-[5/7] w-11 shrink-0 rounded bg-panel-2 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-xs font-bold text-white">{pull.name}</p>
                  <p className="truncate text-[11px] text-slate-300">No lugar de {outCard.name}</p>
                  <button
                    type="button"
                    onClick={() => equipUpgrade(pull.cardId, outId)}
                    className="mt-1 inline-flex min-h-7 items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 font-display text-[11px] font-extrabold text-[#061810] hover:bg-emerald-400 active:scale-95"
                  >
                    <ArrowUp className="h-3 w-3" /> +{gain} · Pôr no deck
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
        {cards.map(({ pull, qty, isNew }) => {
          const isWished = wishes.has(pull.cardId);
          const isEquipped = equippedIds.has(pull.cardId);
          return (
            <li key={pull.cardId} className="min-w-0">
              <div className={`relative overflow-hidden rounded-[5%] ${isWished ? 'ring-2 ring-[#f2cf84] shadow-[0_0_16px_rgba(242,207,132,0.55)]' : ''}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pull.imageUrl ?? getScryfallCardImageUrl(pull.cardId, 'normal') ?? '/mtg-card-back.webp'}
                  alt={pull.name}
                  loading="lazy"
                  decoding="async"
                  className={`aspect-[5/7] w-full bg-panel-2 object-cover ${isNew || isWished ? '' : 'opacity-70'}`}
                />
                {qty > 1 && <span className="absolute right-1 top-1 rounded bg-black/85 px-1.5 text-sm font-bold text-white">x{qty}</span>}
                {isWished && (
                  <span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-0.5 rounded bg-[#d6a954] px-1 py-0.5 font-display text-[10px] font-extrabold uppercase text-[#140e04]">
                    <Star className="h-2.5 w-2.5 fill-current" /> Desejada
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-[13px] font-semibold" style={{ color: isEquipped ? '#34d399' : isNew ? '#6ee7b7' : RARITY_COLOR[pull.rarity] }}>
                {isEquipped ? (
                  <span className="inline-flex items-center gap-0.5">
                    <Check className="h-3.5 w-3.5" /> No deck
                  </span>
                ) : isNew ? (
                  'Nova'
                ) : (
                  RARITY_LABEL[pull.rarity]
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </CareerDialog>
  );
}
