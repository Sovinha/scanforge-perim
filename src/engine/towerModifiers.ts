import type { SeatId } from './arenaDuel';

export type ModifierRank = 1 | 2 | 3;
export type ModifierPolarity = 'POSITIVE' | 'NEGATIVE';
export type ModifierKind = 'FIXED' | 'PULSE';

export interface TowerModifierDef {
  id: string;
  name: string;
  polarity: ModifierPolarity;
  kind: ModifierKind;
  tiers: Record<ModifierRank, string>;
}

export interface RolledTowerModifier {
  slot: 1 | 2 | 3;
  modifierId: string;
  name: string;
  polarity: ModifierPolarity;
  kind: ModifierKind;
  rank: ModifierRank;
  seatId: SeatId;
  effectText: string;
  triggeredAtTurn: number;
  /** Slot 3 [Pulso]: the one turn it covers. Slots 1/2 [Pulso] come back every 3 turns (3, 6, 9...). */
  expiresAfterTurn?: number;
}

export interface TowerMatchModifiersState {
  enabled: boolean;
  slot1: RolledTowerModifier;
  slot2: RolledTowerModifier;
  slot3: RolledTowerModifier | null;
  slot3Triggered: boolean;
  slot3TriggerReason?: string;
  /** Secret randomized per-match trigger turn (2..7) */
  slot3TriggerTurn?: number;
  /** Secret randomized per-match HP threshold ratio (0.35..0.75) */
  slot3TriggerHpRatio?: number;
  /** Secret randomized target bias mode */
  slot3TargetMode?: 'PURE_RANDOM' | 'LEADER' | 'TRAILING';
  /** Tracks per-turn activation counters for interactive modifiers like P07, P09, P17 */
  usedThisTurn: Record<string, number>;
  /** P22: attackers that took damage and survived the last combat. */
  wounded?: string[];
}

