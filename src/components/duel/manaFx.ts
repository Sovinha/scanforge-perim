import { CARDS_BY_ID } from '@/engine/catalog';
import { extractCardId } from '@/engine/duelTypes';
import type { CardDef, ManaColor } from '@/engine/types';

/** Every effect wears the colour of the card that caused it; M is a gold multicolour card. */
export type FxMana = ManaColor | 'M';

export interface Point {
  x: number;
  y: number;
}

/** Layout box relative to the stage. */
export interface Box extends Point {
  w: number;
  h: number;
}

const LAND_MANA: Record<string, ManaColor> = {
  LAND_ADD_W: 'W',
  LAND_ADD_U: 'U',
  LAND_ADD_B: 'B',
  LAND_ADD_R: 'R',
  LAND_ADD_G: 'G',
};

export function getCardMana(card: CardDef | undefined): FxMana {
  if (!card) return 'C';
  if (card.type === 'LAND') return LAND_MANA[card.rulesId ?? ''] ?? (card.colors.length === 1 ? card.colors[0] : card.colors.length > 1 ? 'M' : 'C');
  return card.colors.length === 1 ? card.colors[0] : card.colors.length > 1 ? 'M' : 'C';
}

export const getFxCard = (id: string | undefined): CardDef | undefined => (id ? CARDS_BY_ID.get(extractCardId(id)) : undefined);

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * How the motes of each colour travel: light rises and spreads, water falls in drops, black mana
 * hangs as smoke, embers shoot up, leaves drift sideways while turning, artifacts break in shards.
 */
const MOTES: Record<FxMana, { count: number; reach: number; lift: number; size: number; ms: number; spin: number }> = {
  W: { count: 9, reach: 0.7, lift: -0.55, size: 11, ms: 760, spin: 90 },
  U: { count: 9, reach: 0.75, lift: 0.35, size: 9, ms: 680, spin: 0 },
  B: { count: 6, reach: 0.42, lift: -0.45, size: 34, ms: 980, spin: 0 },
  R: { count: 11, reach: 0.62, lift: -0.75, size: 7, ms: 640, spin: 0 },
  G: { count: 8, reach: 0.78, lift: -0.2, size: 12, ms: 960, spin: 260 },
  C: { count: 8, reach: 0.72, lift: 0.1, size: 10, ms: 620, spin: 180 },
  M: { count: 10, reach: 0.72, lift: -0.4, size: 8, ms: 760, spin: 120 },
};

/** Never more than this many effect elements at once, whatever the board does. */
const MAX_LIVE = 90;

/** Adds a temporary element to the effects layer and removes it when its animation ends. */
export function spawn(layer: HTMLElement, el: HTMLElement, box: Box, frames: Keyframe[], options: KeyframeAnimationOptions) {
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
  // With reduced motion the light still marks the place, without moving.
  const shown = reducedMotion() ? frames.map(({ transform: _moved, ...rest }) => rest) : frames;
  el.animate(shown, { fill: 'both', ...options }).finished.then(drop, drop);
}

function piece(className: string, mana: FxMana): HTMLElement {
  const el = document.createElement('span');
  el.className = className;
  el.dataset.fx = mana;
  return el;
}

const around = (p: Point, size: number): Box => ({ x: p.x - size / 2, y: p.y - size / 2, w: size, h: size });

