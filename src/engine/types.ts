export type ManaColor = 'W' | 'U' | 'B' | 'R' | 'G' | 'C';

export type CardType =
  | 'LAND'
  | 'CREATURE'
  | 'INSTANT'
  | 'SORCERY'
  | 'ARTIFACT'
  | 'ENCHANTMENT';

export type CardTierCap = 'COMMON' | 'UNCOMMON' | 'RARE' | 'MYTHIC' | 'RELIC';

export type ScanQuality = 'STANDARD' | 'ENHANCED' | 'PRISMATIC';

export type BiomeType =
  | 'FOREST'
  | 'SWAMP'
  | 'SKY_CITADEL'
  | 'MAGMA_PEAKS'
  | 'NEUTRAL';

export type GearSlot = 'AVATAR' | 'CREATURE';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';

export type AiProfile = 'AGGRO' | 'CONTROL' | 'RAMP' | 'COMBO';

export type RegionCategory = 'HUB' | 'COLOR' | 'GUILD' | 'RIFT';

export interface CardDef {
  id: string;
  name: string;
  colors: ManaColor[];
  manaCost: string;
  cmc: number;
  type: CardType;
  power?: number;
  toughness?: number;
  keywords: string[];
  rulesId: string;
  realBrlRef: number;
  goldPrice: number;
  tierCap: CardTierCap;
  regionTag?: string;
  /** English creature subtype of a token (e.g. "Soldier", "Insect", "Zombie Army") */
  tokenSubtype?: string;
}

export interface BiomeBonus {
  biome: BiomeType | string;
  label: string;
  effectId: string;
  magnitude: number;
}

export interface ScanInstance {
  scanId: string;
  cardId: string;
  scanCode: string;
  quality: ScanQuality;
  biomeBonus?: BiomeBonus;
  lockedInDeck: boolean;
}

export interface LocationDef {
  id: string;
  name: string;
  biome: BiomeType;
  globalRuleId: string;
  description: string;
  scanSource: string;
}

export interface GearDef {
  id: string;
  name: string;
  slot: GearSlot;
  bonusDescription: string;
  rulesId: string;
  goldPrice: number;
  riskLevel: RiskLevel;
}

export interface DeckEntry {
  cardId: string;
  qty: number;
}

export interface SideboardEntry {
  name: string;
  qty: number;
  cardId?: string;
}

export interface DeckArchetype {
  id: string;
  name: string;
  format: string;
  era: string;
  tier: string;
  npcId: string;
  entries: DeckEntry[];
  sideboard?: SideboardEntry[];
  externalRefs?: SideboardEntry[];
  colors?: ManaColor[];
  regionId?: string;
  deckSize?: number;
  aiProfile?: AiProfile;
  description?: string;
  locationId?: string;
  gearId?: string;
  mugicFocus?: 'PUMP' | 'HEAL' | 'PING';
  commanderCardId?: string;
  /** Official drawing chosen for each token the deck makes (see tokenCatalog). */
  tokenArts?: Record<string, string>;
}

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  deckId: string;
  aiProfile: AiProfile;
  bountyGearId?: string;
  rewardGold: number;
}

export interface NpcSeedBundle {
  npcs: NpcDef[];
  archetypes: DeckArchetype[];
}

export interface PortalDef {
  id: string;
  label: string;
  targetRegionId: string;
  gridX: number;
  gridY: number;
  colorTint: string;
}

export interface RegionNpcDef {
  id: string;
  name: string;
  title: string;
  archetypeId: string;
  aiProfile: AiProfile;
  rewardGold: number;
  bountyGearId?: string;
  isRival?: boolean;
  spriteTint: string;
  gridX: number;
  gridY: number;
  dialogue: string;
}

export interface ScanZoneDef {
  id: string;
  label: string;
  gridX: number;
  gridY: number;
  riskLevel: RiskLevel;
  targetTypes: CardType[];
  canDropGear?: boolean;
  biome: BiomeType;
}

export interface RegionPalette {
  floorA: string;
  floorB: string;
  wall: string;
  accent: string;
}

export interface RegionDef {
  id: string;
  name: string;
  category: RegionCategory;
  biome: BiomeType;
  defaultLocationId: string;
  recommendedLevel: number;
  unlockWinsRequired: number;
  description: string;
  accentColor: string;
  palette: RegionPalette;
  portals: PortalDef[];
  npcs: RegionNpcDef[];
  scanZones: ScanZoneDef[];
}

export interface BlackMarketOffer {
  offerId: string;
  cardId: string;
  baseGold: number;
  discountPct: number;
  netGold: number;
  feeGold: number;
  totalGold: number;
  stock: number;
  biome: BiomeType;
}

export type ScanRiskOutcome = 'SUCCESS' | 'PARTIAL_FAILURE' | 'ALERT';

export interface ScanRiskResult {
  outcome: ScanRiskOutcome;
  riskLevel: RiskLevel;
  alertTriggered: boolean;
  message: string;
}
