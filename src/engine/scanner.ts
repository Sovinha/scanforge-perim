import type {
  BiomeBonus,
  CardDef,
  ManaColor,
  RiskLevel,
  ScanInstance,
  ScanQuality,
  ScanRiskResult,
} from './types';

interface BiomeProfile {
  codePrefix: string;
  affinityColors: ManaColor[];
  bonuses: Array<{
    label: string;
    effectId: string;
    magnitude: number;
  }>;
}

const BIOME_PROFILES: Record<string, BiomeProfile> = {
  FOREST: {
    codePrefix: 'FOR',
    affinityColors: ['G'],
    bonuses: [
      {
        label: 'Ressonância Silvestre (+1 Resistência na Floresta)',
        effectId: 'BIOME_FOREST_TOUGHNESS_1',
        magnitude: 1,
      },
      {
        label: 'Seiva de Perim (Gera +1 Estilhaço ao vencer na Floresta)',
        effectId: 'BIOME_FOREST_SHARD_1',
        magnitude: 1,
      },
    ],
  },
  SWAMP: {
    codePrefix: 'SWP',
    affinityColors: ['B'],
    bonuses: [
      {
        label: 'Névoa Sombria (Vidência 1 no 1º turno em Pântano)',
        effectId: 'BIOME_SWAMP_SCRY_1',
        magnitude: 1,
      },
      {
        label: 'Eco Necrótico (Drena 1 de vida ao entrar no cemitério)',
        effectId: 'BIOME_SWAMP_DRAIN_1',
        magnitude: 1,
      },
    ],
  },
  SKY_CITADEL: {
    codePrefix: 'SKY',
    affinityColors: ['W', 'U'],
    bonuses: [
      {
        label: 'Égide Celeste (+1 de escudo de Mugic no início do duelo)',
        effectId: 'BIOME_SKY_MUGIC_WARD_1',
        magnitude: 1,
      },
      {
        label: 'Brisa Arcana (+1 iniciativa na Cidadela Celeste)',
        effectId: 'BIOME_SKY_INITIATIVE_1',
        magnitude: 1,
      },
    ],
  },
  MAGMA_PEAKS: {
    codePrefix: 'MAG',
    affinityColors: ['R'],
    bonuses: [
      {
        label: 'Brasa de Magma (+1 Poder no 1º ataque em Picos de Magma)',
        effectId: 'BIOME_MAGMA_FIRST_STRIKE_POWER_1',
        magnitude: 1,
      },
      {
        label: 'Forja Vulcânica (Reduz em 1 o desgaste de BattleGear)',
        effectId: 'BIOME_MAGMA_GEAR_EFFICIENCY_1',
        magnitude: 1,
      },
    ],
  },
};

const ALPHANUMERIC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomToken(length: number, rng: () => number): string {
  let token = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(rng() * ALPHANUMERIC.length);
    token += ALPHANUMERIC[idx] ?? 'X';
  }
  return token;
}

function qualitySuffix(quality: ScanQuality): string {
  switch (quality) {
    case 'PRISMATIC':
      return 'PRM';
    case 'ENHANCED':
      return 'ENH';
    default:
      return 'STD';
  }
}

/**
 * Generates a unique Chaotic-style ScanInstance for a card captured in a given biome.
 * Cards whose colors match the biome's affinity receive slightly improved odds
 * for ENHANCED/PRISMATIC quality and biome resonance bonuses.
 */
