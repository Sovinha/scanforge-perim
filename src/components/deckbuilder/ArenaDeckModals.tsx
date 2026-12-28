'use client';

import { RotateCcw, Sparkles, X } from 'lucide-react';
import { getCardRulesText } from '@/engine/cardRules';
import { MTG_FORMATS, type MtgFormatId } from '@/engine/formats';
import { playSfx } from '@/engine/sfx';
import type { CardDef, ManaColor } from '@/engine/types';
import { ManaText } from '@/components/duel/ManaText';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';

export interface ArenaDeckFilterState {
  colors: ManaColor[];
  cmcs: number[]; // 0..6, 7 means 7+
  types: string[];
  rarities: string[];
  onlyOwned: boolean;
}

export const EMPTY_ARENA_FILTERS: ArenaDeckFilterState = {
  colors: [],
  cmcs: [],
  types: [],
  rarities: [],
  onlyOwned: false,
};

const KEYWORD_GLOSSARY_PT: Record<string, { label: string; desc: string }> = {
  FLYING: {
    label: 'Voar',
    desc: 'Só pode ser bloqueada por criaturas com Voar ou Alcance.',
  },
  REACH: {
    label: 'Alcance',
    desc: 'Pode bloquear criaturas com Voar.',
  },
  FIRST_STRIKE: {
    label: 'Iniciativa',
    desc: 'Causa dano de combate antes de criaturas sem Iniciativa.',
  },
  DOUBLE_STRIKE: {
    label: 'Golpe Duplo',
    desc: 'Causa dano tanto na etapa de Iniciativa quanto na de dano normal.',
  },
  DEATHTOUCH: {
    label: 'Toque Mortífero',
    desc: 'Qualquer quantidade de dano que causar a uma criatura é suficiente para destruí-la.',
  },
  LIFELINK: {
    label: 'Vínculo com a Vida',
    desc: 'O dano causado por esta criatura faz seu controlador ganhar aquela quantidade de vida.',
  },
  TRAMPLE: {
    label: 'Atropelar',
    desc: 'Dano excedente além do letal nos bloqueadores é causado ao jogador ou Planeswalker defensor.',
  },
  VIGILANCE: {
    label: 'Vigilância',
    desc: 'Atacar não faz com que esta criatura seja virada.',
  },
  HASTE: {
    label: 'Ímpeto',
    desc: 'Pode atacar e usar habilidades de virar no mesmo turno em que entra em campo.',
  },
  HEXPROOF: {
    label: 'Resistência à Magia',
    desc: 'Não pode ser alvo de mágicas ou habilidades que seus oponentes controlam.',
  },
  INDESTRUCTIBLE: {
    label: 'Indestrutível',
    desc: 'Não é destruída por dano letal nem por efeitos que digam "destrua".',
  },
  MENACE: {
    label: 'Ameaçar',
    desc: 'Só pode ser bloqueada por duas ou mais criaturas.',
  },
  FLASH: {
    label: 'Lampejo',
    desc: 'Você pode conjurar esta carta a qualquer momento em que puder conjurar uma mágica instantânea.',
  },
};

export interface ArenaCardPreviewModalProps {
  card: CardDef;
  inDeckQty: number;
  ownedQty: number;
  onAdd: () => void;
  onRemove: () => void;
  onClose: () => void;
}

