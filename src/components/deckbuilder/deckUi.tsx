'use client';

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { getRulesLines } from '@/engine/abilityText';
import { getCardBanInfo } from '@/engine/banlist';
import { CARDS_BY_ID } from '@/engine/catalog';
import type { DeckRating } from '@/engine/deckRating';
import { resolveCardKeywordEntries } from '@/engine/keywordGlossary';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import type { CardDef } from '@/engine/types';
import { ManaText } from '@/components/duel/ManaText';
import { UnplayedNotice } from '@/components/ui/UnplayedNotice';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { RARITY_COLOR, RARITY_LABEL } from '@/components/career/careerUi';

export const CARD_TYPE_PT: Record<CardDef['type'], string> = {
  LAND: 'Terreno',
  CREATURE: 'Criatura',
  INSTANT: 'Mágica instantânea',
  SORCERY: 'Feitiço',
  ARTIFACT: 'Artefato',
  ENCHANTMENT: 'Encantamento',
};

export const BASIC_LANDS = [
  { id: 'plains', label: 'Planície', color: 'W' },
  { id: 'island', label: 'Ilha', color: 'U' },
  { id: 'swamp', label: 'Pântano', color: 'B' },
  { id: 'mountain', label: 'Montanha', color: 'R' },
  { id: 'forest', label: 'Floresta', color: 'G' },
] as const;

/** "2GG" and "{2}{G}{G}" both become symbols ManaText can draw. */
const toManaText = (cost: string) =>
  cost.includes('{') ? cost : cost.replace(/\d+|[WUBRGCX]/g, (s) => `{${s}}`);

export function ManaCost({ card, className = '' }: { card: CardDef; className?: string }) {
  if (card.type === 'LAND' || !card.manaCost) return null;
  return (
    <span className={`inline-flex shrink-0 items-center gap-0.5 ${className}`}>
      <ManaText text={toManaText(card.manaCost)} />
    </span>
  );
}

export function cardTypeLine(card: CardDef): string {
  const stats = card.type === 'CREATURE' ? ` ${card.power ?? 0}/${card.toughness ?? 0}` : '';
  return `${CARD_TYPE_PT[card.type]}${stats}`;
}

/** Card painting on its own, for list rows and strips. */
export function CardArt({ card, className = '' }: { card: CardDef; className?: string }) {
  const src = getScryfallCardImageUrl(card.id, 'art_crop');
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className={`block bg-gradient-to-br from-[#2b3446] to-panel ${className}`} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} className={`object-cover ${className}`} />
  );
}

export function RulesText({ card, className = '' }: { card: CardDef; className?: string }) {
  const lines = getRulesLines(card);
  if (lines.length === 0) return <p className={`text-slate-400 ${className}`}>Sem habilidades.</p>;
  return (
    <div className={`space-y-1 ${className}`}>
      {lines.map((line, i) => (
        <p key={i}>
          {line.cost && (
            <strong className="font-semibold text-[#f6e4ba]">
              <ManaText text={line.cost} />:{' '}
            </strong>
          )}
          <ManaText text={line.text} />
        </p>
      ))}
    </div>
  );
}