export const POSITIVE_TOWER_MODIFIERS: TowerModifierDef[] = [
  {
    id: 'P01',
    name: 'Solo Fértil',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: '+1 terreno adicional/turno',
      2: '+2 terrenos adicionais/turno (os extras entram virados)',
      3: '+3 terrenos adicionais/turno (os extras entram virados)',
    },
  },
  {
    id: 'P02',
    name: 'Sopro de Ímpeto',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Suas criaturas entram com ímpeto: a 1ª do turno',
      2: 'Suas criaturas entram com ímpeto: as 2 primeiras do turno',
      3: 'Suas criaturas entram com ímpeto: as 3 primeiras do turno',
    },
  },
  {
    id: 'P03',
    name: 'Alinhamento Arcano',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Sua 1ª mágica não-criatura do turno custa {1} a menos',
      2: 'Suas 2 primeiras mágicas não-criatura do turno custam {1} a menos',
      3: 'Suas 3 primeiras mágicas não-criatura do turno custam {1} a menos',
    },
  },
  {
    id: 'P04',
    name: 'Visão do Oráculo',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Na manutenção, faça vidência 1',
      2: 'Na manutenção, faça vidência 2',
      3: 'Na manutenção, faça vidência 3',
    },
  },
  {
    id: 'P05',
    name: 'Bastião de Emergência',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Suas bloqueadoras ganham +0/+1 até o fim do turno',
      2: 'Suas bloqueadoras ganham +0/+2 até o fim do turno',
      3: 'Suas bloqueadoras ganham +0/+3 até o fim do turno',
    },
  },
  {
    id: 'P06',
    name: 'Gume Afiado',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'No combate, 1 atacante ganha +1/+0',
      2: 'No combate, 2 atacantes ganham +1/+0',
      3: 'No combate, 3 atacantes ganham +1/+0',
    },
  },
  {
    id: 'P07',
    name: 'Brisa da Reciclagem',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: '1x/turno: descarte a última carta da mão e compre outra',
      2: 'Até 2x/turno: descarte a última carta da mão e compre outra',
      3: 'Até 3x/turno: descarte a última carta da mão e compre outra',
    },
  },
  {
    id: 'P08',
    name: 'Forja de Sangue Jovem',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Sua 1ª criatura do turno entra com um marcador +1/+1',
      2: 'Suas 2 primeiras criaturas do turno entram com um marcador +1/+1 cada',
      3: 'Suas 3 primeiras criaturas do turno entram com um marcador +1/+1 cada',
    },
  },
  {
    id: 'P09',
    name: 'Eco Raso',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: '1x/turno: devolva do cemitério à mão uma carta de custo até 1',
      2: '1x/turno: devolva do cemitério à mão uma carta de custo até 2',
      3: '1x/turno: devolva do cemitério à mão uma carta de custo até 3',
    },
  },
  {
    id: 'P10',
    name: 'Reserva de Vitalidade',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Na manutenção, ganhe 1 de vida',
      2: 'Na manutenção, ganhe 2 de vida',
      3: 'Na manutenção, ganhe 3 de vida',
    },
  },
  {
    id: 'P11',
    name: 'Vigia Incansável',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'No combate, até 1 atacante ganha vigilância',
      2: 'No combate, até 2 atacantes ganham vigilância',
      3: 'No combate, até 3 atacantes ganham vigilância',
    },
  },
  {
    id: 'P12',
    name: 'Asas de Vento',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Até 1 criatura sua ganha alcance, escolhida no começo e no fim do seu turno',
      2: 'Até 2 criaturas suas ganham alcance, escolhidas no começo e no fim do seu turno',
      3: 'Até 3 criaturas suas ganham alcance, escolhidas no começo e no fim do seu turno',
    },
  },
  {
    id: 'P13',
    name: 'Instinto Predatório',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'No combate, até 1 atacante ganha atropelar',
      2: 'No combate, até 2 atacantes ganham atropelar',
      3: 'No combate, até 3 atacantes ganham atropelar',
    },
  },
  {
    id: 'P14',
    name: 'Bálsamo de Batalha',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'No combate, até 1 atacante ganha vínculo com a vida',
      2: 'No combate, até 2 atacantes ganham vínculo com a vida',
      3: 'No combate, até 3 atacantes ganham vínculo com a vida',
    },
  },
  {
    id: 'P15',
    name: 'Mão de Tesouros',
    polarity: 'POSITIVE',
    kind: 'PULSE',
    tiers: {
      1: 'Cria 1 Tesouro (+1 mana de qualquer cor)',
      2: 'Cria 2 Tesouros (+2 mana de qualquer cor)',
      3: 'Cria 3 Tesouros (+3 mana de qualquer cor)',
    },
  },
  {
    id: 'P16',
    name: 'Sussurro do Sepulcro',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Na manutenção, faça vigiar 1',
      2: 'Na manutenção, faça vigiar 2',
      3: 'Na manutenção, faça vigiar 3',
    },
  },
  {
    id: 'P17',
    name: 'Pacto Favorável',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Até 1x/turno: pague 2 de vida por 1 mana de qualquer cor',
      2: 'Até 2x/turno: pague 2 de vida por 1 mana de qualquer cor',
      3: 'Até 3x/turno: pague 2 de vida por 1 mana de qualquer cor',
    },
  },
  {
    id: 'P18',
    name: 'Bônus da Vanguarda',
    polarity: 'POSITIVE',
    kind: 'PULSE',
    tiers: {
      1: 'Cria 1 ficha de Soldado 1/1 branca',
      2: 'Cria 2 fichas de Soldado 1/1 brancas',
      3: 'Cria 3 fichas de Soldado 1/1 brancas',
    },
  },
  {
    id: 'P19',
    name: 'Manto de Escudo',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Até 1 criatura sua ganha salvaguarda {1}: mágica ou habilidade ativada do oponente que mirar nela é anulada se ele não pagar {1}',
      2: 'Até 2 criaturas suas ganham salvaguarda {1}: mágica ou habilidade ativada do oponente que mirar nelas é anulada se ele não pagar {1}',
      3: 'Até 3 criaturas suas ganham salvaguarda {1}: mágica ou habilidade ativada do oponente que mirar nelas é anulada se ele não pagar {1}',
    },
  },
  {
    id: 'P20',
    name: 'Fúria de Invocação',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'A 1ª criatura que você conjura no turno custa {1} a menos',
      2: 'As 2 primeiras criaturas que você conjura no turno custam {1} a menos',
      3: 'As 3 primeiras criaturas que você conjura no turno custam {1} a menos',
    },
  },
  {
    id: 'P21',
    name: 'Escolha do Destino',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Na compra do turno, olhe 2 cartas do topo e fique com 1; o resto vai para o fundo',
      2: 'Na compra do turno, olhe 3 cartas do topo e fique com 1; o resto vai para o fundo',
      3: 'Na compra do turno, olhe 4 cartas do topo e fique com 1; o resto vai para o fundo',
    },
  },
  {
    id: 'P22',
    name: 'Recuo Tático',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Depois do combate, devolva à mão até 1 atacante sua que levou dano e sobreviveu',
      2: 'Depois do combate, devolva à mão até 2 atacantes suas que levaram dano e sobreviveram',
      3: 'Depois do combate, devolva à mão até 3 atacantes suas que levaram dano e sobreviveram',
    },
  },
  {
    id: 'P23',
    name: 'Maré Residual',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Na etapa final, desvire até 1 terreno',
      2: 'Na etapa final, desvire até 2 terrenos',
      3: 'Na etapa final, desvire até 3 terrenos',
    },
  },
  {
    id: 'P24',
    name: 'Eco da Destruição',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Quando uma criatura sua morre, ganhe 1 de vida e faça vidência 1 (até 1x por turno)',
      2: 'Quando uma criatura sua morre, ganhe 1 de vida e faça vidência 1 (até 2x por turno)',
      3: 'Quando uma criatura sua morre, ganhe 1 de vida e faça vidência 1 (até 3x por turno)',
    },
  },
  {
    id: 'P25',
    name: 'Trilha de Pistas',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Ao causar dano de combate ao oponente, investigue 1x (1x por combate)',
      2: 'Ao causar dano de combate ao oponente, investigue 2x (1x por combate)',
      3: 'Ao causar dano de combate ao oponente, investigue 3x (1x por combate)',
    },
  },
];

