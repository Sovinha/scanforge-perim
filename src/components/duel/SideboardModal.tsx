'use client';

import { ManaText } from './ManaText';
import { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, Layers, Shield, Swords } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { extractCardId } from '@/engine/duelTypes';
import {
  getSeriesLabel,
  MAX_SIDEBOARD_CARDS,
  type MatchSeriesFormat,
} from '@/engine/matchSeries';
import { GameButton } from '@/components/ui/GameControls';

interface SideboardModalProps {
  seriesFormat: MatchSeriesFormat;
  nextGameNumber: number;
  playerWins: number;
  opponentWins: number;
  opponentName: string;
  aiSideboardNote?: string | null;
  initialMainIds: string[];
  initialSideboardIds: string[];
  waitingForRival?: boolean;
  onConfirm: (nextMainIds: string[], nextSideboardIds: string[]) => void;
}

function groupIds(ids: string[]): Array<{ cardId: string; qty: number; name: string; manaCost: string; type: string }> {
  const map = new Map<string, number>();
  for (const raw of ids) {
    const cid = extractCardId(raw);
    map.set(cid, (map.get(cid) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([cardId, qty]) => {
      const card = CARDS_BY_ID.get(cardId);
      return {
        cardId,
        qty,
        name: card?.name ?? cardId,
        manaCost: card?.manaCost ?? '',
        type: card?.type ?? 'OTHER',
      };
    })
    .sort((a, b) => {
      if (a.type === 'LAND' && b.type !== 'LAND') return 1;
      if (b.type === 'LAND' && a.type !== 'LAND') return -1;
      return a.name.localeCompare(b.name);
    });
}

export function SideboardModal({
  seriesFormat,
  nextGameNumber,
  playerWins,
  opponentWins,
  opponentName,
  aiSideboardNote,
  initialMainIds,
  initialSideboardIds,
  waitingForRival = false,
  onConfirm,
}: SideboardModalProps) {
  const [mainIds, setMainIds] = useState<string[]>(() => [...initialMainIds]);
  const [sbIds, setSbIds] = useState<string[]>(() =>
    initialSideboardIds.slice(0, MAX_SIDEBOARD_CARDS)
  );

  const mainGroups = useMemo(() => groupIds(mainIds), [mainIds]);
  const sbGroups = useMemo(() => groupIds(sbIds), [sbIds]);

  const moveOneToSideboard = (cardId: string) => {
    if (sbIds.length >= MAX_SIDEBOARD_CARDS) return;
    if (mainIds.length <= 15) return;
    const idx = mainIds.findIndex((id) => extractCardId(id) === cardId);
    if (idx < 0) return;
    const nextMain = [...mainIds];
    const [picked] = nextMain.splice(idx, 1);
    setMainIds(nextMain);
    setSbIds([...sbIds, picked]);
  };

  const moveOneToMain = (cardId: string) => {
    const idx = sbIds.findIndex((id) => extractCardId(id) === cardId);
    if (idx < 0) return;
    const nextSb = [...sbIds];
    const [picked] = nextSb.splice(idx, 1);
    setSbIds(nextSb);
    setMainIds([...mainIds, picked]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm"
    >
      <div className="game-surface-gold flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#d6a954]/50">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6a954]/30 bg-black/50 px-4 py-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-cyan-300">
              {getSeriesLabel(seriesFormat)} · Intervalo de Sideboard
            </p>
            <h2 className="font-display text-base font-black text-white sm:text-lg">
              Preparação para o Jogo {nextGameNumber} — Você {playerWins} × {opponentWins}{' '}
              {opponentName}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6a954]/50 bg-[#d6a954]/15 px-3 py-1 font-mono text-xs font-bold text-[#f5d58d]">
            <ArrowLeftRight className="h-3.5 w-3.5" /> Sideboard: {sbIds.length}/{MAX_SIDEBOARD_CARDS}
          </span>
        </div>

        {aiSideboardNote && (
          <div className="border-b border-cyan-400/25 bg-cyan-950/35 px-4 py-2 text-xs text-cyan-200">
            🤖 <strong>{opponentName}:</strong> {aiSideboardNote}
          </div>
        )}

        {/* Columns */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 md:grid-cols-2">
          {/* Main Deck */}
          <div className="flex flex-col rounded-lg border border-white/10 bg-black/45 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase text-emerald-300">
                <Layers className="h-3.5 w-3.5" /> Deck Principal ({mainIds.length})
              </span>
              <span className="text-[10px] text-slate-400">
                Clique para enviar ao Sideboard
              </span>
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
              {mainGroups.map((g) => (
                <button
                  key={g.cardId}
                  type="button"
                  data-hover-card-id={g.cardId}
                  data-allow-hover-zoom="true"
                  disabled={sbIds.length >= MAX_SIDEBOARD_CARDS || waitingForRival}
                  onClick={() => moveOneToSideboard(g.cardId)}
                  className="flex w-full items-center justify-between rounded border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-left text-xs text-slate-100 transition hover:border-amber-400/60 hover:bg-amber-500/10 disabled:opacity-45"
                >
                  <span className="truncate">
                    <strong className="mr-1.5 font-mono text-emerald-300">
                      {g.qty}×
                    </strong>
                    {g.name}
                  </span>
                  <span className="ml-2 shrink-0 font-mono text-[10px] text-slate-400">
                    {g.manaCost ? <ManaText text={g.manaCost} /> : g.type} → SB
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Sideboard */}
          <div className="flex flex-col rounded-lg border border-cyan-400/25 bg-cyan-950/15 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase text-cyan-300">
                <Shield className="h-3.5 w-3.5" /> Sideboard ({sbIds.length}/{MAX_SIDEBOARD_CARDS})
              </span>
              <span className="text-[10px] text-slate-400">
                Opcional · Clique para pôr no Deck
              </span>
            </div>
            {sbGroups.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                <p>Seu deck não possui cartas no Sideboard.</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  O Sideboard é opcional — você pode ir direto para o Jogo{' '}
                  {nextGameNumber} ou adicionar até 15 cartas na aba Decks!
                </p>
              </div>
            ) : (
              <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                {sbGroups.map((g) => (
                  <button
                    key={g.cardId}
                    type="button"
                    data-hover-card-id={g.cardId}
                    data-allow-hover-zoom="true"
                    disabled={waitingForRival}
                    onClick={() => moveOneToMain(g.cardId)}
                    className="flex w-full items-center justify-between rounded border border-cyan-400/25 bg-cyan-950/30 px-2.5 py-1.5 text-left text-xs text-cyan-100 transition hover:border-emerald-400/60 hover:bg-emerald-500/15 disabled:opacity-45"
                  >
                    <span className="truncate">
                      <strong className="mr-1.5 font-mono text-cyan-300">
                        {g.qty}×
                      </strong>
                      {g.name}
                    </span>
                    <span className="ml-2 shrink-0 font-mono text-[10px] text-emerald-300">
                      ← Main
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d6a954]/30 bg-black/50 px-4 py-3">
          <p className="text-[11px] text-slate-400">
            {waitingForRival
              ? '⏳ Aguardando seu oponente confirmar o Sideboard...'
              : 'Você pode trocar quantas cartas quiser entre o Deck Principal e o Sideboard (máx. 15 no Sideboard).'}
          </p>
          <GameButton
            variant="primary"
            disabled={waitingForRival}
            onClick={() => onConfirm(mainIds, sbIds)}
          >
            {waitingForRival ? (
              <>
                <CheckCircle2 className="h-4 w-4" /> Sideboard Confirmado
              </>
            ) : (
              <>
                <Swords className="h-4 w-4" /> Iniciar Jogo {nextGameNumber}
              </>
            )}
          </GameButton>
        </div>
      </div>
    </div>
  );
}
