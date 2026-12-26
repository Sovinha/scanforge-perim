'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Coins, Package, RotateCcw, Swords, Layers, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Sparkles, Shield } from 'lucide-react';
import { ALL_CARDS, SEED_NPCS } from '@/engine/catalog';
import { isCardLegalInFormat, isLegalCommanderCard, type MtgFormatId } from '@/engine/formats';
import { useGameStore } from '@/store/useGameStore';

const MAP_FORMAT_KEY = 'scanforge-rpg-format-v1';
const MAP_FORMATS: Array<{ id: MtgFormatId; label: string; desc: string }> = [
  { id: 'COMMANDER', label: 'Commander', desc: '100c · Comandante Lendário' },
  { id: 'STANDARD', label: 'Standard', desc: '60c · Rotação Atual' },
  { id: 'MODERN', label: 'Modern', desc: '60c · Alto Poder' },
  { id: 'LEGACY', label: 'Legacy', desc: '60c · Eterno' },
  { id: 'PAUPER', label: 'Pauper', desc: '60c · Só Comuns' },
];
const MONO_COLORS: Array<{ color: 'W' | 'U' | 'B' | 'R' | 'G'; name: string; accent: string; landId: string }> = [
  { color: 'W', name: 'Mono-White', accent: '#f5d78e', landId: 'plains' },
  { color: 'U', name: 'Mono-Blue', accent: '#60a5fa', landId: 'island' },
  { color: 'B', name: 'Mono-Black', accent: '#a78bfa', landId: 'swamp' },
  { color: 'R', name: 'Mono-Red', accent: '#f87171', landId: 'mountain' },
  { color: 'G', name: 'Mono-Green', accent: '#4ade80', landId: 'forest' },
];

function buildFormatMonoStarters(fmt: MtgFormatId) {
  const isCmd = fmt === 'COMMANDER';
  const targetTotal = isCmd ? 100 : 60;
  const maxCopies = isCmd ? 1 : 4;
  return MONO_COLORS.map((mc) => {
    const legalNonLands = ALL_CARDS.filter(
      (c) =>
        c.type !== 'LAND' &&
        !c.id.startsWith('token-') &&
        c.regionTag !== 'TOKEN' &&
        !c.name.toLowerCase().startsWith('ficha ') &&
        c.colors.includes(mc.color) &&
        c.colors.length === 1 &&
        isCardLegalInFormat(c.id, fmt)
    );
    const legalColorless = ALL_CARDS.filter(
      (c) =>
        c.type !== 'LAND' &&
        !c.id.startsWith('token-') &&
        c.regionTag !== 'TOKEN' &&
        !c.name.toLowerCase().startsWith('ficha ') &&
        c.colors.length === 1 &&
        c.colors[0] === 'C' &&
        isCardLegalInFormat(c.id, fmt)
    );
    const cmd = isCmd
      ? legalNonLands.find((c) => isLegalCommanderCard(c.id))
      : undefined;

    const counts = new Map<string, number>();
    let nonLandTotal = 0;
    const targetNonLands = isCmd ? 63 : 36;
    const addCard = (id: string) => {
      const cur = counts.get(id) ?? 0;
      if (cur >= maxCopies || id === cmd?.id || nonLandTotal >= targetNonLands) return false;
      counts.set(id, cur + 1);
      nonLandTotal += 1;
      return true;
    };

    const pool = [...legalNonLands, ...legalColorless];
    for (let pass = 0; pass < maxCopies && nonLandTotal < targetNonLands; pass += 1) {
      for (const c of pool) {
        if (nonLandTotal >= targetNonLands) break;
        addCard(c.id);
      }
    }

    const landTarget = Math.max(0, (isCmd ? targetTotal - 1 : targetTotal) - nonLandTotal);
    if (landTarget > 0) counts.set(mc.landId, landTarget);

    const entries = Array.from(counts.entries()).map(([cardId, qty]) => ({ cardId, qty }));
    const totalCards = entries.reduce((sum, e) => sum + e.qty, 0) + (cmd ? 1 : 0);

    return {
      ...mc,
      commanderName: cmd?.name,
      commanderId: cmd?.id,
      landCount: landTarget,
      totalCards,
      entries,
    };
  });
}