export const NEGATIVE_TOWER_MODIFIERS: TowerModifierDef[] = [
  {
    id: 'N01',
    name: 'Pacto da Paz',
    polarity: 'NEGATIVE',
    kind: 'PULSE',
    tiers: {
      1: 'Conjura no máximo 1 criatura neste turno',
      2: 'Não pode conjurar criaturas neste turno',
      3: 'Não pode conjurar criaturas nem ativar habilidades delas neste turno',
    },
  },
  {
    id: 'N02',
    name: 'Solo Petrificado',
    polarity: 'NEGATIVE',
    kind: 'PULSE',
    tiers: {
      1: 'O terreno do turno entra virado (1 turno)',
      2: 'O terreno do turno entra virado e custa 1 de vida (1 turno)',
      3: 'Não pode baixar terrenos (1 turno)',
    },
  },
  {
    id: 'N03',
    name: 'Fadiga de Marcha',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Ataca com no máximo 3 criaturas/combate',
      2: 'Ataca com no máximo 2 criaturas/combate',
      3: 'Ataca com no máximo 1 criatura/combate',
    },
  },
  {
    id: 'N04',
    name: 'Aterrissagem Pesada',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Sua 1ª criatura do turno entra virada',
      2: 'Suas 2 primeiras criaturas do turno entram viradas',
      3: 'Todas as suas criaturas entram viradas',
    },
  },
  {
    id: 'N05',
    name: 'Neblina na Pilha',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Mágicas fora da sua fase principal custam {1} a mais',
      2: 'Mágicas fora da sua fase principal custam {2} a mais',
      3: 'Mágicas fora da sua fase principal custam {3} a mais',
    },
  },
  {
    id: 'N06',
    name: 'Fadiga de Relíquias',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Habilidades ativadas (exceto mana) custam {1} a mais',
      2: 'Habilidades ativadas (exceto mana) custam {2} a mais',
      3: 'Habilidades ativadas (exceto mana) custam {3} a mais',
    },
  },
  {
    id: 'N07',
    name: 'Imposto de Horda',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Da 2ª criatura do turno em diante, custa {1} a mais',
      2: 'Da 2ª criatura do turno em diante, custa {2} a mais',
      3: 'Da 2ª criatura do turno em diante, custa {3} a mais',
    },
  },
  {
    id: 'N08',
    name: 'Túmulo Selado',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'A 1ª carta que iria para o seu cemitério no turno é exilada',
      2: 'As 2 primeiras cartas que iriam para o seu cemitério no turno são exiladas',
      3: 'Toda carta que iria para o seu cemitério é exilada',
    },
  },
  {
    id: 'N09',
    name: 'Dreno de Manutenção',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Na manutenção, perde 1 de vida (para em 1)',
      2: 'Na manutenção, perde 2 de vida (para em 1)',
      3: 'Na manutenção, perde 3 de vida (para em 1)',
    },
  },
  {
    id: 'N10',
    name: 'Mão Apertada',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Tamanho máximo de mão -1 (6 cartas)',
      2: 'Tamanho máximo de mão -2 (5 cartas)',
      3: 'Tamanho máximo de mão -3 (4 cartas)',
    },
  },
  {
    id: 'N11',
    name: 'Correntes de Ferrugem',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'No combate, 1 criatura sua recebe -1/-0',
      2: 'No combate, 2 criaturas suas recebem -1/-0',
      3: 'No combate, 3 criaturas suas recebem -1/-0',
    },
  },
  {
    id: 'N12',
    name: 'Armadura Trincada',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Até 1 bloqueadora sua recebe -0/-1 (resistência mín. 1)',
      2: 'Até 2 bloqueadoras suas recebem -0/-1 (resistência mín. 1)',
      3: 'Até 3 bloqueadoras suas recebem -0/-1 (resistência mín. 1)',
    },
  },
  {
    id: 'N13',
    name: 'Fome do Grimório',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Na manutenção, triture 1 carta',
      2: 'Na manutenção, triture 2 cartas',
      3: 'Na manutenção, triture 3 cartas',
    },
  },
  {
    id: 'N14',
    name: 'Ventos Contrários',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: '1 atacante sua com voar perde voar até o fim do turno',
      2: '2 atacantes suas com voar perdem voar até o fim do turno',
      3: 'Todas as suas atacantes com voar perdem voar até o fim do turno',
    },
  },
  {
    id: 'N15',
    name: 'Marcha Exaustiva',
    polarity: 'NEGATIVE',
    kind: 'PULSE',
    tiers: {
      1: '1 terreno não desvira na etapa (mantém mín. 1 desvirado)',
      2: '2 terrenos não desviram na etapa (mantém mín. 1 desvirado)',
      3: '3 terrenos não desviram na etapa (mantém mín. 1 desvirado)',
    },
  },
  {
    id: 'N16',
    name: 'Selo de Silêncio',
    polarity: 'NEGATIVE',
    kind: 'PULSE',
    tiers: {
      1: 'Máx. 2 mágicas não-criatura neste turno',
      2: 'Máx. 1 mágica não-criatura neste turno',
      3: 'Nenhuma mágica não-criatura neste turno',
    },
  },
  {
    id: 'N17',
    name: 'Pedágio de Sangue',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: '1x/combate ao atacar, perde 1 de vida (para em 1)',
      2: '1x/combate ao atacar, perde 2 de vida (para em 1)',
      3: '1x/combate ao atacar, perde 3 de vida (para em 1)',
    },
  },
  {
    id: 'N18',
    name: 'Erosão de Mana',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Mágicas de MV ≥ 4 custam {1} a mais',
      2: 'Mágicas de MV ≥ 4 custam {2} a mais',
      3: 'Mágicas de MV ≥ 4 custam {3} a mais',
    },
  },
  {
    id: 'N19',
    name: 'Inércia de Escolta',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: '1 atacante sua não desvira no seu próximo turno',
      2: '2 atacantes suas não desviram no seu próximo turno',
      3: '3 atacantes suas não desviram no seu próximo turno',
    },
  },
  {
    id: 'N20',
    name: 'Bloqueio Hesitante',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Bloqueia com no máximo 3 criaturas/combate',
      2: 'Bloqueia com no máximo 2 criaturas/combate',
      3: 'Bloqueia com no máximo 1 criatura/combate',
    },
  },
  {
    id: 'N21',
    name: 'Sombra da Desconfiança',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'A partir da 3ª carta comprada no turno, perde 1 de vida por carta',
      2: 'Compra no máximo 2 cartas por turno',
      3: 'Só compra a carta normal do seu turno',
    },
  },
  {
    id: 'N22',
    name: 'Névoa da Hesitação',
    polarity: 'NEGATIVE',
    kind: 'PULSE',
    tiers: {
      1: 'Descarta a última carta da mão (sobra ao menos 1)',
      2: 'Descarta as 2 últimas cartas da mão (sobra ao menos 1)',
      3: 'Descarta as 3 últimas cartas da mão (sobra ao menos 1)',
    },
  },
  {
    id: 'N23',
    name: 'Alvo Marcado',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Ao levar dano de combate, seu oponente faz vidência 1 (1x por combate)',
      2: 'Ao levar dano de combate, seu oponente faz vidência 2 (1x por combate)',
      3: 'Ao levar dano de combate, seu oponente faz vidência 3 (1x por combate)',
    },
  },
  {
    id: 'N24',
    name: 'Interferência de Cura',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Todo ganho de vida é reduzido em 1 (mín. 0)',
      2: 'Ganho de vida cai pela metade (arredondado para baixo)',
      3: 'Não pode ganhar pontos de vida',
    },
  },
  {
    id: 'N25',
    name: 'Investida Forçada',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: 'No seu combate, 1 criatura sua deve atacar se puder',
      2: 'No seu combate, 2 criaturas suas devem atacar se puderem',
      3: 'No seu combate, 3 criaturas suas devem atacar se puderem',
    },
  },
];

