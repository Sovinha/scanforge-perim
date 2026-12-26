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
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { RealMtgCard } from '@/components/duel/RealMtgCard';

interface Point {
  x: number;
  y: number;
}

interface ActiveBeam {
  id: string;
  from: Point;
  to: Point;
  color: string;
  dashed?: boolean;
}

interface ActivePopup {
  id: string;
  at: Point;
  text: string;
  tone: 'damage' | 'buff' | 'shield' | 'trigger' | 'ko' | 'mana';
  manaColor?: ManaColor;
  manaAmount?: number;
}

export interface CombatStageFxProps {
  containerRef: RefObject<HTMLDivElement | null>;
  eventQueue: CombatEvent[];
  stack?: StackItem[];
  speed: AnimationSpeed;
  previewAttackers?: string[];
  previewDefenderSeatId?: SeatId | null;
  liveCombatAttackers?: string[];
  liveCombatAttackerSeatId?: SeatId | null;
  liveCombatDefenderSeatId?: SeatId | null;
  blockerPairs?: Array<{ attackerId: string; blockerId: string }>;
  playerCanRespondToStack?: boolean;
  centerPrompt?: string | null;
  aiSpotlight?: { cardId?: string; label: string; actorName: string } | null;
  onHeavyImpact?: () => void;
  onHighlightChange?: (hl: { seatId?: SeatId; permId?: string } | null) => void;
  onTickerUpdate?: (info: { current: string | null; history: string[] }) => void;
  onResolveStackTop?: () => void;
  skipNonce?: number;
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
    const nodes = container.querySelectorAll(`[data-seat-id="${seatId}"]`);
    for (const node of Array.from(nodes)) {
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

function getEventColor(ev: CombatEvent): string {
  switch (ev.type) {
    case 'STRIKE_DAMAGE':
    case 'DECLARE_ATTACKERS':
      return ev.phaseStep === 'FIRST_STRIKE' ? '#f59e0b' : '#fb7185';
    case 'SHIELD_ABSORB':
    case 'SUMMON_COMMANDER':
    case 'CMD_DAMAGE':
      return '#d6a954';
    case 'ELIMINATION':
      return '#e11d48';
    case 'TRIGGER_FIRED':
    case 'CAST_SPELL':
    case 'TAP_LAND':
    default:
      return '#5ec2e6';
  }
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

const POPUP_STYLES: Record<ActivePopup['tone'], string> = {
  damage: 'border-rose-400/90 bg-rose-950/95 text-rose-100',
  buff: 'border-emerald-400/90 bg-emerald-950/95 text-emerald-100',
  shield: 'border-[#d6a954] bg-[#2a1f0b]/95 text-[#f8df9c]',
  trigger: 'border-[#5ec2e6]/90 bg-[#0c1c29]/95 text-[#bae6fd]',
  ko: 'border-rose-300 bg-rose-700 text-white scale-110',
  mana: 'border-white/25 bg-[#0a0d13]/95 text-white',
};

/**
 * Non-overlapping SVG Attack Beams, Floating Damage/Counter Popups & Side NPC Action Spotlight.
 * Ticker text is pushed up to the dedicated status bar so ZERO battlefield cards are ever covered!
 */
export const CombatStageFx = memo(function CombatStageFx({
  containerRef,
  eventQueue,
  stack = [],
  speed,
  previewAttackers = [],
  previewDefenderSeatId = null,
  liveCombatAttackers = [],
  liveCombatAttackerSeatId = null,
  liveCombatDefenderSeatId = null,
  blockerPairs = [],
  playerCanRespondToStack = false,
  centerPrompt = null,
  aiSpotlight = null,
  onHeavyImpact,
  onHighlightChange,
  onTickerUpdate,
  onResolveStackTop,
  skipNonce = 0,
}: CombatStageFxProps) {
  const seenIdsRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef<CombatEvent[]>([]);
  const historyRef = useRef<string[]>([]);
  const timerRef = useRef<number | null>(null);

  const [beams, setBeams] = useState<ActiveBeam[]>([]);
  const [popups, setPopups] = useState<ActivePopup[]>([]);
  const [previewBeams, setPreviewBeams] = useState<ActiveBeam[]>([]);
  const [liveCombatBeams, setLiveCombatBeams] = useState<ActiveBeam[]>([]);
  const [blockerBeams, setBlockerBeams] = useState<ActiveBeam[]>([]);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: 1200,
    h: 700,
  });

  useEffect(() => {
    const updateSize = () => {
      const el = containerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setStageSize({ w: r.width, h: r.height });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [containerRef]);

  // Live aiming arcs when player selects attackers
  useEffect(() => {
    if (previewAttackers.length === 0 || !previewDefenderSeatId) {
      setPreviewBeams([]);
      return;
    }
    const container = containerRef.current;
    const to = findAnchorCenter(container, undefined, previewDefenderSeatId);
    if (!to) {
      setPreviewBeams([]);
      return;
    }
    const next: ActiveBeam[] = [];
    for (const aid of previewAttackers) {
      const from = findAnchorCenter(container, aid, 'PLAYER');
      if (from) {
        next.push({
          id: `prev_${aid}`,
          from,
          to,
          color: '#d6a954',
          dashed: true,
        });
      }
    }
    setPreviewBeams(next);
  }, [containerRef, previewAttackers, previewDefenderSeatId]);

  // Live red attack arcs when AI (or Player) has declared attackers awaiting damage resolution!
  useEffect(() => {
    if (
      liveCombatAttackers.length === 0 ||
      !liveCombatDefenderSeatId ||
      !liveCombatAttackerSeatId
    ) {
      setLiveCombatBeams([]);
      return;
    }
    const container = containerRef.current;
    const to = findAnchorCenter(container, undefined, liveCombatDefenderSeatId);
    if (!to) {
      setLiveCombatBeams([]);
      return;
    }
    const next: ActiveBeam[] = [];
    for (const aid of liveCombatAttackers) {
      const from = findAnchorCenter(container, aid, liveCombatAttackerSeatId);
      if (from) {
        next.push({
          id: `live_${aid}`,
          from,
          to,
          color: '#fb7185',
          dashed: true,
        });
      }
    }
    setLiveCombatBeams(next);
  }, [
    containerRef,
    liveCombatAttackers,
    liveCombatAttackerSeatId,
    liveCombatDefenderSeatId,
  ]);

  // Emerald shield arcs linking each assigned Blocker -> Attacker (MTG Arena style!)
  useEffect(() => {
    if (blockerPairs.length === 0) {
      setBlockerBeams([]);
      return;
    }
    const container = containerRef.current;
    const next: ActiveBeam[] = [];
    for (const pair of blockerPairs) {
      const from = findAnchorCenter(
        container,
        pair.blockerId,
        liveCombatDefenderSeatId ?? 'PLAYER'
      );
      const to = findAnchorCenter(
        container,
        pair.attackerId,
        liveCombatAttackerSeatId ?? undefined
      );
      if (from && to) {
        next.push({
          id: `blk_${pair.blockerId}_${pair.attackerId}`,
          from,
          to,
          color: '#34d399',
        });
      }
    }
    setBlockerBeams(next);
  }, [
    containerRef,
    blockerPairs,
    liveCombatAttackerSeatId,
    liveCombatDefenderSeatId,
  ]);

  const pumpQueueRef = useRef<() => void>(() => {});

  pumpQueueRef.current = () => {
    if (timerRef.current !== null) return;
    const nextEv = pendingRef.current.shift();
    if (!nextEv) {
      setBeams([]);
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
    } else if (nextEv.type === 'ELIMINATION') {
      playSfx('DEFEAT');
    }

    if (nextEv.heavy) {
      onHeavyImpact?.();
    }

    const container = containerRef.current;
    const fromPt = findAnchorCenter(container, nextEv.sourcePermId, nextEv.seatId);
    const toPt = findAnchorCenter(
      container,
      nextEv.targetPermId,
      nextEv.targetSeatId
    );

    if (fromPt && toPt && Math.hypot(toPt.x - fromPt.x, toPt.y - fromPt.y) > 24) {
      setBeams([
        {
          id: nextEv.id,
          from: fromPt,
          to: toPt,
          color: getEventColor(nextEv),
        },
      ]);
    } else {
      setBeams([]);
    }

    const popupAnchor = toPt ?? fromPt;
    if (popupAnchor && (nextEv.popupText || nextEv.manaColor)) {
      const pop: ActivePopup = {
        id: nextEv.id,
        at: popupAnchor,
        text: nextEv.popupText ?? '',
        tone: getPopupTone(nextEv),
        manaColor: nextEv.manaColor,
        manaAmount: nextEv.manaAmount,
      };
      setPopups((prev) => [...prev.slice(-5), pop]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== pop.id));
      }, 960);
    }

    const duration = getEventDurationMs(nextEv, speed);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pumpQueueRef.current();
    }, duration);
  };

  useEffect(() => {
    let added = false;
    const fresh = eventQueue.filter((e) => !seenIdsRef.current.has(e.id));
    for (const e of fresh) seenIdsRef.current.add(e.id);

    const trimmed = fresh.slice(-8);
    for (const ev of trimmed) {
      if (speed === 'TURBO' && ev.type === 'TAP_LAND') continue;
      pendingRef.current.push(ev);
      added = true;
    }

    if (added && timerRef.current === null) {
      pumpQueueRef.current();
    }
  }, [eventQueue, speed]);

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
    setBeams([]);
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

  const allBeams = [
    ...previewBeams,
    ...liveCombatBeams,
    ...blockerBeams,
    ...beams,
  ];
  const spotlightCard = aiSpotlight?.cardId
    ? CARDS_BY_ID.get(aiSpotlight.cardId)
    : null;

  return (
    <>
      {/* Full-Tabletop SVG Energy Beams & Attack Arcs */}
      <svg
        viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
        className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <marker
            id="fx-arrow-gold"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#d6a954" />
          </marker>
          <marker
            id="fx-arrow-red"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#fb7185" />
          </marker>
          <marker
            id="fx-arrow-ice"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#5ec2e6" />
          </marker>
          <marker
            id="fx-arrow-emerald"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399" />
          </marker>
        </defs>

        {allBeams.map((b) => {
          const mx = (b.from.x + b.to.x) / 2;
          const my = (b.from.y + b.to.y) / 2 - 42;
          const marker =
            b.color === '#34d399'
              ? 'url(#fx-arrow-emerald)'
              : b.color === '#5ec2e6'
                ? 'url(#fx-arrow-ice)'
                : b.color === '#d6a954'
                  ? 'url(#fx-arrow-gold)'
                  : 'url(#fx-arrow-red)';
          return (
            <g key={b.id}>
              <path
                d={`M ${b.from.x} ${b.from.y} Q ${mx} ${my} ${b.to.x} ${b.to.y}`}
                fill="none"
                stroke={b.color}
                strokeWidth={b.dashed ? 3 : 4.5}
                strokeOpacity={b.dashed ? 0.55 : 0.28}
                strokeLinecap="round"
              />
              <path
                d={`M ${b.from.x} ${b.from.y} Q ${mx} ${my} ${b.to.x} ${b.to.y}`}
                fill="none"
                stroke={b.color}
                strokeWidth={b.dashed ? 2.2 : 2.8}
                strokeDasharray={b.dashed ? '6 5' : undefined}
                strokeLinecap="round"
                markerEnd={marker}
                className={b.dashed ? '' : 'fx-beam-line'}
              />
            </g>
          );
        })}
      </svg>

      {/* Floating Popups over Exact Cards & Seats (with authentic MTG Mana Symbols!) */}
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {popups.map((p) => (
          <div
            key={p.id}
            style={{ left: p.at.x, top: p.at.y }}
            className={`fx-float-up absolute inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-xs font-extrabold shadow-xl whitespace-nowrap ${POPUP_STYLES[p.tone]}`}
          >
            {p.manaColor ? (
              <>
                <span className="text-emerald-300">+</span>
                {Array.from({ length: Math.min(3, p.manaAmount ?? 1) }).map(
                  (_, i) => (
                    <MtgManaIcon
                      key={i}
                      color={p.manaColor!}
                      size="sm"
                    />
                  )
                )}
              </>
            ) : (
              p.text
            )}
          </div>
        ))}
      </div>

      {/* MTG ARENA CENTERED BATTLEFIELD PROMPT (e.g. "Escolha bloqueadores." — Screenshot 3!) */}
      {centerPrompt && (
        <div className="pointer-events-none absolute left-1/2 top-[43%] z-30 -translate-x-1/2 -translate-y-1/2">
          <div className="rounded-md bg-black/72 px-6 py-1.5 text-center shadow-2xl backdrop-blur-sm border border-white/10">
            <p className="font-display text-sm sm:text-base font-bold tracking-wide text-white drop-shadow">
              {centerPrompt}
            </p>
          </div>
        </div>
      )}

      {/* MTG ARENA RIGHT-EDGE GLOWING STACK CARD ("A PILHA" — Screenshot 4!) */}
      {stack.length > 0 && (() => {
        const topItem = stack[stack.length - 1];
        const topCard = CARDS_BY_ID.get(topItem.cardId);
        const topArt = topCard
          ? getScryfallCardImageUrl(topCard.id, 'art_crop')
          : null;
        return (
          <div className="absolute right-2 sm:right-3 top-1/2 z-40 flex w-[176px] sm:w-[225px] -translate-y-1/2 flex-col gap-2">
            {/* Stacked-behind indicator if >1 spell on stack */}
            {stack.length > 1 && (
              <div className="flex items-center justify-between rounded-lg border border-[#38bdf8]/45 bg-[#0a1220]/92 px-2.5 py-1 text-[10px]">
                <span className="font-mono font-bold text-[#7dd3fc]">
                  A Pilha · {stack.length} mágicas
                </span>
                <span className="truncate max-w-[95px] text-slate-400">
                  +{stack.length - 1} abaixo
                </span>
              </div>
            )}

            <div
              className={`overflow-hidden rounded-2xl border-2 bg-[#0d1421]/96 shadow-[0_0_32px_rgba(56,189,248,0.55)] backdrop-blur-md ${
                topItem.countered
                  ? 'border-rose-500/80 opacity-80'
                  : playerCanRespondToStack
                    ? 'border-[#7dd3fc] animate-[stack-pulse_1.6s_ease-in-out_infinite]'
                    : 'border-[#38bdf8]'
              }`}
            >
              {/* Header Bar */}
              <div className="flex items-center justify-between gap-1 bg-gradient-to-r from-[#183354] to-[#0e1e36] px-3 py-1.5 border-b border-white/10">
                <p className="truncate font-display text-xs font-bold text-white">
                  {topItem.cardName}
                </p>
                {topItem.countered && (
                  <span className="rounded bg-rose-600 px-1.5 py-0.5 font-mono text-[9px] font-black uppercase text-white">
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
                  className="h-[104px] w-full object-cover"
                />
              ) : topCard ? (
                <div className="mx-auto w-24 py-1">
                  <RealMtgCard card={topCard} size="small" />
                </div>
              ) : null}

              {/* Type Line */}
              <div className="border-y border-white/10 bg-[#121c2e] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#7dd3fc]">
                {topItem.kind === 'COMMANDER'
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
              <div className="px-3 py-2.5 space-y-2">
                <p className="font-readable text-[11px] leading-snug text-slate-100">
                  {topItem.countered
                    ? 'Esta mágica foi anulada na Pilha e irá para o cemitério.'
                    : topCard
                      ? getCardRulesText(topCard)
                      : topItem.description}
                </p>

                {playerCanRespondToStack && (
                  <p className="rounded-md border border-[#38bdf8]/45 bg-[#38bdf8]/12 px-2 py-1 text-center font-display text-[10px] font-semibold text-[#bae6fd]">
                    Responda com Instantânea ou resolva
                  </p>
                )}

                {onResolveStackTop && (
                  <button
                    type="button"
                    onClick={onResolveStackTop}
                    className="w-full min-h-[38px] rounded-lg bg-[#38bdf8] py-2 font-display text-xs font-extrabold uppercase text-[#07111e] shadow hover:brightness-110 active:scale-[0.99]"
                  >
                    {playerCanRespondToStack ? 'Deixar Resolver' : 'Resolver'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* NPC Action Spotlight Card (Right side, shown only when Stack is empty!) */}
      {stack.length === 0 && aiSpotlight && spotlightCard && (
        <div className="pointer-events-none absolute right-3 top-1/2 z-40 hidden w-[160px] -translate-y-1/2 flex-col gap-1.5 rounded-xl border border-[#d6a954]/65 bg-[#0a0d13]/92 p-2 shadow-2xl backdrop-blur-md sm:flex">
          <span className="truncate font-mono text-[9px] font-bold uppercase text-[#f0cb7f]">
            {aiSpotlight.actorName}
          </span>
          <div className="overflow-hidden rounded-lg border border-black shadow-lg">
            <RealMtgCard card={spotlightCard} size="small" />
          </div>
          <p className="font-display text-[10px] font-semibold leading-snug text-slate-100">
            {aiSpotlight.label}
          </p>
        </div>
      )}
    </>
  );
});
