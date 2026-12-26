'use client';

import { useState } from 'react';
import { Check, FlaskConical, Loader2, Plus, X } from 'lucide-react';
import {
  ENGINE_TEST_DECKS,
  resolveEngineTestDeck,
  type EngineTestDeck,
} from '@/engine/testDecks';
import { playSfx } from '@/engine/sfx';
import type { DeckArchetype } from '@/engine/types';
import { GameButton } from '@/components/ui/GameControls';

interface TestDecksModalProps {
  onImportDeck: (deck: DeckArchetype) => void;
  onClose: () => void;
}

function countDeckCards(deck: EngineTestDeck): number {
  const lines = deck.decklist.split('\n').slice(1);
  return lines.reduce((sum, line) => {
    const m = line.trim().match(/^(\d+)\s/);
    return sum + (m ? Number.parseInt(m[1], 10) : 0);
  }, 0);
}

export function TestDecksModal({ onImportDeck, onClose }: TestDecksModalProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const importOne = async (testDeck: EngineTestDeck) => {
    setBusyId(testDeck.id);
    setError(null);
    setNote(null);
    try {
      const resolved = await resolveEngineTestDeck(testDeck);
      onImportDeck(resolved.deck);
      setDoneIds((prev) => new Set(prev).add(testDeck.id));
      const parts = [`${resolved.entries.reduce((s, e) => s + e.qty, 0)} cartas`];
      if (resolved.resolvedFromScryfall > 0) {
        parts.push(`${resolved.resolvedFromScryfall} liberadas via Scryfall`);
      }
      if (resolved.missing.length > 0) {
        parts.push(`⚠️ não encontradas: ${resolved.missing.join(', ')}`);
      }
      setNote(`✔ ${testDeck.name} importado (${parts.join(' · ')})`);
      playSfx('QUEST_CLAIM');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao importar o deck de teste.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const importAll = async () => {
    for (const testDeck of ENGINE_TEST_DECKS) {
      await importOne(testDeck);
    }
  };

  const allImported = ENGINE_TEST_DECKS.every((d) => doneIds.has(d.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-surface-gold flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[9px]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#c99a45]/35 bg-black/35 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="h-4.5 w-4.5 text-[#f2cf84]" />
            <div>
              <h2 className="font-display text-sm font-extrabold text-[#f6e4ba]">
                Decks de Teste do Motor (5 × 60 cartas)
              </h2>
              <p className="text-[11px] text-slate-400">
                Listas prontas para validar fichas, equipamentos, sagas, exílio
                temporário, alvos e planeswalkers contra NPCs.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {ENGINE_TEST_DECKS.map((testDeck) => (
            <div
              key={testDeck.id}
              className="flex items-start justify-between gap-3 rounded-[7px] border border-white/10 bg-black/35 p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-display text-xs font-bold text-[#f6e4ba]">
                  {testDeck.name}{' '}
                  <span className="font-mono text-[10px] text-slate-400">
                    · {countDeckCards(testDeck)} cartas
                  </span>
                </p>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">
                  {testDeck.focus}
                </p>
              </div>
              <GameButton
                variant={doneIds.has(testDeck.id) ? 'ghost' : 'arcane'}
                size="sm"
                disabled={busyId !== null}
                onClick={() => void importOne(testDeck)}
              >
                {busyId === testDeck.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : doneIds.has(testDeck.id) ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {doneIds.has(testDeck.id) ? 'Importado' : 'Importar'}
              </GameButton>
            </div>
          ))}

          {note && (
            <p className="rounded border border-emerald-500/40 bg-emerald-950/35 px-2.5 py-1.5 text-[11px] text-emerald-200">
              {note}
            </p>
          )}
          {error && (
            <p className="rounded border border-rose-500/40 bg-rose-950/35 px-2.5 py-1.5 text-[11px] text-rose-200">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#c99a45]/30 bg-black/35 px-4 py-3">
          <GameButton variant="ghost" size="sm" onClick={onClose}>
            Fechar
          </GameButton>
          <GameButton
            variant="primary"
            size="md"
            disabled={busyId !== null || allImported}
            onClick={() => void importAll()}
          >
            {busyId !== null ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FlaskConical className="h-4 w-4" />
            )}
            {allImported ? 'Todos importados' : 'Importar todos os 5'}
          </GameButton>
        </div>
      </div>
    </div>
  );
}
