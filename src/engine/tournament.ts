import { ARCHETYPES_BY_ID, LOCATIONS_BY_ID } from './catalog';
import type { AiProfile, NpcDef } from './types';

export type CupTierId = 'CUP_COLORS' | 'CUP_GUILDS' | 'CUP_RIFTS';

export interface CupRoundDef {
  roundIndex: number; // 0, 1, 2
  stageLabel: string;
  npc: NpcDef;
  locationId: string;
  regionId: string;
}

export interface TournamentCupDef {
  id: CupTierId;
  name: string;
  subtitle: string;
  minWinsRequired: number;
  rewardGold: number;
  rewardShards: number;
  rewardXp: number;
  guaranteedRelicOrMythic: boolean;
  rounds: CupRoundDef[];
}

export interface ActiveTournamentState {
  cupId: CupTierId;
  currentRound: number; // 0, 1, 2
  completed: boolean;
  rewardClaimed: boolean;
}

export const PERIM_CUPS: TournamentCupDef[] = [
  {
    id: 'CUP_COLORS',
    name: 'Copa das Cinco Cores',
    subtitle: '3 rodadas contra mestres elementais de Perim',
    minWinsRequired: 0,
    rewardGold: 120,
    rewardShards: 40,
    rewardXp: 150,
    guaranteedRelicOrMythic: false,
    rounds: [
      {
        roundIndex: 0,
        stageLabel: 'Quartas de Final',
        regionId: 'reg-color-plains',
        locationId: 'loc-sky-citadel',
        npc: {
          id: 'cup-colors-r1',
          name: 'Paladina Helia (Copa)',
          title: 'Vanguarda Solar',
          deckId: 'arch-002',
          aiProfile: 'AGGRO',
          rewardGold: 35,
        },
      },
      {
        roundIndex: 1,
        stageLabel: 'Semifinal',
        regionId: 'reg-color-forest',
        locationId: 'loc-ancient-forest',
        npc: {
          id: 'cup-colors-r2',
          name: 'Guardião Thorne (Copa)',
          title: 'Colosso de Llanowar',
          deckId: 'arch-065',
          aiProfile: 'RAMP',
          rewardGold: 45,
        },
      },
      {
        roundIndex: 2,
        stageLabel: 'Grande Final',
        regionId: 'reg-color-mountain',
        locationId: 'loc-magma-peaks',
        npc: {
          id: 'cup-colors-r3',
          name: 'Kael dos Picos (Campeão)',
          title: 'Piromante Supremo',
          deckId: 'arch-048',
          aiProfile: 'AGGRO',
          bountyGearId: 'gear-perim-blade',
          rewardGold: 65,
        },
      },
    ],
  },
  {
    id: 'CUP_GUILDS',
    name: 'Copa das Guildas',
    subtitle: '3 rodadas contra líderes Azorius, Rakdos e Simic',
    minWinsRequired: 1,
    rewardGold: 180,
    rewardShards: 60,
    rewardXp: 220,
    guaranteedRelicOrMythic: false,
    rounds: [
      {
        roundIndex: 0,
        stageLabel: 'Quartas de Final',
        regionId: 'reg-guild-simic',
        locationId: 'loc-ancient-forest',
        npc: {
          id: 'cup-guilds-r1',
          name: 'Biomante Zora (Copa)',
          title: 'Evolução Simic',
          deckId: 'arch-130',
          aiProfile: 'RAMP',
          rewardGold: 55,
        },
      },
      {
        roundIndex: 1,
        stageLabel: 'Semifinal',
        regionId: 'reg-guild-rakdos',
        locationId: 'loc-magma-peaks',
        npc: {
          id: 'cup-guilds-r2',
          name: 'Maestro Skarr (Copa)',
          title: 'Espetáculo Rakdos',
          deckId: 'arch-115',
          aiProfile: 'AGGRO',
          rewardGold: 65,
        },
      },
      {
        roundIndex: 2,
        stageLabel: 'Grande Final',
        regionId: 'reg-guild-azorius',
        locationId: 'loc-sky-citadel',
        npc: {
          id: 'cup-guilds-r3',
          name: 'Arbítrio Veren (Senador)',
          title: 'Lei Celeste Azorius',
          deckId: 'arch-085',
          aiProfile: 'CONTROL',
          bountyGearId: 'gear-citadel-aegis',
          rewardGold: 85,
        },
      },
    ],
  },
  {
    id: 'CUP_RIFTS',
    name: 'Copa das Fendas Dimensionais',
    subtitle: '3 rodadas temáticas (Heróis, Mutantes e Zona Supersônica)',
    minWinsRequired: 2,
    rewardGold: 260,
    rewardShards: 90,
    rewardXp: 320,
    guaranteedRelicOrMythic: true,
    rounds: [
      {
        roundIndex: 0,
        stageLabel: 'Quartas de Final',
        regionId: 'reg-rift-mutants',
        locationId: 'loc-mutant-sewer',
        npc: {
          id: 'cup-rifts-r1',
          name: 'Mestre Casco-Azul (Copa)',
          title: 'Dojo dos Mutantes',
          deckId: 'arch-175',
          aiProfile: 'CONTROL',
          rewardGold: 80,
        },
      },
      {
        roundIndex: 1,
        stageLabel: 'Semifinal',
        regionId: 'reg-rift-heroes',
        locationId: 'loc-hero-helicarrier',
        npc: {
          id: 'cup-rifts-r2',
          name: 'Comandante Aegis (Copa)',
          title: 'Heróis Reunidos',
          deckId: 'arch-160',
          aiProfile: 'COMBO',
          rewardGold: 95,
        },
      },
      {
        roundIndex: 2,
        stageLabel: 'Grande Final',
        regionId: 'reg-rift-supersonic',
        locationId: 'loc-supersonic-loop',
        npc: {
          id: 'cup-rifts-r3',
          name: 'Dr. Eggforge & Cobalto (Final)',
          title: 'Mestre da Zona Supersônica',
          deckId: 'arch-198',
          aiProfile: 'COMBO',
          bountyGearId: 'gear-aether-core',
          rewardGold: 120,
        },
      },
    ],
  },
];

export const CUPS_BY_ID: ReadonlyMap<CupTierId, TournamentCupDef> = new Map(
  PERIM_CUPS.map((cup) => [cup.id, cup])
);

export function getCupRound(
  cupId: CupTierId,
  roundIndex: number
): CupRoundDef | undefined {
  const cup = CUPS_BY_ID.get(cupId);
  if (!cup) return undefined;
  return cup.rounds[roundIndex];
}

export function validateCupsIntegrity(): string[] {
  const errors: string[] = [];
  for (const cup of PERIM_CUPS) {
    if (cup.rounds.length !== 3) {
      errors.push(`Copa ${cup.id} deve ter 3 rodadas`);
    }
    for (const r of cup.rounds) {
      if (!ARCHETYPES_BY_ID.has(r.npc.deckId)) {
        errors.push(`Arquétipo inválido ${r.npc.deckId} na copa ${cup.id}`);
      }
      if (!LOCATIONS_BY_ID.has(r.locationId)) {
        errors.push(`Local inválido ${r.locationId} na copa ${cup.id}`);
      }
      const validProfiles: AiProfile[] = ['AGGRO', 'CONTROL', 'RAMP', 'COMBO'];
      if (!validProfiles.includes(r.npc.aiProfile)) {
        errors.push(`AI profile inválido na copa ${cup.id}`);
      }
    }
  }
  return errors;
}
