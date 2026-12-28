'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Layers, ShoppingCart, Trophy } from 'lucide-react';
import {
  clearCareerSave,
  createCareerSave,
  loadCareerSave,
  purchaseCareerBooster,
  refreshCareerWeek,
  saveCareerSave,
  resolvePreMatchStake,
  claimCareerEmailReward,
  startCareerEvent,
  type CareerBasicDeckId,
  type CareerBoosterOutcome,
  type CareerDeckState,
  type CareerSave,
} from '@/engine/career';
import type { MtgFormatId } from '@/engine/formats';
import type { CardDef } from '@/engine/types';
import { playSfx } from '@/engine/sfx';
import { CareerSetup } from '@/components/career/CareerSetup';
import { CareerHub } from '@/components/career/CareerHub';
import { CareerDeckbuilder } from '@/components/career/CareerDeckbuilder';
import { CareerMarket } from '@/components/career/CareerMarket';
import { CareerBoosterModal } from '@/components/career/CareerBoosterModal';
import { GamePanel } from '@/components/ui/GameControls';

type CareerTab = 'CIRCUIT' | 'DECK' | 'MARKET';

const CAREER_TABS: Array<{
  id: CareerTab;
  label: string;
  icon: typeof Trophy;
}> = [
  { id: 'CIRCUIT', label: 'Circuito', icon: Trophy },
  { id: 'DECK', label: 'Deck', icon: Layers },
  { id: 'MARKET', label: 'Mercado', icon: ShoppingCart },
];

export default function CareerPage() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [save, setSave] = useState<CareerSave | null>(null);
  const [showBooster, setShowBooster] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tab, setTab] = useState<CareerTab>('CIRCUIT');

  useEffect(() => {
    const loaded = loadCareerSave();
    if (loaded) {
      const refreshed = refreshCareerWeek(loaded);
      saveCareerSave(refreshed);
      setSave(refreshed);
    }
    try {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam === 'market') setTab('MARKET');
      else if (tabParam === 'deck') setTab('DECK');
    } catch {
      // ignore invalid URL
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

    const handleStakeDecision = useCallback(
    (accept: boolean) => {
      if (!save) return;
      const next = resolvePreMatchStake(save, accept);
      persist(next);
      notify(
        accept
          ? 'Aposta aceita: vencer paga o dobro de volta!'
          : 'Aposta recusada.',
      );
    },
    [save, persist, notify]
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
    setShowBooster(true);
  }, [save]);

  const handlePurchaseBooster = useCallback(
    (
      setCode: string,
      setName: string,
      remotePool?: CardDef[]
    ): {
      ok: boolean;
      error?: string;
      outcome?: CareerBoosterOutcome;
    } => {
      if (!save) return { ok: false, error: 'Carreira não carregada.' };
      const res = purchaseCareerBooster(save, { setCode, setName, remotePool });
      if (!res.ok || !res.save || !res.outcome) {
        return { ok: false, error: res.error ?? 'Falha ao abrir booster.' };
      }
      persist(res.save);
      return { ok: true, outcome: res.outcome };
    },
    [persist, save]
  );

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
    setShowBooster(false);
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
        <>
          <div className="flex items-center gap-1 rounded-[7px] border border-[#6f5322]/60 bg-black/45 p-1">
            {CAREER_TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    playSfx('CLICK');
                    setTab(id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-[5px] border px-3 py-1.5 font-display text-xs font-bold transition ${
                    active
                      ? 'border-[#e8be6c] bg-[#2e2310] text-[#f6dc9c]'
                      : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          {tab === 'CIRCUIT' && (
            <CareerHub
              save={save}
              onStartEvent={handleStartEvent}
              onStakeDecision={handleStakeDecision}
              onClaimEmail={(emailId) => {
                if (!save) return;
                persist(claimCareerEmailReward(save, emailId));
                notify('Recompensa coletada!');
              }}
              onOpenBooster={handleOpenBooster}
              onReset={handleReset}
              onNavigate={setTab}
            />
          )}
          {tab === 'DECK' && (
            <CareerDeckbuilder save={save} onUpdateDeck={handleUpdateDeck} />
          )}
          {tab === 'MARKET' && (
            <CareerMarket
              save={save}
              onSave={persist}
              onOpenBooster={handleOpenBooster}
              notify={notify}
            />
          )}
        </>
      )}

      {showBooster && save && (
        <CareerBoosterModal
          save={save}
          onPurchase={handlePurchaseBooster}
          onClose={() => setShowBooster(false)}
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
