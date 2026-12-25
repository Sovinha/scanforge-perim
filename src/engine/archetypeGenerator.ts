import type {
  AiProfile,
  CardDef,
  DeckArchetype,
  DeckEntry,
  ManaColor,
} from './types';

interface ArchetypeBlueprint {
  family: string;
  regionId: string;
  colors: ManaColor[];
  aiProfile: AiProfile;
  locationId: string;
  gearId: string;
  mugicFocus: 'PUMP' | 'HEAL' | 'PING';
  preferredCardIds: string[];
  preferredTypes: Array<'CREATURE' | 'INSTANT' | 'SORCERY' | 'ARTIFACT'>;
}

const ERAS = [
  'Era Clássica (1993–1999)',
  'Era Invasão & Odisséia',
  'Era Ravnica & Guildas',
  'Era Moderna',
  'Era Pioneer',
  'Era Legacy / Vintage',
  'Era Perim Expandido',
];

const FORMATS = [
  'Perim Constructed',
  'Moderno',
  'Legacy',
  'Pioneer',
  'Clássico',
  'Pauper',
  'Fenda Temática',
];

const TIERS = ['Tier 1', 'Tier 1.5', 'Tier 2', 'Tier 2.5', 'Rogues / Cult'];

const BASIC_LAND_BY_COLOR: Record<ManaColor, string> = {
  W: 'plains',
  U: 'island',
  B: 'swamp',
  R: 'mountain',
  G: 'forest',
  C: 'island',
};

