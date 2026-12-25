'use client';

import type { CardDef, ManaColor } from '@/engine/types';

/**
 * In-memory HD 360x240 painterly procedural TCG illustration cache keyed by cardId.
 * Lazily renders bespoke atmospheric artwork once per cardId and reuses instantaneously.
 */
const spriteCache = new Map<string, string>();
const inFlightLoads = new Map<string, Promise<string>>();

interface Palette {
  top: string;
  mid: string;
  low: string;
  accent: string;
  glow: string;
  ink: string;
}

const PALETTES: Record<ManaColor, Palette> = {
  W: {
    top: '#1e1b3a',
    mid: '#6b4f24',
    low: '#1f160d',
    accent: '#fef3c7',
    glow: '#fbbf24',
    ink: '#1c1209',
  },
  U: {
    top: '#07132b',
    mid: '#0c4a6e',
    low: '#061529',
    accent: '#bae6fd',
    glow: '#38bdf8',
    ink: '#041020',
  },
  B: {
    top: '#0e061c',
    mid: '#4c1d95',
    low: '#12071e',
    accent: '#f0abfc',
    glow: '#a855f7',
    ink: '#090312',
  },
  R: {
    top: '#1f080e',
    mid: '#9a3412',
    low: '#1c0709',
    accent: '#fde047',
    glow: '#f97316',
    ink: '#170506',
  },
  G: {
    top: '#051912',
    mid: '#166534',
    low: '#061910',
    accent: '#bbf7d0',
    glow: '#22c55e',
    ink: '#04120b',
  },
  C: {
    top: '#0b1224',
    mid: '#334155',
    low: '#0b101d',
    accent: '#f1f5f9',
    glow: '#38bdf8',
    ink: '#070b14',
  },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rays: number,
  outerR: number,
  innerR: number,
  color: string,
  alpha = 0.25
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < rays * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / rays;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function rasterizeCardArtwork(card: CardDef): string {
  const w = 360;
  const h = 240;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = true;

  const p1 = PALETTES[card.colors[0] ?? 'C'];
  const p2 = card.colors[1] ? PALETTES[card.colors[1]] : null;
  const seed = hashSeed(card.id);
  const nameLower = card.name.toLowerCase();
  const idLower = card.id.toLowerCase();

  // 1. Rich multi-stop atmospheric backdrop
  const sky = ctx.createLinearGradient(0, 0, w * 0.45, h);
  sky.addColorStop(0, p1.top);
  sky.addColorStop(0.55, p2 ? p2.mid : p1.mid);
  sky.addColorStop(1, p1.low);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Volumetric celestial light source
  const sunX = w * (0.28 + ((seed % 45) / 100));
  const sunY = h * 0.34;
  const bloom = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 175);
  bloom.addColorStop(0, `${p1.accent}99`);
  bloom.addColorStop(0.35, `${p1.glow}44`);
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, w, h);

  // Subtle volumetric diagonal light rays
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = p1.accent;
  for (let i = 0; i < 4; i += 1) {
    const rx = ((seed + i * 67) % w) - 40;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 44, 0);
    ctx.lineTo(rx + 120, h);
    ctx.lineTo(rx + 72, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Distant atmospheric terrain silhouette
  ctx.fillStyle = `${p1.ink}aa`;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 30) {
    const ridge =
      h * 0.68 +
      Math.sin((x + (seed % 90)) * 0.025) * 24 +
      Math.cos(x * 0.06) * 10;
    ctx.lineTo(x, ridge);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 2. Bespoke Centerpiece Illustration by Theme / Card Family
  const cx = w / 2;
  const cy = h * 0.5;

  if (card.regionTag === 'reg-rift-heroes') {
    // Heroic Vibranium Shield / Arc Reactor Energy
    drawStarburst(ctx, cx, cy, 12, 110, 48, '#38bdf8', 0.25);
    for (const [r, c] of [
      [72, '#b91c1c'],
      [56, '#f8fafc'],
      [42, '#1d4ed8'],
      [22, '#38bdf8'],
      [10, '#ffffff'],
    ] as const) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    }
    drawStarburst(ctx, cx, cy, 5, 22, 9, '#fef08a', 0.95);
  } else if (card.regionTag === 'reg-rift-mutants') {
    // Neon Sewer Archway + Twin Crossed Katanas + Mutagen Glow
    const ooze = ctx.createRadialGradient(cx, h * 0.85, 10, cx, h * 0.85, 160);
    ooze.addColorStop(0, 'rgba(132, 204, 22, 0.7)');
    ooze.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ooze;
    ctx.fillRect(0, h * 0.45, w, h * 0.55);

    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, h * 0.62, 84, Math.PI, 0);
    ctx.stroke();

    // Crossed twin blades
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy - 58);
    ctx.lineTo(cx + 68, cy + 58);
    ctx.moveTo(cx + 72, cy - 58);
    ctx.lineTo(cx - 68, cy + 58);
    ctx.stroke();

    // Glowing ninja headband accent
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 8);
    ctx.quadraticCurveTo(cx, cy - 22, cx + 56, cy - 8);
    ctx.stroke();
  } else if (card.regionTag === 'reg-rift-supersonic') {
    // High-speed Cobalt Loop + Golden Rings + Prism Emerald
    drawStarburst(ctx, cx, cy, 10, 120, 52, '#60a5fa', 0.25);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    for (const ox of [-92, 0, 92]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + 6, 18, 25, 0.18, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Emerald prism center
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx + 26, cy);
    ctx.lineTo(cx, cy + 30);
    ctx.lineTo(cx - 26, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (card.type === 'LAND') {
    // Scenic MTG Basic Land Vista
    ctx.fillStyle = p1.accent;
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.27, 28, 0, Math.PI * 2);
    ctx.fill();

    // Midground majestic peaks/trees/citadel
    const landGrad = ctx.createLinearGradient(0, h * 0.3, 0, h);
    landGrad.addColorStop(0, p1.glow);
    landGrad.addColorStop(1, p1.ink);
    ctx.fillStyle = landGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w * 0.22, h * 0.36);
    ctx.lineTo(w * 0.45, h * 0.66);
    ctx.lineTo(w * 0.68, h * 0.28);
    ctx.lineTo(w * 0.9, h * 0.56);
    ctx.lineTo(w, h * 0.48);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Foreground water / path reflection
    const refl = ctx.createLinearGradient(0, h * 0.75, 0, h);
    refl.addColorStop(0, `${p1.accent}44`);
    refl.addColorStop(1, p1.ink);
    ctx.fillStyle = refl;
    ctx.fillRect(0, h * 0.76, w, h * 0.24);
  } else if (
    idLower.includes('dragon') ||
    nameLower.includes('drag') ||
    idLower.includes('murktide')
  ) {
    // Dramatic Winged Dragon Silhouette with Fiery Breath
    drawStarburst(ctx, cx, cy - 10, 12, 125, 45, p1.glow, 0.28);
    ctx.fillStyle = p1.ink;
    ctx.strokeStyle = p1.accent;
    ctx.lineWidth = 2.5;
    // Bat-like dragon wings
    ctx.beginPath();
    ctx.moveTo(cx, cy + 16);
    ctx.quadraticCurveTo(cx - 85, cy - 95, cx - 150, cy - 22);
    ctx.quadraticCurveTo(cx - 100, cy + 5, cx - 80, cy + 36);
    ctx.lineTo(cx, cy + 32);
    ctx.lineTo(cx + 80, cy + 36);
    ctx.quadraticCurveTo(cx + 100, cy + 5, cx + 150, cy - 22);
    ctx.quadraticCurveTo(cx + 85, cy - 95, cx, cy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horned dragon head & glowing eyes
    ctx.beginPath();
    ctx.moveTo(cx, cy - 48);
    ctx.lineTo(cx + 26, cy - 14);
    ctx.lineTo(cx, cy + 34);
    ctx.lineTo(cx - 26, cy - 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(cx - 9, cy - 16, 5, 2.5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(cx + 9, cy - 16, 5, 2.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (idLower.includes('angel') || nameLower.includes('anjo') || idLower.includes('serra')) {
    // Radiant Angel with Halo & Sweeping Feathered Wings
    drawStarburst(ctx, cx, cy - 24, 16, 130, 56, '#fef08a', 0.32);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 64, 28, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    const wingGrad = ctx.createLinearGradient(cx - 140, cy - 60, cx + 140, cy + 50);
    wingGrad.addColorStop(0, '#ffffff');
    wingGrad.addColorStop(0.5, '#fef3c7');
    wingGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12);
    ctx.bezierCurveTo(cx - 60, cy - 88, cx - 140, cy - 55, cx - 145, cy + 12);
    ctx.bezierCurveTo(cx - 95, cy + 28, cx - 42, cy + 36, cx, cy + 30);
    ctx.bezierCurveTo(cx + 42, cy + 36, cx + 95, cy + 28, cx + 145, cy + 12);
    ctx.bezierCurveTo(cx + 140, cy - 55, cx + 60, cy - 88, cx, cy + 12);
    ctx.fill();

    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, 20, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(cx, cy - 36, 14, 0, Math.PI * 2);
    ctx.fill();
  } else if (card.type === 'CREATURE') {
    // Dramatic Fantasy Warrior / Titan / Beast Portrait
    const hasFlying = card.keywords.some((k) => k.toLowerCase() === 'flying');
    drawStarburst(ctx, cx, cy, 10, 108, 44, p1.glow, 0.22);

    if (hasFlying) {
      ctx.fillStyle = `${p1.glow}66`;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 10);
      ctx.quadraticCurveTo(cx - 90, cy - 85, cx - 135, cy - 10);
      ctx.quadraticCurveTo(cx - 75, cy + 20, cx, cy + 28);
      ctx.quadraticCurveTo(cx + 75, cy + 20, cx + 135, cy - 10);
      ctx.quadraticCurveTo(cx + 90, cy - 85, cx, cy + 10);
      ctx.fill();
    }

    // Shoulders & Armored Cloak
    const armorGrad = ctx.createLinearGradient(cx, cy - 55, cx, h - 10);
    armorGrad.addColorStop(0, p1.glow);
    armorGrad.addColorStop(0.55, p2 ? p2.mid : p1.mid);
    armorGrad.addColorStop(1, p1.ink);
    ctx.fillStyle = armorGrad;
    ctx.strokeStyle = p1.accent;
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.moveTo(cx - 64, h - 10);
    ctx.quadraticCurveTo(cx - 58, cy - 8, cx, cy - 16);
    ctx.quadraticCurveTo(cx + 58, cy - 8, cx + 64, h - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head / Helm Crest
    ctx.beginPath();
    ctx.arc(cx, cy - 36, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing Planeswalker / Creature Eyes
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#fef08a';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.ellipse(cx - 10, cy - 38, 5.5, 3, 0.15, 0, Math.PI * 2);
    ctx.ellipse(cx + 10, cy - 38, 5.5, 3, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (card.type === 'ARTIFACT') {
    // Faceted Glowing Relic / Lotus / Mox Crystal
    drawStarburst(ctx, cx, cy, 14, 124, 48, p1.accent, 0.25);

    ctx.strokeStyle = p1.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.stroke();

    // Faceted central gem / lotus petals
    const gemGrad = ctx.createLinearGradient(cx - 40, cy - 60, cx + 40, cy + 60);
    gemGrad.addColorStop(0, '#ffffff');
    gemGrad.addColorStop(0.4, p1.glow);
    gemGrad.addColorStop(1, p1.ink);
    ctx.fillStyle = gemGrad;

    for (let k = -1; k <= 1; k += 1) {
      ctx.save();
      ctx.translate(cx, cy + 8);
      ctx.rotate(k * 0.48);
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.quadraticCurveTo(28, -22, 0, 32);
      ctx.quadraticCurveTo(-28, -22, 0, -64);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffffcc';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Instant / Sorcery: High-Energy Arcane Spellcasting Vortex + Forked Plasma Bolt
    drawStarburst(ctx, cx, cy, 16, 132, 42, p1.glow, 0.3);

    for (let ring = 1; ring <= 3; ring += 1) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ring * 0.55);
      ctx.strokeStyle = ring === 2 ? p1.accent : p1.glow;
      ctx.globalAlpha = 0.85 - ring * 0.16;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 36 * ring, 18 * ring, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Forked plasma / arcane lightning core
    ctx.save();
    ctx.shadowColor = p1.accent;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 16, 22);
    ctx.lineTo(cx - 24, cy - 12);
    ctx.lineTo(cx + 18, cy + 4);
    ctx.lineTo(cx - 18, h - 22);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Floating glowing embers / mana motes
  for (let i = 0; i < 24; i += 1) {
    const px = ((seed * (i + 7) * 29) % (w - 20)) + 10;
    const py = ((seed * (i + 11) * 19) % (h - 20)) + 10;
    const r = 1 + ((seed + i) % 4) * 0.7;
    ctx.fillStyle = i % 2 === 0 ? p1.accent : '#ffffff';
    ctx.globalAlpha = 0.25 + ((i * 13) % 50) / 100;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 4. Relic / Mythic Foil Rim & Cinematic Vignette
  if (card.tierCap === 'RELIC' || card.tierCap === 'MYTHIC') {
    const foil = ctx.createLinearGradient(0, 0, w, h);
    foil.addColorStop(0, 'rgba(244, 114, 182, 0.55)');
    foil.addColorStop(0.5, 'rgba(56, 189, 248, 0.4)');
    foil.addColorStop(1, 'rgba(250, 204, 21, 0.55)');
    ctx.strokeStyle = foil;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }

  const vig = ctx.createRadialGradient(cx, cy, w * 0.28, cx, cy, w * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,6,23,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  return canvas.toDataURL('image/png');
}

export function getCachedCardArt(cardId: string): string | undefined {
  return spriteCache.get(cardId);
}

export function getCardArtCacheStats(): { entries: number } {
  return { entries: spriteCache.size };
}

export function loadCardArtLazy(card: CardDef): Promise<string> {
  const existing = spriteCache.get(card.id);
  if (existing) return Promise.resolve(existing);

  const inflight = inFlightLoads.get(card.id);
  if (inflight) return inflight;

  const promise = new Promise<string>((resolve) => {
    const run = () => {
      const dataUrl =
        typeof document !== 'undefined' ? rasterizeCardArtwork(card) : '';
      if (dataUrl) spriteCache.set(card.id, dataUrl);
      inFlightLoads.delete(card.id);
      resolve(dataUrl);
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      window.requestIdleCallback(run, { timeout: 120 });
    } else {
      setTimeout(run, 0);
    }
  });

  inFlightLoads.set(card.id, promise);
  return promise;
}
