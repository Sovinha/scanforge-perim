'use client';

import { ManaText } from './ManaText';
import { useState } from 'react';
import {
  Check,
  Copy,
  History,
  ScrollText,
  Shield,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { DuelHistoryRecord } from '@/store/useGameStore';
import { GameButton } from '@/components/ui/GameControls';

export function formatDuelLogForAi(record: DuelHistoryRecord): string {
  const resultLabel = record.won ? 'VITÓRIA' : 'DERROTA';
  const header = [
    `=== SCANFORGE: ANÁLISE DE DUELO (${resultLabel}) ===`,
    `Data: ${new Date(record.finishedAt).toLocaleString('pt-BR')}`,
    `Formato: ${record.format} | Dificuldade: ${record.difficulty}★ | Turnos: ${record.turns}`,
    `Oponente Principal: ${record.opponentName}`,
    `Meu Deck: ${record.playerDeckName}`,
    `Minha Vida Final: ${record.playerFinalLife} HP`,
    `Estatísticas: Vida tirada dos rivais=${record.damageDealt} | Vida que perdi para rivais=${record.damageTaken} | Gatilhos resolvidos (todos os jogadores)=${record.triggersFired} | Jogadores rivais eliminados=${record.eliminations} (criaturas mortas não entram)`,
    ``,
    `--- LOG COMPLETO DA PARTIDA (${record.logLines.length} eventos) ---`,
    ...record.logLines.map((line, i) => `${String(i + 1).padStart(3, '0')}. ${line}`),
    ``,
    `--- PEDIDO DE ANÁLISE ---`,
    `Analise este duelo, aponte erros táticos/sequenciamento, escolhas de bloqueio/ataque e sugira melhorias no meu deck.`,
  ];
  return header.join('\n');
}

interface DuelHistoryModalProps {
  history: DuelHistoryRecord[];
  onClose: () => void;
  onClear: () => void;
}

export function DuelHistoryModal({
  history,
  onClose,
  onClear,
}: DuelHistoryModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    history[0]?.id ?? null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selected = history.find((h) => h.id === selectedId) ?? history[0] ?? null;

  const handleCopy = async (record: DuelHistoryRecord) => {
    try {
      await navigator.clipboard.writeText(formatDuelLogForAi(record));
      setCopiedId(record.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard error cleanly
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-surface-gold flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[9px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#c99a45]/35 bg-black/40 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <History className="h-4.5 w-4.5 text-[#f2cf84]" />
            <div>
              <h2 className="font-display text-sm font-extrabold text-[#f6e4ba]">
                Histórico de Duelos ({history.length})
              </h2>
              <p className="text-[11px] text-slate-400">
                Revise partidas e copie o log completo pronto para análise em IA
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <GameButton
                variant="ghost"
                size="sm"
                onClick={onClear}
                className="text-rose-300 hover:border-rose-500/60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpar
              </GameButton>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {history.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center text-slate-400">
            <ScrollText className="h-9 w-9 opacity-45" />
            <p className="font-display text-sm font-semibold text-slate-300">
              Nenhum duelo registrado ainda
            </p>
            <p className="text-xs">
              Termine uma partida para salvar os lances e o log completo aqui.
            </p>
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-[290px_1fr]">
            {/* Left List */}
            <div className="max-h-56 overflow-y-auto border-b border-white/[0.08] bg-black/25 p-2.5 md:max-h-none md:border-b-0 md:border-r">
              <div className="space-y-1.5">
                {history.map((rec) => {
                  const active = rec.id === selected?.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedId(rec.id)}
                      className={`flex w-full items-center gap-2.5 rounded-[6px] border p-2.5 text-left transition ${
                        active
                          ? 'border-[#e8be6c] bg-[#2a2112]/85'
                          : 'border-white/[0.07] bg-black/40 hover:border-[#6f5322]'
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                          rec.won
                            ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-300'
                            : 'border-rose-400/60 bg-rose-950/60 text-rose-300'
                        }`}
                      >
                        {rec.won ? (
                          <Trophy className="h-4 w-4" />
                        ) : (
                          <Shield className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 leading-tight">
                        <p className="truncate font-display text-xs font-bold text-[#f6e4ba]">
                          {rec.won ? 'Vitória' : 'Derrota'} · {rec.format}
                        </p>
                        <p className="truncate text-[10.5px] text-slate-300">
                          vs {rec.opponentName}
                        </p>
                        <p className="font-mono text-[9.5px] text-slate-500">
                          T{rec.turns} · {rec.playerFinalLife} HP ·{' '}
                          {rec.logLines.length} lances
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Log Viewer */}
            {selected && (
              <div className="flex min-h-0 flex-col gap-3 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p
                      className={`font-display text-sm font-extrabold ${
                        selected.won ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {selected.won ? 'VITÓRIA' : 'DERROTA'} — vs{' '}
                      {selected.opponentName}
                    </p>
                    <p className="font-mono text-[10.5px] text-slate-400">
                      Deck: {selected.playerDeckName} · {selected.format} ·{' '}
                      {selected.difficulty}★ · Turno {selected.turns}
                    </p>
                  </div>

                  <GameButton
                    variant="arcane"
                    size="sm"
                    onClick={() => handleCopy(selected)}
                  >
                    {copiedId === selected.id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === selected.id
                      ? 'Log Copiado!'
                      : 'Copiar Log para IA'}
                  </GameButton>
                </div>

                <div className="grid grid-cols-4 gap-2 rounded-[6px] border border-[#6f5322]/45 bg-black/45 p-2 text-center">
                  <div>
                    <p className="font-mono text-[9px] text-slate-400">Vida</p>
                    <p className="font-display text-xs font-bold text-white">
                      {selected.playerFinalLife}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[9px] text-slate-400">Dano</p>
                    <p className="font-display text-xs font-bold text-[#f2cf84]">
                      {selected.damageDealt}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[9px] text-slate-400">Sofrido</p>
                    <p className="font-display text-xs font-bold text-rose-300">
                      {selected.damageTaken}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[9px] text-slate-400">Gatilhos</p>
                    <p className="font-display text-xs font-bold text-[#5ec2e6]">
                      {selected.triggersFired}
                    </p>
                  </div>
                </div>

                <div className="game-parchment-dark flex-1 overflow-y-auto rounded-[6px] p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                  {selected.logLines.map((line, idx) => (
                    <div
                      key={idx}
                      className="border-b border-white/[0.04] py-0.5 last:border-b-0"
                    >
                      <span className="mr-2 text-slate-500">
                        {String(idx + 1).padStart(3, '0')}.
                      </span>
                      <ManaText text={line} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