const ARCHETYPE_FAMILIES: ArchetypeBlueprint[] = [
  // Mono-Color Families (W, U, B, R, G)
  {
    family: 'White Weenie Solar',
    regionId: 'reg-color-plains',
    colors: ['W'],
    aiProfile: 'AGGRO',
    locationId: 'loc-sky-citadel',
    gearId: 'gear-citadel-aegis',
    mugicFocus: 'PUMP',
    preferredCardIds: ['savannah-lions', 'thalia-guardian', 'swords-to-plowshares', 'path-to-exile', 'serra-angel', 'sun-titan-warden', 'banishing-light'],
    preferredTypes: ['CREATURE', 'INSTANT'],
  },
  {
    family: 'Anjos da Cidadela',
    regionId: 'reg-color-plains',
    colors: ['W'],
    aiProfile: 'CONTROL',
    locationId: 'loc-sky-citadel',
    gearId: 'gear-citadel-aegis',
    mugicFocus: 'HEAL',
    preferredCardIds: ['serra-angel', 'sun-titan-warden', 'swords-to-plowshares', 'path-to-exile', 'banishing-light', 'sol-ring', 'thalia-guardian'],
    preferredTypes: ['CREATURE', 'INSTANT', 'SORCERY'],
  },
  {
    family: 'Delver Tempo Azul',
    regionId: 'reg-color-island',
    colors: ['U'],
    aiProfile: 'AGGRO',
    locationId: 'loc-tidal-archipelago',
    gearId: 'gear-mugic-conduit',
    mugicFocus: 'PING',
    preferredCardIds: ['delver-of-secrets', 'brainstorm', 'ponder-scroll', 'counterspell', 'snapcaster-mage', 'vendilion-clique-scout', 'murktide-regent-perim'],
    preferredTypes: ['CREATURE', 'INSTANT'],
  },
  {
    family: 'Controle de Tolaria',
    regionId: 'reg-color-island',
    colors: ['U'],
    aiProfile: 'CONTROL',
    locationId: 'loc-tidal-archipelago',
    gearId: 'gear-mugic-conduit',
    mugicFocus: 'HEAL',
    preferredCardIds: ['counterspell', 'force-of-will-echo', 'brainstorm', 'ponder-scroll', 'snapcaster-mage', 'murktide-regent-perim', 'vendilion-clique-scout'],
    preferredTypes: ['INSTANT', 'SORCERY', 'CREATURE'],
  },
  {
    family: 'Mono-Black Midrange',
    regionId: 'reg-color-swamp',
    colors: ['B'],
    aiProfile: 'CONTROL',
    locationId: 'loc-shadow-swamp',
    gearId: 'gear-aether-core',
    mugicFocus: 'PING',
    preferredCardIds: ['fatal-push', 'thoughtseize-echo', 'dark-confidant', 'vampire-nighthawk', 'sheoldred-apocalypse', 'dark-ritual', 'gravecrawler-ghoul'],
    preferredTypes: ['CREATURE', 'INSTANT', 'SORCERY'],
  },
  {
    family: 'Ritual Necrótico',
    regionId: 'reg-color-swamp',
    colors: ['B'],
    aiProfile: 'COMBO',
    locationId: 'loc-shadow-swamp',
    gearId: 'gear-aether-core',
    mugicFocus: 'PING',
    preferredCardIds: ['dark-ritual', 'gravecrawler-ghoul', 'dark-confidant', 'sheoldred-apocalypse', 'fatal-push', 'thoughtseize-echo', 'sol-ring'],
    preferredTypes: ['INSTANT', 'CREATURE'],
  },
  {
    family: 'Red Deck Wins / Burn',
    regionId: 'reg-color-mountain',
    colors: ['R'],
    aiProfile: 'AGGRO',
    locationId: 'loc-magma-peaks',
    gearId: 'gear-perim-blade',
    mugicFocus: 'PING',
    preferredCardIds: ['lightning-bolt', 'lava-spike', 'chain-lightning', 'goblin-guide', 'monastery-swiftspear', 'eidolon-great-revel', 'ragavan-nimble-pilferer'],
    preferredTypes: ['INSTANT', 'SORCERY', 'CREATURE'],
  },
  {
    family: 'Dragões de Shiv',
    regionId: 'reg-color-mountain',
    colors: ['R'],
    aiProfile: 'AGGRO',
    locationId: 'loc-magma-peaks',
    gearId: 'gear-perim-blade',
    mugicFocus: 'PUMP',
    preferredCardIds: ['shivan-dragon', 'fury-incarnation', 'ragavan-nimble-pilferer', 'lightning-bolt', 'sol-ring', 'goblin-guide', 'chain-lightning'],
    preferredTypes: ['CREATURE', 'INSTANT'],
  },
  {
    family: 'Elfos & Ramp Verde',
    regionId: 'reg-color-forest',
    colors: ['G'],
    aiProfile: 'RAMP',
    locationId: 'loc-ancient-forest',
    gearId: 'gear-mugic-conduit',
    mugicFocus: 'PUMP',
    preferredCardIds: ['llanowar-elves', 'birds-of-paradise', 'rampant-growth', 'cultivate', 'primeval-titan', 'craterhoof-behemoth', 'questing-beast-perim'],
    preferredTypes: ['CREATURE', 'SORCERY'],
  },
  {
    family: 'Stompy da Floresta',
    regionId: 'reg-color-forest',
    colors: ['G'],
    aiProfile: 'RAMP',
    locationId: 'loc-ancient-forest',
    gearId: 'gear-perim-blade',
    mugicFocus: 'PUMP',
    preferredCardIds: ['tarmogoyf', 'scavenging-ooze', 'questing-beast-perim', 'llanowar-elves', 'primeval-titan', 'craterhoof-behemoth', 'cultivate'],
    preferredTypes: ['CREATURE', 'SORCERY'],
  },
  // 5 Guild Families
  {
    family: 'Azorius Control Clássico',
    regionId: 'reg-guild-azorius',
    colors: ['W', 'U'],
    aiProfile: 'CONTROL',
    locationId: 'loc-sky-citadel',
    gearId: 'gear-citadel-aegis',
    mugicFocus: 'HEAL',
    preferredCardIds: ['azorius-sky-judge', 'supreme-decree-azorius', 'sphinx-revelation-echo', 'counterspell', 'swords-to-plowshares', 'snapcaster-mage', 'brainstorm'],
    preferredTypes: ['INSTANT', 'CREATURE'],
  },
  {
    family: 'Orzhov Sindicato Midrange',
    regionId: 'reg-guild-orzhov',
    colors: ['W', 'B'],
    aiProfile: 'CONTROL',
    locationId: 'loc-shadow-swamp',
    gearId: 'gear-aether-core',
    mugicFocus: 'HEAL',
    preferredCardIds: ['orzhov-pontiff-knight', 'vindicate-decree', 'orzhov-vault-angel', 'swords-to-plowshares', 'fatal-push', 'vampire-nighthawk', 'sheoldred-apocalypse'],
    preferredTypes: ['CREATURE', 'INSTANT', 'SORCERY'],
  },
  {
    family: 'Rakdos Scam / Aggro',
    regionId: 'reg-guild-rakdos',
    colors: ['B', 'R'],
    aiProfile: 'AGGRO',
    locationId: 'loc-magma-peaks',
    gearId: 'gear-perim-blade',
    mugicFocus: 'PING',
    preferredCardIds: ['rakdos-cackler-blade', 'kolaghan-command-echo', 'kroxa-flame-titan', 'lightning-bolt', 'fatal-push', 'thoughtseize-echo', 'ragavan-nimble-pilferer'],
    preferredTypes: ['CREATURE', 'INSTANT'],
  },
  {
    family: 'Simic Ramp & Evolução',
    regionId: 'reg-guild-simic',
    colors: ['G', 'U'],
    aiProfile: 'RAMP',
    locationId: 'loc-ancient-forest',
    gearId: 'gear-mugic-conduit',
    mugicFocus: 'PUMP',
    preferredCardIds: ['simic-growth-spiral', 'simic-hydroid-krasis', 'simic-bio-leviathan', 'llanowar-elves', 'birds-of-paradise', 'brainstorm', 'primeval-titan'],
    preferredTypes: ['CREATURE', 'INSTANT', 'SORCERY'],
  },
  {
    family: 'Boros Burn & Legião',
    regionId: 'reg-guild-boros',
    colors: ['R', 'W'],
    aiProfile: 'AGGRO',
    locationId: 'loc-magma-peaks',
    gearId: 'gear-perim-blade',
    mugicFocus: 'PING',
    preferredCardIds: ['boros-charm-flare', 'boros-lightning-helix', 'boros-aurelia-vanguard', 'lightning-bolt', 'goblin-guide', 'monastery-swiftspear', 'savannah-lions'],
    preferredTypes: ['INSTANT', 'CREATURE'],
  },
  // Colorless / Artifacts / Nexus
  {
    family: 'Affinity / Enxame de Cromo',
    regionId: 'reg-nexus-hub',
    colors: ['C', 'U'],
    aiProfile: 'COMBO',
    locationId: 'loc-nexus-arena',
    gearId: 'gear-aether-core',
    mugicFocus: 'PUMP',
    preferredCardIds: ['ornithopter', 'cranial-plating', 'mox-opal', 'steel-overseer-bot', 'myr-enforcer-perim', 'sol-ring', 'wurmcoil-engine-perim', 'aether-vial-scanner'],
    preferredTypes: ['ARTIFACT', 'CREATURE'],
  },
  // 3 Expansion Rift Families (Crossover Temático)
  {
    family: 'Vanguarda Heróis Reunidos',
    regionId: 'reg-rift-heroes',
    colors: ['W', 'U', 'R'],
    aiProfile: 'COMBO',
    locationId: 'loc-hero-helicarrier',
    gearId: 'gear-citadel-aegis',
    mugicFocus: 'PUMP',
    preferredCardIds: ['vanguard-shield-captain', 'arc-reactor-armor', 'thunder-hammer-strike', 'gamma-titan-rage', 'chrono-gauntlet-relic', 'sol-ring', 'boros-aurelia-vanguard'],
    preferredTypes: ['CREATURE', 'ARTIFACT', 'INSTANT'],
  },
  {
    family: 'Dojo Esgoto dos Mutantes',
    regionId: 'reg-rift-mutants',
    colors: ['U', 'B', 'G'],
    aiProfile: 'CONTROL',
    locationId: 'loc-mutant-sewer',
    gearId: 'gear-perim-blade',
    mugicFocus: 'PING',
    preferredCardIds: ['katana-shell-leader', 'sai-fury-brawler', 'bo-staff-technician', 'sensei-shadow-mentor', 'ooze-mutagen-vial', 'fatal-push', 'tarmogoyf'],
    preferredTypes: ['CREATURE', 'INSTANT'],
  },
  {
    family: 'Blitz Zona Supersônica',
    regionId: 'reg-rift-supersonic',
    colors: ['U', 'R'],
    aiProfile: 'AGGRO',
    locationId: 'loc-supersonic-loop',
    gearId: 'gear-perim-blade',
    mugicFocus: 'PUMP',
    preferredCardIds: ['cobalt-speed-runner', 'twin-tail-mechanic', 'crimson-knuckle-guardian', 'spin-dash-blitz', 'chaos-prism-emerald', 'lightning-bolt', 'goblin-guide'],
    preferredTypes: ['CREATURE', 'INSTANT', 'ARTIFACT'],
  },
  {
    family: 'Multiverso Relíquia Combo',
    regionId: 'reg-nexus-hub',
    colors: ['C', 'U', 'B'],
    aiProfile: 'COMBO',
    locationId: 'loc-nexus-arena',
    gearId: 'gear-aether-core',
    mugicFocus: 'PING',
    preferredCardIds: ['black-lotus-relic', 'mana-crypt-relic', 'mox-opal', 'sol-ring', 'dark-ritual', 'brainstorm', 'wurmcoil-engine-perim', 'chrono-gauntlet-relic'],
    preferredTypes: ['ARTIFACT', 'INSTANT', 'CREATURE'],
  },
];

