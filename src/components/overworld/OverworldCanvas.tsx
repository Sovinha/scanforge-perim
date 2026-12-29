'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Landmark,
  Lock,
  MapPin,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  ALL_CARDS,
  ALL_GEARS,
  ALL_REGIONS,
  ARCHETYPES_BY_ID,
  LOCATIONS_BY_ID,
  REGIONS_BY_ID,
  resolveAdaptiveRivalNpc,
} from '@/engine/catalog';
import { calculateScanRisk, rollScan } from '@/engine/scanner';
import { MTG_FORMATS_BY_ID, getNpcFormatId } from '@/engine/formats';
import {
  getCharacterPortraitUrl,
  getRegionMapArtUrl,
  isOfficialMtgCard,
} from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import type {
  CardDef,
  GearDef,
  RegionDef,
  RegionNpcDef,
  RiskLevel,
  ScanInstance,
  ScanRiskResult,
  ScanZoneDef,
} from '@/engine/types';
import { PixelArtBadge } from '@/components/pixel/PixelArtBadge';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { loadWithArtCopy } from '@/components/ui/ArtFallback';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';

const GRID_COLS = 17;
const GRID_ROWS = 12;
const TILE_PX = 48; // 816x576 internal logical space

const RANDOM_ANOMALY_NAMES = [
  'Fenda de Éter Instável',
  'Sinal de Relíquia Oculta',
  'Eco Dimensional',
  'Nódulo de Mana Selvagem',
  'Pulso Prisma Errante',
  'Fissura de Artefato',
];

type ConsoleTab = 'RADAR' | 'NPCS' | 'PORTALS';
type BiomeFxKind = 'EMBERS' | 'SPORES' | 'MIST' | 'SPARKS';

function getBiomeFxKind(region: RegionDef): BiomeFxKind {
  const key = `${region.id} ${region.name} ${region.biome}`.toLowerCase();
  if (
    key.includes('magma') ||
    key.includes('montanha') ||
    key.includes('vulc') ||
    key.includes('fogo') ||
    key.includes('mountain') ||
    key.includes('rakdos') ||
    key.includes('gruul') ||
    key.includes('boros') ||
    key.includes('izzet')
  ) {
    return 'EMBERS';
  }
  if (
    key.includes('floresta') ||
    key.includes('selva') ||
    key.includes('forest') ||
    key.includes('bosque') ||
    key.includes('selesnya')
  ) {
    return 'SPORES';
  }
  if (
    key.includes('pântano') ||
    key.includes('pantano') ||
    key.includes('swamp') ||
    key.includes('necro') ||
    key.includes('dimir') ||
    key.includes('golgari') ||
    key.includes('orzhov')
  ) {
    return 'MIST';
  }
  return 'SPARKS';
}

function getNpcDifficultyStars(npc: RegionNpcDef, totalWins: number): number {
  if (npc.isRival) return Math.min(6, Math.max(2, Math.floor(totalWins / 2) + 2));
  const profile = npc.aiProfile.toUpperCase();
  if (profile.includes('BOSS') || profile.includes('MASTER')) return 6;
  if (profile.includes('CONTROL') || profile.includes('COMBO')) return 4;
  if (profile.includes('MIDRANGE') || profile.includes('TEMPO')) return 3;
  if (profile.includes('AGGRO')) return 2;
  return Math.max(1, Math.min(6, Math.round(npc.rewardGold / 25)));
}

function spawnRandomScanAnomalies(region: RegionDef, count = 4): ScanZoneDef[] {
  const occupied = new Set<string>();
  for (const p of region.portals) occupied.add(`${p.gridX},${p.gridY}`);
  for (const n of region.npcs) occupied.add(`${n.gridX},${n.gridY}`);
  occupied.add('8,8');

  const risks: RiskLevel[] =
    region.category === 'RIFT'
      ? ['MEDIUM', 'HIGH', 'EXTREME']
      : region.category === 'GUILD'
        ? ['LOW', 'MEDIUM', 'HIGH']
        : ['LOW', 'MEDIUM', 'HIGH'];

  const zones: ScanZoneDef[] = [];
  let tries = 0;
  while (zones.length < count && tries < 120) {
    tries += 1;
    const gx = 2 + Math.floor(Math.random() * (GRID_COLS - 4));
    const gy = 2 + Math.floor(Math.random() * (GRID_ROWS - 4));
    const key = `${gx},${gy}`;
    if (occupied.has(key)) continue;
    occupied.add(key);

    const risk = risks[Math.floor(Math.random() * risks.length)];
    const label =
      RANDOM_ANOMALY_NAMES[
        Math.floor(Math.random() * RANDOM_ANOMALY_NAMES.length)
      ];
    zones.push({
      id: `anom_${region.id}_${Date.now().toString(36)}_${zones.length}`,
      label,
      gridX: gx,
      gridY: gy,
      riskLevel: risk,
      targetTypes: ['LAND', 'CREATURE', 'INSTANT', 'SORCERY', 'ARTIFACT'],
      canDropGear: risk === 'HIGH' || risk === 'EXTREME',
      biome: region.biome,
    });
  }
  return zones;
}

interface ScanModalState {
  zone: ScanZoneDef;
  scanning: boolean;
  riskResult?: ScanRiskResult;
  capturedScan?: ScanInstance;
  capturedCard?: CardDef;
  droppedGear?: GearDef;
  bonusGold?: number;
  bonusBoosterToken?: boolean;
  ambushStars?: number;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  alphaBase: number;
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  border?: string
) {
  ctx.font = '700 9.5px Inter, system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 7;
  const w = metrics.width + padX * 2;
  const h = 16;
  const x = cx - w / 2;

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + h / 2 + 0.5);
}

const RISK_STYLE: Record<RiskLevel, string> = {
  LOW: 'border-sky-400/45 bg-sky-950/75 text-sky-200',
  MEDIUM: 'border-amber-400/45 bg-amber-950/75 text-amber-200',
  HIGH: 'border-orange-400/55 bg-orange-950/80 text-orange-200',
  EXTREME: 'border-rose-400/60 bg-rose-950/85 text-rose-200',
};

const RISK_LABEL = { LOW: 'Baixo', MEDIUM: 'Médio', HIGH: 'Alto', EXTREME: 'Extremo' } as const;

const RISK_HEX: Record<RiskLevel, string> = {
  LOW: '#5ec2e6',
  MEDIUM: '#d6a954',
  HIGH: '#fb923c',
  EXTREME: '#fb7185',
};

const RISK_RADIUS_SCALE: Record<RiskLevel, number> = {
  LOW: 0.9,
  MEDIUM: 1.08,
  HIGH: 1.25,
  EXTREME: 1.42,
};

const PLAYER_AVATARS = [
  { id: 'jace', label: 'Jace', scryfallName: 'Jace, the Mind Sculptor' },
  { id: 'chandra', label: 'Chandra', scryfallName: 'Chandra, Torch of Defiance' },
  { id: 'liliana', label: 'Liliana', scryfallName: 'Liliana, Dreadhorde General' },
  { id: 'gideon', label: 'Gideon', scryfallName: 'Gideon Blackblade' },
  { id: 'nissa', label: 'Nissa', scryfallName: 'Nissa, Who Shakes the World' },
  { id: 'elspeth', label: 'Elspeth', scryfallName: 'Elspeth Resplendent' },
] as const;