export const ALL_TOWER_MODIFIERS: TowerModifierDef[] = [
  ...POSITIVE_TOWER_MODIFIERS,
  ...NEGATIVE_TOWER_MODIFIERS,
];

export const TOWER_MODIFIERS_BY_ID = new Map<string, TowerModifierDef>(
  ALL_TOWER_MODIFIERS.map((m) => [m.id, m])
);

function rollTrueRandom(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] / 4294967296;
  }
  return Math.random();
}

/** Strength of the mid-match anomaly: 1★ 35%, 2★ 40%, 3★ 25%. */
export function rollAnomalyRank(): ModifierRank {
  const r = rollTrueRandom();
  return r < 0.35 ? 1 : r < 0.75 ? 2 : 3;
}

/** The computer cannot make use of these: extra land drops and optional activations. */
const PLAYER_ONLY_IDS = new Set(['P01', 'P07', 'P17', 'P22']);

function pickRandomModifier(
  excludeIds: Set<string>,
  seatId: SeatId,
  polarityBias?: ModifierPolarity,
  random: () => number = rollTrueRandom
): TowerModifierDef {
  const pool = ALL_TOWER_MODIFIERS.filter(
    (m) =>
      !excludeIds.has(m.id) &&
      (seatId === 'PLAYER' || !PLAYER_ONLY_IDS.has(m.id)) &&
      (!polarityBias || m.polarity === polarityBias)
  );
  const idx = Math.floor(random() * pool.length);
  return pool[idx] ?? ALL_TOWER_MODIFIERS[0];
}

