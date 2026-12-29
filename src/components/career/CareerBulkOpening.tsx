'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getAlbumTotal, getCareerAlbum, getCareerEdition, warmEditionCards, type CareerBoosterOutcome, type CareerBoosterPull, type CareerSave } from '@/engine/career';
import { dynamicPersistFailed } from '@/engine/dynamicCards';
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
  onClose: () => void;
}

/** Opens up to ten packs already paid for, and shows everything that came at once. */
export function CareerBulkOpening({ save, setCode, onOpenPack, onClose }: CareerBulkOpeningProps) {
  const entry = getCareerEdition(setCode);
  const left = save.editionBoosterCredits?.[setCode] ?? 0;
  const [goal, setGoal] = useState(Math.min(CAREER_BULK_SIZE, left));
  const [packs, setPacks] = useState<CareerBoosterOutcome[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const started = useRef(false);
  const alive = useRef(true);

  const run = useCallback(
    async (count: number) => {
      setBusy(true);
      setError('');
      setGoal(count);
      setPacks([]);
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
    (a, b) => Number(b.isNew) - Number(a.isNew) || RARITIES.indexOf(a.pull.rarity) - RARITIES.indexOf(b.pull.rarity) || a.pull.name.localeCompare(b.pull.name)
  );
  const fresh = cards.filter((c) => c.isNew);
  const gold = packs.reduce((n, p) => n + p.goldGained, 0);
  const have = getCareerAlbum(save).get(entry.code)?.length ?? 0;
  const again = Math.min(CAREER_BULK_SIZE, left);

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
      <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
        {cards.map(({ pull, qty, isNew }) => (
          <li key={pull.cardId} className="min-w-0">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pull.imageUrl ?? getScryfallCardImageUrl(pull.cardId, 'normal') ?? '/mtg-card-back.webp'}
                alt={pull.name}
                loading="lazy"
                decoding="async"
                className={`aspect-[5/7] w-full rounded-[5%] bg-panel-2 object-cover ${isNew ? '' : 'opacity-70'}`}
              />
              {qty > 1 && <span className="absolute right-1 top-1 rounded bg-black/85 px-1.5 text-sm font-bold text-white">x{qty}</span>}
            </div>
            <p className="mt-1 truncate text-[13px] font-semibold" style={{ color: isNew ? '#6ee7b7' : RARITY_COLOR[pull.rarity] }}>
              {isNew ? 'Nova' : RARITY_LABEL[pull.rarity]}
            </p>
          </li>
        ))}
      </ul>
    </CareerDialog>
  );
}
