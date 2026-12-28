'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { AnimationSpeed } from '@/engine/arenaAutomation';
import type { ArenaDuelState, SeatId } from '@/engine/arenaDuel';
import { extractCardId as cardIdOf } from '@/engine/duelTypes';

/** Layout box relative to the stage; ignores transforms, so running animations never skew it. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Tracked {
  el: HTMLElement;
  box: Box;
}

interface Snapshot {
  matchKey: string;
  perms: Map<string, { seatId: SeatId; cardId: string }>;
  hand: string[];
  stackSize: number;
  attackers: Set<string>;
  tiles: Map<string, Tracked>;
  /** Copies hidden inside a pile -> the pile's tile. */
  piles: Map<string, Tracked>;
  handEls: Map<string, Tracked>;
}

const SPEED_FACTOR: Record<AnimationSpeed, number> = {
  '0.75x': 1.35,
  '1x': 1,
  '1.5x': 0.65,
  TURBO: 0.4,
};
const MOTION_ID = 'duel-motion';
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';


function boxOf(el: HTMLElement, stage: HTMLElement): Box {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== stage) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function collect(stage: HTMLElement, attr: 'permId' | 'handId'): Map<string, Tracked> {
  const out = new Map<string, Tracked>();
  const selector = attr === 'permId' ? '[data-perm-id]' : '[data-hand-id]';
  stage.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    const id = el.dataset[attr];
    // The "choose a copy" dialog repeats tiles outside the table; the table one comes first.
    if (id && !out.has(id) && el.offsetWidth > 0) out.set(id, { el, box: boxOf(el, stage) });
  });
  return out;
}

function collectPiles(tiles: Map<string, Tracked>): Map<string, Tracked> {
  const out = new Map<string, Tracked>();
  for (const [topId, tracked] of tiles) {
    for (const id of tracked.el.dataset.memberIds?.split(' ') ?? []) {
      if (id !== topId) out.set(id, tracked);
    }
  }
  return out;
}

function anchorBox(stage: HTMLElement, selector: string): Box | null {
  const el = stage.querySelector<HTMLElement>(selector);
  return el && el.offsetWidth > 0 ? boxOf(el, stage) : null;
}

const center = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** Transform that makes an element laid out at `to` look as if it were at `from`. */
function offsetTransform(from: Box, to: Box): string {
  const a = center(from);
  const b = center(to);
  return `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${from.w / Math.max(1, to.w)})`;
}

function play(el: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
  for (const a of el.getAnimations()) if (a.id === MOTION_ID) a.cancel();
  return el.animate(frames, { ...options, id: MOTION_ID });
}

/** Adds a temporary element to the effects layer and removes it when its animation ends. */
function spawn(
  layer: HTMLElement,
  el: HTMLElement,
  box: Box,
  frames: Keyframe[],
  options: KeyframeAnimationOptions
) {
  Object.assign(el.style, {
    position: 'absolute',
    left: `${box.x}px`,
    top: `${box.y}px`,
    width: `${box.w}px`,
    height: `${box.h}px`,
    margin: '0',
    pointerEvents: 'none',
  });
  layer.appendChild(el);
  const drop = () => el.remove();
  el.animate(frames, { fill: 'both', ...options }).finished.then(drop, drop);
}

function ghostOf(source: HTMLElement): HTMLElement {
  const ghost = source.cloneNode(true) as HTMLElement;
  for (const el of [ghost, ...ghost.querySelectorAll<HTMLElement>('[data-perm-id],[data-hand-id]')]) {
    delete el.dataset.permId;
    delete el.dataset.handId;
    delete el.dataset.memberIds;
  }
  ghost.querySelectorAll('[class*="pill-in"]').forEach((el) => el.remove());
  // Drop the classes test tools and event code use to find real, clickable cards.
  ghost.classList.remove('cursor-pointer', 'duel-hand-card');
  ghost.setAttribute('aria-hidden', 'true');
  return ghost;
}

