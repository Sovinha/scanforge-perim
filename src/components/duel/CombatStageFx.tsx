'use client';

import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import {
  getEventDurationMs,
  type AnimationSpeed,
  type CombatEvent,
} from '@/engine/arenaAutomation';
import type { SeatId, StackItem } from '@/engine/arenaDuel';
import { getCardRulesText } from '@/engine/cardRules';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type { ManaColor } from '@/engine/types';
import { ManaText } from './ManaText';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { bolt, getCardMana, getFxCard, motes, reducedMotion, spawn, takeNewEvents, type FxMana, type Point } from './manaFx';

interface ActivePopup {
  id: string;
  at: Point;
  text: string;
  tone: 'damage' | 'buff' | 'shield' | 'trigger' | 'ko' | 'mana';
  manaColor?: ManaColor;
  manaAmount?: number;
  /** Waits for the attacker to arrive. */
  delay?: number;
}


export interface CombatStageFxProps {
  containerRef: RefObject<HTMLDivElement | null>;
  eventQueue: CombatEvent[];
  stack?: StackItem[];
  speed: AnimationSpeed;
  playerCanRespondToStack?: boolean;
  /** The player is picking a target on the table: the stack card gets out of the way. */
  choosingTarget?: boolean;
  aiSpotlight?: { cardId?: string; label: string; actorName: string } | null;
  onHeavyImpact?: () => void;
  onHighlightChange?: (hl: { seatId?: SeatId; permId?: string } | null) => void;
  onTickerUpdate?: (info: { current: string | null; history: string[] }) => void;
  onResolveStackTop?: () => void;
  skipNonce?: number;
  /** The table was opened in the middle of a match: what already happened is not shown again. */
  skipFirst?: boolean;
  /** The table already shows life changes on the portraits. */
  lifeShown?: boolean;
}

function findAnchorCenter(
  container: HTMLDivElement | null,
  permId?: string,
  seatId?: SeatId
): Point | null {
  if (!container) return null;
  const cRect = container.getBoundingClientRect();
  if (cRect.width === 0 || cRect.height === 0) return null;

  let el: Element | null = null;
  if (permId) {
    const nodes = container.querySelectorAll(`[data-perm-id="${permId}"]`);
    for (const node of Array.from(nodes)) {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        el = node;
        break;
      }
    }
  }
  if (!el && seatId) {
    // Aim at the player's portrait; the whole seat is only a fallback.
    const nodes = [
      ...container.querySelectorAll(`[data-life-orb="${seatId}"]`),
      ...container.querySelectorAll(`[data-seat-id="${seatId}"]`),
    ];
    for (const node of nodes) {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        el = node;
        break;
      }
    }
  }
  if (!el) return null;

  const r = el.getBoundingClientRect();
  return {
    x: r.left - cRect.left + r.width / 2,
    y: r.top - cRect.top + r.height / 2,
  };
}

/** Colour of what caused the event: the card named in it, or the permanent it came from. */
function getEventMana(ev: CombatEvent, container: HTMLDivElement | null): FxMana {
  if (ev.manaColor) return ev.manaColor;
  const source = ev.sourcePermId ? container?.querySelector<HTMLElement>(`[data-perm-id="${ev.sourcePermId}"]`)?.dataset.cardId : undefined;
  return getCardMana(getFxCard(ev.cardId ?? source));
}

function getPopupTone(ev: CombatEvent): ActivePopup['tone'] {
  if (ev.manaColor) return 'mana';
  if (ev.type === 'ELIMINATION') return 'ko';
  if (ev.type === 'SHIELD_ABSORB') return 'shield';
  if (
    ev.type === 'STRIKE_DAMAGE' ||
    ev.type === 'CMD_DAMAGE' ||
    (ev.type === 'LIFE_CHANGE' && (ev.value ?? 0) < 0)
  ) {
    return 'damage';
  }
  if (
    ev.type === 'COUNTER_CHANGED' ||
    (ev.type === 'LIFE_CHANGE' && (ev.value ?? 0) > 0)
  ) {
    return 'buff';
  }
  return 'trigger';
}