export function rollScan(
  card: CardDef,
  biome: string,
  rng: () => number = Math.random
): ScanInstance {
  const normalizedBiome = biome.trim().toUpperCase();
  const profile = BIOME_PROFILES[normalizedBiome];

  const hasBiomeAffinity =
    profile !== undefined &&
    card.colors.some((color) => profile.affinityColors.includes(color));

  // Base odds: 6% Prismatic, 22% Enhanced, 72% Standard
  // With biome affinity: 10% Prismatic, 30% Enhanced, 60% Standard
  const prismaticChance = hasBiomeAffinity ? 0.1 : 0.06;
  const enhancedChance = hasBiomeAffinity ? 0.3 : 0.22;

  const qualityRoll = rng();
  let quality: ScanQuality = 'STANDARD';
  if (qualityRoll < prismaticChance) {
    quality = 'PRISMATIC';
  } else if (qualityRoll < prismaticChance + enhancedChance) {
    quality = 'ENHANCED';
  }

  let biomeBonus: BiomeBonus | undefined;
  if (profile && profile.bonuses.length > 0) {
    const bonusChance =
      quality === 'PRISMATIC'
        ? 1.0
        : quality === 'ENHANCED'
          ? 0.75
          : hasBiomeAffinity
            ? 0.45
            : 0.2;

    if (rng() < bonusChance) {
      const picked =
        profile.bonuses[Math.floor(rng() * profile.bonuses.length)] ??
        profile.bonuses[0];
      biomeBonus = {
        biome: normalizedBiome,
        label: picked.label,
        effectId: picked.effectId,
        magnitude: quality === 'PRISMATIC' ? picked.magnitude + 1 : picked.magnitude,
      };
    }
  }

  const prefix = profile?.codePrefix ?? 'PRM';
  const shortCard = card.id
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 4)
    .toUpperCase()
    .padEnd(4, 'X');
  const serial = randomToken(4, rng);
  const scanCode = `${prefix}-${shortCard}-${serial}-${qualitySuffix(quality)}`;
  const scanId = `scan_${card.id}_${Date.now().toString(36)}_${randomToken(6, rng).toLowerCase()}`;

  return {
    scanId,
    cardId: card.id,
    scanCode,
    quality,
    biomeBonus,
    lockedInDeck: false,
  };
}

interface RiskThresholds {
  successCutoff: number;
  partialCutoff: number;
  partialShardsRange: [number, number];
  alertShards: number;
}

const RISK_TABLE: Record<RiskLevel, RiskThresholds> = {
  LOW: {
    successCutoff: 0.82,
    partialCutoff: 0.96,
    partialShardsRange: [3, 6],
    alertShards: 1,
  },
  MEDIUM: {
    successCutoff: 0.65,
    partialCutoff: 0.88,
    partialShardsRange: [5, 10],
    alertShards: 2,
  },
  HIGH: {
    successCutoff: 0.48,
    partialCutoff: 0.76,
    partialShardsRange: [8, 15],
    alertShards: 3,
  },
  EXTREME: {
    successCutoff: 0.3,
    partialCutoff: 0.6,
    partialShardsRange: [12, 22],
    alertShards: 5,
  },
};

/**
 * Simulates the field risk of scanning a creature, artifact, or BattleGear in Perim.
 * Outcomes:
 * - SUCCESS: clean scan captured
 * - PARTIAL_FAILURE: corrupted signal converts into Scan Shards (sucata)
 * - ALERT: host creature or guardian detects the scanner and triggers a confrontation alert
 */
export function calculateScanRisk(
  riskLevel: RiskLevel,
  rng: () => number = Math.random
): ScanRiskResult {
  const config = RISK_TABLE[riskLevel] ?? RISK_TABLE.MEDIUM;
  const roll = rng();

  if (roll < config.successCutoff) {
    return {
      outcome: 'SUCCESS',
      riskLevel,
      shardsGained: 0,
      alertTriggered: false,
      message: 'Scan concluído com sinal limpo! Instância registrada no Scanner.',
    };
  }

  if (roll < config.partialCutoff) {
    const [minShards, maxShards] = config.partialShardsRange;
    const shardsGained =
      minShards + Math.floor(rng() * (maxShards - minShards + 1));

    return {
      outcome: 'PARTIAL_FAILURE',
      riskLevel,
      shardsGained,
      alertTriggered: false,
      message: `Interferência de éter! O scan fragmentou em ${shardsGained} Scan Shards.`,
    };
  }

  return {
    outcome: 'ALERT',
    riskLevel,
    shardsGained: config.alertShards,
    alertTriggered: true,
    message: `Alerta de Perim! Guardião detectou o pulso do Scanner (+${config.alertShards} Shards residuais).`,
  };
}