/** Copies in the deck as Arena-style gems. */
export function CopyGems({ inDeck, limit }: { inDeck: number; limit: number }) {
  const total = Math.max(inDeck, Math.min(4, limit));
  if (total > 4) return <span className="font-display text-sm font-bold text-[#f2cf84]">{inDeck} no deck</span>;
  return (
    <span className="inline-flex items-center gap-1.5" role="img" aria-label={`${inDeck} de ${total} no deck`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 w-2.5 rotate-45 rounded-[1px] ${
            i < inDeck ? 'bg-[#f2cf84] shadow-[0_0_8px_rgba(242,207,132,0.8)]' : 'bg-black/60 ring-1 ring-white/40'
          }`}
        />
      ))}
    </span>
  );
}

export function StepButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10 text-white transition hover:bg-[#f2cf84] hover:text-[#140e04] disabled:pointer-events-none disabled:opacity-25"
    >
      {children}
    </button>
  );
}

/** The big number: how strong a deck is, 0 to 99. */
export function PowerBadge({ value, label = 'Força', size = 'md' }: { value: number; label?: string; size?: 'sm' | 'md' }) {
  const tone = value >= 78 ? '#ff9a5c' : value >= 70 ? '#f2cf84' : value >= 60 ? '#c3cddb' : '#cd8a5b';
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap" title="Força do deck: cartas, curva e mana">
      <strong className={`font-display font-extrabold leading-none tabular-nums ${size === 'sm' ? 'text-xl' : 'text-4xl'}`} style={{ color: tone }}>
        {value}
      </strong>
      <span className="text-[13px] text-slate-300">{label}</span>
    </span>
  );
}

export function RatingBars({ rating }: { rating: DeckRating }) {
  return (
    <dl className="grid grid-cols-3 gap-3 text-[13px]">
      {([['Cartas', rating.cards], ['Curva', rating.curve], ['Mana', rating.mana]] as const).map(([label, value]) => (
        <div key={label}>
          <div className="flex items-baseline justify-between">
            <dt className="text-slate-300">{label}</dt>
            <dd className="font-display font-bold tabular-nums text-white">{value}</dd>
          </div>
          <div className="progress-track mt-1 h-1.5">
            <div className="progress-fill" style={{ transform: `scaleX(${Math.min(1, value / 100)})` }} />
          </div>
        </div>
      ))}
    </dl>
  );
}

/** Spells per mana cost. A column doubles as a filter when `onPick` is given. */
export function ManaCurve({ curve, active, onPick }: { curve: number[]; active?: number[]; onPick?: (cost: number) => void }) {
  const max = Math.max(1, ...curve);
  return (
    <div className="flex h-24 items-end gap-1.5">
      {curve.map((count, cost) => {
        const on = active?.includes(cost);
        const body = (
          <>
            <span className="text-xs tabular-nums text-slate-300">{count || ''}</span>
            <span
              className={`w-full rounded-t-sm transition-[height] duration-300 ${on ? 'bg-[#f2cf84]' : 'bg-[#c99a45]/70'}`}
              style={{ height: `${(count / max) * 52}px`, minHeight: 2 }}
            />
            <span className="mt-1 text-xs font-semibold text-slate-400">{cost === 6 ? '6+' : cost}</span>
          </>
        );
        const cls = 'flex h-full min-w-0 flex-1 flex-col items-center justify-end';
        const label = `Custo ${cost === 6 ? '6 ou mais' : cost}: ${count} cartas`;
        return onPick ? (
          <button key={cost} type="button" aria-pressed={on} aria-label={label} onClick={() => onPick(cost)} className={`${cls} rounded hover:bg-white/5`}>
            {body}
          </button>
        ) : (
          <div key={cost} aria-label={label} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** One deck line: painting on the right, quantity, name and cost. Click takes a copy out. */
export function DeckRow({
  card,
  qty,
  warning,
  canAdd = true,
  onRemove,
  onAdd,
  actions,
}: {
  card: CardDef;
  qty: number;
  warning?: string;
  canAdd?: boolean;
  onRemove?: () => void;
  onAdd?: () => void;
  actions?: ReactNode;
}) {
  return (
    <li
      data-peek-id={card.id}
      className={`group relative isolate flex h-10 items-center overflow-hidden rounded-md bg-panel-2 ring-1 ${warning ? 'ring-rose-500/70' : 'ring-white/[0.08] hover:ring-[#f2cf84]/60'}`}
    >
      <CardArt card={card} className="absolute inset-y-0 right-0 -z-10 h-full w-3/5 object-[50%_30%] opacity-70 [mask-image:linear-gradient(90deg,transparent,#000_70%)]" />
      <button
        type="button"
        onClick={onRemove}
        disabled={!onRemove}
        title={warning ?? 'Tirar uma cópia'}
        className="flex h-full min-w-0 flex-1 items-center gap-2.5 pl-2.5 pr-2 text-left"
      >
        <span className="w-5 text-center font-display text-[15px] font-extrabold tabular-nums text-[#f2cf84]">{qty}</span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white [text-shadow:0_1px_4px_#000,0_0_8px_#000]">{card.name}</span>
        <ManaCost card={card} className="text-[13px]" />
      </button>
      {(onAdd || actions) && (
        <span className="flex h-full items-center gap-1 bg-black/70 pr-1 pl-1 [@media(hover:hover)]:hidden [@media(hover:hover)]:group-hover:flex [@media(hover:hover)]:group-focus-within:flex">
          {actions}
          {onRemove && (
            <StepButton label={`Tirar ${card.name}`} onClick={onRemove}>
              <Minus className="h-4 w-4" />
            </StepButton>
          )}
          {onAdd && (
            <StepButton label={`Pôr mais ${card.name}`} disabled={!canAdd} onClick={onAdd}>
              <Plus className="h-4 w-4" />
            </StepButton>
          )}
        </span>
      )}
    </li>
  );
}

/**
 * Floating reader: resting the mouse on any `[data-peek-id]` inside `root` shows the
 * card large, with its text in Portuguese, on the free side of the screen.
 */
export function CardPeek({ root }: { root: RefObject<HTMLElement | null> }) {
  const [peek, setPeek] = useState<{ card: CardDef; left: boolean } | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let current: Element | null = null;
    const hide = () => {
      window.clearTimeout(timer.current);
      current = null;
      setPeek(null);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const target = (e.target as Element).closest('[data-peek-id]');
      if (target === current) return;
      hide();
      if (!target) return;
      current = target;
      const left = e.clientX > window.innerWidth / 2;
      timer.current = window.setTimeout(() => {
        const card = CARDS_BY_ID.get(target.getAttribute('data-peek-id') ?? '');
        if (card) setPeek({ card, left });
      }, 380);
    };
    el.addEventListener('pointerover', over);
    el.addEventListener('pointerleave', hide);
    el.addEventListener('pointerdown', hide);
    window.addEventListener('scroll', hide, true);
    return () => {
      window.clearTimeout(timer.current);
      el.removeEventListener('pointerover', over);
      el.removeEventListener('pointerleave', hide);
      el.removeEventListener('pointerdown', hide);
      window.removeEventListener('scroll', hide, true);
    };
  }, [root]);
  if (!peek) return null;
  return (
    <div
      aria-hidden="true"
      className={`modal-pop pointer-events-none fixed top-1/2 z-50 w-[300px] -translate-y-1/2 ${peek.left ? 'left-6' : 'right-6'}`}
    >
      <div className="overflow-hidden rounded-[14px] shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
        <RealMtgCard card={peek.card} size="normal" showFullRulesInFallback disableHoverZoom />
      </div>
      <div className="mt-2 max-h-[34vh] overflow-hidden rounded-xl bg-well/95 p-3.5 text-sm leading-relaxed text-slate-100 ring-1 ring-[#f2cf84]/30">
        <RulesText card={peek.card} />
      </div>
    </div>
  );
}

/** Full card sheet: large picture, text in Portuguese and what each keyword does. */
export function CardInspector({
  card,
  inDeck,
  owned,
  onAdd,
  onRemove,
  canAdd = true,
  extra,
  onClose,
}: {
  card: CardDef;
  inDeck?: number;
  owned?: number;
  onAdd?: () => void;
  onRemove?: () => void;
  canAdd?: boolean;
  extra?: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [onClose]);
  const keywords = resolveCardKeywordEntries(card.keywords, { rulesId: card.rulesId });
  const ban = getCardBanInfo(card.id);
  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/85 sm:items-center sm:p-6" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={card.name}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="modal-pop relative grid max-h-[92dvh] w-full max-w-4xl gap-6 overflow-y-auto rounded-t-2xl bg-panel p-5 outline-none ring-1 ring-[#f2cf84]/30 sm:grid-cols-[300px_minmax(0,1fr)] sm:rounded-2xl sm:p-7"
      >
        <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-lg bg-black/60 text-slate-200 hover:bg-white/15">
          <X className="h-5 w-5" />
        </button>
        <div className="mx-auto w-[230px] overflow-hidden rounded-[14px] sm:w-full">
          <RealMtgCard card={card} size="normal" showFullRulesInFallback disableHoverZoom />
        </div>
        <div className="min-w-0">
          <h2 className="pr-10 font-display text-2xl font-extrabold text-[#fbeecb]">{card.name}</h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-slate-200">
            <ManaCost card={card} className="text-lg" />
            {cardTypeLine(card)}
            <span style={{ color: RARITY_COLOR[card.tierCap] }}>{RARITY_LABEL[card.tierCap]}</span>
          </p>
          <RulesText card={card} className="mt-4 text-[17px] leading-relaxed text-slate-50" />
          <UnplayedNotice card={card} className="mt-4" />
          {keywords.length > 0 && (
            <dl className="mt-5 space-y-2.5 border-t border-white/10 pt-4 text-sm leading-relaxed">
              {keywords.map((k) => (
                <div key={k.id}>
                  <dt className="inline font-bold text-[#f2cf84]">{k.labelPt}: </dt>
                  <dd className="inline text-slate-300">{k.descriptionPt}</dd>
                </div>
              ))}
            </dl>
          )}
          {ban.bannedInCommander && <p className="mt-4 text-sm text-rose-300">Banida em Commander.</p>}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            {onAdd && onRemove && (
              <div className="flex items-center gap-3">
                <StepButton label="Tirar uma cópia" disabled={!inDeck} onClick={onRemove}>
                  <Minus className="h-4 w-4" />
                </StepButton>
                <span className="text-sm text-slate-200">
                  <strong className="font-display text-xl text-white">{inDeck ?? 0}</strong> no deck
                </span>
                <StepButton label="Pôr uma cópia" disabled={!canAdd} onClick={onAdd}>
                  <Plus className="h-4 w-4" />
                </StepButton>
              </div>
            )}
            {owned !== undefined && <span className="text-sm text-slate-300">Você tem {owned}</span>}
            {extra}
          </div>
        </div>
      </div>
    </div>
  );
}