const TILE = 44, COLS = 28, ROWS = 20;
type Tile = 'grass' | 'road' | 'water' | 'bridge' | 'forest' | 'mountain' | 'sand';
const SOLID: Tile[] = ['water', 'mountain', 'forest'];
const isWalkable = (t: Tile) => !SOLID.includes(t);

function buildMap(): Tile[][] {
  const g: Tile[][] = Array.from({ length: ROWS }, () => Array(COLS).fill('grass'));
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (x < 3 || x > COLS - 4) g[y][x] = 'mountain';
    if (y < 2 || y > ROWS - 3) g[y][x] = 'mountain';
  }
  for (let x = 4; x < COLS - 4; x++) { g[9][x] = 'road'; g[10][x] = 'road'; g[11][x] = 'road'; }
  for (let y = 4; y < ROWS - 4; y++) { g[y][13] = 'road'; g[y][14] = 'road'; }
  for (let y = 3; y < ROWS - 3; y++) for (let x = 17; x < 22; x++) if (g[y][x] === 'grass') g[y][x] = 'water';
  for (let y = 9; y <= 11; y++) { g[y][17] = 'bridge'; g[y][18] = 'bridge'; g[y][19] = 'bridge'; g[y][20] = 'bridge'; g[y][21] = 'bridge'; }
  for (let y = 3; y < 8; y++) for (let x = 4; x < 10; x++) if (g[y][x] === 'grass') g[y][x] = 'forest';
  for (let y = 13; y < 18; y++) for (let x = 4; x < 9; x++) if (g[y][x] === 'grass') g[y][x] = 'sand';
  for (let y = 4; y < 8; y++) for (let x = 22; x < 26; x++) if (g[y][x] === 'grass') g[y][x] = 'forest';
  for (let y = 13; y < 17; y++) for (let x = 22; x < 26; x++) if (g[y][x] === 'grass') g[y][x] = 'sand';
  g[10][13] = 'road'; g[10][14] = 'road';
  return g;
}
const MAP = buildMap();
const SHRINE_POS = [{ x: 6, y: 15 }, { x: 24, y: 15 }, { x: 14, y: 5 }];
const NPC_POS = [{ x: 11, y: 10 }, { x: 16, y: 10 }, { x: 9, y: 9 }, { x: 13, y: 6 }, { x: 24, y: 10 }, { x: 6, y: 14 }, { x: 13, y: 15 }, { x: 24, y: 14 }];
const RANDOM_FORMATS: Array<'1V1' | '2V2' | 'FFA4'> = ['1V1', '2V2', 'FFA4'];
const RANDOM_DECK_LABELS = [
  'Mono-White Aggro',
  'Boros Burn',
  'Selesnya Tokens',
  'Dimir Control',
  'Golgari Midrange',
  'Izzet Spells',
  'Gruul Ramp',
  'Rakdos Sacrifice',
  'Azorius Tempo',
  'Orzhov Lifegain',
  'Simic Ramp',
  'Mono-Black Control',
];

function rollMapNpcs() {
  return SEED_NPCS.slice(0, 8).map((n, i) => ({
    ...n,
    x: NPC_POS[i].x,
    y: NPC_POS[i].y,
    defaultFormat: RANDOM_FORMATS[Math.floor(Math.random() * RANDOM_FORMATS.length)],
    stars: 1 + Math.floor(Math.random() * 6),
    deckLabel: RANDOM_DECK_LABELS[Math.floor(Math.random() * RANDOM_DECK_LABELS.length)],
  }));
}