function makeRolled(
  slot: 1 | 2 | 3,
  def: TowerModifierDef,
  rank: ModifierRank,
  seatId: SeatId,
  triggeredAtTurn: number
): RolledTowerModifier {
  return {
    slot,
    modifierId: def.id,
    name: def.name,
    polarity: def.polarity,
    kind: def.kind,
    rank,
    seatId,
    effectText: def.tiers[rank],
    triggeredAtTurn,
    expiresAfterTurn: slot === 3 && def.kind === 'PULSE' ? triggeredAtTurn : undefined,
  };
}

function openTowerModifiers(slot1: RolledTowerModifier, slot2: RolledTowerModifier): TowerMatchModifiersState {
  const targetModes: Array<'PURE_RANDOM' | 'LEADER' | 'TRAILING'> = [
    'PURE_RANDOM',
    'LEADER',
    'TRAILING',
  ];

  return {
    enabled: true,
    slot1,
    slot2,
    slot3: null,
    slot3Triggered: false,
    slot3TriggerTurn: 2 + Math.floor(rollTrueRandom() * 6), // Random Turn 2..7
    slot3TriggerHpRatio: 0.35 + rollTrueRandom() * 0.4, // Random 35%..75% HP
    slot3TargetMode: targetModes[Math.floor(rollTrueRandom() * targetModes.length)],
    usedThisTurn: {},
  };
}