export function ArenaCardPreviewModal({
  card,
  inDeckQty,
  ownedQty,
  onAdd,
  onRemove,
  onClose,
}: ArenaCardPreviewModalProps) {
  const rulesText = getCardRulesText(card);
  const matchedKeywords = card.keywords
    .map((kw) => KEYWORD_GLOSSARY_PT[kw.toUpperCase()])
    .filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060a]/82 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop flex max-w-2xl flex-col items-center gap-5 sm:flex-row sm:items-start"
      >
        {/* Left: Keyword Tooltips (MTG Arena Style) */}
        <div className="order-2 flex w-full max-w-[270px] flex-col gap-2.5 sm:order-1">
          {matchedKeywords.map((kw) => (
            <div
              key={kw.label}
              className="rounded-lg border border-white/15 bg-[#0b0f17]/95 p-3 shadow-xl"
            >
              <p className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                <Sparkles className="h-3.5 w-3.5 text-[#f2cf84]" />
                {kw.label}
              </p>
              <p className="mt-1 font-readable text-xs leading-relaxed text-slate-300">
                {kw.desc}
              </p>
            </div>
          ))}

          <div className="rounded-lg border border-[#c99a45]/35 bg-[#0b0f17]/95 p-3 shadow-xl">
            <p className="font-display text-xs font-bold uppercase tracking-wider text-[#f2cf84]">
              Texto de Regras
            </p>
            <p className="mt-1 font-readable text-xs leading-relaxed text-slate-200">
              <ManaText text={rulesText} />
            </p>
            <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[11px] text-slate-400">
              <span>No deck: {inDeckQty}x</span>
              <span>Coleção: {ownedQty}x</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                playSfx('CLICK');
                onAdd();
              }}
              className="flex-1 rounded-md border-b-[3px] border-[#964a12] bg-gradient-to-b from-[#f59e0b] to-[#d97706] px-3 py-2 font-display text-xs font-extrabold text-white shadow-lg transition hover:brightness-110 active:translate-y-[1px]"
            >
              + Adicionar ao Deck
            </button>
            {inDeckQty > 0 && (
              <button
                type="button"
                onClick={() => {
                  playSfx('CLICK');
                  onRemove();
                }}
                className="rounded-md border border-rose-500/50 bg-rose-950/70 px-3 py-2 font-display text-xs font-bold text-rose-200 hover:bg-rose-900/80"
              >
                -1
              </button>
            )}
          </div>
        </div>

        {/* Right: Large Card Render */}
        <div className="relative order-1 w-[250px] shrink-0 sm:order-2 sm:w-[290px]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar visualização"
            className="absolute -right-2 -top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-[#0b0f17] text-slate-200 shadow-lg hover:border-[#f2cf84] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="overflow-hidden rounded-[14px] shadow-[0_24px_60px_rgba(0,0,0,0.85)] ring-1 ring-[#f2cf84]/40">
            <RealMtgCard card={card} size="normal" showFullRulesInFallback />
          </div>
        </div>
      </div>
    </div>
  );
}

export interface ArenaAdvancedFiltersModalProps {
  filters: ArenaDeckFilterState;
  selectedFormat: MtgFormatId;
  onChangeFilters: (next: ArenaDeckFilterState) => void;
  onChangeFormat: (fmt: MtgFormatId) => void;
  onClose: () => void;
}

const MANA_LIST: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];
const CMC_LIST = [0, 1, 2, 3, 4, 5, 6, 7];

const TYPE_OPTIONS = [
  { id: 'CREATURE', label: 'Criatura' },
  { id: 'INSTANT', label: 'Mágica Instantânea' },
  { id: 'SORCERY', label: 'Feitiço' },
  { id: 'ENCHANTMENT', label: 'Encantamento' },
  { id: 'ARTIFACT', label: 'Artefato' },
  { id: 'LAND', label: 'Terreno' },
];

const RARITY_OPTIONS = [
  { id: 'COMMON', label: 'Comum', accent: 'text-slate-200 border-slate-400/50' },
  { id: 'UNCOMMON', label: 'Incomum', accent: 'text-sky-300 border-sky-400/50' },
  { id: 'RARE', label: 'Raro', accent: 'text-[#f2cf84] border-[#f2cf84]/60' },
  { id: 'MYTHIC', label: 'Mítico Raro', accent: 'text-orange-400 border-orange-400/60' },
];

