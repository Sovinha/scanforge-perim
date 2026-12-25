import fs from 'node:fs';
import path from 'node:path';
import {
  arenaActivateLoyalty,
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
import type { DeckEntry } from '../src/engine/types';

function expand(entries: DeckEntry[]): string[] {
  return entries.flatMap((e) => Array.from({ length: e.qty }, () => e.cardId));
}

const DECK_GRUUL_RAMP: DeckEntry[] = [
  { cardId: 'forest', qty: 10 },
  { cardId: 'mountain', qty: 4 },
  { cardId: 'stomping-ground', qty: 3 },
  { cardId: 'llanowar-elves', qty: 3 },
  { cardId: 'elvish-mystic', qty: 3 },
  { cardId: 'cultivate', qty: 3 },
  { cardId: 'rampant-growth', qty: 2 },
  { cardId: 'tarmogoyf', qty: 3 },
  { cardId: 'questing-beast-perim', qty: 2 },
  { cardId: 'elder-gargaroth', qty: 2 },
  { cardId: 'primeval-titan', qty: 2 },
  { cardId: 'pelakka-wurm', qty: 2 },
  { cardId: 'giant-spider', qty: 1 },
];

const DECK_BOROS_BURN: DeckEntry[] = [
  { cardId: 'mountain', qty: 10 },
  { cardId: 'plains', qty: 6 },
  { cardId: 'goblin-guide', qty: 3 },
  { cardId: 'monastery-swiftspear', qty: 3 },
  { cardId: 'lightning-bolt', qty: 4 },
  { cardId: 'shock', qty: 3 },
  { cardId: 'abrade', qty: 2 },
  { cardId: 'torch-the-tower', qty: 2 },
  { cardId: 'boros-lightning-helix', qty: 2 },
  { cardId: 'glorybringer', qty: 2 },
  { cardId: 'baneslayer-angel', qty: 2 },
  { cardId: 'gideon-blackblade', qty: 1 },
];

const DECK_DIMIR_CONTROL: DeckEntry[] = [
  { cardId: 'island', qty: 9 },
  { cardId: 'swamp', qty: 7 },
  { cardId: 'counterspell', qty: 4 },
  { cardId: 'mana-leak', qty: 2 },
  { cardId: 'negate', qty: 2 },
  { cardId: 'brainstorm', qty: 3 },
  { cardId: 'opt', qty: 3 },
  { cardId: 'duress', qty: 2 },
  { cardId: 'bitter-triumph', qty: 3 },
  { cardId: 'murderous-rider', qty: 2 },
  { cardId: 'ledger-shredder', qty: 2 },
  { cardId: 'nicol-bolas-dragon-god', qty: 1 },
];

const DECK_GOLGARI_MIDRANGE: DeckEntry[] = [
  { cardId: 'swamp', qty: 6 },
  { cardId: 'forest', qty: 6 },
  { cardId: 'overgrown-tomb', qty: 2 },
  { cardId: 'blooming-marsh', qty: 2 },
  { cardId: 'typhoid-rats', qty: 3 },
  { cardId: 'gifted-aetherborn', qty: 3 },
  { cardId: 'scavenging-ooze', qty: 3 },
  { cardId: 'ravenous-chupacabra', qty: 3 },
  { cardId: 'deadly-precision', qty: 2 },
  { cardId: 'acidic-slime', qty: 2 },
  { cardId: 'thragtusk', qty: 3 },
  { cardId: 'grave-titan', qty: 3 },
  { cardId: 'sheoldred-apocalypse', qty: 2 },
];

const specs = [
  { name: 'Time A1 · Gruul Ramp', entries: DECK_GRUUL_RAMP },
  { name: 'Time A2 · Boros Burn', entries: DECK_BOROS_BURN },
  { name: 'Time B1 · Dimir Controle', entries: DECK_DIMIR_CONTROL },
  { name: 'Time B2 · Golgari Midrange', entries: DECK_GOLGARI_MIDRANGE },
];

for (const s of specs) {
  const total = s.entries.reduce((sum, e) => sum + e.qty, 0);
  const check = validateDeckForFormat(s.entries, 'CASUAL');
  const bad = s.entries.filter(
    (e) => !CARDS_BY_ID.has(e.cardId) || !isOfficialMtgCard(e.cardId)
  );
  if (bad.length > 0 || check.violations.length > 0) {
    console.error('Deck inválido:', s.name, bad, check.violations);
    process.exit(1);
  }
  console.log(`✔ Deck 2v2 válido: ${s.name} (${total} cartas oficiais)`);
}

let state: ArenaDuelState = createArenaDuel({
  format: '2V2',
  difficulty: 4,
  startingLifeMode: 'STANDARD',
  playerDeckCardIds: expand(DECK_GRUUL_RAMP),
  primaryOpponent: SEED_NPCS[0],
  activeLocation: ALL_LOCATIONS[0],
  mode: 'FREE',
  requireCoinFlip: false,
});

const configs: Array<{
  seatId: SeatId;
  name: string;
  title: string;
  deck: string[];
}> = [
  {
    seatId: 'PLAYER',
    name: 'IA Gruul (Time A)',
    title: 'Ramp · Atropelar & Alcance',
    deck: expand(DECK_GRUUL_RAMP),
  },
  {
    seatId: 'ALLY',
    name: 'IA Boros (Time A)',
    title: 'Burn · Iniciativa & Gideon',
    deck: expand(DECK_BOROS_BURN),
  },
  {
    seatId: 'AI_1',
    name: 'IA Dimir (Time B)',
    title: 'Controle · Pilha & Bolas',
    deck: expand(DECK_DIMIR_CONTROL),
  },
  {
    seatId: 'AI_2',
    name: 'IA Golgari (Time B)',
    title: 'Toque Mortífero & Midrange',
    deck: expand(DECK_GOLGARI_MIDRANGE),
  },
];

for (const c of configs) {
  const seat = state.seats[c.seatId];
  if (!seat) continue;
  const shuffled = [...c.deck].sort(() => Math.random() - 0.5);
  state.seats[c.seatId] = {
    ...seat,
    isHuman: false,
    name: c.name,
    title: c.title,
    life: 20,
    hand: shuffled.slice(0, 7),
    deck: shuffled.slice(7),
    battlefield: [],
    graveyard: [],
    exile: [],
  };
}

let stage: AiTurnStage = 'LAND';
let castsDone = 0;
let steps = 0;
let stackPushes = 0;
let stackResolutions = 0;
let loyaltyActivations = 0;
const MAX_STEPS = 450;

while (!state.winnerTeam && steps < MAX_STEPS) {
  steps += 1;

  if (state.stack.length > 0) {
    state = arenaResolveTopOfStack(state);
    stackResolutions += 1;
    continue;
  }

  const prevSeat = state.activeSeatId;
  const prevStack = state.stack.length;
  const res = arenaExecuteSingleAiStep(state, stage, castsDone, 'TURBO', false);
  state = res.nextState;

  if (state.stack.length > prevStack) {
    stackPushes += 1;
  }

  // Activate Planeswalker loyalty (+1 / -2) automatically when a PW is on board
  const activeSeat = state.seats[prevSeat];
  if (
    activeSeat &&
    !activeSeat.eliminated &&
    (state.phase === 'MAIN_1' || state.phase === 'MAIN_2')
  ) {
    const pw = activeSeat.battlefield.find(
      (p) => (p.counters?.loyalty ?? 0) > 0 && p.loyaltyActivatedTurn !== state.turn
    );
    if (pw) {
      const mode = pw.counters.loyalty >= 4 ? 'MINUS_2' : 'PLUS_1';
      state = arenaActivateLoyalty(state, prevSeat, pw.instanceId, mode);
      loyaltyActivations += 1;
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

const log = state.log;
const friendlyFire = log.filter(
  (l) =>
    (/IA Gruul \(Time A\) atacou IA Boros \(Time A\)/i.test(l) ||
      /IA Boros \(Time A\) atacou IA Gruul \(Time A\)/i.test(l) ||
      /IA Dimir \(Time B\) atacou IA Golgari \(Time B\)/i.test(l) ||
      /IA Golgari \(Time B\) atacou IA Dimir \(Time B\)/i.test(l))
).length;
const invalidTargetCount = log.filter((l) => /sem alvo/i.test(l)).length;
const countersFired = log.filter((l) => /foi anulada/i.test(l)).length;
const brainstormsFixed = log.filter((l) => /devolveu 2 ao topo/i.test(l)).length;
const shockFastLands = log.filter((l) =>
  /Stomping Ground|Overgrown Tomb|Blooming Marsh/i.test(l)
).length;
const burnSpells = log.filter((l) =>
  /Lightning Bolt|Shock|Abrade|Torch the Tower|Lightning Helix/i.test(l)
).length;

const report = [
  '# Log do Duelo 2v2 — Gruul + Boros (Time A) vs Dimir + Golgari (Time B)',
  '',
  `- **Formato**: 2v2 Duplas · **Turnos**: ${state.turn} · **Passos**: ${steps}`,
  `- **Time Vencedor**: ${state.winnerTeam === 'A' ? 'Time A (Gruul + Boros)' : state.winnerTeam === 'B' ? 'Time B (Dimir + Golgari)' : 'N/A'}`,
  `- **Pilha LIFO**: ${stackPushes} empilhadas / ${stackResolutions} resolvidas`,
  `- **Anulações na Pilha**: ${countersFired} | **Brainstorm (devolveu 2)**: ${brainstormsFixed} | **Lealdade PW**: ${loyaltyActivations}`,
  `- **Burn/Dano Direto**: ${burnSpells} | **Shocklands/Fastlands**: ${shockFastLands}`,
  `- **Auditoria de Integridade**: Fogo Amigo = **${friendlyFire}** | Remoções sem alvo = **${invalidTargetCount}**`,
  '',
  '## Estado Final das Duplas',
  ...state.seatOrder.map((sid) => {
    const s = state.seats[sid];
    return `- **${s.name}** (Time ${s.teamId}): ${s.life} HP | Campo: ${s.battlefield.length} | Mão: ${s.hand.length} | Cemitério: ${s.graveyard.length} ${s.eliminated ? '*(Eliminado)*' : ''}`;
  }),
  '',
  '## Log Completo da Partida',
  ...log.map((line, idx) => `${idx + 1}. ${line}`),
  '',
];

const outPath = path.join(process.cwd(), 'DUEL_2V2_AI_LOG.md');
fs.writeFileSync(outPath, report.join('\n'), 'utf8');

console.log('\n=== RESULTADO DA SIMULAÇÃO 2v2 ===');
console.log(`Turnos: ${state.turn} | Passos: ${steps} | Vencedor: Time ${state.winnerTeam}`);
console.log(`Pilha LIFO: ${stackPushes}/${stackResolutions} | Anulações: ${countersFired} | Brainstorm(3-2): ${brainstormsFixed} | Lealdade PW: ${loyaltyActivations}`);
console.log(`Burn: ${burnSpells} | Shock/Fastlands: ${shockFastLands} | Fogo Amigo: ${friendlyFire} | Sem Alvo: ${invalidTargetCount}`);
for (const sid of state.seatOrder) {
  const s = state.seats[sid];
  console.log(`  - ${s.name} (Time ${s.teamId}): ${s.life} HP (Campo=${s.battlefield.length}, Cem=${s.graveyard.length})`);
}
console.log(`Log salvo em: ${outPath} (${log.length} eventos)`);