/**
 * Rolls Slot 3 — Mid-Match Wildcard Anomaly (triggers at Turn 5 OR when any player <= 50% starting HP).
 * Uses 60% weight on the HP leader (50/50 if tied) to generate thrilling comebacks!
 */
export function rollMidMatchAnomaly(
  mods: TowerMatchModifiersState,
  turn: number,
  seatLives: Array<{ seatId: SeatId; life: number }>,
  reason: string
): TowerMatchModifiersState {
  if (mods.slot3Triggered || seatLives.length === 0) return mods;

  const used = new Set<string>([mods.slot1.modifierId, mods.slot2.modifierId]);
  const polarity: ModifierPolarity = rollTrueRandom() < 0.5 ? 'POSITIVE' : 'NEGATIVE';
  const rank = rollAnomalyRank();

  // Unpredictable Target Selection based on secret per-match mode
  const sorted = [...seatLives].sort((a, b) => b.life - a.life);
  let targetSeatId = sorted[Math.floor(rollTrueRandom() * sorted.length)].seatId;
  if (sorted.length >= 2) {
    const mode = mods.slot3TargetMode ?? 'PURE_RANDOM';
    if (mode === 'PURE_RANDOM') {
      targetSeatId = sorted[Math.floor(rollTrueRandom() * sorted.length)].seatId;
    } else if (mode === 'LEADER') {
      targetSeatId =
        rollTrueRandom() < 0.7
          ? sorted[0].seatId
          : sorted[1 + Math.floor(rollTrueRandom() * (sorted.length - 1))].seatId;
    } else {
      // TRAILING
      targetSeatId =
        rollTrueRandom() < 0.7
          ? sorted[sorted.length - 1].seatId
          : sorted[Math.floor(rollTrueRandom() * (sorted.length - 1))].seatId;
    }
  }
  const def = pickRandomModifier(used, targetSeatId, polarity);

  return {
    ...mods,
    slot3: makeRolled(3, def, rank, targetSeatId, turn),
    slot3Triggered: true,
    slot3TriggerReason: reason,
  };
}