function embers(layer: HTMLElement, box: Box, delay: number, k: number) {
  const c = center(box);
  for (let i = 0; i < 9; i++) {
    const el = document.createElement('span');
    el.className = 'duel-ember';
    const angle = (i / 9) * Math.PI * 2;
    const reach = box.w * (0.45 + (i % 3) * 0.16);
    const size = 4 + (i % 3) * 2;
    spawn(
      layer,
      el,
      { x: c.x - size / 2, y: c.y - size / 2, w: size, h: size },
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 0 },
        { opacity: 1, offset: 0.15 },
        {
          transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach * 0.7 - box.h * 0.45}px) scale(0.2)`,
          opacity: 0,
        },
      ],
      { duration: 700 * k, delay, easing: 'ease-out' }
    );
  }
}

/**
 * Moves cards between zones the way a physical table would: played cards fly in and land,
 * drawn cards leave the deck, attackers lunge at what they hit, dead permanents burn away
 * and the remaining cards slide into place. It only reads the state and animates `transform`,
 * so it never delays or changes the game.
 */
export function useBattlefieldMotion({
  stageRef,
  layerRef,
  arena,
  speed,
  layoutKey,
}: {
  stageRef: RefObject<HTMLDivElement | null>;
  layerRef: RefObject<HTMLDivElement | null>;
  arena: ArenaDuelState | null;
  speed: AnimationSpeed;
  /** Changes whenever UI state (not the arena) may move tiles. */
  layoutKey: string;
}) {
  const prevRef = useRef<Snapshot | null>(null);
  const seenEventsRef = useRef<Set<string>>(new Set());

  // After a resize the stored positions are stale: measure again instead of animating from them.
  useEffect(() => {
    const onResize = () => {
      const stage = stageRef.current;
      const prev = prevRef.current;
      if (!stage || !prev) return;
      prev.tiles = collect(stage, 'permId');
      prev.piles = collectPiles(prev.tiles);
      prev.handEls = collect(stage, 'handId');
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [stageRef]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!arena || !stage) {
      prevRef.current = null;
      return;
    }
    const prev = prevRef.current;
    const tiles = collect(stage, 'permId');
    const next: Snapshot = {
      matchKey: `${arena.format}|${arena.seatOrder.map((s) => arena.seats[s].name).join('|')}`,
      perms: new Map(),
      hand: arena.seats.PLAYER.hand,
      stackSize: arena.stack.length,
      attackers: new Set(arena.combat.attackers),
      tiles,
      piles: collectPiles(tiles),
      handEls: collect(stage, 'handId'),
    };
    for (const seatId of arena.seatOrder) {
      for (const p of arena.seats[seatId].battlefield) {
        next.perms.set(p.instanceId, { seatId, cardId: p.cardId });
      }
    }
    prevRef.current = next;

    const strikes = arena.eventQueue.filter(
      (e) => e.type === 'STRIKE_DAMAGE' && !seenEventsRef.current.has(e.id)
    );
    for (const e of arena.eventQueue) seenEventsRef.current.add(e.id);

    const layer = layerRef.current;
    if (
      !prev ||
      !layer ||
      prev.matchKey !== next.matchKey ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const k = SPEED_FACTOR[speed];

    // --- Combat: each attacker lunges once at the first thing it hits -------------------
    let combatMs = 0;
    const ghosts = new Map<string, HTMLElement>();
    const struck = new Set<string>();
    const lunged = new Set<string>();
    for (const ev of strikes) {
      const src = ev.sourcePermId;
      if (!src || lunged.has(src) || lunged.size >= 8) continue;
      if (prev.attackers.size > 0 && !prev.attackers.has(src)) continue;
      const from = prev.tiles.get(src);
      const hit =
        (ev.targetPermId ? prev.tiles.get(ev.targetPermId)?.box : null) ??
        (ev.targetSeatId ? anchorBox(stage, `[data-life-orb="${ev.targetSeatId}"]`) : null);
      if (!from || !hit) continue;
      const delay = lunged.size * 90 * k;
      lunged.add(src);
      const a = center(from.box);
      const b = center(hit);
      const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const reach = Math.max(0, dist - from.box.h * 0.55) / dist;
      const dx = (b.x - a.x) * reach;
      const dy = (b.y - a.y) * reach;
      let el = next.tiles.get(src)?.el;
      if (!el) {
        el = ghostOf(from.el);
        ghosts.set(src, el);
      }
      const duration = 560 * k;
      const frames: Keyframe[] = [
        { transform: 'translate(0, 0) scale(1)', zIndex: 40, easing: 'ease-out' },
        {
          transform: `translate(${-dx * 0.08}px, ${-dy * 0.08}px) scale(1.1)`,
          zIndex: 40,
          offset: 0.3,
          easing: 'cubic-bezier(0.7, 0, 1, 0.6)',
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(1.06)`,
          zIndex: 40,
          offset: 0.55,
          easing: EASE_OUT,
        },
        { transform: 'translate(0, 0) scale(1)', zIndex: 40 },
      ];
      if (ghosts.has(src)) {
        // Held by the death step below, which adds it to the layer.
        el.dataset.lunge = JSON.stringify({ dx, dy });
      } else {
        play(el, frames, { duration, delay });
      }
      const impact = delay + duration * 0.55;
      combatMs = Math.max(combatMs, delay + duration);

      const targetId = ev.targetPermId ?? `seat:${ev.targetSeatId}`;
      if (!struck.has(targetId)) {
        struck.add(targetId);
        const spark = document.createElement('span');
        spark.className = 'duel-impact';
        const size = Math.max(70, from.box.w);
        spawn(
          layer,
          spark,
          { x: b.x - size / 2, y: b.y - size / 2, w: size, h: size },
          [
            { transform: 'scale(0.3)', opacity: 0 },
            { transform: 'scale(1)', opacity: 1, offset: 0.25 },
            { transform: 'scale(1.7)', opacity: 0 },
          ],
          { duration: 380 * k, delay: impact, easing: 'ease-out' }
        );
        const targetEl = ev.targetPermId
          ? next.tiles.get(ev.targetPermId)?.el
          : stage.querySelector<HTMLElement>(`[data-life-orb="${ev.targetSeatId}"]`);
        if (targetEl && !lunged.has(targetId)) {
          const nx = (dx / dist) * 12;
          const ny = (dy / dist) * 12;
          play(
            targetEl,
            [
              { transform: 'translate(0, 0)' },
              { transform: `translate(${nx}px, ${ny}px) rotate(3deg)`, offset: 0.25 },
              { transform: `translate(${-nx * 0.4}px, ${-ny * 0.4}px) rotate(-2deg)`, offset: 0.6 },
              { transform: 'translate(0, 0)' },
            ],
            { duration: 320 * k, delay: impact }
          );
        }
      }
    }

    // --- Permanents that left the battlefield --------------------------------------------
    let deaths = 0;
    for (const id of prev.perms.keys()) {
      if (next.perms.has(id) || deaths >= 14) continue;
      const tracked = prev.tiles.get(id) ?? prev.piles.get(id);
      if (!tracked) continue;
      deaths++;
      const ghost = ghosts.get(id) ?? ghostOf(tracked.el);
      const { seatId, cardId } = prev.perms.get(id)!;
      const seat = arena.seats[seatId];
      const returned = seat.hand.some((h) => cardIdOf(h) === cardId) && !seat.graveyard.some((g) => cardIdOf(g) === cardId);
      const lunge = ghost.dataset.lunge
        ? (JSON.parse(ghost.dataset.lunge) as { dx: number; dy: number })
        : null;
      const hold = combatMs;
      const fade = 520 * k;
      const total = hold + fade;
      const at = (ms: number) => Math.min(1, ms / total);
      const rest = 'translate(0, 0) scale(1)';
      const frames: Keyframe[] = [{ transform: rest, opacity: 1, filter: 'brightness(1)' }];
      if (lunge && hold > 0) {
        frames.push(
          {
            transform: `translate(${lunge.dx}px, ${lunge.dy}px) scale(1.06)`,
            offset: at(hold * 0.55),
            easing: EASE_OUT,
          },
          { transform: rest, offset: at(hold * 0.95) }
        );
      }
      if (hold > 0) frames.push({ transform: rest, opacity: 1, filter: 'brightness(1)', offset: at(hold) });
      frames.push(
        {
          transform: 'translate(0, 0) scale(1.05)',
          opacity: 1,
          filter: returned ? 'brightness(1.5)' : 'brightness(1.9) saturate(0.4)',
          offset: at(hold + fade * 0.25),
        },
        {
          transform: returned ? 'translate(0, -60px) scale(0.6)' : 'translate(0, 14px) scale(0.86)',
          opacity: 0,
          filter: returned ? 'brightness(2)' : 'brightness(0.4) saturate(0) blur(5px)',
        }
      );
      spawn(layer, ghost, tracked.box, frames, { duration: total });
      if (!returned) embers(layer, tracked.box, hold + fade * 0.2, k);
    }

    // --- Cards that left the player's hand -----------------------------------------------
    const nextHand = new Set(next.hand);
    const leftHand = prev.hand.filter((h) => !nextHand.has(h));
    const usedHand = new Set<string>();
    const takeFromHand = (cardId: string): Box | null => {
      const id = leftHand.find((h) => !usedHand.has(h) && cardIdOf(h) === cardId);
      if (!id) return null;
      usedHand.add(id);
      return prev.handEls.get(id)?.box ?? null;
    };
    const stackBox: Box = {
      x: stage.clientWidth - 200,
      y: stage.clientHeight * 0.32,
      w: 130,
      h: 182,
    };

    // --- New permanents land -------------------------------------------------------------
    let landing = 0;
    for (const [id, info] of next.perms) {
      if (prev.perms.has(id)) continue;
      const own = info.seatId === 'PLAYER' ? takeFromHand(info.cardId) : null;
      const pile = next.piles.get(id);
      const tile = next.tiles.get(id) ?? pile;
      if (!tile || landing >= 16) continue;
      const from =
        own ??
        (prev.stackSize > next.stackSize
          ? stackBox
          : anchorBox(stage, `[data-opp-hand="${info.seatId}"]`));
      const isToken = id.includes('token') || info.cardId.startsWith('token');
      const delay = combatMs + landing * 70 * k;
      const duration = (isToken ? 380 : 520) * k;
      landing++;
      const frames: Keyframe[] =
        isToken || !from
          ? [
              { transform: 'scale(0.2)', opacity: 0, filter: 'brightness(2.4)' },
              { transform: 'scale(1.14)', opacity: 1, filter: 'brightness(1.5)', offset: 0.6 },
              { transform: 'scale(1)', opacity: 1, filter: 'brightness(1)' },
            ]
          : [
              { transform: offsetTransform(from, tile.box), opacity: own ? 1 : 0, zIndex: 40, easing: EASE_OUT },
              { transform: 'translate(0, -16px) scale(1.2)', opacity: 1, zIndex: 40, offset: 0.7, easing: 'ease-in' },
              { transform: 'translate(0, 0) scale(1)', opacity: 1, zIndex: 40 },
            ];
      // A copy joining a pile flies in on its own; the pile itself stays put.
      if (pile) spawn(layer, ghostOf(tile.el), tile.box, frames, { duration, delay });
      else play(tile.el, frames, { duration, delay, fill: 'backwards' });
      const ring = document.createElement('span');
      ring.className = 'duel-land-ring';
      spawn(
        layer,
        ring,
        tile.box,
        [
          { transform: 'scale(0.9)', opacity: 0 },
          { opacity: 0.95, offset: 0.2 },
          { transform: 'scale(1.5)', opacity: 0 },
        ],
        { duration: 460 * k, delay: delay + duration * 0.9, easing: 'ease-out' }
      );
    }

    // Spells fly to the stack; anything else that left the hand fades upwards.
    const toStack = next.stackSize > prev.stackSize;
    for (const id of leftHand) {
      const tracked = prev.handEls.get(id);
      if (usedHand.has(id) || !tracked) continue;
      spawn(
        layer,
        ghostOf(tracked.el),
        tracked.box,
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          {
            transform: toStack ? offsetTransform(stackBox, tracked.box) : 'translate(0, -70px) scale(0.9)',
            opacity: toStack ? 0.5 : 0,
          },
        ],
        { duration: (toStack ? 340 : 420) * k, easing: EASE_OUT }
      );
    }

    // --- Draws come out of the deck; the rest of the hand and field slide into place ------
    const deck = anchorBox(stage, '[data-deck-pile="PLAYER"]');
    const prevHand = new Set(prev.hand);
    let drawn = 0;
    for (const [id, tracked] of next.handEls) {
      const old = prev.handEls.get(id);
      if (!prevHand.has(id) && deck) {
        play(
          tracked.el,
          [
            { transform: `${offsetTransform(deck, tracked.box)} rotateY(90deg)`, opacity: 0, easing: EASE_OUT },
            { transform: 'translate(0, -46px) scale(1.12) rotateY(0deg)', opacity: 1, offset: 0.6 },
            { transform: 'translate(0, 0) scale(1) rotateY(0deg)', opacity: 1 },
          ],
          { duration: 560 * k, delay: drawn * 90 * k, fill: 'backwards' }
        );
        drawn++;
      } else if (old) slide(tracked, old, 0);
    }
    for (const [id, tracked] of next.tiles) {
      const old = prev.tiles.get(id) ?? prev.piles.get(id);
      if (old && prev.perms.has(id) && !lunged.has(id) && !struck.has(id)) slide(tracked, old, combatMs);
    }

    function slide(now: Tracked, old: Tracked, delay: number) {
      const dx = Math.abs(now.box.x - old.box.x);
      const dy = Math.abs(now.box.y - old.box.y);
      if (dx + dy < 3 && Math.abs(now.box.w - old.box.w) < 3) return;
      play(
        now.el,
        [{ transform: offsetTransform(old.box, now.box) }, { transform: 'translate(0, 0) scale(1)' }],
        { duration: 340 * k, delay, easing: EASE_OUT, fill: 'backwards' }
      );
    }
  }, [arena, layoutKey, speed, stageRef, layerRef]);
}
