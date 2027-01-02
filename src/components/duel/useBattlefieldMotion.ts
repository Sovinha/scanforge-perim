'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { AnimationSpeed } from '@/engine/arenaAutomation';
import type { ArenaDuelState, SeatId } from '@/engine/arenaDuel';
import { extractCardId as cardIdOf } from '@/engine/duelTypes';
import { bolt, clashSlash, getCardMana, getFxCard, impact as flash, land, manaOrb, motes, reducedMotion, spawn, takeNewEvents, type Box } from './manaFx';
import { triggerHaptic } from '@/engine/haptics';

interface Tracked {
  el: HTMLElement;
  box: Box;
}

interface Snapshot {
  matchKey: string;
  perms: Map<string, { seatId: SeatId; cardId: string; tapped: boolean }>;
  hand: string[];
  stackSize: number;
  counteredStackIds: Set<string>;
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


/** Ignores transforms, so running animations never skew it. */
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
  onHeavyImpact,
}: {
  stageRef: RefObject<HTMLDivElement | null>;
  layerRef: RefObject<HTMLDivElement | null>;
  arena: ArenaDuelState | null;
  speed: AnimationSpeed;
  /** Changes whenever UI state (not the arena) may move tiles. */
  layoutKey: string;
  /** Optional board micro-shake trigger for big creature slams & heavy trample hits. */
  onHeavyImpact?: () => void;
}) {
  const prevRef = useRef<Snapshot | null>(null);
  const lastEventRef = useRef(0);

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
      counteredStackIds: new Set(arena.stack.filter((s) => s.countered).map((s) => s.id)),
      attackers: new Set(arena.combat.attackers),
      tiles,
      piles: collectPiles(tiles),
      handEls: collect(stage, 'handId'),
    };
    for (const seatId of arena.seatOrder) {
      for (const p of arena.seats[seatId].battlefield) {
        next.perms.set(p.instanceId, { seatId, cardId: p.cardId, tapped: p.tapped });
      }
    }
    prevRef.current = next;

    const strikes = takeNewEvents(arena.eventQueue, lastEventRef).filter((e) => e.type === 'STRIKE_DAMAGE');

    const layer = layerRef.current;
    if (
      !prev ||
      !layer ||
      prev.matchKey !== next.matchKey ||
      reducedMotion()
    ) {
      return;
    }
    const k = SPEED_FACTOR[speed];

    // --- Combat: each attacker lunges once at the first thing it hits -------------------
    let combatMs = 0;
    const ghosts = new Map<string, HTMLElement>();
    const struck = new Set<string>();
    const lunged = new Set<string>();
    const blockedHitByAttacker = new Map<string, { at: { x: number; y: number }; impact: number }>();
    for (const ev of strikes) {
      const src = ev.sourcePermId;
      if (!src || lunged.size >= 8) continue;
      if (prev.attackers.size > 0 && !prev.attackers.has(src)) continue;
      // Trample spillover: same attacker already struck a blocker, now hits the defender's life orb!
      if (lunged.has(src)) {
        const blockerHit = blockedHitByAttacker.get(src);
        const orbBox = !ev.targetPermId && ev.targetSeatId ? anchorBox(stage, `[data-life-orb="${ev.targetSeatId}"]`) : null;
        if (blockerHit && orbBox) {
          bolt(layer, blockerHit.at, center(orbBox), 'R', { k, heavy: true });
          triggerHaptic('heavy');
          onHeavyImpact?.();
        }
        continue;
      }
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

      if (ev.targetPermId) {
        blockedHitByAttacker.set(src, { at: b, impact });
      }

      const targetId = ev.targetPermId ?? `seat:${ev.targetSeatId}`;
      if (!struck.has(targetId)) {
        struck.add(targetId);
        flash(layer, b, Math.max(80, from.box.w), getCardMana(getFxCard(prev.perms.get(src)?.cardId)), { delay: impact, k, heavy: ev.heavy });
        if (ev.targetPermId) {
          clashSlash(layer, b, from.box.w, { delay: impact, k });
        }
        if (ev.heavy) {
          triggerHaptic('heavy');
          onHeavyImpact?.();
        }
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

    // --- Permanents that left the battlefield (differentiated: bounce, exile, combat burn, sacrifice vortex) ---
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
      const exiled = !returned && seat.exile.some((g) => cardIdOf(g) === cardId) && !seat.graveyard.some((g) => cardIdOf(g) === cardId);
      const combatKill = !returned && !exiled && (struck.has(id) || lunged.has(id));
      const sacrificeVortex = !returned && !exiled && !combatKill;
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
          transform: 'translate(0, 0) scale(1.06)',
          opacity: 1,
          filter: returned
            ? 'brightness(1.5)'
            : exiled
              ? 'brightness(2.4) saturate(0.2)'
              : combatKill
                ? 'brightness(2.1) sepia(0.8) hue-rotate(-25deg)'
                : 'brightness(1.4) hue-rotate(240deg) saturate(1.6)',
          offset: at(hold + fade * 0.25),
        },
        {
          // Hand = lifts; Exile = vertical white light beam; Combat = ember shatter; Sacrifice/destroy = dark vortex implosion
          transform: returned
            ? 'translate(0, -60px) scale(0.6)'
            : exiled
              ? 'translate(0, -14px) scale(0.05, 1.3)'
              : sacrificeVortex
                ? 'translate(0, 4px) scale(0.18) rotate(-22deg)'
                : 'translate(0, 14px) scale(0.86)',
          opacity: 0,
          filter: returned ? 'brightness(2)' : exiled ? 'brightness(3) saturate(0)' : 'brightness(0.35) saturate(0)',
        }
      );
      spawn(layer, ghost, tracked.box, frames, { duration: total });
      if (!returned) {
        motes(
          layer,
          center(tracked.box),
          tracked.box.w,
          exiled ? 'W' : combatKill ? 'R' : sacrificeVortex ? 'B' : getCardMana(getFxCard(cardId)),
          { delay: hold + fade * 0.2, k, amount: combatKill ? 1.15 : 0.95 }
        );
      }
    }

    // --- Countered spell shatter on the stack --------------------------------------------
    const stackBox: Box = {
      x: Math.max(20, stage.clientWidth - 170),
      y: stage.clientHeight * 0.34,
      w: 130,
      h: 182,
    };
    for (const cid of next.counteredStackIds) {
      if (!prev.counteredStackIds.has(cid)) {
        flash(layer, center(stackBox), 110, 'U', { k, heavy: true });
        motes(layer, center(stackBox), 120, 'U', { k, amount: 1.4 });
        triggerHaptic('heavy');
      }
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

    // --- New permanents land -------------------------------------------------------------
    let landing = 0;
    let firstLandedBox: Box | null = null;
    for (const [id, info] of next.perms) {
      if (prev.perms.has(id)) continue;
      const own = info.seatId === 'PLAYER' ? takeFromHand(info.cardId) : null;
      const pile = next.piles.get(id);
      const tile = next.tiles.get(id) ?? pile;
      if (!tile || landing >= 16) continue;
      if (!firstLandedBox) firstLandedBox = tile.box;
      const from =
        own ??
        (prev.stackSize > next.stackSize
          ? stackBox
          : anchorBox(stage, `[data-opp-hand="${info.seatId}"]`));
      const isToken = id.includes('token') || info.cardId.startsWith('token');
      const delay = combatMs + landing * 70 * k;
      const card = getFxCard(info.cardId);
      const isHeavyBody = !isToken && card?.type === 'CREATURE' && ((card.power ?? 0) >= 5 || card.cmc >= 6);
      // The entrances everybody at the table should notice: mythics, commanders, planeswalkers, and big fatties!
      const grand =
        !isToken &&
        card?.type !== 'LAND' &&
        (card?.tierCap === 'MYTHIC' ||
          card?.tierCap === 'RELIC' ||
          arena.seats[info.seatId].commanderCardId === info.cardId ||
          isHeavyBody);
      const duration = (isToken ? 380 : grand ? 640 : 520) * k;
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
              { transform: grand ? 'translate(0, -34px) scale(1.45)' : 'translate(0, -16px) scale(1.2)', opacity: 1, zIndex: 40, offset: 0.7, easing: 'ease-in' },
              { transform: 'translate(0, 0) scale(1)', opacity: 1, zIndex: 40 },
            ];
      // A copy joining a pile flies in on its own; the pile itself stays put.
      if (pile) spawn(layer, ghostOf(tile.el), tile.box, frames, { duration, delay });
      else play(tile.el, frames, { duration, delay, fill: 'backwards' });
      land(layer, tile.box, getCardMana(card), { delay: delay + duration * 0.9, k, grand, quiet: landing > 4 });
      if (grand && landing === 1) {
        window.setTimeout(() => {
          triggerHaptic('heavy');
          onHeavyImpact?.();
        }, delay + duration * 0.85);
      }
    }

    // --- Mana orbs flying from newly tapped lands/rocks to cast spell or entering permanent ---
    const toStack = next.stackSize > prev.stackSize;
    const manaDest = toStack ? center(stackBox) : firstLandedBox ? center(firstLandedBox) : null;
    if (manaDest) {
      let orbCount = 0;
      for (const [pid, nInfo] of next.perms) {
        if (orbCount >= 6) break;
        const pInfo = prev.perms.get(pid);
        if (!pInfo || pInfo.tapped || !nInfo.tapped) continue;
        const pCard = getFxCard(nInfo.cardId);
        if (!pCard || (pCard.type !== 'LAND' && pCard.type !== 'ARTIFACT')) continue;
        const srcBox = (prev.tiles.get(pid) ?? prev.piles.get(pid) ?? next.tiles.get(pid) ?? next.piles.get(pid))?.box;
        if (!srcBox) continue;
        manaOrb(layer, center(srcBox), manaDest, getCardMana(pCard), { delay: orbCount * 42 * k, k });
        orbCount++;
      }
    }

    // Spells fly to the stack; anything else that left the hand fades upwards.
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
  }, [arena, layoutKey, onHeavyImpact, speed, stageRef, layerRef]);
}