export function TibiaPerimMap() {
  const router = useRouter();
  const gold = useGameStore(s => s.gold);
  const xp = useGameStore(s => s.xp);
  const scans = useGameStore(s => s.scans);
  const addGold = useGameStore(s => s.addGold);
  const resetHardZero = useGameStore(s => s.resetHardZero);
  const saveDeck = useGameStore(s => s.saveDeck);
  const [npcs] = useState(() => rollMapNpcs());
  const NPCS = npcs;
  const [mapFormat, setMapFormat] = useState<MtgFormatId | null>(null);
  const [pendingFormat, setPendingFormat] = useState<MtgFormatId>('COMMANDER');
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MAP_FORMAT_KEY) as MtgFormatId | null;
      if (saved && MAP_FORMATS.some((f) => f.id === saved)) {
        setMapFormat(saved);
        setPendingFormat(saved);
      }
    } catch {}
  }, []);
  const chooseFormatAndStarter = (
    fmt: MtgFormatId,
    starter: ReturnType<typeof buildFormatMonoStarters>[number]
  ) => {
    saveDeck({
      id: `deck-rpg-${fmt.toLowerCase()}-${starter.color.toLowerCase()}`,
      name: `RPG ${fmt} · ${starter.name}`,
      format: fmt,
      era: '2026',
      npcId: 'npc-player',
      colors: [starter.color],
      tier: 'Starter',
      commanderCardId: starter.commanderId,
      entries: starter.entries,
    });
    setMapFormat(fmt);
    try { window.localStorage.setItem(MAP_FORMAT_KEY, fmt); } catch {}
    setToast(`Deck salvo (${starter.totalCards}c) · ${fmt} · ${starter.name}`);
    setTimeout(() => setToast(null), 2500);
  };
  const heroLevel = Math.max(1, Math.floor((xp ?? 0) / 100) + 1);
  const heroXpPct = Math.min(100, ((xp ?? 0) % 100));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const player = useRef({ x: 13, y: 10, px: 13, py: 10, dir: 0, bob: 0, target: null as { x: number; y: number } | null });
  const keys = useRef<Record<string, boolean>>({});
  const cam = useRef({ x: 0, y: 0 });
  const [nearNpc, setNearNpc] = useState<typeof NPCS[number] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [collected, setCollected] = useState<number[]>([]);
  const [showPad, setShowPad] = useState(false);
  const size = useRef({ w: 800, h: 600 });

  useEffect(() => {
    try { const s = localStorage.getItem('scanforge-tibia-shrines-v1'); if (s) setCollected(JSON.parse(s)); } catch {}
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keys.current[k] = down; if (down) player.current.target = null; e.preventDefault();
      }
    };
    const kd = (e: KeyboardEvent) => onKey(e, true), ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  useEffect(() => {
    const resize = () => { const el = wrapRef.current; if (el) { size.current = { w: el.clientWidth, h: Math.min(620, Math.max(360, el.clientWidth * 0.62)) }; } };
    resize(); window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext('2d')!; let raf = 0; let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const { w, h } = size.current; cv.width = w; cv.height = h;
      const p = player.current;
      let dx = 0, dy = 0;
      if (keys.current['w'] || keys.current['arrowup']) dy -= 1;
      if (keys.current['s'] || keys.current['arrowdown']) dy += 1;
      if (keys.current['a'] || keys.current['arrowleft']) dx -= 1;
      if (keys.current['d'] || keys.current['arrowright']) dx += 1;
      if (dx || dy) { p.target = null; const len = Math.hypot(dx, dy); dx /= len; dy /= len; p.px += dx * 5 * dt; p.py += dy * 5 * dt; p.dir = Math.atan2(dy, dx); p.bob += dt * 10; }
      else if (p.target) {
        const tx = p.target.x, ty = p.target.y; const ddx = tx - p.px, ddy = ty - p.py; const d = Math.hypot(ddx, ddy);
        if (d < 0.08) p.target = null; else { p.px += (ddx / d) * 5 * dt; p.py += (ddy / d) * 5 * dt; p.dir = Math.atan2(ddy, ddx); p.bob += dt * 10; }
      }
      const nx = Math.round(p.px), ny = Math.round(p.py);
      if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && isWalkable(MAP[ny][nx])) { p.x = nx; p.y = ny; } else { p.px = p.x; p.py = p.y; }
      p.px = Math.max(0, Math.min(COLS - 1, p.px)); p.py = Math.max(0, Math.min(ROWS - 1, p.py));

      const worldW = COLS * TILE, worldH = ROWS * TILE;
      cam.current.x += ((p.px * TILE + TILE / 2 - w / 2) - cam.current.x) * Math.min(1, dt * 8);
      cam.current.y += ((p.py * TILE + TILE / 2 - h / 2) - cam.current.y) * Math.min(1, dt * 8);
      cam.current.x = Math.max(0, Math.min(worldW - w, cam.current.x));
      cam.current.y = Math.max(0, Math.min(worldH - h, cam.current.y));
      const cx = cam.current.x, cy = cam.current.y;

      ctx.fillStyle = '#1a2a1a'; ctx.fillRect(0, 0, w, h);
      const x0 = Math.floor(cx / TILE), y0 = Math.floor(cy / TILE), x1 = Math.min(COLS, x0 + Math.ceil(w / TILE) + 1), y1 = Math.min(ROWS, y0 + Math.ceil(h / TILE) + 1);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const t = MAP[y][x], sx = x * TILE - cx, sy = y * TILE - cy;
        if (t === 'grass') { ctx.fillStyle = (x + y) % 2 ? '#3d7a3d' : '#387238'; ctx.fillRect(sx, sy, TILE, TILE); ctx.fillStyle = '#4a8f4a'; for (let i = 0; i < 3; i++) ctx.fillRect(sx + ((x * 7 + i * 13) % 36) + 4, sy + ((y * 11 + i * 17) % 36) + 4, 2, 4); }
        else if (t === 'road') { ctx.fillStyle = '#8a7a5a'; ctx.fillRect(sx, sy, TILE, TILE); ctx.fillStyle = '#7a6a4a'; ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4); ctx.fillStyle = '#9a8a6a'; ctx.fillRect(sx + 6, sy + 6, 8, 8); ctx.fillRect(sx + 24, sy + 20, 10, 10); }
        else if (t === 'water') { ctx.fillStyle = '#1e5a8a'; ctx.fillRect(sx, sy, TILE, TILE); const sh = Math.sin(now / 400 + x * 0.7 + y * 0.5) * 0.5 + 0.5; ctx.fillStyle = `rgba(120,200,255,${0.15 + sh * 0.25})`; ctx.fillRect(sx + 4, sy + 8 + sh * 6, TILE - 8, 3); ctx.fillRect(sx + 8, sy + 24 - sh * 4, TILE - 16, 2); }
        else if (t === 'bridge') { ctx.fillStyle = '#6b4a2a'; ctx.fillRect(sx, sy, TILE, TILE); ctx.fillStyle = '#8a5f38'; for (let i = 0; i < 4; i++) ctx.fillRect(sx + 2, sy + i * 11 + 2, TILE - 4, 8); ctx.fillStyle = '#4a3018'; ctx.fillRect(sx, sy, 3, TILE); ctx.fillRect(sx + TILE - 3, sy, 3, TILE); }
        else if (t === 'forest') { ctx.fillStyle = '#2d5a2d'; ctx.fillRect(sx, sy, TILE, TILE); ctx.fillStyle = '#1e3d1e'; ctx.beginPath(); ctx.moveTo(sx + TILE / 2, sy + 4); ctx.lineTo(sx + TILE - 6, sy + TILE - 8); ctx.lineTo(sx + 6, sy + TILE - 8); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#3d7a3d'; ctx.beginPath(); ctx.moveTo(sx + TILE / 2, sy + 10); ctx.lineTo(sx + TILE - 12, sy + TILE - 14); ctx.lineTo(sx + 12, sy + TILE - 14); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#4a2a1a'; ctx.fillRect(sx + TILE / 2 - 3, sy + TILE - 10, 6, 8); }
        else if (t === 'mountain') { ctx.fillStyle = '#5a5a6a'; ctx.fillRect(sx, sy, TILE, TILE); ctx.fillStyle = '#7a7a8a'; ctx.beginPath(); ctx.moveTo(sx + TILE / 2, sy + 2); ctx.lineTo(sx + TILE - 4, sy + TILE - 4); ctx.lineTo(sx + 4, sy + TILE - 4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e8e8f0'; ctx.beginPath(); ctx.moveTo(sx + TILE / 2, sy + 2); ctx.lineTo(sx + TILE / 2 + 8, sy + 16); ctx.lineTo(sx + TILE / 2 - 8, sy + 16); ctx.closePath(); ctx.fill(); }
        else if (t === 'sand') { ctx.fillStyle = '#d4b878'; ctx.fillRect(sx, sy, TILE, TILE); ctx.fillStyle = '#c4a868'; ctx.fillRect(sx + 4, sy + 6, 6, 3); ctx.fillRect(sx + 20, sy + 24, 8, 3); }
      }
      SHRINE_POS.forEach((s, i) => {
        if (collected.includes(i)) return;
        const sx = s.x * TILE - cx + TILE / 2, sy = s.y * TILE - cy + TILE / 2;
        const pulse = Math.sin(now / 300 + i) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(80,220,255,${pulse * 0.4})`; ctx.beginPath(); ctx.arc(sx, sy, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8a5a2a'; ctx.fillRect(sx - 10, sy - 6, 20, 14); ctx.fillStyle = '#c8a050'; ctx.fillRect(sx - 10, sy - 6, 20, 4); ctx.fillStyle = '#50dcff'; ctx.fillRect(sx - 3, sy - 2, 6, 6);
      });
      NPCS.forEach(n => {
        const sx = n.x * TILE - cx + TILE / 2, sy = n.y * TILE - cy + TILE / 2;
        const dist = Math.hypot(n.x - p.px, n.y - p.py);
        const aura = Math.sin(now / 400 + n.x) * 0.2 + 0.5;
        ctx.fillStyle = `rgba(255,200,80,${aura * 0.35})`; ctx.beginPath(); ctx.arc(sx, sy, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sx, sy + 12, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c85a5a'; ctx.fillRect(sx - 7, sy - 8, 14, 16); ctx.fillStyle = '#f0d0a0'; ctx.fillRect(sx - 5, sy - 14, 10, 8); ctx.fillStyle = '#3a2a1a'; ctx.fillRect(sx - 5, sy - 14, 10, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(sx - 30, sy - 34, 60, 14); ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(n.name.slice(0, 10), sx, sy - 24);
        if (dist < 2.5) { const b = Math.sin(now / 200) * 0.3 + 0.7; ctx.fillStyle = `rgba(255,180,40,${b})`; ctx.beginPath(); ctx.arc(sx, sy - 44, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#000'; ctx.font = 'bold 14px sans-serif'; ctx.fillText('!', sx, sy - 39); }
      });
      const px = p.px * TILE - cx + TILE / 2, py = p.py * TILE - cy + TILE / 2;
      const bob = Math.sin(p.bob) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(px, py + 14, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a3a5a'; ctx.fillRect(px - 8, py - 10 + bob, 16, 20);
      ctx.fillStyle = '#1a2a4a'; ctx.beginPath(); ctx.moveTo(px - 10, py - 10 + bob); ctx.lineTo(px, py - 22 + bob); ctx.lineTo(px + 10, py - 10 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f0d0a0'; ctx.fillRect(px - 5, py - 8 + bob, 10, 8);
      ctx.fillStyle = '#ffd700'; ctx.fillRect(px + 10, py - 18 + bob, 3, 26);
      ctx.fillStyle = '#fff8c0'; ctx.beginPath(); ctx.arc(px + 11, py - 20 + bob, 4, 0, Math.PI * 2); ctx.fill();
      const mw = 140, mh = 100, mx = w - mw - 12, my = 12;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
      const sc = Math.min(mw / COLS, mh / ROWS);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const t = MAP[y][x]; ctx.fillStyle = t === 'grass' ? '#3d7a3d' : t === 'road' ? '#8a7a5a' : t === 'water' ? '#1e5a8a' : t === 'bridge' ? '#6b4a2a' : t === 'forest' ? '#1e3d1e' : t === 'mountain' ? '#5a5a6a' : '#d4b878';
        ctx.fillRect(mx + x * sc, my + y * sc, sc + 0.5, sc + 0.5);
      }
      NPCS.forEach(n => { ctx.fillStyle = '#ffd700'; ctx.fillRect(mx + n.x * sc - 1, my + n.y * sc - 1, 3, 3); });
      SHRINE_POS.forEach((s, i) => { if (!collected.includes(i)) { ctx.fillStyle = '#50dcff'; ctx.fillRect(mx + s.x * sc - 1, my + s.y * sc - 1, 3, 3); } });
      ctx.fillStyle = '#fff'; ctx.fillRect(mx + p.px * sc - 2, my + p.py * sc - 2, 4, 4);

      let closestId: string | undefined;
      let closestNpc: (typeof NPCS)[number] | null = null;
      let cd = 2.5;
      for (const n of NPCS) {
        const d = Math.hypot(n.x - p.px, n.y - p.py);
        if (d < cd) {
          cd = d;
          closestNpc = n;
          closestId = n.id;
        }
      }
      if (closestId !== nearNpc?.id) {
        setNearNpc(closestNpc);
      }
      SHRINE_POS.forEach((s, i) => {
        if (!collected.includes(i) && Math.hypot(s.x - p.px, s.y - p.py) < 0.7) {
          const nc = [...collected, i]; setCollected(nc); try { localStorage.setItem('scanforge-tibia-shrines-v1', JSON.stringify(nc)); } catch {}
          addGold(25); setToast('+25 Gold! Mana Shrine collected'); setTimeout(() => setToast(null), 2500);
        }
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, [collected, nearNpc, addGold, NPCS, mapFormat]);

  const clickCanvas = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current; if (!cv) return;
    const r = cv.getBoundingClientRect();
    const wx = (e.clientX - r.left + cam.current.x) / TILE, wy = (e.clientY - r.top + cam.current.y) / TILE;
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS && isWalkable(MAP[ty][tx])) player.current.target = { x: tx, y: ty };
  };
  const move = (dx: number, dy: number) => {
    const p = player.current; const nx = p.x + dx, ny = p.y + dy;
    if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && isWalkable(MAP[ny][nx])) { p.x = nx; p.y = ny; p.px = nx; p.py = ny; }
  };
  const handleReset = () => { if (window.confirm('Resetar TUDO (0 XP, 0G, coleção vazia — apenas terrenos básicos)?')) { resetHardZero(); setCollected([]); try { localStorage.removeItem('scanforge-tibia-shrines-v1'); } catch {} setToast('Resetado: 0 XP · 0G · Só terrenos básicos'); setTimeout(() => setToast(null), 2500); } };

  return (
    <div className="relative w-full bg-slate-950 text-white">
      {!mapFormat && (
        <div className="space-y-4 rounded-xl border border-amber-500/40 bg-[#080c15] p-5 shadow-2xl">
          <div className="text-center">
            <h2 className="font-display text-lg font-black uppercase tracking-wider text-amber-300">
              Escolha o Formato do Mapa RPG
            </h2>
            <p className="text-xs text-slate-400">
              Todas as batalhas e os 5 decks mono-cor iniciais seguirão o formato escolhido.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {MAP_FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPendingFormat(f.id)}
                className={`rounded-lg border px-3 py-2 text-left transition ${
                  pendingFormat === f.id
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-slate-900/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="text-xs font-black uppercase">{f.label}</div>
                <div className="text-[10px] opacity-80">{f.desc}</div>
              </button>
            ))}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-5">
            {buildFormatMonoStarters(pendingFormat).map((st) => (
              <button
                key={st.color}
                type="button"
                onClick={() => chooseFormatAndStarter(pendingFormat, st)}
                className="rounded-xl border border-white/10 bg-slate-900/90 p-3 text-left transition hover:scale-[1.03] hover:border-amber-400/70"
                style={{ boxShadow: `0 0 18px ${st.accent}22` }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black" style={{ color: st.accent }}>{st.name}</span>
                  <Shield size={14} style={{ color: st.accent }} />
                </div>
                <div className="mt-1 text-[10px] text-slate-300">
                  {st.totalCards}/{pendingFormat === 'COMMANDER' ? 100 : 60} cartas · {st.landCount} terrenos
                </div>
                {pendingFormat === 'COMMANDER' && (
                  <div className="truncate text-[10px] text-amber-300/90">
                    Cmd: {st.commanderName ?? 'Lendário'}
                  </div>
                )}
                <div className="mt-2 rounded bg-white/5 py-1 text-center text-[10px] font-bold uppercase text-amber-200">
                  Entrar no Mapa
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
      {mapFormat && (
      <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-4 py-2">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-950/60 px-2.5 py-0.5 text-xs font-black text-emerald-300"><Sparkles size={12} />Nv. {heroLevel}</span>
          <div className="hidden items-center gap-1.5 sm:flex" title={`XP: ${xp % 100}/100`}>
            <div className="h-2 w-24 overflow-hidden rounded-full border border-white/10 bg-slate-800">
              <div className="h-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-all duration-300" style={{ width: `${heroXpPct}%` }} />
            </div>
            <span className="font-mono text-[10px] text-slate-400">{heroXpPct}/100</span>
          </div>
          <span className="flex items-center gap-1 font-bold text-amber-400"><Coins size={16} />{gold}G</span>
          <span className="flex items-center gap-1 text-sky-300"><Package size={16} />{scans.length} Cartas</span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button onClick={() => setMapFormat(null)} className="rounded border border-amber-400/40 bg-amber-950/60 px-2.5 py-1 font-bold text-amber-200 hover:bg-amber-900/60">{mapFormat}</button>
          <Link href="/shop" className="rounded bg-amber-600 px-3 py-1 font-semibold hover:bg-amber-500">Boosters</Link>
          <Link href="/deckbuilder" className="rounded bg-sky-700 px-3 py-1 font-semibold hover:bg-sky-600">Meu Deck</Link>
          <button onClick={handleReset} className="flex items-center gap-1 rounded bg-red-800 px-3 py-1 font-semibold hover:bg-red-700"><RotateCcw size={12} />Resetar</button>
        </div>
      </div>
      <div ref={wrapRef} className="relative w-full">
        <canvas ref={canvasRef} onClick={clickCanvas} className="block w-full cursor-pointer" />
        {toast && <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold shadow-lg">{toast}</div>}
        {nearNpc && (
          <div className="absolute bottom-4 left-1/2 w-80 -translate-x-1/2 rounded-xl border border-amber-500/60 bg-slate-900/95 p-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-bold text-amber-300">{nearNpc.name}</span>
              <span className="shrink-0 text-xs font-black text-amber-400">+{nearNpc.rewardGold}G</span>
            </div>
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="text-slate-300">{nearNpc.deckLabel} · <strong className="text-sky-300">{nearNpc.defaultFormat === 'FFA4' ? '1v1v1v1' : nearNpc.defaultFormat}</strong></span>
              <span className="tracking-tight text-amber-300">{'★'.repeat(nearNpc.stars)}{'☆'.repeat(Math.max(0, 6 - nearNpc.stars))}</span>
            </div>
            <button onClick={() => router.push(`/duel?npcId=${nearNpc.id}&format=${nearNpc.defaultFormat}&mtgFormat=${mapFormat}&stars=${nearNpc.stars}&autostart=1`)} className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 py-2 text-sm font-bold shadow-[0_0_16px_rgba(245,158,11,0.35)] transition hover:scale-[1.02] hover:from-amber-500 hover:to-orange-500"><Swords size={16} />Duelar {nearNpc.defaultFormat === 'FFA4' ? '1v1v1v1' : nearNpc.defaultFormat} ({nearNpc.stars}★)</button>
          </div>
        )}
        <button onClick={() => setShowPad(v => !v)} className="absolute bottom-4 right-4 rounded-full bg-slate-800/90 p-2 text-xs"><Layers size={16} /></button>
        {showPad && (
          <div className="absolute bottom-16 left-4 grid grid-cols-3 gap-1">
            <div /><button onClick={() => move(0, -1)} className="rounded bg-slate-800/90 p-2"><ArrowUp size={18} /></button><div />
            <button onClick={() => move(-1, 0)} className="rounded bg-slate-800/90 p-2"><ArrowLeft size={18} /></button>
            <button onClick={() => move(0, 1)} className="rounded bg-slate-800/90 p-2"><ArrowDown size={18} /></button>
            <button onClick={() => move(1, 0)} className="rounded bg-slate-800/90 p-2"><ArrowRight size={18} /></button>
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}
export default TibiaPerimMap;