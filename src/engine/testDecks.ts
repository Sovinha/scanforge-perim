import { parseDecklistText } from './decklistParser';
import {
  registerDynamicCards,
  type DynamicMtgCardRecord,
} from './dynamicCards';
import type { DeckArchetype, DeckEntry, ManaColor } from './types';

export interface EngineTestDeck {
  id: string;
  name: string;
  focus: string;
  colors: ManaColor[];
  decklist: string;
}

/**
 * Five 60-card stress decks designed to exercise the recently implemented
 * engine mechanics (tokens, equipment, sagas, temporary exile, targeting and
 * planeswalker loyalty). Card names are in English so the Scryfall resolver
 * can find them reliably.
 */
export const ENGINE_TEST_DECKS: EngineTestDeck[] = [
  {
    id: 'deck-test-1-selesnya-fichas',
    name: '🧪 Teste 1 · Selesnya Fichas',
    focus:
      'Criação de fichas, ETBs, contadores +1/+1 globais e modificadores estáticos com escopo (anthem, Intangible Virtue, Parallel Lives).',
    colors: ['G', 'W'],
    decklist: `Deck
4 Llanowar Elves
4 Venerated Loxodon
4 Adeline, Resplendent Cathar
4 Hornet Queen
4 Join the Dance
4 Raise the Alarm
4 Intangible Virtue
4 Parallel Lives
4 March of the Multitudes
2 Glorious Anthem
4 Temple Garden
4 Sunpetal Grove
8 Plains
6 Forest`,
  },
  {
    id: 'deck-test-2-boros-equipamentos',
    name: '🧪 Teste 2 · Boros Equipamentos',
    focus:
      'Equipamentos, transferência de equipamento entre criaturas, custos reduzidos (Puresteel/Fervent) e bônus condicionais (Colossus Hammer, Sword of Fire and Ice, Shadowspear).',
    colors: ['R', 'W'],
    decklist: `Deck
4 Stoneforge Mystic
4 Puresteel Paladin
4 Fervent Champion
4 Sram, Senior Edificer
2 Koll, the Forgemaster
4 Colossus Hammer
4 Lightning Greaves
4 Sword of Fire and Ice
4 Shadowspear
4 Sigarda's Aid
4 Sacred Foundry
4 Inspiring Vantage
8 Plains
6 Mountain`,
  },
  {
    id: 'deck-test-3-selesnya-sagas',
    name: '🧪 Teste 3 · Selesnya Encantamentos & Sagas',
    focus:
      'Sagas com capítulos sequenciais (lore counters), auras, gatilhos de encantamento (Setessan Champion, Sythis) e mana variável (Sanctum Weaver).',
    colors: ['G', 'W'],
    decklist: `Deck
4 Setessan Champion
4 Sythis, Harvest's Hand
4 Sanctum Weaver
4 Hallowed Haunting
4 The Birth of Meletis
4 History of Benalia
4 The First Iroan Games
4 Ghostly Prison
4 Rancor
2 Oblivion Ring
4 Temple Garden
4 Sunpetal Grove
8 Plains
6 Forest`,
  },
  {
    id: 'deck-test-4-azorius-blink',
    name: '🧪 Teste 4 · Azorius Blink & Controle',
    focus:
      'Exílio temporário (Banisher Priest, Skyclave Apparition, Glass Casket, Oblivion Ring), blink (Ephemerate, Restoration Angel), alvos válidos/inválidos e pilha (Counterspell).',
    colors: ['W', 'U'],
    decklist: `Deck
4 Banisher Priest
4 Skyclave Apparition
4 Restoration Angel
4 Reflector Mage
4 Ephemerate
4 Path to Exile
4 Swords to Plowshares
4 Counterspell
4 March of Otherworldly Light
2 Glass Casket
4 Hallowed Fountain
4 Glacial Fortress
8 Island
6 Plains`,
  },
  {
    id: 'deck-test-5-superamigos',
    name: '🧪 Teste 5 · Superamigos Planeswalkers',
    focus:
      'Lealdade (+/- uma vez por turno), estáticos (Teferi, Narset), mudança de tipo (Gideon), board wipe (Wrath of God) e proliferate (Karn\'s Bastion).',
    colors: ['W', 'U'],
    decklist: `Deck
4 Teferi, Time Raveler
4 Narset, Parter of Veils
3 The Wandering Emperor
3 Elspeth, Sun's Champion
2 Jace, the Mind Sculptor
2 Gideon, Ally of Zendikar
4 Wall of Omens
4 Wrath of God
4 Swords to Plowshares
4 Counterspell
2 Ghostly Prison
4 Hallowed Fountain
4 Glacial Fortress
2 Karn's Bastion
7 Plains
7 Island`,
  },
];

export const TEST_DECKS_SEED_ATTEMPT_KEY = 'scanforge-test-decks-v1';

export interface ResolvedTestDeck {
  deck: DeckArchetype;
  entries: DeckEntry[];
  missing: string[];
  resolvedFromScryfall: number;
}

/** Cards of the test decks that still have to be fetched. */
export const getTestDeckMissingNames = (): string[] =>
  Array.from(new Set(ENGINE_TEST_DECKS.flatMap((d) => parseDecklistText(d.decklist).externalMainRefs.map((r) => r.name))));

/**
 * Parses a test decklist, resolving any card not present in the local catalog
 * through `/api/scryfall-resolve` (registering the cards as dynamic playable
 * cards before re-parsing the list).
 */
export async function resolveEngineTestDeck(
  deck: EngineTestDeck
): Promise<ResolvedTestDeck> {
  const first = parseDecklistText(deck.decklist);
  let resolvedFromScryfall = 0;
  let missing: string[] = [];

  if (first.externalMainRefs.length > 0) {
    const names = Array.from(
      new Set(first.externalMainRefs.map((ref) => ref.name))
    );
    const res = await fetch('/api/scryfall-resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names }),
    });
    if (!res.ok) {
      throw new Error('Falha ao resolver as cartas do deck no Scryfall.');
    }
    const data = (await res.json()) as {
      resolved?: DynamicMtgCardRecord[];
      notFound?: string[];
    };
    if (data.resolved && data.resolved.length > 0) {
      registerDynamicCards(data.resolved, true);
      resolvedFromScryfall = data.resolved.length;
    }
    missing = data.notFound ?? [];
  }

  const parsed = parseDecklistText(deck.decklist);
  const entries = parsed.matchedMainEntries;
  if (entries.length === 0) {
    throw new Error(`Nenhuma carta reconhecida em "${deck.name}".`);
  }

  const built: DeckArchetype = {
    id: deck.id,
    name: deck.name,
    format: 'Padrão',
    era: 'Teste de Motor',
    tier: 'Custom',
    npcId: 'player',
    description: deck.focus,
    colors: deck.colors,
    entries,
    locationId: 'loc-ancient-forest',
    gearId: 'gear-mugic-conduit',
    mugicFocus: 'PUMP',
  };

  return { deck: built, entries, missing, resolvedFromScryfall };
}
