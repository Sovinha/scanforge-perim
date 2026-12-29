'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Plus,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import {
  SAMPLE_DECKLIST_TEXT,
  exportDecklistText,
  parseDecklistText,
} from '@/engine/decklistParser';
import {
  registerDynamicCards,
  type DynamicMtgCardRecord,
} from '@/engine/dynamicCards';
import { MTG_FORMATS_BY_ID, guessDeckFormat, withoutCommander } from '@/engine/formats';
import { playSfx } from '@/engine/sfx';
import type { DeckArchetype, ManaColor } from '@/engine/types';
import { CARDS_BY_ID } from '@/engine/catalog';
import { GameButton } from '@/components/ui/GameControls';

interface DeckImportExportModalProps {
  activeDeck: DeckArchetype | null;
  onClose: () => void;
  onImportDeck: (deck: DeckArchetype, mode: 'NEW' | 'REPLACE') => void;
}

export function DeckImportExportModal({
  activeDeck,
  onClose,
  onImportDeck,
}: DeckImportExportModalProps) {
  const [mode, setMode] = useState<'IMPORT' | 'EXPORT'>('IMPORT');
  const [rawText, setRawText] = useState('');
  const [deckName, setDeckName] = useState('Deck Importado');
  const [importTarget, setImportTarget] = useState<'NEW' | 'REPLACE'>('NEW');
  const [copied, setCopied] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveNote, setResolveNote] = useState<string | null>(null);
  const [parseRev, setParseRev] = useState(0);

  const parsed = useMemo(() => {
    void parseRev;
    return parseDecklistText(rawText);
  }, [rawText, parseRev]);
  const exportedText = useMemo(
    () => (activeDeck ? exportDecklistText(activeDeck) : ''),
    [activeDeck]
  );

  const canImport = parsed.totalMainQty > 0;

  const handleConfirmImport = async () => {
    if (!canImport || resolving) return;
    setResolveNote(null);

    let finalParsed = parsed;
    const unmatchedNames = Array.from(
      new Set([
        ...parsed.externalMainRefs.map((r) => r.name),
        ...parsed.sideboardEntries.filter((sb) => !sb.cardId).map((sb) => sb.name),
        ...parsed.commanderLines.filter((cl) => !cl.matchedCard).map((cl) => cl.rawName),
      ])
    );

    // Automatically resolve ANY official MTG card via Scryfall CDN (exact + fuzzy + flavor_name)
    let missingFromScryfall: string[] = [];
    if (unmatchedNames.length > 0) {
      setResolving(true);
      try {
        const res = await fetch('/api/scryfall-resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ names: unmatchedNames }),
        });
        if (!res.ok) {
          // Half a list would become a broken deck: better to stop and let the player try again.
          setResolveNote(
            res.status === 429
              ? 'Muitas buscas seguidas. Espere um minuto e importe de novo: sua lista continua aqui.'
              : 'Não consegui buscar as cartas agora. Tente de novo: sua lista continua aqui.'
          );
          return;
        }
        {
          const data = (await res.json()) as {
            resolved?: DynamicMtgCardRecord[];
            notFound?: string[];
          };
          missingFromScryfall = data.notFound ?? [];
          if (data.resolved && data.resolved.length > 0) {
            registerDynamicCards(data.resolved, true);
            setParseRev((v) => v + 1);
            finalParsed = parseDecklistText(rawText);
            setResolveNote(
              missingFromScryfall.length > 0
                ? `✔ ${data.resolved.length} liberada(s) via Scryfall · ⚠️ Não encontradas na base Scryfall: ${missingFromScryfall.join(', ')}`
                : `✔ ${data.resolved.length} carta(s) oficial(is) liberada(s) via Scryfall!`
            );
          } else if (missingFromScryfall.length > 0) {
            setResolveNote(
              `⚠️ Não encontradas na base pública do Scryfall: ${missingFromScryfall.join(', ')}`
            );
          }
        }
      } catch {
        setResolveNote('Sem conexão para buscar as cartas. Tente de novo: sua lista continua aqui.');
        return;
      } finally {
        setResolving(false);
      }
    }

    if (finalParsed.matchedMainEntries.length === 0) {
      setResolveNote('Nenhuma carta oficial reconhecida para importar.');
      return;
    }

    playSfx('QUEST_CLAIM');

    const inferredColors = new Set<ManaColor>();
    const resolvedCmdCard = finalParsed.commanderCardId
      ? CARDS_BY_ID.get(finalParsed.commanderCardId)
      : undefined;
    if (resolvedCmdCard && finalParsed.inferredFormatId === 'COMMANDER') {
      for (const col of resolvedCmdCard.colors) {
        if (col !== 'C') inferredColors.add(col);
      }
    } else {
      for (const entry of finalParsed.matchedMainEntries) {
        const c = CARDS_BY_ID.get(entry.cardId);
        if (c && c.type !== 'LAND') {
          for (const col of c.colors) {
            if (col !== 'C') inferredColors.add(col);
          }
        }
      }
    }
    if (inferredColors.size === 0) inferredColors.add('C');

    const commanderCardId = finalParsed.commanderCardId;
    const formatId = finalParsed.inferredFormatId === 'COMMANDER' ? 'COMMANDER' : guessDeckFormat(finalParsed.matchedMainEntries, commanderCardId);
    const baseId =
      importTarget === 'REPLACE' && activeDeck
        ? activeDeck.id
        : `deck_import_${Date.now().toString(36)}`;

    const builtDeck: DeckArchetype = {
      id: baseId,
      name:
        importTarget === 'REPLACE' && activeDeck
          ? activeDeck.name
          : deckName.trim() || 'Deck Importado',
      format: MTG_FORMATS_BY_ID.get(formatId)?.shortLabel ?? 'Padrão',
      era: 'Custom',
      tier: 'Custom',
      npcId: 'player',
      colors: Array.from(inferredColors),
      entries: commanderCardId ? withoutCommander(finalParsed.matchedMainEntries, commanderCardId) : finalParsed.matchedMainEntries,
      externalRefs: finalParsed.externalMainRefs.length > 0 ? finalParsed.externalMainRefs : undefined,
      sideboard: finalParsed.sideboardEntries.filter((sb) => Boolean(sb.cardId)),
      commanderCardId,
      locationId: activeDeck?.locationId ?? 'loc-ancient-forest',
      gearId: activeDeck?.gearId ?? 'gear-mugic-conduit',
      mugicFocus: activeDeck?.mugicFocus ?? 'PUMP',
    };

    onImportDeck(builtDeck, importTarget);
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedText);
      playSfx('CLICK');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard fallback ignored cleanly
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
        className="game-surface-gold flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[9px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#c99a45]/35 bg-black/35 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <FileText className="h-4.5 w-4.5 text-[#f2cf84]" />
            <div>
              <h2 className="font-display text-sm font-extrabold text-[#f6e4ba]">
                Importar / Exportar Deck (Formato MTG Arena)
              </h2>
              <p className="text-[11px] text-slate-400">
                Suporta seções <code className="text-[#5ec2e6]">Deck</code>,{' '}
                <code className="text-[#5ec2e6]">Sideboard</code> e{' '}
                <code className="text-[#5ec2e6]">Commander</code>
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

        {/* Mode Switcher */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-black/25 px-4 py-2">
          <div className="flex items-center gap-1.5">
            <GameButton
              variant={mode === 'IMPORT' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setMode('IMPORT')}
            >
              <Upload className="h-3.5 w-3.5" />
              Importar Lista
            </GameButton>
            <GameButton
              variant={mode === 'EXPORT' ? 'arcane' : 'ghost'}
              size="sm"
              disabled={!activeDeck}
              onClick={() => setMode('EXPORT')}
            >
              <Download className="h-3.5 w-3.5" />
              Exportar Ativo
            </GameButton>
          </div>

          {mode === 'IMPORT' && (
            <button
              type="button"
              onClick={() => {
                playSfx('CLICK');
                setRawText(SAMPLE_DECKLIST_TEXT);
                setDeckName('Rakdos/Jund Sacrifício (Importado)');
              }}
              className="text-[11px] font-semibold text-[#5ec2e6] underline-offset-2 hover:underline"
            >
              Colar exemplo
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {mode === 'IMPORT' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Left: Input Textarea */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImportTarget('NEW')}
                    className={`flex-1 rounded-[5px] border px-2.5 py-1.5 font-display text-[11px] font-bold transition ${
                      importTarget === 'NEW'
                        ? 'border-[#e8be6c] bg-[#2a2112] text-[#f6e4ba]'
                        : 'border-white/10 bg-black/40 text-slate-400'
                    }`}
                  >
                    + Criar Novo Deck
                  </button>
                  <button
                    type="button"
                    disabled={!activeDeck}
                    onClick={() => setImportTarget('REPLACE')}
                    className={`flex-1 rounded-[5px] border px-2.5 py-1.5 font-display text-[11px] font-bold transition disabled:opacity-40 ${
                      importTarget === 'REPLACE'
                        ? 'border-[#e8be6c] bg-[#2a2112] text-[#f6e4ba]'
                        : 'border-white/10 bg-black/40 text-slate-400'
                    }`}
                  >
                    <RefreshCw className="mr-1 inline h-3 w-3" />
                    Substituir Ativo
                  </button>
                </div>

                {importTarget === 'NEW' && (
                  <input
                    type="text"
                    value={deckName}
                    onChange={(e) => setDeckName(e.target.value)}
                    placeholder="Nome do novo deck..."
                    className="w-full rounded-[5px] border border-[#6f5322]/70 bg-well px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-[#c99a45] focus:outline-none"
                  />
                )}

                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={14}
                  spellCheck={false}
                  placeholder={`Deck\n4 Lightning Bolt\n4 Llanowar Elves\n1 Swamp\n1 Forest\n...\n\nSideboard\n4 Duress\n1 Bitter Triumph`}
                  className="w-full flex-1 rounded-[6px] border border-[#6f5322]/70 bg-[#080b11] p-3 font-mono text-[11px] leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-[#c99a45] focus:outline-none"
                />
              </div>

              {/* Right: Live Parse Summary */}
              <div className="game-parchment-dark flex flex-col gap-3 rounded-[7px] p-3">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#f2cf84]">
                  Prévia da Importação
                </h3>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[5px] border border-emerald-500/35 bg-emerald-950/35 p-2">
                    <p className="font-display text-base font-extrabold text-emerald-300">
                      {parsed.totalMatchedMainQty}
                    </p>
                    <p className="font-mono text-[9.5px] text-emerald-200/80">
                      Já no jogo
                    </p>
                  </div>
                  <div className="rounded-[5px] border border-amber-500/35 bg-amber-950/35 p-2">
                    <p className="font-display text-base font-extrabold text-amber-300">
                      {parsed.totalUnmatchedMainQty}
                    </p>
                    <p className="font-mono text-[9.5px] text-cyan-200/80">
                      Do Scryfall
                    </p>
                  </div>
                  <div className="rounded-[5px] border border-sky-500/35 bg-sky-950/35 p-2">
                    <p className="font-display text-base font-extrabold text-sky-300">
                      {parsed.totalSideboardQty}
                    </p>
                    <p className="font-mono text-[9.5px] text-sky-200/80">
                      Sideboard
                    </p>
                  </div>
                </div>

                {parsed.mainLines.length === 0 &&
                  parsed.sideboardLines.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-400">
                      Cole sua lista no formato{' '}
                      <code className="text-[#f2cf84]">Qtd Nome da Carta</code>{' '}
                      ou clique em <strong>Colar exemplo</strong>.
                    </p>
                  )}

                {parsed.matchedMainEntries.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-display text-[10.5px] font-bold uppercase text-emerald-300">
                      Já no jogo ({parsed.totalMatchedMainQty})
                    </p>
                    <div className="max-h-24 overflow-y-auto rounded bg-black/40 p-2 font-mono text-[10.5px] text-emerald-200">
                      {parsed.matchedMainEntries.map((e) => (
                        <div key={e.cardId}>
                          {e.qty}× {CARDS_BY_ID.get(e.cardId)?.name ?? e.cardId}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {parsed.externalMainRefs.length > 0 && (
                  <div className="space-y-1">
                    <p className="inline-flex items-center gap-1 font-display text-[10.5px] font-bold uppercase text-cyan-300">
                      <AlertCircle className="h-3 w-3" />
                      Chegam do Scryfall ao importar ({parsed.totalUnmatchedMainQty})
                    </p>
                    <div className="max-h-28 overflow-y-auto rounded bg-black/40 p-2 font-mono text-[10.5px] text-amber-100/85">
                      {parsed.externalMainRefs.map((ref) => (
                        <div key={ref.name}>
                          {ref.qty}× {ref.name}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {parsed.sideboardEntries.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-display text-[10.5px] font-bold uppercase text-sky-300">
                      Sideboard ({parsed.totalSideboardQty})
                    </p>
                    <div className="max-h-24 overflow-y-auto rounded bg-black/40 p-2 font-mono text-[10.5px] text-sky-200">
                      {parsed.sideboardEntries.map((sb) => (
                        <div key={sb.name}>
                          {sb.qty}× {sb.name}
                          {sb.cardId ? ' ✓' : ''}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {parsed.totalMainQty > 0 && parsed.totalUnmatchedMainQty > 0 && (
                  <p className="rounded border border-cyan-500/35 bg-cyan-950/30 px-2.5 py-1.5 text-[10.5px] leading-snug text-cyan-200/90">
                    As cartas acima chegam do Scryfall ao importar, com imagem e regras.
                  </p>
                )}

                {resolveNote && (
                  <p className="rounded border border-emerald-500/40 bg-emerald-950/35 px-2.5 py-1.5 text-[10.5px] text-emerald-200">
                    {resolveNote}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                readOnly
                value={exportedText}
                rows={15}
                className="w-full rounded-[6px] border border-[#6f5322]/70 bg-[#080b11] p-3 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
              />
              <div className="flex justify-end">
                <GameButton variant="arcane" size="md" onClick={handleCopyExport}>
                  {copied ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copied ? 'Copiado!' : 'Copiar Lista'}
                </GameButton>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#c99a45]/30 bg-black/35 px-4 py-3">
          <GameButton variant="ghost" size="sm" onClick={onClose}>
            Cancelar
          </GameButton>
          {mode === 'IMPORT' && (
            <GameButton
              variant="primary"
              size="md"
              disabled={!canImport || resolving}
              onClick={() => void handleConfirmImport()}
            >
              <Plus className="h-4 w-4" />
              {resolving
                ? 'Buscando as cartas'
                : importTarget === 'REPLACE'
                  ? 'Substituir Deck Ativo'
                  : 'Importar deck'}
            </GameButton>
          )}
        </div>
      </div>
    </div>
  );
}