const VARIANT_SUBTITLES = [
  'Prime',
  'Clássico',
  'Turbo',
  'Midrange',
  'Tempo',
  'Overdrive',
  'Competitivo',
  'Relíquia',
  'Vanguarda',
  'Campeão',
];

/**
 * Deterministic generator of 200 unique DeckArchetype definitions.
 * Every archetype guarantees valid cardIds from the provided pool (with automatic fallback)
 * and exact 40 or 60 card totals.
 */
export function generateTop200Archetypes(cardPool: CardDef[]): DeckArchetype[] {
  const byId = new Map(cardPool.map((c) => [c.id, c]));
  const nonLandFallback = cardPool.filter((c) => c.type !== 'LAND');
  const results: DeckArchetype[] = [];

  for (let i = 0; i < 200; i += 1) {
    const seq = String(i + 1).padStart(3, '0');
    const bp = ARCHETYPE_FAMILIES[i % ARCHETYPE_FAMILIES.length];
    const variantIdx = Math.floor(i / ARCHETYPE_FAMILIES.length);
    const subtitle = VARIANT_SUBTITLES[variantIdx % VARIANT_SUBTITLES.length];
    const deckSize = i % 2 === 0 ? 40 : 60;
    const landCount = deckSize === 40 ? 16 : 24;
    const spellCount = deckSize - landCount;

    const entriesMap = new Map<string, number>();

    // 1. Distribute basic lands matching blueprint color identity
    const activeColors = bp.colors.filter((c) => c !== 'C');
    const landColors: ManaColor[] =
      activeColors.length > 0 ? activeColors : ['U', 'R'];

    for (let l = 0; l < landCount; l += 1) {
      const color = landColors[l % landColors.length];
      const landId = byId.has(BASIC_LAND_BY_COLOR[color])
        ? BASIC_LAND_BY_COLOR[color]
        : 'island';
      entriesMap.set(landId, (entriesMap.get(landId) ?? 0) + 1);
    }

    // 2. Build ordered candidate spell pool (preferred cards -> color-matched -> fallback)
    const candidateIds: string[] = [];
    const seen = new Set<string>();

    const pushUnique = (id: string) => {
      if (!seen.has(id) && byId.has(id) && byId.get(id)?.type !== 'LAND') {
        seen.add(id);
        candidateIds.push(id);
      }
    };

    // Rotate preferred cards deterministically per variant so each of the 200 decks differs
    for (let p = 0; p < bp.preferredCardIds.length; p += 1) {
      const rotated =
        bp.preferredCardIds[(p + variantIdx) % bp.preferredCardIds.length];
      pushUnique(rotated);
    }

    for (const card of nonLandFallback) {
      const colorMatch =
        card.colors.includes('C') ||
        card.colors.some((c) => bp.colors.includes(c));
      if (colorMatch) pushUnique(card.id);
    }

    // Automatic safety fallback so we never break even with a reduced pool
    for (const card of nonLandFallback) {
      pushUnique(card.id);
    }

    // 3. Fill exact spellCount obeying 4-copy limit (1-copy limit for RELIC cards!)
    let filled = 0;
    let cursor = 0;
    let guard = 0;
    while (filled < spellCount && candidateIds.length > 0 && guard < 1000) {
      guard += 1;
      const cid = candidateIds[cursor % candidateIds.length];
      const def = byId.get(cid);
      const maxCopies = def?.tierCap === 'RELIC' ? 1 : 4;
      const currentQty = entriesMap.get(cid) ?? 0;

      if (currentQty < maxCopies) {
        const add = Math.min(
          maxCopies - currentQty,
          spellCount - filled,
          def?.tierCap === 'RELIC' ? 1 : 2
        );
        entriesMap.set(cid, currentQty + add);
        filled += add;
      }
      cursor += 1;
    }

    // Final safety pad with basic land if pool was somehow tiny
    if (filled < spellCount) {
      const fallbackLand = BASIC_LAND_BY_COLOR[landColors[0]] ?? 'mountain';
      entriesMap.set(
        fallbackLand,
        (entriesMap.get(fallbackLand) ?? 0) + (spellCount - filled)
      );
    }

    const entries: DeckEntry[] = Array.from(entriesMap.entries()).map(
      ([cardId, qty]) => ({ cardId, qty })
    );

    const era = ERAS[(i + variantIdx) % ERAS.length];
    const format =
      bp.regionId.startsWith('reg-rift-')
        ? 'Fenda Temática'
        : FORMATS[(i + variantIdx * 2) % (FORMATS.length - 1)];
    const tier = TIERS[variantIdx % TIERS.length];

    results.push({
      id: `arch-${seq}`,
      name: `${bp.family} · ${subtitle} #${seq}`,
      format,
      era,
      tier,
      npcId: `npc-arch-${seq}`,
      entries,
      colors: bp.colors,
      regionId: bp.regionId,
      deckSize,
      aiProfile: bp.aiProfile,
      locationId: bp.locationId,
      gearId: bp.gearId,
      mugicFocus: bp.mugicFocus,
      description: `Lista ${deckSize} cartas (${format}) focada em ${bp.family} com sinergia para ${bp.aiProfile}.`,
    });
  }

  return results;
}