/** Motes of one colour flying out of a point. `amount` scales how many. */
export function motes(layer: HTMLElement, at: Point, width: number, mana: FxMana, { delay = 0, k = 1, amount = 1 } = {}) {
  if (reducedMotion()) return;
  const spec = MOTES[mana];
  const count = Math.min(Math.round(spec.count * amount), MAX_LIVE - layer.childElementCount);
  const turn = Math.random() * Math.PI;
  for (let i = 0; i < count; i++) {
    const angle = turn + (i / count) * Math.PI * 2;
    const far = width * spec.reach * (0.65 + (i % 3) * 0.28);
    const size = spec.size * (0.75 + (i % 3) * 0.3);
    const dx = Math.cos(angle) * far;
    const dy = Math.sin(angle) * far * 0.7 + spec.lift * width;
    const spin = spec.spin * (i % 2 ? 1 : -1);
    spawn(
      layer,
      piece('fx-mote', mana),
      around(at, size),
      [
        { transform: `translate(0, 0) rotate(0deg) scale(0.4)`, opacity: 0 },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.4}px) rotate(${spin * 0.4}deg) scale(1)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(${mana === 'B' ? 1.7 : 0.3})`, opacity: 0 },
      ],
      { duration: spec.ms * k * (0.85 + (i % 4) * 0.12), delay: delay + (i % 3) * 25 * k, easing: 'cubic-bezier(0.16, 0.8, 0.4, 1)' }
    );
  }
}

/** Flash where something is hit. */
export function impact(layer: HTMLElement, at: Point, size: number, mana: FxMana, { delay = 0, k = 1, heavy = false } = {}) {
  const s = heavy ? size * 1.45 : size;
  spawn(
    layer,
    piece('fx-impact', mana),
    around(at, s),
    [
      { transform: 'scale(0.25) rotate(-20deg)', opacity: 0 },
      { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 0.22 },
      { transform: 'scale(1.55) rotate(14deg)', opacity: 0 },
    ],
    { duration: 400 * k, delay, easing: 'ease-out' }
  );
  motes(layer, at, s, mana, { delay, k, amount: heavy ? 1 : 0.6 });
}

/** A permanent touching the table. `grand` is kept for commanders, planeswalkers and mythics. */
export function land(layer: HTMLElement, box: Box, mana: FxMana, { delay = 0, k = 1, grand = false, quiet = false } = {}) {
  const at = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  spawn(
    layer,
    piece('fx-ring', mana),
    box,
    [
      { transform: 'scale(0.92)', opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: `scale(${grand ? 1.9 : 1.45})`, opacity: 0 },
    ],
    { duration: (grand ? 720 : 460) * k, delay, easing: 'ease-out' }
  );
  if (grand) {
    const w = box.w * 1.5;
    const h = box.h * 2.6;
    spawn(
      layer,
      piece('fx-pillar', mana),
      { x: at.x - w / 2, y: box.y + box.h - h, w, h },
      [
        { transform: 'scale(0.2, 1)', opacity: 0 },
        { transform: 'scale(1, 1)', opacity: 1, offset: 0.25 },
        { transform: 'scale(0.55, 1.05)', opacity: 0 },
      ],
      { duration: 900 * k, delay, easing: 'ease-out' }
    );
  }
  if (!quiet) motes(layer, at, box.w, mana, { delay, k, amount: grand ? 1.7 : 0.7 });
}

/** A bolt of mana crossing the table, with the flash where it lands. */
export function bolt(layer: HTMLElement, from: Point, to: Point, mana: FxMana, { k = 1, heavy = false } = {}) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  const len = Math.min(170, Math.max(70, dist * 0.42));
  const thick = heavy ? 34 : 24;
  const ms = Math.min(420, 200 + dist * 0.28) * k;
  spawn(
    layer,
    piece('fx-bolt', mana),
    { x: from.x - len, y: from.y - thick / 2, w: len, h: thick },
    [
      { transform: `rotate(${angle}deg) scale(0.3, 0.6)`, opacity: 0 },
      { transform: `translate(${(to.x - from.x) * 0.18}px, ${(to.y - from.y) * 0.18}px) rotate(${angle}deg) scale(1)`, opacity: 1, offset: 0.25 },
      { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) rotate(${angle}deg) scale(1)`, opacity: 1 },
    ],
    { duration: ms, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }
  );
  impact(layer, to, 96, mana, { delay: ms * 0.92, k, heavy });
}

/** A glowing mana orb arcing gracefully from a tapped land to a cast spell or entering permanent. */
export function manaOrb(layer: HTMLElement, from: Point, to: Point, mana: FxMana, { delay = 0, k = 1 } = {}) {
  if (reducedMotion() || layer.childElementCount >= MAX_LIVE) return;
  const size = 18;
  const midX = (from.x + to.x) / 2 + (from.x < to.x ? -24 : 24);
  const midY = Math.min(from.y, to.y) - 42;
  const ms = Math.min(460, 260 + Math.hypot(to.x - from.x, to.y - from.y) * 0.22) * k;
  spawn(
    layer,
    piece('fx-mana-orb', mana),
    around(from, size),
    [
      { transform: 'translate(0, 0) scale(0.45)', opacity: 0 },
      { transform: `translate(${(midX - from.x) * 0.9}px, ${(midY - from.y) * 0.9}px) scale(1.15)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(0.35)`, opacity: 0.15 },
    ],
    { duration: ms, delay, easing: 'cubic-bezier(0.22, 0.85, 0.36, 1)' }
  );
}

/** Crisp bright cross-slash spark where attacker and blocker collide. */
export function clashSlash(layer: HTMLElement, at: Point, size: number, { delay = 0, k = 1 } = {}) {
  if (reducedMotion() || layer.childElementCount >= MAX_LIVE) return;
  const w = Math.max(54, size * 0.95);
  const h = 5;
  for (const deg of [-34, 34]) {
    spawn(
      layer,
      piece('fx-clash', 'R'),
      { x: at.x - w / 2, y: at.y - h / 2, w, h },
      [
        { transform: `rotate(${deg}deg) scaleX(0.15)`, opacity: 0 },
        { transform: `rotate(${deg}deg) scaleX(1.15)`, opacity: 1, offset: 0.28 },
        { transform: `rotate(${deg}deg) scaleX(1.4)`, opacity: 0 },
      ],
      { duration: 300 * k, delay, easing: 'ease-out' }
    );
  }
}

/** Events not shown yet. `last` keeps the number of the newest one; a new game starts counting again. */
export function takeNewEvents<T extends { id: string }>(queue: readonly T[], last: { current: number }): T[] {
  const seq = (e: T) => Number(e.id.replace(/\D/g, '')) || 0;
  const top = queue.length > 0 ? seq(queue[queue.length - 1]) : 0;
  if (top < last.current) last.current = 0;
  const fresh = queue.filter((e) => seq(e) > last.current);
  last.current = top;
  return fresh;
}
