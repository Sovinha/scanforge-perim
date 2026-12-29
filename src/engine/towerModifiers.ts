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
}

export const POSITIVE_TOWER_MODIFIERS: TowerModifierDef[] = [
  {
    id: 'P01',
    name: 'Solo Fértil',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: '+1 terreno adicional/turno',
      2: '+2 terrenos adicionais/turno (2º entra virado)',
      3: '+3 terrenos adicionais/turno (2º e 3º virados)',
    },
  },
  {
    id: 'P02',
    name: 'Sopro de Ímpeto',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: '1ª criatura do turno ganha ímpeto',
      2: '2 primeiras criaturas do turno ganham ímpeto',
      3: '3 primeiras criaturas do turno ganham ímpeto',
    },
  },
  {
    id: 'P03',
    name: 'Alinhamento Arcano',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: '1ª mágica não-criatura custa {1} a menos',
      2: '2 primeiras mágicas não-criatura custam {1} a menos',
      3: '3 primeiras mágicas não-criatura custam {1} a menos',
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
      1: 'Suas bloqueadoras ganham +0/+1',
      2: 'Suas bloqueadoras ganham +0/+2',
      3: 'Suas bloqueadoras ganham +0/+3',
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
      1: '1ª criatura do turno entra com +1/+1',
      2: '2 primeiras criaturas entram com +1/+1 cada',
      3: '3 primeiras criaturas entram com +1/+1 cada',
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
      1: 'Até 1 criatura ganha alcance até o próximo turno',
      2: 'Até 2 criaturas ganham alcance até o próximo turno',
      3: 'Até 3 criaturas ganham alcance até o próximo turno',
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
      1: 'Até 1 criatura sua ganha proteção/salvaguarda {1}',
      2: 'Até 2 criaturas suas ganham proteção/salvaguarda {1}',
      3: 'Até 3 criaturas suas ganham proteção/salvaguarda {1}',
    },
  },
  {
    id: 'P20',
    name: 'Fúria de Invocação',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: '1ª criatura conjurada/turno custa {1} a menos',
      2: '2 primeiras criaturas conjuradas/turno custam {1} a menos',
      3: '3 primeiras criaturas conjuradas/turno custam {1} a menos',
    },
  },
  {
    id: 'P21',
    name: 'Escolha do Destino',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Na etapa de compra: olhe 2 do topo, pegue 1 (outras no fundo)',
      2: 'Na etapa de compra: olhe 3 do topo, pegue 1 (outras no fundo)',
      3: 'Na etapa de compra: olhe 4 do topo, pegue 1 (outras no fundo)',
    },
  },
  {
    id: 'P22',
    name: 'Recuo Tático',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: 'Fim do combate: recua até 1 atacante ferido sobrevivente à mão',
      2: 'Fim do combate: recua até 2 atacantes sobreviventes à mão',
      3: 'Fim do combate: recua até 3 atacantes sobreviventes à mão',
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
      1: 'Até 1x/turno, se criatura sua morrer: +1 vida e vidência 1',
      2: 'Até 2x/turno, se criatura sua morrer: +1 vida e vidência 1',
      3: 'Até 3x/turno, se criatura sua morrer: +1 vida e vidência 1',
    },
  },
  {
    id: 'P25',
    name: 'Trilha de Pistas',
    polarity: 'POSITIVE',
    kind: 'FIXED',
    tiers: {
      1: '1x/combate ao causar dano no oponente: investigue 1',
      2: '1x/combate ao causar dano no oponente: investigue 2',
      3: '1x/combate ao causar dano no oponente: investigue 3',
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
      1: 'Máximo de 1 criatura conjurada neste turno',
      2: 'Não pode conjurar criaturas (1 turno)',
      3: 'Não pode conjurar criaturas nem ativar habilidades delas (1 turno)',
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
      1: '1ª criatura que entra/turno entra virada',
      2: '2 primeiras criaturas entram viradas',
      3: 'Todas as criaturas entram viradas',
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
      1: '1ª carta que iria ao cemitério/turno é exilada',
      2: '2 primeiras cartas que iriam ao cemitério/turno são exiladas',
      3: 'Todas as cartas que iriam ao cemitério são exiladas',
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
      1: '1 criatura sua com voar perde voar no combate',
      2: '2 criaturas suas com voar perdem voar no combate',
      3: 'Todas suas criaturas com voar perdem voar no combate',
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
      1: '1 atacante sua não desvira no próximo turno',
      2: '2 atacantes suas não desviram no próximo turno',
      3: '3 atacantes suas não desviram no próximo turno',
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
      1: 'A partir da 3ª compra no turno, perde 1 vida/carta',
      2: 'Máximo de 2 compras por turno',
      3: 'Sem compras extras (apenas a compra normal do turno)',
    },
  },
  {
    id: 'N22',
    name: 'Névoa da Hesitação',
    polarity: 'NEGATIVE',
    kind: 'PULSE',
    tiers: {
      1: 'Descarta 1 carta (piso de 1 carta na mão)',
      2: 'Descarta 2 cartas (piso de 1 carta na mão)',
      3: 'Descarta 3 cartas (piso de 1 carta na mão)',
    },
  },
  {
    id: 'N23',
    name: 'Alvo Marcado',
    polarity: 'NEGATIVE',
    kind: 'FIXED',
    tiers: {
      1: '1x/combate se você sofrer dano: oponente faz vidência 1',
      2: '1x/combate se você sofrer dano: oponente faz vidência 2',
      3: '1x/combate se você sofrer dano: oponente faz vidência 3',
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
      1: '1 criatura desvirada deve atacar se puder',
      2: '2 criaturas desviradas devem atacar se puderem',
      3: '3 criaturas desviradas devem atacar se puderem',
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

export function rollRankForSlot(slot: 1 | 2 | 3): ModifierRank {
  const r = rollTrueRandom();
  if (slot === 3) {
    // Slot 3 (mid-match drama): 1★ 35% · 2★ 40% · 3★ 25%
    if (r < 0.35) return 1;
    if (r < 0.75) return 2;
    return 3;
  }
  // Slots 1 & 2: 1★ 55% · 2★ 30% · 3★ 15%
  if (r < 0.55) return 1;
  if (r < 0.85) return 2;
  return 3;
}

/**
 * Exact set of Tower Modifiers with verified live execution handlers in `arenaDuel.ts`.
 * Restricting rolls to this set guarantees 100% of modifiers rolled in the Tower truly execute!
 */
export const IMPLEMENTED_TOWER_MODIFIER_IDS = new Set<string>([
  'P01', 'P04', 'P06', 'P07', 'P09', 'P10', 'P11', 'P13', 'P14', 'P15', 'P17', 'P18', 'P23',
  'N02', 'N03', 'N09', 'N10', 'N11', 'N13', 'N15', 'N17', 'N22', 'N24',
]);

/** The computer cannot make use of these: extra land drops and optional activations. */
const PLAYER_ONLY_IDS = new Set(['P01', 'P07', 'P17']);

function pickRandomModifier(
  excludeIds: Set<string>,
  seatId: SeatId,
  polarityBias?: ModifierPolarity,
  random: () => number = rollTrueRandom
): TowerModifierDef {
  const pool = ALL_TOWER_MODIFIERS.filter(
    (m) =>
      IMPLEMENTED_TOWER_MODIFIER_IDS.has(m.id) &&
      !excludeIds.has(m.id) &&
      (seatId === 'PLAYER' || !PLAYER_ONLY_IDS.has(m.id)) &&
      (!polarityBias || m.polarity === polarityBias)
  );
  const idx = Math.floor(random() * pool.length);
  return pool[idx] ?? ALL_TOWER_MODIFIERS.find((m) => IMPLEMENTED_TOWER_MODIFIER_IDS.has(m.id)) ?? ALL_TOWER_MODIFIERS[0];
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

/**
 * Truly random initial roll for Slots 1 (PLAYER) & 2 (AI_1) at Turn 0.
 * - 50/50 Positive/Negative per slot.
 * - Fairness guard: prevents rolling a 3★ Negative against a 3★ Positive in the opening setup!
 */
export function rollInitialTowerModifiers(
  playerSeatId: SeatId = 'PLAYER',
  opponentSeatId: SeatId = 'AI_1'
): TowerMatchModifiersState {
  const used = new Set<string>();

  const p1Polarity: ModifierPolarity = rollTrueRandom() < 0.5 ? 'POSITIVE' : 'NEGATIVE';
  const def1 = pickRandomModifier(used, playerSeatId, p1Polarity);
  used.add(def1.id);
  const rank1 = rollRankForSlot(1);

  const p2Polarity: ModifierPolarity = rollTrueRandom() < 0.5 ? 'POSITIVE' : 'NEGATIVE';
  const def2 = pickRandomModifier(used, opponentSeatId, p2Polarity);
  used.add(def2.id);
  let rank2 = rollRankForSlot(2);

  // Fairness balance: avoid 3★ Negative vs 3★ Positive in opening setup
  if (rank1 === 3 && rank2 === 3 && def1.polarity !== def2.polarity) {
    rank2 = 2;
  }

  return openTowerModifiers(
    makeRolled(1, def1, rank1, playerSeatId, 0),
    makeRolled(2, def2, rank2, opponentSeatId, 0)
  );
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
  const rank = rollRankForSlot(3);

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
