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

interface ActiveBurst {
  id: string;
  at: Point;
  text: string;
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
    case 'ABILITY_ACTIVATED':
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
  damage:
    'border-rose-300/90 bg-gradient-to-b from-rose-600/95 to-rose-900/95 text-rose-50 shadow-[0_0_18px_rgba(244,63,94,0.65),0_4px_10px_rgba(0,0,0,0.55)] ring-1 ring-rose-200/40',
  buff:
    'border-emerald-300/90 bg-gradient-to-b from-emerald-500/95 to-emerald-900/95 text-emerald-50 shadow-[0_0_18px_rgba(16,185,129,0.6),0_4px_10px_rgba(0,0,0,0.55)] ring-1 ring-emerald-200/40',
  shield:
    'border-[#f0cb7f] bg-gradient-to-b from-[#3a2a0d]/95 to-[#1a1206]/95 text-[#fbe7b0] shadow-[0_0_18px_rgba(214,169,84,0.65),0_4px_10px_rgba(0,0,0,0.55)] ring-1 ring-[#f0cb7f]/40',
  trigger:
    'border-[#7dd3fc]/90 bg-gradient-to-b from-[#0f2a3f]/95 to-[#07131f]/95 text-[#cdeeff] shadow-[0_0_18px_rgba(94,194,230,0.55),0_4px_10px_rgba(0,0,0,0.55)] ring-1 ring-[#7dd3fc]/40',
  ko: 'border-rose-200 bg-gradient-to-b from-rose-500 to-rose-800 text-white scale-110 shadow-[0_0_26px_rgba(244,63,94,0.85),0_6px_14px_rgba(0,0,0,0.6)] ring-2 ring-rose-100/60',
  mana: 'border-white/30 bg-gradient-to-b from-[#141a24]/95 to-[#070a10]/95 text-white shadow-[0_0_16px_rgba(255,255,255,0.25),0_4px_10px_rgba(0,0,0,0.55)] ring-1 ring-white/20',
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
  const [bursts, setBursts] = useState<ActiveBurst[]>([]);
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

    // Golden rune-burst ring on the source permanent whenever an ability is activated
    if (nextEv.type === 'ABILITY_ACTIVATED' && fromPt) {
      const burst: ActiveBurst = {
        id: `burst_${nextEv.id}`,
        at: fromPt,
        text: nextEv.popupText ?? '⚡',
      };
      setBursts((prev) => [...prev.slice(-4), burst]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== burst.id));
      }, 860);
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
    setBursts([]);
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
          <filter id="fx-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <marker
            id="fx-arrow-gold"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#d6a954" />
          </marker>
          <marker
            id="fx-arrow-red"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#fb7185" />
          </marker>
          <marker
            id="fx-arrow-ice"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#5ec2e6" />
          </marker>
          <marker
            id="fx-arrow-emerald"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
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
                strokeWidth={b.dashed ? 4 : 6}
                strokeOpacity={b.dashed ? 0.35 : 0.22}
                strokeLinecap="round"
                filter="url(#fx-glow)"
              />
              <path
                d={`M ${b.from.x} ${b.from.y} Q ${mx} ${my} ${b.to.x} ${b.to.y}`}
                fill="none"
                stroke={b.color}
                strokeWidth={b.dashed ? 2.4 : 3}
                strokeDasharray={b.dashed ? '7 6' : undefined}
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
        {bursts.map((b) => (
          <div
            key={b.id}
            style={{ left: b.at.x, top: b.at.y }}
            className="pointer-events-none absolute z-20"
          >
            <span className="fx-ability-burst absolute left-0 top-0 h-24 w-24 rounded-full border-2 border-[#f0cb7f]/85 shadow-[0_0_24px_rgba(214,169,84,0.75),inset_0_0_18px_rgba(240,203,127,0.4)]" />
            <span className="fx-ability-rune absolute left-0 top-0 whitespace-nowrap rounded-full border border-[#f0cb7f]/80 bg-[#1a1206]/92 px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wide text-[#fbe7b0] shadow-lg">
              ⚡ {b.text}
            </span>
          </div>
        ))}
        {popups.map((p) => (
          <div
            key={p.id}
            style={{ left: p.at.x, top: p.at.y }}
            className={`fx-float-up absolute inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] sm:text-xs font-black tracking-tight shadow-xl whitespace-nowrap backdrop-blur-sm ${POPUP_STYLES[p.tone]}`}
          >
            {p.manaColor ? (
              <>
                <span className="text-emerald-300 drop-shadow">+</span>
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
              <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">
                {p.text}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* MTG ARENA CENTERED BATTLEFIELD PROMPT (e.g. "Escolha bloqueadores." — Screenshot 3!) */}
      {centerPrompt && (
        <div className="pointer-events-none absolute left-1/2 top-[43%] z-30 -translate-x-1/2 -translate-y-1/2">
          <div className="fx-banner-in rounded-lg border border-[#d6a954]/50 bg-gradient-to-b from-black/85 to-black/70 px-5 sm:px-7 py-1.5 sm:py-2 text-center shadow-[0_0_28px_rgba(214,169,84,0.35),0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md">
            <p className="font-display text-sm sm:text-base font-bold tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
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
          <div className="pointer-events-none absolute right-1.5 sm:right-3 top-1/2 z-40 flex w-[148px] sm:w-[225px] -translate-y-1/2 flex-col gap-1.5 sm:gap-2">

            <div
              className={`pointer-events-auto overflow-hidden rounded-xl sm:rounded-2xl border-2 bg-gradient-to-b from-[#0f1828]/96 to-[#0a111d]/96 backdrop-blur-md transition-shadow ${
                topItem.countered
                  ? 'border-rose-500/80 opacity-85 shadow-[0_0_20px_rgba(244,63,94,0.45)]'
                  : playerCanRespondToStack
                    ? 'border-[#7dd3fc] shadow-[0_0_28px_rgba(125,211,252,0.75),0_0_60px_rgba(56,189,248,0.35)] animate-[stack-pulse_1.6s_ease-in-out_infinite]'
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
                  className="h-[72px] sm:h-[104px] w-full object-cover"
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
                <p className="font-readable text-[9px] sm:text-[11px] leading-snug text-slate-100 line-clamp-3 sm:line-clamp-none">
                  {topItem.countered
                    ? 'Anulada na Pilha.'
                    : topCard && topItem.kind !== 'ABILITY'
                      ? getCardRulesText(topCard)
                      : topItem.description}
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
                    className="w-full min-h-[38px] rounded-lg bg-gradient-to-b from-[#7dd3fc] to-[#38bdf8] py-2 font-display text-[11px] sm:text-xs font-extrabold uppercase text-[#07111e] shadow-[0_4px_12px_rgba(56,189,248,0.45)] hover:brightness-110 active:scale-[0.98] transition-transform"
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
                        {item.kind === 'ABILITY' ? item.description : item.cardName}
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
        <div className="pointer-events-none absolute right-3 top-1/2 z-40 hidden w-[160px] -translate-y-1/2 flex-col gap-1.5 rounded-xl border border-[#d6a954]/65 bg-gradient-to-b from-[#0a0d13]/95 to-[#05070b]/95 p-2 shadow-[0_0_24px_rgba(214,169,84,0.35),0_8px_20px_rgba(0,0,0,0.6)] backdrop-blur-md sm:flex">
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
