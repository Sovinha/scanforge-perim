import fs from 'node:fs';
import path from 'node:path';
import {
  arenaCreateToken,
  arenaEquipArtifact,
  arenaResolveTopOfStack,
  createArenaDuel,
  type ArenaDuelState,
  type SeatId,
} from '../src/engine/arenaDuel';
import {
  arenaExecuteSingleAiStep,
  type AiTurnStage,
} from '../src/engine/arenaAutomation';
import { ALL_LOCATIONS, CARDS_BY_ID, SEED_NPCS } from '../src/engine/catalog';
import { validateDeckForFormat } from '../src/engine/formats';
import { isOfficialMtgCard } from '../src/engine/scryfallArt';
import { auditDuelState } from '../src/engine/logAudit';
import type { DeckEntry } from '../src/engine/types';

function expandEntries(entries: DeckEntry[]): string[] {
  return entries.flatMap((e) => Array.from({ length: e.qty }, () => e.cardId));
}

const DECK_BLUE: DeckEntry[] = [
  { cardId: 'island', qty: 16 },
  { cardId: 'counterspell', qty: 4 },
  { cardId: 'mana-leak', qty: 2 },
  { cardId: 'brainstorm', qty: 3 },
  { cardId: 'opt', qty: 3 },
  { cardId: 'snapcaster-mage', qty: 2 },
  { cardId: 'mulldrifter', qty: 3 },
  { cardId: 'cloudkin-seer', qty: 3 },
  { cardId: 'brazen-borrower', qty: 2 },
  { cardId: 'consecrated-sphinx', qty: 2 },
];

const DECK_BLACK: DeckEntry[] = [
  { cardId: 'swamp', qty: 16 },
  { cardId: 'fatal-push', qty: 4 },
  { cardId: 'doom-blade', qty: 3 },
  { cardId: 'go-for-the-throat', qty: 3 },
  { cardId: 'dark-ritual', qty: 3 },
  { cardId: 'duress', qty: 2 },
  { cardId: 'vampire-nighthawk', qty: 3 },
  { cardId: 'nighthawk-scavenger', qty: 2 },
  { cardId: 'sheoldred-apocalypse', qty: 2 },
  { cardId: 'grave-titan', qty: 2 },
];

const DECK_WHITE: DeckEntry[] = [
  { cardId: 'plains', qty: 16 },
  { cardId: 'swords-to-plowshares', qty: 4 },
  { cardId: 'path-to-exile', qty: 3 },
  { cardId: 'healers-hawk', qty: 4 },
  { cardId: 'inspiring-overseer', qty: 3 },
  { cardId: 'thalia-guardian', qty: 3 },
  { cardId: 'banisher-priest', qty: 2 },
  { cardId: 'serra-angel', qty: 3 },
  { cardId: 'baneslayer-angel', qty: 2 },
];

const DECK_COLORLESS_ARTIFACTS: DeckEntry[] = [
  { cardId: 'island', qty: 8 },
  { cardId: 'plains', qty: 6 },
  { cardId: 'sol-ring', qty: 4 },
  { cardId: 'mox-opal', qty: 4 },
  { cardId: 'ornithopter', qty: 4 },
  { cardId: 'steel-overseer-bot', qty: 4 },
  { cardId: 'myr-enforcer-perim', qty: 4 },
  { cardId: 'cranial-plating', qty: 3 },
  { cardId: 'wurmcoil-engine-perim', qty: 3 },
];

// Validate all 4 decks
const deckSpecs = [
  { name: 'IA Azul (Controle)', entries: DECK_BLUE },
  { name: 'IA Preto (Remoção)', entries: DECK_BLACK },
  { name: 'IA Branco (Anjos/Exílio)', entries: DECK_WHITE },
  { name: 'IA Incolor (Artefatos)', entries: DECK_COLORLESS_ARTIFACTS },
];

for (const spec of deckSpecs) {
  const total = spec.entries.reduce((s, e) => s + e.qty, 0);
  const check = validateDeckForFormat(spec.entries, 'CASUAL');
  const nonOfficial = spec.entries.filter(
    (e) => !CARDS_BY_ID.has(e.cardId) || !isOfficialMtgCard(e.cardId)
  );
  if (nonOfficial.length > 0 || check.violations.length > 0) {
    console.error(`Deck inválido: ${spec.name}`, nonOfficial, check.violations);
    process.exit(1);
  }
  console.log(`✔ Deck válido: ${spec.name} (${total} cartas oficiais)`);
}