/**
 * Returns whether a specific rolled modifier is currently active on `turn`:
 * - [Fixo]: always active once triggered.
 * - [Pulso] in Slot 3: active on its trigger turn (1 turn / 1 shot).
 * - [Pulso] in Slots 1/2: triggers on cadence every 3 turns (Turns 3, 6, 9, ...).
 */
export function isTowerModifierActiveOnTurn(
  mod: RolledTowerModifier,
  turn: number
): boolean {
  if (mod.kind === 'FIXED') {
    return turn >= mod.triggeredAtTurn;
  }
  if (mod.slot === 3) {
    return turn === (mod.expiresAfterTurn ?? mod.triggeredAtTurn);
  }
  // Slots 1/2 [Pulso] cadence: Turns 3, 6, 9, ...
  return turn > 0 && turn % 3 === 0;
}

export function getActiveModifiersForSeat(
  mods: TowerMatchModifiersState | undefined,
  seatId: SeatId,
  turn: number
): RolledTowerModifier[] {
  if (!mods?.enabled) return [];
  const all = [mods.slot1, mods.slot2, ...(mods.slot3 ? [mods.slot3] : [])];
  return all.filter(
    (m) => m.seatId === seatId && isTowerModifierActiveOnTurn(m, turn)
  );
}

export function getSeatModifierRank(
  mods: TowerMatchModifiersState | undefined,
  seatId: SeatId,
  modifierId: string,
  turn: number
): 0 | ModifierRank {
  const active = getActiveModifiersForSeat(mods, seatId, turn);
  const found = active.find((m) => m.modifierId === modifierId);
  return found ? found.rank : 0;
}

export function formatStars(rank: ModifierRank): string {
  return '★'.repeat(rank);
}

/** Same as getSeatModifierRank, without the anomaly: its one-shot effects already happened when it dropped. */
export function getSeatCadenceRank(
  mods: TowerMatchModifiersState | undefined,
  seatId: SeatId,
  modifierId: string,
  turn: number
): 0 | ModifierRank {
  return getActiveModifiersForSeat(mods, seatId, turn).find((m) => m.modifierId === modifierId && m.slot !== 3)?.rank ?? 0;
}

/** How many times a "first N each turn" effect still works for this seat: 0 when it is not theirs. */
export function towerUsesLeft(
  mods: TowerMatchModifiersState | undefined,
  seatId: SeatId,
  modifierId: string,
  turn: number,
  limit: (rank: ModifierRank) => number = (rank) => rank
): number {
  const rank = getSeatModifierRank(mods, seatId, modifierId, turn);
  return rank === 0 ? 0 : Math.max(0, limit(rank) - (mods?.usedThisTurn[modifierId] ?? 0));
}

/** Two known effects of a table, one for each side. */
export interface TableEffects {
  player: { id: string; rank: ModifierRank };
  rival: { id: string; rank: ModifierRank };
}

export function pickTableEffects(
  random: () => number,
  player: { polarity: ModifierPolarity; rank: ModifierRank },
  rival: { polarity: ModifierPolarity; rank: ModifierRank }
): TableEffects {
  const mine = pickRandomModifier(new Set(), 'PLAYER', player.polarity, random);
  const theirs = pickRandomModifier(new Set([mine.id]), 'AI_1', rival.polarity, random);
  return { player: { id: mine.id, rank: player.rank }, rival: { id: theirs.id, rank: rival.rank } };
}

/** Opens a duel with the announced effects; the anomaly stays secret. Null for unknown effects. */
export function buildTableModifiers(effects: TableEffects): TowerMatchModifiersState | null {
  const mine = TOWER_MODIFIERS_BY_ID.get(effects.player.id);
  const theirs = TOWER_MODIFIERS_BY_ID.get(effects.rival.id);
  if (!mine || !theirs) return null;
  return openTowerModifiers(
    makeRolled(1, mine, effects.player.rank, 'PLAYER', 0),
    makeRolled(2, theirs, effects.rival.rank, 'AI_1', 0)
  );
}