export function ArenaAdvancedFiltersModal({
  filters,
  selectedFormat,
  onChangeFilters,
  onChangeFormat,
  onClose,
}: ArenaAdvancedFiltersModalProps) {
  const toggleItem = <T,>(arr: T[], item: T): T[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const activeFormatObj =
    MTG_FORMATS.find((f) => f.id === selectedFormat) ?? MTG_FORMATS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060a]/85 p-3 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop game-surface-gold flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#c99a45]/30 bg-black/50 px-5 py-3.5">
          <h2 className="font-display text-lg font-extrabold tracking-wide text-[#f6e4ba]">
            Filtros Avançados
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Top Row: Mana Colors + CMC Medallions (Exact MTG Arena Layout) */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-2">
              {MANA_LIST.map((mc) => {
                const active = filters.colors.includes(mc);
                return (
                  <button
                    key={mc}
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      onChangeFilters({
                        ...filters,
                        colors: toggleItem(filters.colors, mc),
                      });
                    }}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition ${
                      active
                        ? 'scale-105 border-[#f2cf84] bg-[#2e2310] shadow-[0_0_14px_rgba(242,207,132,0.5)]'
                        : 'border-white/15 bg-black/50 opacity-65 hover:opacity-100'
                    }`}
                  >
                    <MtgManaIcon color={mc} size="md" />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CMC_LIST.map((cmc) => {
                const active = filters.cmcs.includes(cmc);
                return (
                  <button
                    key={cmc}
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      onChangeFilters({
                        ...filters,
                        cmcs: toggleItem(filters.cmcs, cmc),
                      });
                    }}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs font-extrabold transition ${
                      active
                        ? 'border-[#f2cf84] bg-gradient-to-b from-[#d97706] to-[#9a3412] text-white shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                        : 'border-white/15 bg-[#1b2230] text-slate-300 hover:border-white/40'
                    }`}
                  >
                    {cmc === 7 ? '7+' : cmc}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-Column Filters Grid */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Left Column: Collection + Rarity + Type */}
            <div className="space-y-4">
              {/* Collection */}
              <div className="space-y-2">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                  Coleção
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeFilters({ ...filters, onlyOwned: true })
                    }
                    className={`rounded-md border px-3 py-2 text-left font-display text-xs font-bold transition ${
                      filters.onlyOwned
                        ? 'border-[#f2cf84] bg-[#2e2310]/85 text-[#f6e4ba]'
                        : 'border-white/10 bg-black/45 text-slate-400 hover:text-white'
                    }`}
                  >
                    Na coleção
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeFilters({ ...filters, onlyOwned: false })
                    }
                    className={`rounded-md border px-3 py-2 text-left font-display text-xs font-bold transition ${
                      !filters.onlyOwned
                        ? 'border-[#f2cf84] bg-[#2e2310]/85 text-[#f6e4ba]'
                        : 'border-white/10 bg-black/45 text-slate-400 hover:text-white'
                    }`}
                  >
                    Todas as cartas
                  </button>
                </div>
              </div>

              {/* Rarity */}
              <div className="space-y-2">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                  Raridade
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {RARITY_OPTIONS.map((r) => {
                    const active = filters.rarities.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          playSfx('CLICK');
                          onChangeFilters({
                            ...filters,
                            rarities: toggleItem(filters.rarities, r.id),
                          });
                        }}
                        className={`rounded-md border px-3 py-2 text-left font-display text-xs font-bold transition ${
                          active
                            ? `${r.accent} bg-white/[0.08]`
                            : 'border-white/10 bg-black/45 text-slate-400 hover:text-white'
                        }`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Type */}
              <div className="space-y-2">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                  Tipo
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {TYPE_OPTIONS.map((t) => {
                    const active = filters.types.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          playSfx('CLICK');
                          onChangeFilters({
                            ...filters,
                            types: toggleItem(filters.types, t.id),
                          });
                        }}
                        className={`rounded-md border px-3 py-2 text-left font-display text-xs font-bold transition ${
                          active
                            ? 'border-[#5ec2e6] bg-[#0e2638] text-[#bfefff]'
                            : 'border-white/10 bg-black/45 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Format Selector */}
            <div className="space-y-3">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                Formato do Deck
              </p>
              <div className="space-y-1.5">
                {MTG_FORMATS.map((fmt) => {
                  const active = fmt.id === selectedFormat;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => {
                        playSfx('CLICK');
                        onChangeFormat(fmt.id);
                      }}
                      className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left transition ${
                        active
                          ? 'border-[#f2cf84] bg-[#2e2310]/80 text-[#f6e4ba]'
                          : 'border-white/10 bg-black/45 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div>
                        <p className="font-display text-xs font-bold">
                          {fmt.label}
                        </p>
                        <p className="text-[10.5px] text-slate-400">
                          {fmt.startingLife} HP ·{' '}
                          {fmt.maxCopies === 1
                            ? 'Singleton (1 cópia)'
                            : `Até ${fmt.maxCopies} cópias`}
                        </p>
                      </div>
                      {active && (
                        <span className="rounded bg-[#f2cf84]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#f2cf84]">
                          ATIVO
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-lg border border-white/10 bg-black/40 p-3 text-xs leading-relaxed text-slate-300">
                <p className="font-display font-bold text-[#f2cf84]">
                  {activeFormatObj.label}
                </p>
                <p className="mt-1 font-readable text-[11.5px] text-slate-400">
                  {activeFormatObj.rulesSummary}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer: Reiniciar + OK (MTG Arena Orange Pill) */}
        <div className="flex items-center justify-end gap-3 border-t border-[#c99a45]/30 bg-black/55 px-5 py-3">
          <button
            type="button"
            onClick={() => {
              playSfx('CLICK');
              onChangeFilters(EMPTY_ARENA_FILTERS);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/60 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-200 hover:border-white/40 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reiniciar
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx('CLICK');
              onClose();
            }}
            className="rounded-full border-b-[3px] border-[#9a3412] bg-gradient-to-b from-[#fb923c] via-[#ea580c] to-[#c2410c] px-8 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-[0_0_20px_rgba(234,88,12,0.5)] transition hover:brightness-110 active:translate-y-[1px]"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