// Create a 4-player FFA match, then convert seat 0 (PLAYER) into an AI seat so ALL 4 seats are AI!
let state: ArenaDuelState = createArenaDuel({
  format: 'FFA4',
  difficulty: 4,
  startingLifeMode: 'STANDARD',
  playerDeckCardIds: expandEntries(DECK_BLUE),
  primaryOpponent: SEED_NPCS[0],
  activeLocation: ALL_LOCATIONS[0],
  mode: 'FREE',
  requireCoinFlip: false,
});

// Configure all 4 seats as AI with their exact distinct valid decks
const seatConfigs: Array<{
  seatId: SeatId;
  name: string;
  title: string;
  deck: string[];
}> = [
  {
    seatId: 'PLAYER',
    name: 'IA Azul (Jace Controle)',
    title: 'Mono-U · Pilha & Voar',
    deck: expandEntries(DECK_BLUE),
  },
  {
    seatId: 'AI_1',
    name: 'IA Preto (Liliana Remoção)',
    title: 'Mono-B · Destruição & Dreno',
    deck: expandEntries(DECK_BLACK),
  },
  {
    seatId: 'AI_2',
    name: 'IA Branco (Elspeth Anjos)',
    title: 'Mono-W · Exílio & Vínculo',
    deck: expandEntries(DECK_WHITE),
  },
  {
    seatId: 'AI_3',
    name: 'IA Incolor (Urza Artefatos)',
    title: 'Artefatos · Equipar & Marcadores',
    deck: expandEntries(DECK_COLORLESS_ARTIFACTS),
  },
];

for (const cfg of seatConfigs) {
  const seat = state.seats[cfg.seatId];
  if (!seat) continue;
  const shuffled = [...cfg.deck].sort(() => Math.random() - 0.5);
  state.seats[cfg.seatId] = {
    ...seat,
    isHuman: false,
    name: cfg.name,
    title: cfg.title,
    life: 20,
    hand: shuffled.slice(0, 7),
    deck: shuffled.slice(7),
    battlefield: [],
    graveyard: [],
    exile: [],
  };
}

// All seats were forced to 20 HP above; keep the HP-audit baseline consistent with that.
state = {
  ...state,
  startingHpBySeat: { PLAYER: 20, AI_1: 20, AI_2: 20, AI_3: 20 },
};

// Run step-by-step full automation across all 4 AI seats!
let stage: AiTurnStage = 'LAND';
let castsDone = 0;
let steps = 0;
let stackPushes = 0;
let stackResolutions = 0;
let tokensSpawned = 0;
let equipsPerformed = 0;
const MAX_STEPS = 450;

while (!state.winnerTeam && steps < MAX_STEPS) {
  steps += 1;

  // Resolve stack LIFO automatically when spells are on the stack
  if (state.stack.length > 0) {
    state = arenaResolveTopOfStack(state);
    stackResolutions += 1;
    continue;
  }

  const prevSeat = state.activeSeatId;
  const prevStackLen = state.stack.length;
  const res = arenaExecuteSingleAiStep(state, stage, castsDone, 'TURBO', false);
  state = res.nextState;

  if (state.stack.length > prevStackLen) {
    stackPushes += 1;
  }

  // Test Tokens & Equip mechanics organically during the 4-AI match:
  // - White AI spawns a 1/1 Soldier token on Turn 3
  // - Colorless Artifact AI equips Cranial Plating when it has a creature + mana
  const curSeat = state.seats[prevSeat];
  if (curSeat && !curSeat.eliminated && stage === 'CAST') {
    if (prevSeat === 'AI_2' && state.turn === 3 && tokensSpawned === 0) {
      state = arenaCreateToken(state, 'AI_2', 'SOLDIER');
      tokensSpawned += 1;
    }
    if (prevSeat === 'AI_3' && equipsPerformed < 2) {
      const plating = curSeat.battlefield.find(
        (p) => p.cardId === 'cranial-plating' && !p.equippedToPermId
      );
      const creature = curSeat.battlefield.find(
        (p) => CARDS_BY_ID.get(p.cardId)?.type === 'CREATURE'
      );
      const hasMana =
        Object.values(curSeat.manaPool).reduce((a, b) => a + b, 0) > 0;
      if (plating && creature && hasMana) {
        state = arenaEquipArtifact(state, 'AI_3', plating.instanceId, creature.instanceId);
        equipsPerformed += 1;
      }
    }
  }

  if (state.activeSeatId !== prevSeat) {
    stage = 'LAND';
    castsDone = 0;
  } else {
    stage = res.nextStage;
    castsDone = res.castsDone;
  }
}

