'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  clearCareerSave,
  createCareerSave,
  loadCareerSave,
  purchaseCareerBooster,
  refreshCareerWeek,
  saveCareerSave,
  startCareerEvent,
  type CareerBasicDeckId,
  type CareerBoosterOutcome,
  type CareerDeckState,
  type CareerSave,
} from '@/engine/career';
import type { MtgFormatId } from '@/engine/formats';
import { playSfx } from '@/engine/sfx';
import { CareerSetup } from '@/components/career/CareerSetup';
import { CareerHub } from '@/components/career/CareerHub';
import { CareerBoosterTheater } from '@/components/career/CareerBoosterTheater';
import { GamePanel } from '@/components/ui/GameControls';

export default function CareerPage() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [save, setSave] = useState<CareerSave | null>(null);
  const [boosterOutcome, setBoosterOutcome] =
    useState<CareerBoosterOutcome | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadCareerSave();
    if (loaded) {
      const refreshed = refreshCareerWeek(loaded);
      saveCareerSave(refreshed);
      setSave(refreshed);
    }
    setHydrated(true);
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const persist = useCallback((next: CareerSave) => {
    saveCareerSave(next);
    setSave(next);
  }, []);

  const handleStart = useCallback(
    (formatId: MtgFormatId, basicDeckId: CareerBasicDeckId) => {
      const created = createCareerSave({ formatId, basicDeckId });
      persist(created);
      notify('Carreira iniciada! Boa sorte no circuito.');
    },
    [notify, persist]
  );

  const handleStartEvent = useCallback(
    (eventId: string) => {
      if (!save) return;
      const res = startCareerEvent(save, eventId);
      if (!res.ok || !res.save) {
        playSfx('SCAN_ALERT');
        notify(res.error ?? 'Não foi possível entrar no evento.');
        return;
      }
      persist(res.save);
      router.push('/duel?careerMode=1&autostart=1');
    },
    [notify, persist, router, save]
  );

  const handleOpenBooster = useCallback(() => {
    if (!save) return;
    const res = purchaseCareerBooster(save);
    if (!res.ok || !res.save || !res.outcome) {
      playSfx('SCAN_ALERT');
      notify(res.error ?? 'Falha ao abrir booster.');
      return;
    }
    persist(res.save);
    setBoosterOutcome(res.outcome);
  }, [notify, persist, save]);

  const handleUpdateDeck = useCallback(
    (deck: CareerDeckState) => {
      if (!save) return;
      persist({ ...save, deck });
    },
    [persist, save]
  );

  const handleReset = useCallback(() => {
    clearCareerSave();
    setSave(null);
    setBoosterOutcome(null);
    notify('Carreira reiniciada.');
  }, [notify]);

  if (!hydrated) {
    return (
      <GamePanel
        tone="obsidian"
        className="mx-auto max-w-xl py-16 text-center text-sm text-slate-300"
      >
        Carregando circuito...
      </GamePanel>
    );
  }

  return (
    <div className="space-y-4">
      {!save ? (
        <CareerSetup onStart={handleStart} />
      ) : (
        <CareerHub
          save={save}
          onStartEvent={handleStartEvent}
          onOpenBooster={handleOpenBooster}
          onUpdateDeck={handleUpdateDeck}
          onReset={handleReset}
        />
      )}

      {boosterOutcome && (
        <CareerBoosterTheater
          outcome={boosterOutcome}
          onClose={() => setBoosterOutcome(null)}
        />
      )}

      {toast && (
        <div className="game-hud-glass fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-[6px] px-4 py-2 font-display text-xs font-bold text-[#f6e4ba]">
          {toast}
        </div>
      )}
    </div>
  );
}