const POPUP_TONE: Record<ActivePopup['tone'], string> = {
  damage: 'text-[#ff9a8a]',
  buff: 'text-[#9ff0b8]',
  shield: 'text-[#fbe7b0]',
  trigger: 'text-[#d6efff]',
  ko: 'text-[#ff8a8a]',
  mana: 'text-white',
};

/** "-3 HP" and "+2" are numbers to read from across the table; anything else is a small label. */
const asNumber = (text: string): string | null => /^([+-]\d+)(?: HP)?$/.exec(text.trim())?.[1].replace('-', '\u2212') ?? null;

/**
 * Non-overlapping SVG Attack Beams, Floating Damage/Counter Popups & Side NPC Action Spotlight.
 * Ticker text is pushed up to the dedicated status bar so ZERO battlefield cards are ever covered!
 */
export const CombatStageFx = memo(function CombatStageFx({
  containerRef,
  eventQueue,
  stack = [],
  speed,
  playerCanRespondToStack = false,
  choosingTarget = false,
  aiSpotlight = null,
  onHeavyImpact,
  onHighlightChange,
  onTickerUpdate,
  onResolveStackTop,
  skipNonce = 0,
  skipFirst = false,
  lifeShown = false,
}: CombatStageFxProps) {
  const lastEventRef = useRef(0);
  const skipRef = useRef(skipFirst);
  const fxRef = useRef<HTMLDivElement>(null);
  /** Where each permanent was last seen: a spell still flies to what it has just removed. */
  const placesRef = useRef(new Map<string, Point>());
  const pendingRef = useRef<CombatEvent[]>([]);
  const historyRef = useRef<string[]>([]);
  const timerRef = useRef<number | null>(null);

  const [popups, setPopups] = useState<ActivePopup[]>([]);

  const pumpQueueRef = useRef<() => void>(() => {});

  pumpQueueRef.current = () => {
    if (timerRef.current !== null) return;
    const nextEv = pendingRef.current.shift();
    if (!nextEv) {
      onHighlightChange?.(null);
      onTickerUpdate?.({ current: null, history: historyRef.current });
      return;
    }

    historyRef.current = [nextEv.label, ...historyRef.current].slice(0, 4);
    onTickerUpdate?.({ current: nextEv.label, history: historyRef.current });
    onHighlightChange?.({
      seatId: nextEv.targetSeatId ?? nextEv.seatId,
      permId: nextEv.sourcePermId ?? nextEv.targetPermId,
    });

    if (nextEv.type === 'STRIKE_DAMAGE') playSfx('ATTACK');
    else if (nextEv.type === 'SHIELD_ABSORB') playSfx('MANA');
    else if (nextEv.type === 'TRIGGER_FIRED' || nextEv.type === 'CMD_DAMAGE') {
      playSfx('MUGIC');
    } else if (nextEv.type === 'ABILITY_ACTIVATED') {
      playSfx('SPELL');
    } else if (nextEv.type === 'ELIMINATION') {
      playSfx('DEFEAT');
    }

    if (nextEv.heavy) {
      onHeavyImpact?.();
    }

    const container = containerRef.current;
    const fromPt = findAnchorCenter(container, nextEv.sourcePermId, nextEv.seatId);
    const toPt =
      (nextEv.targetPermId ? findAnchorCenter(container, nextEv.targetPermId) ?? placesRef.current.get(nextEv.targetPermId) : null) ??
      findAnchorCenter(container, undefined, nextEv.targetSeatId);

    // Combat damage is shown by the attacker itself lunging (useBattlefieldMotion).
    const fx = fxRef.current;
    const k = speed === 'TURBO' ? 0.4 : speed === '1.5x' ? 0.65 : speed === '0.75x' ? 1.35 : 1;
    if (fx && !reducedMotion()) {
      const mana = getEventMana(nextEv, container);
      const lunge = nextEv.type === 'STRIKE_DAMAGE' && Boolean(nextEv.sourcePermId);
      const attack = nextEv.type === 'DECLARE_ATTACKERS' || nextEv.type === 'DECLARE_BLOCKERS';
      // A permanent being cast goes to the stack, not at somebody.
      const cast = nextEv.type === 'CAST_SPELL' || nextEv.type === 'SUMMON_COMMANDER';
      const castCard = getFxCard(nextEv.cardId);
      // Burn flies when it resolves and deals its damage; other targeted spells fly when cast.
      const burn = cast && Boolean(castCard) && /damage|dano/i.test(getCardRulesText(castCard!));
      if (!lunge && !attack && (!cast || (nextEv.targetPermId && !burn)) && fromPt && toPt && Math.hypot(toPt.x - fromPt.x, toPt.y - fromPt.y) > 24) {
        bolt(fx, fromPt, toPt, mana, { k, heavy: nextEv.heavy });
      } else if (nextEv.type === 'TAP_LAND' && fromPt) {
        motes(fx, fromPt, 46, mana, { k, amount: 0.5 });
      } else if (nextEv.type === 'ABILITY_ACTIVATED' && fromPt) {
        const rune = document.createElement('span');
        rune.className = 'fx-rune';
        rune.dataset.fx = mana;
        spawn(
          fx,
          rune,
          { x: fromPt.x - 62, y: fromPt.y - 62, w: 124, h: 124 },
          [
            { transform: 'rotate(-60deg) scale(0.4)', opacity: 0 },
            { transform: 'rotate(10deg) scale(1)', opacity: 1, offset: 0.35 },
            { transform: 'rotate(70deg) scale(1.25)', opacity: 0 },
          ],
          { duration: 820 * k, easing: 'ease-out' }
        );
        motes(fx, fromPt, 70, mana, { k, delay: 120 * k, amount: 0.7 });
      }
    }

    const popupAnchor = toPt ?? fromPt;
    // The name of the spell is already on the stack card.
    const repeated = nextEv.type === 'CAST_SPELL' || nextEv.type === 'PHASE_CHANGE' || (lifeShown && !nextEv.targetPermId && asNumber(nextEv.popupText ?? '') !== null);
    if (popupAnchor && !repeated && (nextEv.popupText || nextEv.manaColor)) {
      const pop: ActivePopup = {
        id: nextEv.id,
        at: popupAnchor,
        text: nextEv.popupText ?? '',
        tone: getPopupTone(nextEv),
        manaColor: nextEv.manaColor,
        manaAmount: nextEv.manaAmount,
        delay: nextEv.type === 'STRIKE_DAMAGE' ? 300 * k : 0,
      };
      setPopups((prev) => [...prev.slice(-5), pop]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== pop.id));
      }, 960 + (pop.delay ?? 0));
    }

    // Combat damage happens at once, so its numbers do not queue up.
    const together = nextEv.type === 'STRIKE_DAMAGE' && pendingRef.current[0]?.type === 'STRIKE_DAMAGE';
    const duration = together ? 90 * k : getEventDurationMs(nextEv, speed);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pumpQueueRef.current();
    }, duration);
  };

  useEffect(() => {
    let added = false;
    const fresh = takeNewEvents(eventQueue, lastEventRef);
    if (skipRef.current) {
      skipRef.current = false;
      return;
    }

    const trimmed = fresh.slice(-8);
    for (const ev of trimmed) {
      if (speed === 'TURBO' && ev.type === 'TAP_LAND') continue;
      pendingRef.current.push(ev);
      added = true;
    }

    if (added && timerRef.current === null) {
      pumpQueueRef.current();
    }
    containerRef.current?.querySelectorAll<HTMLElement>('[data-perm-id]').forEach((el) => {
      const at = findAnchorCenter(containerRef.current, el.dataset.permId);
      if (at) placesRef.current.set(el.dataset.permId!, at);
    });
  }, [eventQueue, speed, containerRef]);

  // Skip trigger from parent bar
  useEffect(() => {
    if (skipNonce === 0) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const last = pendingRef.current[pendingRef.current.length - 1];
    pendingRef.current = [];
    if (last) {
      historyRef.current = [last.label, ...historyRef.current].slice(0, 4);
    }
    setPopups([]);
    onHighlightChange?.(null);
    onTickerUpdate?.({ current: null, history: historyRef.current });
  }, [skipNonce, onHighlightChange, onTickerUpdate]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingRef.current = [];
    };
  }, []);

  const spotlightCard = aiSpotlight?.cardId
    ? CARDS_BY_ID.get(aiSpotlight.cardId)
    : null;

  return (
    <>
      {/* Bolts, runes and motes, added and removed by manaFx */}
      <div ref={fxRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[36] overflow-hidden" />

      <div className="pointer-events-none absolute inset-0 z-[37] overflow-hidden">
        {popups.map((p) => {
          const number = asNumber(p.text);
          return (
            <div key={p.id} style={{ left: p.at.x, top: p.at.y, animationDelay: `${p.delay ?? 0}ms` }} className={`fx-pop absolute whitespace-nowrap ${POPUP_TONE[p.tone]} ${number || p.manaColor ? 'fx-pop-number' : 'fx-pop-label'}`}>
              {p.manaColor ? (
                Array.from({ length: Math.min(3, p.manaAmount ?? 1) }, (_, i) => <MtgManaIcon key={i} color={p.manaColor!} size="lg" />)
              ) : (
                number ?? <ManaText text={p.text} />
              )}
            </div>
          );
        })}
      </div>

      {/* MTG ARENA RIGHT-EDGE GLOWING STACK CARD ("A PILHA" — Screenshot 4!) */}
      {stack.length > 0 && !choosingTarget && (() => {
        const topItem = stack[stack.length - 1];
        const topCard = CARDS_BY_ID.get(topItem.cardId);
        const topArt = topCard
          ? getScryfallCardImageUrl(topCard.id, 'art_crop')
          : null;
        return (
          <div className="pointer-events-none absolute right-1.5 sm:right-3 top-[34%] sm:top-1/2 md:top-[38%] short:left-2 short:right-auto short:top-[50%] z-40 flex w-[132px] sm:w-[225px] short:w-[168px] -translate-y-1/2 flex-col gap-1 sm:gap-2">

            <div
              key={topItem.id}
              data-fx={getCardMana(topCard)}
              className={`duel-stack-in pointer-events-auto overflow-hidden rounded-xl sm:rounded-2xl border-2 bg-gradient-to-b from-[#0f1828]/96 to-[#0a111d]/96 ${
                topItem.countered
                  ? 'border-rose-500/80 opacity-85 shadow-[0_0_20px_rgba(244,63,94,0.45)]'
                  : playerCanRespondToStack
                    ? 'border-[#7dd3fc] shadow-[0_0_28px_rgba(125,211,252,0.75),0_0_60px_rgba(56,189,248,0.35)]'
                    : 'border-[#38bdf8] shadow-[0_0_24px_rgba(56,189,248,0.55),0_0_48px_rgba(56,189,248,0.22)]'
              }`}
            >
              {/* Golden top-of-stack ring */}
              {!topItem.countered && (
                <div
                  className={`h-[3px] w-full ${
                    playerCanRespondToStack
                      ? 'bg-gradient-to-r from-[#f0cb7f] via-[#fbe7b0] to-[#f0cb7f]'
                      : 'bg-gradient-to-r from-[#38bdf8] via-[#7dd3fc] to-[#38bdf8]'
                  }`}
                />
              )}

              {/* Header Bar */}
              <div className="flex items-center justify-between gap-1 bg-gradient-to-r from-[#183354] to-[#0e1e36] px-2 sm:px-3 py-1 sm:py-1.5 border-b border-white/10">
                <p className="truncate font-display text-[10px] sm:text-xs font-bold text-white">
                  {topItem.cardName}
                </p>
                {topItem.countered && (
                  <span className="rounded bg-rose-600 px-1.5 py-0.5 font-mono text-[8px] sm:text-[9px] font-black uppercase text-white">
                    Anulada
                  </span>
                )}
              </div>

              {/* Crisp Art Crop */}
              {topArt ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={topArt}
                  alt={topItem.cardName}
                  loading="lazy"
                  decoding="async"
                  className="h-[72px] sm:h-[104px] short:h-14 w-full object-cover"
                />
              ) : topCard ? (
                <div className="mx-auto w-16 sm:w-24 py-1">
                  <RealMtgCard card={topCard} size="small" />
                </div>
              ) : null}

              {/* Type Line */}
              <div className="border-y border-white/10 bg-[#121c2e] px-2 sm:px-3 py-0.5 sm:py-1 font-mono text-[8px] sm:text-[10px] font-bold uppercase tracking-wider text-[#7dd3fc]">
                {topItem.controller === 'PLAYER' ? 'Sua · ' : 'Rival · '}
                {topItem.kind === 'ABILITY'
                  ? topItem.ability?.type === 'TRIGGER'
                    ? 'Gatilho'
                    : 'Habilidade'
                  : topItem.kind === 'COMMANDER'
                  ? 'Comandante'
                  : topCard?.type === 'INSTANT'
                    ? 'Mágica Instantânea'
                    : topCard?.type === 'CREATURE'
                      ? 'Criatura'
                      : topCard?.type === 'ARTIFACT'
                        ? 'Artefato'
                        : 'Feitiço'}
              </div>

              {/* Clean Readable Rules Box */}
              <div className="px-2 sm:px-3 py-1.5 sm:py-2.5 space-y-1.5 sm:space-y-2">
                <p className="font-readable text-[11px] leading-snug text-slate-100 whitespace-pre-line line-clamp-3 sm:line-clamp-6 short:line-clamp-3">
                  {topItem.countered
                    ? 'Anulada na Pilha.'
                    : topCard && topItem.kind !== 'ABILITY'
                      ? <ManaText text={getCardRulesText(topCard)} />
                      : <ManaText text={topItem.description} />}
                </p>

                {playerCanRespondToStack && (
                  <p className="rounded-md border border-[#38bdf8]/45 bg-[#38bdf8]/12 px-2 py-0.5 sm:py-1 text-center font-display text-[9px] sm:text-[10px] font-semibold text-[#bae6fd]">
                    Responda com instantânea ou habilidade
                  </p>
                )}

                {onResolveStackTop && (
                  <button
                    type="button"
                    onClick={onResolveStackTop}
                    className="hidden sm:block w-full min-h-[38px] rounded-lg bg-gradient-to-b from-[#7dd3fc] to-[#38bdf8] py-2 font-display text-[11px] sm:text-xs font-extrabold uppercase text-[#07111e] shadow-[0_4px_12px_rgba(56,189,248,0.45)] hover:brightness-110 active:scale-[0.98] transition-transform"
                  >
                    {playerCanRespondToStack ? 'Deixar Resolver' : 'Resolver'}
                  </button>
                )}
              </div>
            </div>

            {/* Everything waiting below, in the order it will resolve */}
            {stack.length > 1 && (
              <ol
                data-stack-queue
                className="space-y-1 rounded-lg border border-[#38bdf8]/50 bg-[#0a1220]/95 px-2 py-1.5 text-[9px] sm:text-[11px] leading-snug text-slate-200 shadow-[0_0_14px_rgba(56,189,248,0.35)]"
              >
                {stack
                  .slice(0, -1)
                  .reverse()
                  .slice(0, 4)
                  .map((item, i) => (
                    <li key={item.id} className="flex gap-1.5">
                      <span className="font-mono font-bold text-[#7dd3fc]">{i + 2}.</span>
                      <span className={`line-clamp-2 ${item.countered ? 'line-through opacity-60' : ''}`}>
                        <ManaText text={item.kind === 'ABILITY' ? item.description : item.cardName} />
                      </span>
                    </li>
                  ))}
                {stack.length > 5 && <li className="text-slate-400">e mais {stack.length - 5}</li>}
              </ol>
            )}
          </div>
        );
      })()}

      {/* NPC Action Spotlight Card (Right side, shown only when Stack is empty!) */}
      {stack.length === 0 && aiSpotlight && spotlightCard && (
        <div className="pointer-events-none duel-stack-in absolute right-3 top-[38%] z-40 hidden w-[160px] -translate-y-1/2 flex-col gap-1.5 rounded-xl border border-[#d6a954]/65 bg-gradient-to-b from-well/95 to-[#05070b]/95 p-2 shadow-[0_0_24px_rgba(214,169,84,0.35),0_8px_20px_rgba(0,0,0,0.6)] sm:flex short:hidden">
          <span className="truncate font-mono text-[9px] font-bold uppercase text-[#f0cb7f]">
            {aiSpotlight.actorName}
          </span>
          <div className="overflow-hidden rounded-lg border border-black shadow-lg">
            <RealMtgCard card={spotlightCard} size="small" />
          </div>
          <p className="font-display text-[10px] font-semibold leading-snug text-slate-100">
            <ManaText text={aiSpotlight.label} />
          </p>
        </div>
      )}
    </>
  );
});