const winnerSeat = state.seatOrder.find(
  (sid) => state.seats[sid]?.teamId === state.winnerTeam
);

const logLines = state.log;
const removalsFired = logLines.filter((l) =>
  /exilou|destruiu|causou .* dano|anulou/i.test(l)
).length;
const artifactsCast = logLines.filter((l) =>
  /Sol Ring|Mox Opal|Ornithopter|Steel Overseer|Myr Enforcer|Cranial Plating|Wurmcoil/i.test(l)
).length;
const countersEvents = logLines.filter((l) =>
  /marcador|\+1\/\+1|escudo/i.test(l)
).length;

// Camada 0 — deterministic post-match audit (no LLM). Fails the CI run on hard errors.
const audit = auditDuelState(state);

const reportLines: string[] = [
  '# Log do Duelo Simulado — 4 NPCs IA (Azul vs Preto vs Branco vs Incolor)',
  '',
  `- **Turnos jogados**: ${state.turn}`,
  `- **Passos de IA executados**: ${steps}`,
  `- **Vencedor**: ${winnerSeat ? state.seats[winnerSeat].name : 'Limite de turnos atingido'}`,
  `- **Mágicas na Pilha (LIFO)**: ${stackPushes} empilhadas · ${stackResolutions} resolvidas`,
  `- **Remoções / Exílios / Dano / Anulações**: ${removalsFired} eventos`,
  `- **Artefatos conjurados**: ${artifactsCast} eventos · **Equipar**: ${equipsPerformed} · **Fichas criadas**: ${tokensSpawned} · **Marcadores/Triggers**: ${countersEvents}`,
  '',
  '## Estado Final da Mesa',
  ...state.seatOrder.map((sid) => {
    const s = state.seats[sid];
    return `- **${s.name}**: ${s.life} HP | Campo: ${s.battlefield.length} | Mão: ${s.hand.length} | Cemitério: ${s.graveyard.length} | Exílio: ${s.exile.length} ${s.eliminated ? '*(Eliminado)*' : ''}`;
  }),
  '',
  '## Auditoria Determinística (Camada 0)',
  `- **Resultado**: ${audit.passed ? 'PASSOU' : 'FALHOU'} · ERROR=${audit.errorCount} · SUSPECT=${audit.suspectCount} · INFO=${audit.infoCount}`,
  ...audit.findings.map((f) => `- [${f.severity}] ${f.category}: ${f.summary}`),
  '',
  '## Log Completo da Partida',
  ...logLines.map((l, i) => `${i + 1}. ${l}`),
  '',
];

const outPath = path.join(process.cwd(), 'DUEL_4NPC_AI_LOG.md');
fs.writeFileSync(outPath, reportLines.join('\n'), 'utf8');

console.log('\n=== RESULTADO DA SIMULAÇÃO 4 NPCs IA ===');
console.log(`Turnos: ${state.turn} | Passos: ${steps} | Vencedor: ${winnerSeat ? state.seats[winnerSeat].name : 'N/A'}`);
console.log(`Pilha LIFO: ${stackPushes} empilhadas / ${stackResolutions} resolvidas`);
console.log(`Remoções/Interações: ${removalsFired} | Artefatos: ${artifactsCast} | Equipar: ${equipsPerformed} | Tokens: ${tokensSpawned} | Marcadores: ${countersEvents}`);
for (const sid of state.seatOrder) {
  const s = state.seats[sid];
  console.log(`  - ${s.name}: ${s.life} HP (Campo=${s.battlefield.length}, Cem=${s.graveyard.length}, Exílio=${s.exile.length})`);
}
console.log(`\nLog completo salvo em: ${outPath} (${logLines.length} eventos)`);
console.log(
  `Auditoria (Camada 0): ${audit.passed ? 'PASSOU' : 'FALHOU'} · ERROR=${audit.errorCount} · SUSPECT=${audit.suspectCount} · INFO=${audit.infoCount}`
);
for (const f of audit.findings) {
  console.log(`  - [${f.severity}] ${f.category}: ${f.summary}`);
}
if (!audit.passed) {
  console.error('Auditoria determinística encontrou ERROR — falhando o CI.');
  process.exit(1);
}