export function OverworldCanvas() {
  const router = useRouter();

  const currentRegionId = useGameStore((state) => state.currentRegionId);
  const unlockedRegionIds = useGameStore((state) => state.unlockedRegionIds);
  const defeatedNpcIds = useGameStore((state) => state.defeatedNpcIds);
  const ownedGearIds = useGameStore((state) => state.ownedGearIds);
  const totalDuelWins = useGameStore((state) => state.totalDuelWins);
  const rivalWins = useGameStore((state) => state.rivalWins);
  const playerAvatarId = useGameStore((state) => state.playerAvatarId);
  const setPlayerAvatarId = useGameStore((state) => state.setPlayerAvatarId);

  const setCurrentRegion = useGameStore((state) => state.setCurrentRegion);
  const addGold = useGameStore((state) => state.addGold);
  const spendGold = useGameStore((state) => state.spendGold);
  const addScan = useGameStore((state) => state.addScan);
  const addScanShards = useGameStore((state) => state.addScanShards);
  const addBoosterTokens = useGameStore((state) => state.addBoosterTokens);
  const grantGear = useGameStore((state) => state.grantGear);

  const region = useMemo(
    () => REGIONS_BY_ID.get(currentRegionId) ?? ALL_REGIONS[0],
    [currentRegionId]
  );

  const regionLocation = LOCATIONS_BY_ID.get(region.defaultLocationId);
  const biomeFx = useMemo(() => getBiomeFxKind(region), [region]);

  const [consoleOpen, setConsoleOpen] = useState(() => window.innerWidth >= 1024);
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>('RADAR');
  const [playerPos, setPlayerPos] = useState<{ x: number; y: number }>({
    x: 8,
    y: 8,
  });
  const [facing, setFacing] = useState<'UP' | 'DOWN' | 'LEFT' | 'RIGHT'>('UP');
  const [transitioning, setTransitioning] = useState(false);
  const [warpFlashKey, setWarpFlashKey] = useState(0);
  const [selectedNpc, setSelectedNpc] = useState<RegionNpcDef | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [scanModal, setScanModal] = useState<ScanModalState | null>(null);
  const [ambushNpc, setAmbushNpc] = useState<RegionNpcDef | null>(null);
  const [activeAnomalies, setActiveAnomalies] = useState<ScanZoneDef[]>(
    () => region.scanZones
  );
  const [recentScans, setRecentScans] = useState<
    Array<{ label: string; quality: string }>
  >([]);

  // Live NPC patrol & aggro chase positions (moves smoothly on canvas!)
  const npcRuntimeRef = useRef<
    Map<
      string,
      {
        homeX: number;
        homeY: number;
        x: number;
        y: number;
        renderX: number;
        renderY: number;
        alert: boolean;
        cooldownUntil: number;
      }
    >
  >(new Map());
  const scanPulseRef = useRef<{ x: number; y: number; startedAt: number } | null>(
    null
  );

  useEffect(() => {
    const map = new Map<
      string,
      {
        homeX: number;
        homeY: number;
        x: number;
        y: number;
        renderX: number;
        renderY: number;
        alert: boolean;
        cooldownUntil: number;
      }
    >();
    for (const npc of region.npcs) {
      map.set(npc.id, {
        homeX: npc.gridX,
        homeY: npc.gridY,
        x: npc.gridX,
        y: npc.gridY,
        renderX: npc.gridX,
        renderY: npc.gridY,
        alert: false,
        cooldownUntil: 0,
      });
    }
    npcRuntimeRef.current = map;
    setAmbushNpc(null);
  }, [region]);

  const [showAvatarPicker, setShowAvatarPicker] = useState(false);

  // Cache real NPC & Player portraits as HTMLImageElements for crisp canvas medallions
  const portraitCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const activePlayerAvatar = useMemo(
    () =>
      PLAYER_AVATARS.find((a) => a.id === playerAvatarId) ?? PLAYER_AVATARS[0],
    [playerAvatarId]
  );

  useEffect(() => {
    const key = `player_${activePlayerAvatar.id}`;
    if (portraitCacheRef.current.has(key)) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    loadWithArtCopy(img, getCharacterPortraitUrl(activePlayerAvatar.id, activePlayerAvatar.scryfallName));
    img.onload = () => {
      portraitCacheRef.current.set(key, img);
    };
  }, [activePlayerAvatar]);

  useEffect(() => {
    for (const npc of region.npcs) {
      const key = npc.id || npc.name;
      if (portraitCacheRef.current.has(key)) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      loadWithArtCopy(img, getCharacterPortraitUrl(key));
      img.onload = () => {
        portraitCacheRef.current.set(key, img);
      };
    }
  }, [region.npcs]);

  useEffect(() => {
    setActiveAnomalies(spawnRandomScanAnomalies(region, 4));
  }, [region]);

  const respawnAnomalies = useCallback(() => {
    playSfx('SCAN_SWEEP');
    const fresh = spawnRandomScanAnomalies(region, 4);
    setActiveAnomalies(fresh);
    setNotice(
      `Radar recalibrado: ${fresh.length} novos sinais em ${region.name}.`
    );
  }, [region]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetPosRef = useRef<{ x: number; y: number }>({ x: 8, y: 8 });
  const renderPosRef = useRef<{ x: number; y: number }>({ x: 8, y: 8 });
  const facingRef = useRef<'UP' | 'DOWN' | 'LEFT' | 'RIGHT'>('UP');
  const walkQueueRef = useRef<Array<{ x: number; y: number }>>([]);
  const pendingInteractRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    targetPosRef.current = playerPos;
  }, [playerPos]);

  useEffect(() => {
    facingRef.current = facing;
  }, [facing]);

  const nearestAnomaly = useMemo(() => {
    if (activeAnomalies.length === 0) return null;
    let best = activeAnomalies[0];
    let bestDist = Infinity;
    for (const z of activeAnomalies) {
      const d = Math.abs(z.gridX - playerPos.x) + Math.abs(z.gridY - playerPos.y);
      if (d < bestDist) {
        bestDist = d;
        best = z;
      }
    }
    return best;
  }, [activeAnomalies, playerPos.x, playerPos.y]);

  const isRegionUnlocked = useCallback(
    (regionId: string) => {
      const target = REGIONS_BY_ID.get(regionId);
      if (!target) return false;
      return (
        target.unlockWinsRequired <= totalDuelWins ||
        unlockedRegionIds.includes(regionId)
      );
    },
    [totalDuelWins, unlockedRegionIds]
  );

  const travelToRegion = useCallback(
    (targetRegionId: string) => {
      const target = REGIONS_BY_ID.get(targetRegionId);
      if (!target) return;
      if (!isRegionUnlocked(targetRegionId)) {
        playSfx('SCAN_ALERT');
        setNotice(
          `Portal selado: vença ${target.unlockWinsRequired} duelo(s) para liberar ${target.name}.`
        );
        return;
      }

      playSfx('PORTAL');
      setTransitioning(true);
      setWarpFlashKey((k) => k + 1);
      setSelectedNpc(null);
      setNotice(`Viajando para ${target.name}...`);

      setTimeout(() => {
        setCurrentRegion(targetRegionId);
        setPlayerPos({ x: 8, y: 8 });
        walkQueueRef.current = [];
        pendingInteractRef.current = null;
        renderPosRef.current = { x: 8, y: 8 };
        targetPosRef.current = { x: 8, y: 8 };
        setFacing('UP');
        setTransitioning(false);
        setNotice(`${target.name} · ${target.description}`);
      }, 260);
    },
    [isRegionUnlocked, setCurrentRegion]
  );

  const triggerScanZone = useCallback(
    (zone: ScanZoneDef) => {
      playSfx('SCAN_SWEEP');
      scanPulseRef.current = {
        x: zone.gridX,
        y: zone.gridY,
        startedAt: performance.now(),
      };
      // Scanning emits an Ether Pulse that alerts nearby NPCs!
      for (const npc of region.npcs) {
        const rt = npcRuntimeRef.current.get(npc.id);
        if (!rt) continue;
        const d =
          Math.abs(rt.x - zone.gridX) + Math.abs(rt.y - zone.gridY);
        if (d <= 6) {
          rt.alert = true;
        }
      }
      setScanModal({ zone, scanning: true });

      setTimeout(() => {
        const riskResult = calculateScanRisk(zone.riskLevel);
        setActiveAnomalies((prev) => {
          const remaining = prev.filter((z) => z.id !== zone.id);
          if (remaining.length <= 1) {
            return spawnRandomScanAnomalies(region, 4);
          }
          return remaining;
        });

        if (riskResult.outcome === 'SUCCESS') {
          playSfx('SCAN_SUCCESS');
          const roll = Math.random();
          const officialPool = ALL_CARDS.filter((c) =>
            isOfficialMtgCard(c.id)
          );
          const regionalPool = officialPool.filter(
            (c) => c.regionTag === region.id
          );
          const relicPool = officialPool.filter(
            (c) => c.tierCap === 'MYTHIC' || c.tierCap === 'RELIC'
          );

          let pool = officialPool;
          if (roll < 0.14 && relicPool.length > 0) {
            pool = relicPool;
          } else if (roll < 0.62 && regionalPool.length > 0) {
            pool = regionalPool;
          }

          const picked =
            pool[Math.floor(Math.random() * pool.length)] ?? ALL_CARDS[0];
          const newScan = rollScan(picked, zone.biome);
          addScan(newScan);

          const bonusGold =
            Math.random() < 0.45
              ? 12 + Math.floor(Math.random() * 28)
              : undefined;
          if (bonusGold) addGold(bonusGold);

          // High-impact Scan reward: HIGH (45%) and EXTREME (100%) grant a free Booster Ticket!
          const bonusBoosterToken =
            zone.riskLevel === 'EXTREME' ||
            (zone.riskLevel === 'HIGH' && Math.random() < 0.45);
          if (bonusBoosterToken) addBoosterTokens(1);

          let droppedGear: GearDef | undefined;
          if (zone.canDropGear && Math.random() < 0.35) {
            const unowned = ALL_GEARS.filter(
              (g) => !ownedGearIds.includes(g.id)
            );
            if (unowned.length > 0) {
              droppedGear = unowned[Math.floor(Math.random() * unowned.length)];
              grantGear(droppedGear.id);
            }
          }

          setRecentScans((prev) => [
            { label: picked.name, quality: newScan.quality },
            ...prev.slice(0, 5),
          ]);

          setScanModal({
            zone,
            scanning: false,
            riskResult,
            capturedScan: newScan,
            capturedCard: picked,
            droppedGear,
            bonusGold,
            bonusBoosterToken,
          });
          return;
        }

        const ambushStars =
          riskResult.outcome === 'ALERT'
            ? 1 + Math.floor(Math.random() * 5)
            : undefined;

        if (riskResult.outcome === 'ALERT') {
          playSfx('SCAN_ALERT');
        } else {
          playSfx('MANA');
        }

        if (riskResult.shardsGained > 0) {
          addScanShards(riskResult.shardsGained);
        }

        setScanModal({
          zone,
          scanning: false,
          riskResult,
          ambushStars,
        });
      }, 420);
    },
    [addBoosterTokens, addGold, addScan, addScanShards, grantGear, ownedGearIds, region]
  );

  const interactAt = useCallback(
    (tx: number, ty: number) => {
      const npc = region.npcs.find((n) => n.gridX === tx && n.gridY === ty);
      if (npc) {
        playSfx('CLICK');
        setSelectedNpc(npc);
        setConsoleOpen(true);
        setConsoleTab('NPCS');
        setNotice(`${npc.name}: "${npc.dialogue}"`);
        return true;
      }

      const portal = region.portals.find(
        (p) => p.gridX === tx && p.gridY === ty
      );
      if (portal) {
        travelToRegion(portal.targetRegionId);
        return true;
      }

      const zone = activeAnomalies.find(
        (z) => z.gridX === tx && z.gridY === ty
      );
      if (zone) {
        triggerScanZone(zone);
        return true;
      }

      return false;
    },
    [activeAnomalies, region.npcs, region.portals, travelToRegion, triggerScanZone]
  );

  const movePlayer = useCallback(
    (dx: number, dy: number, clearQueue = true) => {
      if (transitioning || scanModal) return;
      if (clearQueue) {
        walkQueueRef.current = [];
        pendingInteractRef.current = null;
      }

      if (dx < 0) setFacing('LEFT');
      else if (dx > 0) setFacing('RIGHT');
      else if (dy < 0) setFacing('UP');
      else if (dy > 0) setFacing('DOWN');

      setPlayerPos((prev) => {
        const nx = prev.x + dx;
        const ny = prev.y + dy;

        if (nx <= 0 || nx >= GRID_COLS - 1 || ny <= 0 || ny >= GRID_ROWS - 1) {
          return prev;
        }

        const hitNpc = region.npcs.find((n) => n.gridX === nx && n.gridY === ny);
        if (hitNpc) {
          playSfx('CLICK');
          setSelectedNpc(hitNpc);
          setConsoleOpen(true);
          setConsoleTab('NPCS');
          setNotice(`${hitNpc.name}: "${hitNpc.dialogue}"`);
          return prev;
        }

        setSelectedNpc(null);

        const hitPortal = region.portals.find(
          (p) => p.gridX === nx && p.gridY === ny
        );
        if (hitPortal) {
          setTimeout(() => travelToRegion(hitPortal.targetRegionId), 110);
        }

        const hitZone = activeAnomalies.find(
          (z) => z.gridX === nx && z.gridY === ny
        );
        if (hitZone) {
          setNotice(
            `Sinal detectado: ${hitZone.label} (risco ${RISK_LABEL[hitZone.riskLevel].toLowerCase()}) — pressione [ESPAÇO] para escanear!`
          );
        }

        return { x: nx, y: ny };
      });
    },
    [
      activeAnomalies,
      region.npcs,
      region.portals,
      scanModal,
      transitioning,
      travelToRegion,
    ]
  );

  const interactNearby = useCallback(() => {
    if (scanModal || transitioning) return;
    if (interactAt(playerPos.x, playerPos.y)) return;

    const deltas: Record<'UP' | 'DOWN' | 'LEFT' | 'RIGHT', [number, number]> = {
      UP: [0, -1],
      DOWN: [0, 1],
      LEFT: [-1, 0],
      RIGHT: [1, 0],
    };
    const [fdx, fdy] = deltas[facing];
    if (interactAt(playerPos.x + fdx, playerPos.y + fdy)) return;

    for (const [dx, dy] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ]) {
      if (interactAt(playerPos.x + dx, playerPos.y + dy)) return;
    }
    setNotice('Aproxime-se ou clique em um Portal, NPC ou Sinal no mapa.');
  }, [facing, interactAt, playerPos.x, playerPos.y, scanModal, transitioning]);

  const scanNearestSignal = useCallback(() => {
    if (scanModal || transitioning) return;
    const onTile = activeAnomalies.find(
      (z) => z.gridX === playerPos.x && z.gridY === playerPos.y
    );
    if (onTile) {
      triggerScanZone(onTile);
      return;
    }
    if (nearestAnomaly) {
      triggerScanZone(nearestAnomaly);
    } else {
      respawnAnomalies();
    }
  }, [
    activeAnomalies,
    nearestAnomaly,
    playerPos.x,
    playerPos.y,
    respawnAnomalies,
    scanModal,
    transitioning,
    triggerScanZone,
  ]);

  // Keyboard shortcuts: WASD/Arrows move, E interact, Space scan, R recalibrate
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        movePlayer(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        movePlayer(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        movePlayer(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        movePlayer(1, 0);
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
        e.preventDefault();
        interactNearby();
      } else if (e.key === ' ') {
        e.preventDefault();
        scanNearestSignal();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        respawnAnomalies();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [interactNearby, movePlayer, respawnAnomalies, scanNearestSignal]);

  // Smooth NPC Patrol & Aggro Chase Loop (makes map tense & alive!)
  useEffect(() => {
    const chaseTimer = window.setInterval(() => {
      if (transitioning || scanModal || ambushNpc) return;
      const now = Date.now();
      const px = targetPosRef.current.x;
      const py = targetPosRef.current.y;

      for (const npc of region.npcs) {
        const rt = npcRuntimeRef.current.get(npc.id);
        if (!rt || now < rt.cooldownUntil) continue;

        const dist = Math.abs(px - rt.x) + Math.abs(py - rt.y);
        // Aggro radius: 3 tiles normally, 5 tiles for Rivals
        const aggroRange = npc.isRival ? 5 : 3;
        if (dist <= aggroRange) {
          rt.alert = true;
        } else if (dist > aggroRange + 3) {
          rt.alert = false;
        }

        if (rt.alert) {
          // Move 1 step closer to player
          if (dist <= 1) {
            playSfx('SCAN_ALERT');
            setAmbushNpc(npc);
            setNotice(`⚠️ ${npc.name} te interceptou! Prepare-se para duelar!`);
            walkQueueRef.current = [];
            break;
          }
          const dx = px - rt.x;
          const dy = py - rt.y;
          if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) {
            rt.x += Math.sign(dx);
          } else if (dy !== 0) {
            rt.y += Math.sign(dy);
          }
        } else {
          // Gentle patrol step around home position
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [0, 0],
            [0, 0],
          ];
          const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
          const nx = rt.x + dx;
          const ny = rt.y + dy;
          if (
            nx >= 2 &&
            nx <= GRID_COLS - 3 &&
            ny >= 2 &&
            ny <= GRID_ROWS - 3 &&
            Math.abs(nx - rt.homeX) + Math.abs(ny - rt.homeY) <= 2
          ) {
            rt.x = nx;
            rt.y = ny;
          }
        }
      }
    }, 680);

    return () => window.clearInterval(chaseTimer);
  }, [ambushNpc, region.npcs, scanModal, transitioning]);

  // Smooth BFS path follower
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (transitioning || scanModal) return;
      if (walkQueueRef.current.length === 0) {
        if (pendingInteractRef.current) {
          const target = pendingInteractRef.current;
          pendingInteractRef.current = null;
          interactAt(target.x, target.y);
        }
        return;
      }

      const nextStep = walkQueueRef.current.shift();
      if (!nextStep) return;
      const dx = nextStep.x - targetPosRef.current.x;
      const dy = nextStep.y - targetPosRef.current.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        movePlayer(dx, dy, false);
      } else {
        walkQueueRef.current = [];
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [interactAt, movePlayer, scanModal, transitioning]);

  // Rich Living Map Renderer (60fps Canvas over official MTG landscape art)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = GRID_COLS * TILE_PX;
    const height = GRID_ROWS * TILE_PX;

    const particleCount = biomeFx === 'MIST' ? 18 : 34;
    const particles: AmbientParticle[] = Array.from(
      { length: particleCount },
      (_, i) => ({
        x: ((i * 89) % (width - 64)) + 32,
        y: ((i * 53) % (height - 64)) + 32,
        vx:
          biomeFx === 'MIST'
            ? 0.22 + (i % 3) * 0.08
            : biomeFx === 'EMBERS'
              ? ((i % 5) - 2) * 0.16
              : ((i % 5) - 2) * 0.12,
        vy:
          biomeFx === 'EMBERS'
            ? -0.35 - (i % 4) * 0.12
            : biomeFx === 'MIST'
              ? ((i % 3) - 1) * 0.04
              : biomeFx === 'SPORES'
                ? -0.14 - (i % 3) * 0.05
                : -0.18 + (i % 2) * 0.05,
        r:
          biomeFx === 'MIST'
            ? 24 + (i % 4) * 12
            : biomeFx === 'EMBERS'
              ? 1.4 + (i % 3) * 0.85
              : 1.5 + (i % 3) * 0.75,
        phase: i * 0.71,
        alphaBase: biomeFx === 'MIST' ? 0.05 : 0.22,
      })
    );

    let rafId = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const t = (now - startTime) / 1000;
      ctx.imageSmoothingEnabled = true;

      const rp = renderPosRef.current;
      const tp = targetPosRef.current;
      rp.x += (tp.x - rp.x) * 0.24;
      rp.y += (tp.y - rp.y) * 0.24;
      const isMoving =
        Math.abs(tp.x - rp.x) > 0.03 || Math.abs(tp.y - rp.y) > 0.03;

      const midX = width / 2;
      const midY = height / 2;

      ctx.clearRect(0, 0, width, height);

      // Atmospheric darkness + lantern spotlight following the player (kills flat wallpaper look!)
      const pLightX = rp.x * TILE_PX + TILE_PX / 2;
      const pLightY = rp.y * TILE_PX + TILE_PX / 2;
      const fogGrad = ctx.createRadialGradient(
        pLightX,
        pLightY,
        46,
        pLightX,
        pLightY,
        width * 0.62
      );
      fogGrad.addColorStop(0, 'rgba(8, 12, 18, 0.0)');
      fogGrad.addColorStop(0.38, 'rgba(8, 11, 18, 0.22)');
      fogGrad.addColorStop(0.75, 'rgba(5, 7, 13, 0.52)');
      fogGrad.addColorStop(1, 'rgba(3, 5, 10, 0.78)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle drifting volumetric light shafts across the plane
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 3; i += 1) {
        const beamX = ((width * 0.25 * (i + 1) + t * 14 * (i % 2 === 0 ? 1 : 0.7)) % (width + 200)) - 100;
        const beamGrad = ctx.createLinearGradient(beamX, 0, beamX + 120, height);
        beamGrad.addColorStop(0, `${region.accentColor}14`);
        beamGrad.addColorStop(0.5, 'rgba(255, 240, 200, 0.04)');
        beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(beamX, 0);
        ctx.lineTo(beamX + 110, 0);
        ctx.lineTo(beamX + 260, height);
        ctx.lineTo(beamX + 130, height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Engraved perspective war-table contour rings anchored to the ground
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 207, 132, 0.14)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(midX, midY + 12, 220, 128, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242, 207, 132, 0.09)';
      ctx.setLineDash([6, 12]);
      ctx.beginPath();
      ctx.ellipse(midX, midY + 12, 310, 180, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Live Ether Pulse wave when player triggers a Scan
      if (scanPulseRef.current) {
        const age = (performance.now() - scanPulseRef.current.startedAt) / 1000;
        if (age < 1.2) {
          const sx = scanPulseRef.current.x * TILE_PX + TILE_PX / 2;
          const sy = scanPulseRef.current.y * TILE_PX + TILE_PX / 2;
          ctx.save();
          ctx.strokeStyle = '#5ec2e6';
          ctx.globalAlpha = (1 - age / 1.2) * 0.85;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(sx, sy, 20 + age * 280, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          scanPulseRef.current = null;
        }
      }

      // Subtle glowing dotted trails integrated into terrain (no ugly brown ribbon!)
      ctx.save();
      ctx.lineCap = 'round';
      for (const pt of [
        ...region.portals.map((p) => ({
          x: p.gridX * TILE_PX + TILE_PX / 2,
          y: p.gridY * TILE_PX + TILE_PX / 2,
        })),
        ...region.npcs.map((n) => ({
          x: n.gridX * TILE_PX + TILE_PX / 2,
          y: n.gridY * TILE_PX + TILE_PX / 2,
        })),
      ]) {
        const ctrlX = (midX + pt.x) / 2 + (pt.y - midY) * 0.1;
        const ctrlY = (midY + pt.y) / 2 - (pt.x - midX) * 0.1;

        // Soft warm outer glow
        ctx.strokeStyle = 'rgba(242, 207, 132, 0.11)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(midX, midY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, pt.x, pt.y);
        ctx.stroke();

        // Integrated golden cartographic dashes
        ctx.strokeStyle = 'rgba(242, 207, 132, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 9]);
        ctx.lineDashOffset = -t * 7;
        ctx.beginPath();
        ctx.moveTo(midX, midY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, pt.x, pt.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Delicate central compass ring
      ctx.strokeStyle = 'rgba(242, 207, 132, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(midX, midY, 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `${region.accentColor}44`;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.arc(midX, midY, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Active walk waypoint trail
      if (walkQueueRef.current.length > 0) {
        ctx.save();
        for (let i = 0; i < walkQueueRef.current.length; i += 1) {
          const step = walkQueueRef.current[i];
          const sx = step.x * TILE_PX + TILE_PX / 2;
          const sy = step.y * TILE_PX + TILE_PX / 2;
          const isLast = i === walkQueueRef.current.length - 1;
          ctx.fillStyle = isLast
            ? 'rgba(242, 207, 132, 0.92)'
            : 'rgba(242, 207, 132, 0.36)';
          ctx.beginPath();
          ctx.arc(sx, sy, isLast ? 4.5 : 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Portals (Arcane Stargates)
      for (const portal of region.portals) {
        const cx = portal.gridX * TILE_PX + TILE_PX / 2;
        const cy = portal.gridY * TILE_PX + TILE_PX / 2;
        const unlocked = isRegionUnlocked(portal.targetRegionId);
        const tint = unlocked ? portal.colorTint : '#64748b';

        const bloom = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
        bloom.addColorStop(0, `${tint}66`);
        bloom.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * (unlocked ? 0.95 : 0.14));
        ctx.strokeStyle = tint;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, 11);
        core.addColorStop(0, unlocked ? '#fffaf0' : '#cbd5e1');
        core.addColorStop(0.55, tint);
        core.addColorStop(1, '#070a10');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          10.5 + Math.sin(t * 2.7 + portal.gridX) * 1.1,
          0,
          Math.PI * 2
        );
        ctx.fill();

        drawRoundedPill(
          ctx,
          cx,
          cy + 19,
          unlocked ? portal.label : 'Selado',
          'rgba(9, 12, 18, 0.9)',
          unlocked ? '#f6e4ba' : '#94a3b8',
          unlocked ? `${tint}99` : 'rgba(148,163,184,0.35)'
        );
      }

      // Scan Signals (Animated Crystals + Rising Particles + Rarity Pulse)
      for (const zone of activeAnomalies) {
        const cx = zone.gridX * TILE_PX + TILE_PX / 2;
        const cy = zone.gridY * TILE_PX + TILE_PX / 2;
        const riskColor = RISK_HEX[zone.riskLevel];
        const scale = RISK_RADIUS_SCALE[zone.riskLevel];
        const hover = Math.sin(t * 3.1 + zone.gridX) * 2.4;

        // Expanding radial pulse proportional to rarity
        const wave = (t * (0.65 + (scale - 0.9) * 0.6) + zone.gridX * 0.23) % 1;
        ctx.strokeStyle = riskColor;
        ctx.globalAlpha = (1 - wave) * 0.8;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, 6 + wave * 20 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Vertical Loot-Beam Light Pillar proportional to rarity
        const beamH = 44 * scale;
        const pillarGrad = ctx.createLinearGradient(cx, cy + 6, cx, cy - beamH);
        pillarGrad.addColorStop(0, `${riskColor}66`);
        pillarGrad.addColorStop(0.55, `${riskColor}24`);
        pillarGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pillarGrad;
        ctx.fillRect(cx - 7 * scale, cy - beamH, 14 * scale, beamH + 6);

        // Soft aura
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20 * scale);
        glow.addColorStop(0, `${riskColor}66`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 20 * scale, 0, Math.PI * 2);
        ctx.fill();

        // Faceted glowing crystal diamond
        ctx.save();
        ctx.translate(cx, cy + hover);
        ctx.fillStyle = riskColor;
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 11);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();

        // Bright inner facet
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(3.5, -1);
        ctx.lineTo(0, 2);
        ctx.lineTo(-3.5, -1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Rising mini sparks around the crystal
        for (let s = 0; s < 3; s += 1) {
          const sp = (t * 0.9 + s * 0.33 + zone.gridY * 0.1) % 1;
          const sx = cx + Math.sin(t * 2.5 + s * 2.1) * 9;
          const sy = cy + 6 - sp * 22;
          ctx.fillStyle = riskColor;
          ctx.globalAlpha = (1 - sp) * 0.85;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        drawRoundedPill(
          ctx,
          cx,
          cy - 30,
          `✦ ${RISK_LABEL[zone.riskLevel]}`,
          'rgba(9, 12, 18, 0.9)',
          riskColor,
          `${riskColor}88`
        );
      }

      // NPCs (Metallic Portrait Medallions with Live Patrol, Aggro Vision Ring & Alert !)
      for (const npc of region.npcs) {
        const rt = npcRuntimeRef.current.get(npc.id);
        if (rt) {
          rt.renderX += (rt.x - rt.renderX) * 0.14;
          rt.renderY += (rt.y - rt.renderY) * 0.14;
        }
        const cx = (rt ? rt.renderX : npc.gridX) * TILE_PX + TILE_PX / 2;
        const cy = (rt ? rt.renderY : npc.gridY) * TILE_PX + TILE_PX / 2;
        const isAlert = Boolean(rt?.alert);
        const bob = Math.sin(t * (isAlert ? 5.2 : 2.2) + npc.gridX) * (isAlert ? 2.1 : 1.1);
        const defeated = defeatedNpcIds.includes(npc.id);
        const stars = getNpcDifficultyStars(npc, totalDuelWins);
        const ringColor = isAlert
          ? '#fb7185'
          : npc.isRival
            ? '#fb7185'
            : defeated
              ? '#4ade80'
              : stars >= 5
                ? '#f59e0b'
                : '#c99a45';

        // Visible aggro/vision ring around NPC
        ctx.save();
        ctx.strokeStyle = isAlert
          ? 'rgba(251, 113, 133, 0.5)'
          : 'rgba(201, 154, 69, 0.16)';
        ctx.fillStyle = isAlert
          ? 'rgba(244, 63, 94, 0.08)'
          : 'rgba(201, 154, 69, 0.025)';
        ctx.lineWidth = isAlert ? 2 : 1;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, (npc.isRival ? 115 : 82), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Ground contact shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 20, 16, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Difficulty aura ring on ground
        ctx.strokeStyle = `${ringColor}88`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy + 19,
          17 + Math.sin(t * 2.8 + npc.gridY) * 1.5,
          6.5,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        // Medallion body with clipped real portrait
        const medR = 16;
        const medY = cy - 1 + bob;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, medY, medR, 0, Math.PI * 2);
        ctx.clip();

        const portrait = portraitCacheRef.current.get(npc.id || npc.name);
        if (portrait && portrait.complete && portrait.naturalWidth > 0) {
          ctx.drawImage(portrait, cx - medR, medY - medR, medR * 2, medR * 2);
        } else {
          const fallbackGrad = ctx.createRadialGradient(
            cx - 4,
            medY - 4,
            2,
            cx,
            medY,
            medR
          );
          fallbackGrad.addColorStop(0, npc.spriteTint);
          fallbackGrad.addColorStop(1, '#10141c');
          ctx.fillStyle = fallbackGrad;
          ctx.fillRect(cx - medR, medY - medR, medR * 2, medR * 2);
        }
        ctx.restore();

        // Outer metallic bronze/gold medallion bezel
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, medY, medR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,244,214,0.45)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(cx, medY, medR - 2, 0, Math.PI * 2);
        ctx.stroke();

        // Integrated nameplate + star badge
        const starStr = '★'.repeat(Math.min(6, stars));
        const shortName = npc.isRival ? 'Rival' : npc.name.split(' ')[0];
        drawRoundedPill(
          ctx,
          cx,
          medY - 34,
          isAlert ? `! ${shortName}` : `${shortName}${defeated ? ' ✓' : ''}`,
          isAlert ? 'rgba(136, 19, 55, 0.95)' : 'rgba(9, 12, 18, 0.92)',
          isAlert
            ? '#fecdd3'
            : npc.isRival
              ? '#fda4af'
              : defeated
                ? '#86efac'
                : '#f6dc9c',
          `${ringColor}aa`
        );
        ctx.font = '700 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = npc.isRival ? '#fb7185' : '#f2cf84';
        ctx.fillText(starStr, cx, medY + 28);
      }

      // Player Avatar (Pulsing Ground Ring + Contact Shadow + Directional Arrow + Emblem)
      const pcx = rp.x * TILE_PX + TILE_PX / 2;
      const pcy = rp.y * TILE_PX + TILE_PX / 2;
      const walkBob = isMoving
        ? Math.abs(Math.sin(t * 16)) * -3.5
        : Math.sin(t * 2.6) * 0.9;

      // Rotating golden astrolabe ring under Player
      ctx.save();
      ctx.translate(pcx, pcy + 16);
      ctx.scale(1, 0.42);
      ctx.rotate(t * 0.9);
      ctx.strokeStyle = 'rgba(242, 207, 132, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Pulsing ground ring
      const pPulse = (t * 0.85) % 1;
      ctx.strokeStyle = '#5ec2e6';
      ctx.globalAlpha = (1 - pPulse) * 0.72;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pcx, pcy + 16, 12 + pPulse * 18, 5 + pPulse * 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Ground glow + contact shadow
      const pAura = ctx.createRadialGradient(pcx, pcy + 14, 2, pcx, pcy + 14, 22);
      pAura.addColorStop(0, 'rgba(94, 194, 230, 0.4)');
      pAura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pAura;
      ctx.beginPath();
      ctx.arc(pcx, pcy + 14, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.beginPath();
      ctx.ellipse(pcx, pcy + 16, 14, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft directional chevron indicator
      const fDir = facingRef.current;
      const dirAngle =
        fDir === 'RIGHT'
          ? 0
          : fDir === 'DOWN'
            ? Math.PI / 2
            : fDir === 'LEFT'
              ? Math.PI
              : -Math.PI / 2;
      ctx.save();
      ctx.translate(pcx, pcy + 14);
      ctx.rotate(dirAngle);
      ctx.fillStyle = '#f2cf84';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(16, -4.5);
      ctx.lineTo(16, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Player real Planeswalker portrait medallion
      const pMedY = pcy - 2 + walkBob;
      const pMedR = 19;
      ctx.save();
      ctx.beginPath();
      ctx.arc(pcx, pMedY, pMedR, 0, Math.PI * 2);
      ctx.clip();

      const pImg = portraitCacheRef.current.get(`player_${activePlayerAvatar.id}`);
      if (pImg && pImg.complete && pImg.naturalWidth > 0) {
        ctx.drawImage(pImg, pcx - pMedR, pMedY - pMedR, pMedR * 2, pMedR * 2);
      } else {
        const pGrad = ctx.createRadialGradient(pcx - 4, pMedY - 6, 2, pcx, pMedY, pMedR);
        pGrad.addColorStop(0, '#8fe2ff');
        pGrad.addColorStop(0.55, '#1d6fa3');
        pGrad.addColorStop(1, '#0c2338');
        ctx.fillStyle = pGrad;
        ctx.fillRect(pcx - pMedR, pMedY - pMedR, pMedR * 2, pMedR * 2);
      }
      ctx.restore();

      // Ornate gold outer crest ring + inner highlight
      ctx.strokeStyle = '#f2cf84';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pcx, pMedY, pMedR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,248,220,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pcx, pMedY, pMedR - 2.5, 0, Math.PI * 2);
      ctx.stroke();

      drawRoundedPill(
        ctx,
        pcx,
        pMedY - 38,
        activePlayerAvatar.label,
        'rgba(9, 12, 18, 0.92)',
        '#f6e4ba',
        'rgba(242, 207, 132, 0.85)'
      );

      // Biome-Specific Atmospheric Particles
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -20) p.y = height + 20;
        if (p.y > height + 20) p.y = -20;
        if (p.x < -30) p.x = width + 30;
        if (p.x > width + 30) p.x = -30;

        if (biomeFx === 'MIST') {
          const mg = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
          mg.addColorStop(0, 'rgba(167, 139, 250, 0.08)');
          mg.addColorStop(1, 'rgba(167, 139, 250, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const alpha =
            p.alphaBase + 0.36 * (0.5 + 0.5 * Math.sin(t * 2.4 + p.phase));
          ctx.fillStyle =
            biomeFx === 'EMBERS'
              ? p.phase % 2 > 1
                ? '#fb923c'
                : '#fcd34d'
              : biomeFx === 'SPORES'
                ? '#86efac'
                : region.accentColor;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    activeAnomalies,
    activePlayerAvatar,
    biomeFx,
    defeatedNpcIds,
    isRegionUnlocked,
    region,
    totalDuelWins,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || transitioning || scanModal) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const gx = Math.floor(((e.clientX - rect.left) * scaleX) / TILE_PX);
    const gy = Math.floor(((e.clientY - rect.top) * scaleY) / TILE_PX);

    if (gx <= 0 || gx >= GRID_COLS - 1 || gy <= 0 || gy >= GRID_ROWS - 1) return;

    const start = targetPosRef.current;
    const dist = Math.abs(gx - start.x) + Math.abs(gy - start.y);

    if (dist <= 1 && interactAt(gx, gy)) {
      return;
    }

    const npcBlocked = new Set(region.npcs.map((n) => `${n.gridX},${n.gridY}`));
    const clickedIsNpc = npcBlocked.has(`${gx},${gy}`);
    const clickedIsInteractable =
      clickedIsNpc ||
      region.portals.some((p) => p.gridX === gx && p.gridY === gy) ||
      activeAnomalies.some((z) => z.gridX === gx && z.gridY === gy);

    const queue: Array<{
      x: number;
      y: number;
      path: Array<{ x: number; y: number }>;
    }> = [{ x: start.x, y: start.y, path: [] }];
    const visited = new Set<string>([`${start.x},${start.y}`]);
    let foundPath: Array<{ x: number; y: number }> | null = null;

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (
        (!clickedIsNpc && curr.x === gx && curr.y === gy) ||
        (clickedIsNpc && Math.abs(curr.x - gx) + Math.abs(curr.y - gy) === 1)
      ) {
        foundPath = curr.path;
        break;
      }

      for (const [dx, dy] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ]) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        const key = `${nx},${ny}`;
        if (nx <= 0 || nx >= GRID_COLS - 1 || ny <= 0 || ny >= GRID_ROWS - 1)
          continue;
        if (visited.has(key) || npcBlocked.has(key)) continue;
        visited.add(key);
        queue.push({ x: nx, y: ny, path: [...curr.path, { x: nx, y: ny }] });
      }
    }

    if (foundPath && foundPath.length > 0) {
      walkQueueRef.current = foundPath;
      pendingInteractRef.current = clickedIsInteractable
        ? { x: gx, y: gy }
        : null;
      setSelectedNpc(null);
    } else if (clickedIsInteractable) {
      interactAt(gx, gy);
    }
  };

  const launchNpcDuel = (
    npc: RegionNpcDef,
    duelFormat: '1V1' | '2V2' | 'FFA4' = '1V1'
  ) => {
    playSfx('ATTACK');
    const resolvedArchetypeId = npc.isRival
      ? resolveAdaptiveRivalNpc(npc, totalDuelWins).deckId
      : npc.archetypeId;

    const npcFormat = getNpcFormatId(npc.id);
    const params = new URLSearchParams({
      npcId: npc.id,
      regionId: region.id,
      archetypeId: resolvedArchetypeId,
      format: duelFormat,
      mtgFormat: npcFormat,
    });
    router.push(`/duel?${params.toString()}`);
  };

  const groupedRegions = useMemo(
    () => ({
      HUB: ALL_REGIONS.filter((r) => r.category === 'HUB'),
      COLOR: ALL_REGIONS.filter((r) => r.category === 'COLOR'),
      GUILD: ALL_REGIONS.filter((r) => r.category === 'GUILD'),
      RIFT: ALL_REGIONS.filter((r) => r.category === 'RIFT'),
    }),
    []
  );

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-32 z-10 overflow-hidden bg-well"
      style={{
        background: `radial-gradient(circle at 50% 45%, ${region.palette.floorA}, ${region.palette.wall})`,
      }}
    >
      {/* FULL-VIEWPORT MTG LANDSCAPE ART WITH SUBTLE CAMERA PARALLAX */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={region.id}
        src={getRegionMapArtUrl(region.id)}
        alt={region.name}
        style={{
          transform: `scale(1.09) translate3d(${(8 - playerPos.x) * 4}px, ${(6 - playerPos.y) * 3}px, 0)`,
        }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-92 transition-transform duration-500 ease-out"
      />

      {/* Atmospheric vignette overlay */}
      <div className="game-vignette absolute inset-0 z-[2]" />

      {/* Interactive Live Canvas */}
      <canvas
        ref={canvasRef}
        width={GRID_COLS * TILE_PX}
        height={GRID_ROWS * TILE_PX}
        onClick={handleCanvasClick}
        className="relative z-10 block h-full w-full cursor-pointer object-contain"
      />

      {/* Subtle Region Warp Flash */}
      {warpFlashKey > 0 && (
        <div
          key={warpFlashKey}
          aria-hidden="true"
          className="region-warp-flash pointer-events-none absolute inset-0 z-30 bg-[radial-gradient(circle_at_center,rgba(242,207,132,0.55),rgba(94,194,230,0.28)_40%,rgba(6,8,13,0.95)_82%)]"
        />
      )}

      {/* TOP-LEFT FLOATING REGION CREST + REAL AVATAR SWITCHER */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-col gap-2 sm:left-4 sm:top-4">
        <div className="game-hud-glass pointer-events-auto flex items-center gap-3 rounded-[7px] px-3 py-2">
          <button
            type="button"
            title="Trocar Avatar Planeswalker"
            onClick={() => setShowAvatarPicker((v) => !v)}
            className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-[#f2cf84] shadow-lg transition hover:scale-105"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getCharacterPortraitUrl(
                activePlayerAvatar.id,
                activePlayerAvatar.scryfallName
              )}
              alt={activePlayerAvatar.label}
              className="h-full w-full object-cover"
            />
          </button>
          <div className="min-w-0 leading-tight">
            <h1 className="font-display text-sm font-extrabold tracking-wide text-[#f6e4ba] drop-shadow sm:text-base">
              {region.name}
            </h1>
            <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-slate-300">
              <span
                title={regionLocation?.description ?? region.description}
                className="inline-flex cursor-help items-center gap-1 rounded border border-[#c99a45]/35 bg-black/40 px-1.5 py-0.5 text-[#ebd49f]"
              >
                <MapPin className="h-2.5 w-2.5" />
                {regionLocation?.name ?? region.biome}
              </span>
              <span className="text-slate-400">
                Nv. {region.recommendedLevel}
              </span>
            </div>
          </div>
        </div>

        {showAvatarPicker && (
          <div className="game-hud-glass pointer-events-auto grid grid-cols-3 gap-1.5 rounded-[7px] p-2">
            {PLAYER_AVATARS.map((av) => {
              const active = av.id === activePlayerAvatar.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => {
                    playSfx('CLICK');
                    setPlayerAvatarId(av.id);
                    setShowAvatarPicker(false);
                  }}
                  className={`flex flex-col items-center gap-1 rounded-[5px] border p-1.5 transition ${
                    active
                      ? 'border-[#f2cf84] bg-[#332712]'
                      : 'border-white/10 bg-black/40 hover:border-[#c99a45]'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getCharacterPortraitUrl(av.id, av.scryfallName)}
                    alt={av.label}
                    className="h-9 w-9 rounded-full border border-[#c99a45]/75 object-cover"
                  />
                  <span className="font-display text-[10px] font-bold text-[#f6e4ba]">
                    {av.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* TOP-RIGHT COLLAPSIBLE MINI-PANEL (Radar / Duelos / Portais) */}
      <aside className="absolute right-3 top-20 z-20 flex w-[280px] max-w-[calc(100vw-24px)] flex-col max-sm:left-3 max-sm:w-auto sm:right-4 sm:top-4 sm:w-[300px]">
        <div className="game-hud-glass overflow-hidden rounded-[7px]">
          <button
            type="button"
            onClick={() => setConsoleOpen((v) => !v)}
            className="flex w-full items-center justify-between border-b border-[#c99a45]/35 bg-black/35 px-3 py-2 text-left transition hover:bg-black/50"
          >
            <span className="inline-flex items-center gap-2 font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#f2cf84]">
              <Radio className="h-3.5 w-3.5 text-[#5ec2e6]" />
              Painel da Região
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-slate-300">
              <span>{activeAnomalies.length} sinais</span>
              {consoleOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </span>
          </button>

          {consoleOpen && (
            <>
              <div className="grid grid-cols-3 gap-1 border-b border-white/[0.08] bg-black/25 p-1">
                {(
                  [
                    {
                      id: 'RADAR',
                      label: `Radar`,
                      count: activeAnomalies.length,
                      icon: Radio,
                    },
                    {
                      id: 'NPCS',
                      label: `Duelos`,
                      count: region.npcs.length,
                      icon: Swords,
                    },
                    {
                      id: 'PORTALS',
                      label: 'Portais',
                      count: ALL_REGIONS.length,
                      icon: Compass,
                    },
                  ] as const
                ).map(({ id, label, count, icon: Icon }) => {
                  const active = consoleTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setConsoleTab(id)}
                      className={`inline-flex items-center justify-center gap-1 rounded-[4px] border py-1.5 font-display text-[10px] font-bold uppercase tracking-wider transition ${
                        active
                          ? 'border-[#c99a45]/75 bg-[#2a2112]/90 text-[#f6dc9c]'
                          : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{label}</span>
                      <span className="font-mono text-[9px] opacity-75">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="max-h-[min(56vh,420px)] overflow-y-auto p-2.5">
                {consoleTab === 'RADAR' && (
                  <div className="space-y-2">
                    {activeAnomalies.map((z) => {
                      const dist =
                        Math.abs(z.gridX - playerPos.x) +
                        Math.abs(z.gridY - playerPos.y);
                      return (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() => triggerScanZone(z)}
                          className="flex w-full items-center justify-between gap-2 rounded-[5px] border border-[#6f5322]/55 bg-well/80 px-2.5 py-2 text-left transition hover:border-[#c99a45] hover:bg-panel-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-display text-[11px] font-bold text-[#f4e8ca]">
                              {z.label}
                            </p>
                            <p className="font-mono text-[9.5px] text-slate-400">
                              ({z.gridX},{z.gridY}) · {dist} passos
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${RISK_STYLE[z.riskLevel]}`}
                          >
                            {RISK_LABEL[z.riskLevel]}
                          </span>
                        </button>
                      );
                    })}

                    {recentScans.length > 0 && (
                      <div className="space-y-1 border-t border-white/[0.08] pt-2">
                        <span className="block font-display text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Capturas Recentes
                        </span>
                        {recentScans.slice(0, 3).map((rs, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-[4px] bg-black/40 px-2 py-1 text-[10.5px]"
                          >
                            <span className="truncate text-slate-200">
                              {rs.label}
                            </span>
                            <span
                              className={`font-mono text-[9px] font-bold ${
                                rs.quality === 'PRISMATIC'
                                  ? 'text-[#f2cf84]'
                                  : rs.quality === 'ENHANCED'
                                    ? 'text-[#5ec2e6]'
                                    : 'text-slate-400'
                              }`}
                            >
                              {rs.quality}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {consoleTab === 'NPCS' && (
                  <div className="space-y-2">
                    {region.npcs.map((npc) => {
                      const resolvedNpc = npc.isRival
                        ? resolveAdaptiveRivalNpc(npc, totalDuelWins)
                        : null;
                      const arch = ARCHETYPES_BY_ID.get(
                        resolvedNpc?.deckId ?? npc.archetypeId
                      );
                      const defeated = defeatedNpcIds.includes(npc.id);
                      const isSelected = selectedNpc?.id === npc.id;
                      const stars = getNpcDifficultyStars(npc, totalDuelWins);
                      const npcFmt = MTG_FORMATS_BY_ID.get(
                        getNpcFormatId(npc.id)
                      );

                      return (
                        <div
                          key={npc.id}
                          className={`space-y-2 rounded-[6px] border p-2.5 transition ${
                            isSelected
                              ? 'border-[#e8be6c] bg-[#2a2112]/80'
                              : 'border-[#6f5322]/55 bg-well/85'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getCharacterPortraitUrl(npc.id || npc.name)}
                              alt={npc.name}
                              className="h-9 w-9 shrink-0 rounded-full border-2 border-[#c99a45]/75 object-cover"
                            />
                            <div className="min-w-0 flex-1 leading-tight">
                              <div className="flex items-center gap-1.5">
                                <h3 className="truncate font-display text-xs font-bold text-[#f6e4ba]">
                                  {resolvedNpc?.name ?? npc.name}
                                </h3>
                                {npcFmt && (
                                  <span
                                    title={npcFmt.rulesSummary}
                                    className={`shrink-0 rounded border px-1 py-0.5 font-mono text-[8.5px] font-bold uppercase ${npcFmt.badgeClass}`}
                                  >
                                    {npcFmt.shortLabel}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[10px] text-[#5ec2e6]">
                                {arch?.name ?? npc.archetypeId}
                              </p>
                              <p className="font-mono text-[9px] text-[#f2cf84]">
                                {'★'.repeat(stars)} ·{' '}
                                {resolvedNpc?.rewardGold ?? npc.rewardGold}G
                                {defeated && (
                                  <span className="ml-1 text-emerald-400">
                                    ✓
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1">
                            <GameButton
                              variant="primary"
                              size="sm"
                              onClick={() => launchNpcDuel(npc, '1V1')}
                              className="px-1.5 py-1 text-[10px]"
                            >
                              1v1
                            </GameButton>
                            <GameButton
                              variant="arcane"
                              size="sm"
                              onClick={() => launchNpcDuel(npc, '2V2')}
                              className="px-1.5 py-1 text-[10px]"
                            >
                              2v2
                            </GameButton>
                            <GameButton
                              variant="secondary"
                              size="sm"
                              onClick={() => launchNpcDuel(npc, 'FFA4')}
                              className="px-1.5 py-1 text-[10px]"
                            >
                              4P
                            </GameButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {consoleTab === 'PORTALS' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Vitórias liberam portais</span>
                      <span className="font-mono font-bold text-[#5ec2e6]">
                        {totalDuelWins}V · {rivalWins}R
                      </span>
                    </div>
                    {(
                      [
                        { key: 'HUB', label: 'Nexus' },
                        { key: 'COLOR', label: 'Cores' },
                        { key: 'GUILD', label: 'Guildas' },
                        { key: 'RIFT', label: 'Fendas' },
                      ] as const
                    ).map(({ key, label }) => (
                      <div key={key} className="space-y-1">
                        <h3 className="font-display text-[9.5px] font-bold uppercase tracking-wider text-[#b48a3e]">
                          {label}
                        </h3>
                        {groupedRegions[key].map((r) => {
                          const unlocked = isRegionUnlocked(r.id);
                          const active = r.id === region.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => travelToRegion(r.id)}
                              className={`flex w-full items-center justify-between gap-2 rounded-[4px] border px-2 py-1 text-left transition ${
                                active
                                  ? 'border-[#e8be6c] bg-[#2a2112]/80 text-[#f6e4ba]'
                                  : unlocked
                                    ? 'border-white/[0.08] bg-black/40 text-slate-200 hover:border-[#c99a45]/60'
                                    : 'border-white/[0.04] bg-black/25 text-slate-500'
                              }`}
                            >
                              <span className="inline-flex min-w-0 items-center gap-1.5 font-display text-[11px] font-semibold">
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: r.accentColor }}
                                />
                                <span className="truncate">{r.name}</span>
                              </span>
                              {unlocked ? (
                                <span className="font-mono text-[9.5px] text-slate-400">
                                  {active ? 'Aqui' : `Nv.${r.recommendedLevel}`}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 font-mono text-[9.5px] text-rose-400">
                                  <Lock className="h-2.5 w-2.5" />
                                  {r.unlockWinsRequired}V
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </aside>

      {/* BOTTOM-CENTER DIEGETIC RPG ACTION BAR */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-col items-center gap-2 sm:bottom-4">
        {/* Diegetic notice banner */}
        {notice && (
          <div className="game-hud-glass pointer-events-auto max-w-xl rounded-[5px] px-3 py-1 text-center text-[11px] font-medium text-[#f4e8ca]">
            {notice}
          </div>
        )}

        <div className="flex w-full items-end justify-center gap-2">
          <div className="game-hud-glass pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-[8px] p-1.5 sm:gap-2.5 sm:p-2">
            <GameButton
              variant="primary"
              size="md"
              onClick={interactNearby}
            >
              <Crosshair className="h-4 w-4" />
              <span>Interagir</span>
              <kbd className="hidden md:inline rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px]">
                E
              </kbd>
            </GameButton>

            <GameButton
              variant="arcane"
              size="md"
              onClick={scanNearestSignal}
            >
              <Radio className="h-4 w-4" />
              <span>Escanear Sinal</span>
              <kbd className="hidden md:inline rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px]">
                ESPAÇO
              </kbd>
            </GameButton>

            <GameButton
              variant="secondary"
              size="md"
              onClick={respawnAnomalies}
            >
              <RefreshCw className="h-4 w-4" />
              <span>Recalibrar</span>
              <kbd className="hidden md:inline rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px]">
                R
              </kbd>
            </GameButton>
          </div>

          {/* Mobile D-Pad */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 md:hidden">
            <GameButton
              variant="secondary"
              size="sm"
              onClick={() => movePlayer(-1, 0)}
              aria-label="Esquerda"
              className="h-10 w-10 !p-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </GameButton>
            <div className="flex flex-col gap-1">
              <GameButton
                variant="secondary"
                size="sm"
                onClick={() => movePlayer(0, -1)}
                aria-label="Cima"
                className="h-10 w-10 !p-0"
              >
                <ArrowUp className="h-4 w-4" />
              </GameButton>
              <GameButton
                variant="secondary"
                size="sm"
                onClick={() => movePlayer(0, 1)}
                aria-label="Baixo"
                className="h-10 w-10 !p-0"
              >
                <ArrowDown className="h-4 w-4" />
              </GameButton>
            </div>
            <GameButton
              variant="secondary"
              size="sm"
              onClick={() => movePlayer(1, 0)}
              aria-label="Direita"
              className="h-10 w-10 !p-0"
            >
              <ArrowRight className="h-4 w-4" />
            </GameButton>
          </div>
        </div>
      </div>

      {/* SCAN RESULT MODAL */}
      {scanModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => !scanModal.scanning && setScanModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="game-surface-gold w-full max-w-md rounded-[8px] p-4"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#c99a45]/30 pb-2.5">
              <div>
                <h2 className="font-display text-sm font-bold text-[#f6e4ba]">
                  {scanModal.zone.label}
                </h2>
                <p className="font-mono text-[10px] text-slate-400">
                  Risco {RISK_LABEL[scanModal.zone.riskLevel].toLowerCase()} · {scanModal.zone.biome}
                </p>
              </div>
              {!scanModal.scanning && (
                <button
                  type="button"
                  onClick={() => setScanModal(null)}
                  className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {scanModal.scanning ? (
              <div className="space-y-4 py-8 text-center">
                <Radio className="mx-auto h-9 w-9 text-[#5ec2e6] animate-spin" />
                <p className="font-display text-sm font-semibold text-slate-200">
                  Sincronizando frequência de éter...
                </p>
                <div className="mx-auto h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-3/4 rounded-full bg-[#5ec2e6] animate-pulse" />
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <p className="font-readable text-xs text-slate-200">
                  {scanModal.riskResult?.message}
                </p>

                {scanModal.capturedScan && scanModal.capturedCard && (
                  <div className="flex items-center gap-3.5 rounded-[6px] border border-[#c99a45]/40 bg-black/50 p-3">
                    <div className="w-[105px] shrink-0 overflow-hidden rounded-lg border border-black shadow-lg">
                      <RealMtgCard card={scanModal.capturedCard} size="small" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <PixelArtBadge
                        kind="scanQuality"
                        value={scanModal.capturedScan.quality}
                        size="sm"
                      />
                      <h3 className="font-display text-sm font-bold text-white">
                        {scanModal.capturedCard.name}
                      </h3>
                      <p className="font-mono text-[10px] text-slate-400">
                        {scanModal.capturedScan.scanCode}
                      </p>
                      {scanModal.capturedScan.biomeBonus && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                          <Sparkles className="h-3 w-3" />
                          {scanModal.capturedScan.biomeBonus.label}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {scanModal.bonusGold && (
                  <div className="rounded-[5px] border border-[#c99a45]/50 bg-[#c99a45]/15 px-3 py-2 font-mono text-xs font-bold text-[#f2cf84]">
                    +{scanModal.bonusGold} Gold encontrado na anomalia
                  </div>
                )}

                {scanModal.bonusBoosterToken && (
                  <div className="rounded-[5px] border border-sky-400/55 bg-sky-950/60 px-3 py-2 font-mono text-xs font-bold text-sky-200">
                    🎟️ +1 Ticket de Booster Virtual! Resgate grátis em Mercado → Boosters.
                  </div>
                )}

                {scanModal.droppedGear && (
                  <div className="flex items-center gap-2 rounded-[5px] border border-[#c99a45]/50 bg-[#c99a45]/15 px-3 py-2 text-xs text-[#f2cf84]">
                    <Shield className="h-4 w-4 shrink-0" />
                    <span>
                      BattleGear raro obtido:{' '}
                      <strong>{scanModal.droppedGear.name}</strong>
                    </span>
                  </div>
                )}

                {scanModal.riskResult?.outcome === 'ALERT' && region.npcs[0] && (
                  <div className="space-y-2 rounded-[6px] border border-rose-500/45 bg-rose-950/45 p-3">
                    <p className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-rose-300">
                      <AlertTriangle className="h-4 w-4" />
                      Emboscada detectada!
                    </p>
                    <GameButton
                      variant="danger"
                      size="md"
                      className="w-full"
                      onClick={() => {
                        const guardNpc = region.npcs[0];
                        const stars = scanModal.ambushStars ?? 3;
                        setScanModal(null);
                        const archId = guardNpc.isRival
                          ? resolveAdaptiveRivalNpc(guardNpc, totalDuelWins)
                              .deckId
                          : guardNpc.archetypeId;
                        router.push(
                          `/duel?npcId=${guardNpc.id}&regionId=${region.id}&archetypeId=${archId}&stars=${stars}`
                        );
                      }}
                    >
                      Enfrentar {region.npcs[0].name} (
                      {scanModal.ambushStars ?? 3}★)
                    </GameButton>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <GameButton
                    variant="secondary"
                    size="sm"
                    onClick={() => triggerScanZone(scanModal.zone)}
                  >
                    Escanear Novamente
                  </GameButton>
                  <GameButton
                    variant="primary"
                    size="sm"
                    onClick={() => setScanModal(null)}
                  >
                    Fechar
                  </GameButton>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* AMBUSH INTERCEPT MODAL (Triggered when a patrolling NPC catches the player!) */}
      {ambushNpc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
        >
          <div className="game-surface-gold w-full max-w-md space-y-4 rounded-[10px] p-5 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-rose-400 bg-rose-950/70 text-rose-300 animate-pulse">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-rose-400">
                Emboscada na Região
              </p>
              <h2 className="mt-0.5 font-display text-xl font-extrabold text-[#f6e4ba]">
                {ambushNpc.name} te encontrou!
              </h2>
              <p className="mt-1 text-xs italic text-slate-300">
                &ldquo;{ambushNpc.dialogue}&rdquo;
              </p>
            </div>
            <p className="rounded-[6px] border border-sky-400/35 bg-sky-950/40 px-3 py-2 text-[11px] text-sky-200">
              Vença para ganhar <strong>+{ambushNpc.rewardGold}G</strong> e{' '}
              <strong>+1 Ticket de Booster Virtual</strong>!
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <GameButton
                variant="ghost"
                size="md"
                onClick={() => {
                  spendGold(15);
                  const rt = npcRuntimeRef.current.get(ambushNpc.id);
                  if (rt) {
                    rt.alert = false;
                    rt.cooldownUntil = Date.now() + 9000;
                    rt.x = rt.homeX;
                    rt.y = rt.homeY;
                  }
                  setNotice('Você escapou da emboscada (-15G).');
                  setAmbushNpc(null);
                }}
              >
                Fugir (-15G)
              </GameButton>
              <GameButton
                variant="danger"
                size="md"
                onClick={() => {
                  const target = ambushNpc;
                  setAmbushNpc(null);
                  launchNpcDuel(target, '1V1');
                }}
              >
                <Swords className="h-4 w-4" />
                Lutar Agora
              </GameButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
