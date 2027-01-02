import { localizeTokenKeywords } from './cardRules';
import { localizeTokenSubtype } from './tokenArt';
import type {
  AbilityCost,
  AbilityScript,
  CardFilter,
  Color,
  PermFilter,
  RevealTo,
  ScriptAmount,
  ScriptCondition,
  ScriptCounter,
  ScriptOp,
  ScriptPlayers,
  ScriptRef,
} from './abilityScript';
import type { Shield } from './preventionText';

/** Portuguese wording of an ability the engine read from the printed text. */

const TYPE_PT: Record<string, [string, string, 'f' | 'm']> = {
  creature: ['criatura', 'criaturas', 'f'],
  artifact: ['artefato', 'artefatos', 'm'],
  enchantment: ['encantamento', 'encantamentos', 'm'],
  land: ['terreno', 'terrenos', 'm'],
  planeswalker: ['planeswalker', 'planeswalkers', 'm'],
  battle: ['batalha', 'batalhas', 'f'],
  instant: ['mágica instantânea', 'mágicas instantâneas', 'f'],
  sorcery: ['feitiço', 'feitiços', 'm'],
};

const COLOR_PT: Record<Color, string> = { W: 'branc', U: 'azul', B: 'pret', R: 'vermelh', G: 'verde' };
const COUNTER_PT: Record<ScriptCounter, string> = {
  plusOne: '+1/+1',
  minusOne: '-1/-1',
  charge: 'próprio da carta',
  stun: 'de atordoamento',
  loyalty: 'de lealdade',
  shield: 'de escudo',
};

function colorText(colors: Color[], fem: boolean, plural: boolean): string {
  return colors
    .map((c) => {
      const base = COLOR_PT[c];
      if (c === 'U') return plural ? 'azuis' : base;
      return base + (c === 'G' ? '' : fem ? 'a' : 'o') + (plural ? 's' : '');
    })
    .join(' ou ');
}

function noun(filter: PermFilter, plural: boolean): { text: string; fem: boolean } {
  const at = plural ? 1 : 0;
  const names = [
    ...(filter.allTypes ? [filter.allTypes.map((t) => TYPE_PT[t]?.[at] ?? t).reverse().join(' ')] : []),
    ...filter.types.map((t) => TYPE_PT[t]?.[at] ?? t),
    ...filter.subtypes.map((s) => localizeTokenSubtype(s)),
  ];
  const fem = filter.allTypes !== undefined || TYPE_PT[filter.types[0]]?.[2] === 'f' || Boolean(filter.token);
  const s = plural ? 's' : '';
  const o = (fem ? 'a' : 'o') + s;
  if (filter.anyOf) return { text: filter.anyOf.map((f) => noun(f, plural).text).join(' ou '), fem: names.length > 0 ? fem : noun(filter.anyOf[0], plural).fem };
  const text = [
    names.length > 0 ? names.join(' ou ') : filter.token ? `ficha${s}` : `permanente${s}`,
    names.length > 0 && filter.token ? '(ficha)' : '',
    filter.colors ? (filter.colors.length === 5 ? `colorid${o}` : colorText(filter.colors, fem, plural)) : '',
    filter.colorless ? 'incolor' : '',
    filter.multicolored ? 'multicolorida' : '',
    filter.legendary ? `lendári${o}` : '',
    filter.basic ? `básico${s}` : '',
    filter.attacking ? `atacante${s}` : '',
    filter.attacking && filter.blocking ? 'ou' : '',
    filter.blocking ? `bloqueador${fem ? 'a' : plural ? 'e' : ''}${s}` : '',
    filter.tapped === true ? `virad${o}` : filter.tapped === false ? `desvirad${o}` : '',
    filter.equipped ? `equipad${o}` : '',
    filter.enchanted ? `encantad${o}` : '',
    filter.nonland ? 'que não seja terreno' : '',
    filter.noncreature ? 'que não seja criatura' : '',
    filter.nonartifact ? 'que não seja artefato' : '',
    filter.nontoken ? 'que não seja ficha' : '',
    filter.nonbasic ? 'que não seja básico' : '',
    filter.nonlegendary ? 'que não seja lendária' : '',
    filter.notColors ? `que não seja ${colorText(filter.notColors, fem, false)}` : '',
    filter.notSubtypes ? `que não seja ${filter.notSubtypes.map((t) => localizeTokenSubtype(t)).join(' ou ')}` : '',
    filter.maxPower !== undefined ? `com poder ${filter.maxPower} ou menos` : '',
    filter.minPower !== undefined ? `com poder ${filter.minPower} ou mais` : '',
    filter.maxToughness !== undefined ? `com resistência ${filter.maxToughness} ou menos` : '',
    filter.minToughness !== undefined ? `com resistência ${filter.minToughness} ou mais` : '',
    filter.maxTotal !== undefined ? `com poder e resistência somando ${filter.maxTotal} ou menos` : '',
    filter.maxMv !== undefined ? `com valor de mana ${filter.maxMv} ou menos` : '',
    filter.minMv !== undefined ? `com valor de mana ${filter.minMv} ou mais` : '',
    filter.mv !== undefined ? `com valor de mana ${filter.mv}` : '',
    filter.withKeyword ? `com ${localizeTokenKeywords([filter.withKeyword]).join('')}` : '',
    filter.withoutKeyword ? `sem ${localizeTokenKeywords([filter.withoutKeyword]).join('')}` : '',
    filter.counter ? `com marcador${filter.counter === 'ANY' ? '' : ` ${COUNTER_PT[filter.counter]}`}` : '',
    filter.commander ? 'que seja comandante' : '',
    filter.enteredThisTurn ? 'que entrou neste turno' : '',
    filter.snow ? 'da neve' : '',
    filter.modified ? `modificad${o}` : '',
    filter.faceDown === undefined ? '' : `com a face para ${filter.faceDown ? 'baixo' : 'cima'}`,
    filter.than ? { LESSER: 'com poder menor que o desta criatura', GREATER: 'com poder maior que o desta criatura', OUTGROWS: 'com poder ou resistência maior que os desta criatura' }[filter.than] : '',
    filter.chosen ? 'do tipo escolhido' : '',
    filter.dealtDamage ? 'que sofreu dano neste turno' : '',
    filter.aboveBase ? 'com poder maior que o poder básico' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return { text, fem };
}

const owner = (filter: PermFilter) =>
  filter.controller === 'CHOSEN' ? ' do jogador encantado' : filter.controller === 'YOU' ? ' que você controla' : filter.controller === 'OPPONENT' ? ' de um oponente' : '';

function kindOfAmount(value: Exclude<ScriptAmount, number>, script: AbilityScript): string {
  const of = (what: string, fallback: string) => `${what} de ${value.ref ? refText(value.ref, script) : fallback}`;
  const those = value.filter ? `${noun(value.filter, true).text}${owner(value.filter)}` : 'permanentes';
  switch (value.of) {
    case 'COUNT':
      return `o número de ${those}`;
    case 'HAND':
      return 'o número de cartas na sua mão';
    case 'LIBRARY':
      return 'o número de cartas no seu grimório';
    case 'OPPONENT_HAND':
      return 'o número de cartas na mão do oponente';
    case 'GRAVEYARD':
      return `o número de ${value.cards ? cardText(value.cards, true) : 'cartas'} ${value.all ? 'em todos os cemitérios' : value.theirs ? 'nos cemitérios dos oponentes' : value.that || value.whose ? 'no cemitério daquele jogador' : 'no seu cemitério'}`;
    case 'GRAVEYARD_TYPES':
      return `o número de tipos de carta ${value.all ? 'em todos os cemitérios' : 'no seu cemitério'}`;
    case 'SOURCE_POWER':
      return 'o poder desta criatura';
    case 'BEARER_POWER':
      return 'o poder do seu Portador do Anel';
    case 'X':
      return 'o valor pago em X';
    case 'EVENT':
      return 'a quantidade do que aconteceu';
    case 'DONE':
      return 'a quantidade afetada por este efeito';
    case 'POWER':
      return of('o poder', 'criatura');
    case 'TOUGHNESS':
      return of('a resistência', 'criatura');
    case 'MANA_VALUE':
      return of('o valor de mana', 'carta');
    case 'SACRIFICED_POWER':
      return 'o poder da criatura sacrificada';
    case 'SACRIFICED_TOUGHNESS':
      return 'a resistência da criatura sacrificada';
    case 'SACRIFICED_MV':
      return 'o valor de mana do que foi sacrificado';
    case 'GREATEST_TOUGHNESS':
      return `a maior resistência entre ${those}`;
    case 'GREATEST_POWER':
      return `o maior poder entre ${those}`;
    case 'TOTAL_TOUGHNESS':
      return `a resistência somada de ${those}`;
    case 'TOTAL_POWER':
      return `o poder somado de ${those}`;
    case 'GREATEST_MV':
      return `o maior valor de mana entre ${those}`;
    case 'LIFE':
      return 'o total de vida';
    case 'COUNTERS':
      return of(`o número de marcadores ${COUNTER_PT[value.counter ?? 'plusOne']}`, 'esta carta');
    case 'OPPONENTS':
      return 'o número de oponentes';
    case 'DEVOTION':
      return 'a sua devoção';
    case 'DEVOURED':
      return 'o número de criaturas que ela devorou';
    case 'COLORS_SPENT':
      return 'o número de cores de mana gastas para conjurá-la';
    case 'MANA_SPENT':
      return 'o mana gasto para conjurá-la';
    case 'SPELL_MANA':
      return 'o mana gasto para conjurar aquela mágica';
    case 'SPELL_X':
      return 'o X daquela mágica';
    case 'EMPTY_HANDS':
      return 'o número de oponentes sem cartas na mão';
    case 'HURT_OPPONENTS':
      return 'o número de oponentes que perderam vida neste turno';
    case 'ATTACKING_KIN':
      return 'o número de outras criaturas atacantes que têm um tipo em comum com ela';
    case 'BLOCKERS':
      return `o número de criaturas que a bloqueiam${value.beyond ? ' além da primeira' : ''}`;
    case 'DOMAIN':
      return 'o número de tipos de terreno básico que você controla';
    case 'OPPONENT_LIFE':
      return 'a vida do oponente';
    case 'MIN_PLAYER_LIFE':
      return 'a menor vida entre os jogadores';
    case 'OPPONENT_POISON':
      return 'os marcadores de veneno do oponente';
    case 'DIFFERENT_POWERS':
      return 'o número de poderes diferentes entre as suas criaturas';
    case 'CARD_MV':
      return 'o valor de mana da carta revelada';
    case 'MOVED_POWER':
      return 'o poder daquele card';
    case 'MOVED_TOUGHNESS':
      return 'a resistência daquele card';
    case 'MOVED_MV':
      return 'o valor de mana daquele card';
    case 'ATTACKED_WITH':
      return 'o número de criaturas com que você atacou neste turno';
    case 'DOORS':
      return 'o número de portas destrancadas entre as suas Salas';
    case 'DOOR_NAMES':
      return 'o número de nomes diferentes entre as portas destrancadas das suas Salas';
    case 'COUNTERED_MV':
      return 'o valor de mana da mágica anulada';
    case 'DIFFERENT_NAMES':
      return `o número de nomes diferentes entre ${those}`;
    case 'COLORS':
      return 'o número de cores entre os seus permanentes';
    case 'TABLE_SPELLS':
      return 'o número de outras mágicas conjuradas neste turno';
    case 'REPLICATED':
      return 'o número de vezes que você pagou o custo adicional';
    case 'SPELLS_CAST':
      return 'o número de mágicas que você conjurou neste turno';
    case 'CARDS_DRAWN':
      return 'o número de cartas que você comprou neste turno';
    case 'CREATURES_DIED':
      return 'o número de criaturas que morreram neste turno';
    case 'LIFE_GAINED':
      return 'a vida que você ganhou neste turno';
    case 'ATTACKS_MADE':
      return 'as vezes que ela atacou neste turno';
    case 'SPEED':
      return 'a sua velocidade';
    case 'LIFE_LOST':
      return value.all ? 'a maior perda de vida de um jogador neste turno' : 'a vida perdida neste turno';
    case 'EXPERIENCE':
      return 'o número de marcadores de experiência que você tem';
    case 'SPELL_COLORS':
      return 'o número de cores daquela mágica';
    case 'LARGEST_KIN':
      return 'o maior número de criaturas suas com um tipo em comum';
    case 'KIN':
      return 'o número de outras criaturas em campo com um tipo em comum com ela';
    case 'START_LIFE':
      return 'o seu total de vida inicial';
    case 'CAST_MATCHING':
      return `o número de mágicas (${cardText(value.cards!, true)}) que você conjurou neste turno`;
    case 'ALL_COUNTERS':
      return `o número de marcadores em ${refText(value.ref ?? { ref: 'SELF' }, script)}`;
    case 'PARTY':
      return 'o número de criaturas no seu grupo';
    case 'ALL_HANDS':
      return 'o número de cartas nas mãos de todos os jogadores';
    case 'FULLEST_HAND':
      return 'o maior número de cartas na mão de um oponente';
    case 'FULLEST_YARD':
      return 'o maior número de cartas no cemitério de um oponente';
    case 'COMMANDER_CASTS':
      return 'o número de vezes que você conjurou o seu comandante da zona de comando';
    case 'ATTACHMENTS':
      return `o número de ${noun(value.filter!, true).text} em ${refText(value.ref ?? { ref: 'SELF' }, script)}`;
    case 'NAMESAKES':
      return `o número de cartas com este nome ${value.all ? 'em todos os cemitérios' : 'no seu cemitério'}`;
    case 'YARD_MVS':
      return 'o número de valores de mana diferentes no seu cemitério';
    case 'YARD_GREATEST_MV':
      return 'o maior valor de mana entre as cartas do seu cemitério';
    case 'YOUR_TURNS':
      return 'o número de turnos que você já teve';
    case 'GONE':
      return `o número de ${those} que este efeito tirou do campo`;
    case 'GONE_POWER':
      return 'o poder somado das criaturas que saíram assim';
    case 'EVENT_DAMAGE':
      return 'o dano causado';
    case 'MOVED_TYPES':
      return 'o número de tipos de carta entre as cartas descartadas';
    case 'EXILED_NONLAND':
      return 'o número de cartas que não são de terreno exiladas assim';
    case 'MILLED_MV':
      return 'o valor de mana somado das cartas trituradas assim';
    case 'UNSPENT_MANA':
      return 'o mana que você ainda não gastou';
    case 'EMPTIEST_HAND':
      return 'o menor número de cartas na mão de um jogador';
  }
}

function amountText(value: ScriptAmount, script: AbilityScript): { n: string; tail: string } {
  if (typeof value === 'number') return { n: String(value), tail: '' };
  if (value.of === 'X' && Math.abs(value.times) === 1 && !value.half && !value.plus) return { n: 'X', tail: '' };
  const times = Math.abs(value.times) > 1 ? `${Math.abs(value.times)} vezes ` : '';
  const half = value.half ? 'metade de ' : '';
  const plus = value.plus ? ` ${value.plus > 0 ? 'mais' : 'menos'} ${Math.abs(value.plus)}` : '';
  const also = value.also === undefined ? '' : ` mais ${typeof value.also === 'number' ? value.also : kindOfAmount(value.also, script)}`;
  return { n: 'X', tail: `, em que X é ${half}${times}${kindOfAmount(value, script)}${plus}${also}` };
}

function targetText(script: AbilityScript, slot: number): string {
  const wanted = script.targets[slot];
  if (!wanted) return 'o alvo';
  const upTo = wanted.optional ? 'até ' : '';
  const player = wanted.players === 'OPPONENT' ? 'oponente alvo' : 'jogador alvo';
  if (!wanted.filter) return `${upTo}${wanted.optional ? 'um' : 'o'} ${player}`;
  const { text, fem } = noun(wanted.filter, false);
  const article = wanted.optional ? (fem ? 'uma ' : 'um ') : fem ? 'a ' : 'o ';
  const perm = `${upTo}${wanted.filter.other ? (fem ? 'outra ' : 'outro ') : article}${text} alvo${owner(wanted.filter)}`;
  return wanted.players ? `${perm} ou ${player}` : perm;
}

/** "a criatura alvo e o terreno alvo"; equal targets are said once, with how many. */
function slotsText(script: AbilityScript, slots: number[]): string {
  const counts = new Map<string, number>();
  for (const slot of slots) counts.set(targetText(script, slot), (counts.get(targetText(script, slot)) ?? 0) + 1);
  return [...counts].map(([text, n]) => (n > 1 ? `${text} (${n} alvos)` : text)).join(' e ');
}

function refText(ref: ScriptRef, script: AbilityScript): string {
  switch (ref.ref) {
    case 'SELF':
      return 'esta carta';
    case 'TARGET':
      return slotsText(script, ref.slots ?? [0]);
    case 'EVENT':
      return 'aquele permanente';
    case 'ATTACHED':
      return 'o permanente anexado';
    case 'OTHER':
      return 'a outra criatura';
    case 'CREATED':
      return /"op":"CHOOSE_PERM|"op":"PICK_ONE/.test(JSON.stringify(script)) && !/"op":"[A-Z_]*(?:TOKEN|COPY)/.test(JSON.stringify(script)) ? 'o que foi escolhido' : 'o que foi criado';
    case 'EVENTS':
      return 'aqueles permanentes';
    case 'EACH': {
      const { text, fem } = noun(ref.filter, true);
      const of = ref.of ? ` (${who(ref.of, script)})` : owner(ref.filter);
      return `${ref.filter.other ? (fem ? 'as outras ' : 'os outros ') : fem ? 'as ' : 'os '}${text}${of}`;
    }
  }
}

function who(players: ScriptPlayers, script: AbilityScript): string {
  if (players === 'YOU') return 'você';
  if (players === 'EACH_OPPONENT') return 'cada oponente';
  if (players === 'EACH_OTHER_OPPONENT') return 'cada outro oponente';
  if (players === 'GIFTED') return 'o oponente que recebe o presente';
  if (players === 'CHOSEN') return 'o jogador escolhido';
  if (players === 'ACTIVE') return 'o jogador atacante';
  if (players === 'EACH_PLAYER') return 'cada jogador';
  if (players === 'EVENT') return 'aquele jogador';
  if (players === 'COUNTERED') return 'quem conjurou a mágica anulada';
  if ('slot' in players) {
    const wanted = script.targets[players.slot];
    return `${wanted?.optional ? 'até um' : 'o'} ${wanted?.players === 'OPPONENT' ? 'oponente' : 'jogador'} alvo`;
  }
  return `quem controla ${refText(players.controllerOf, script)}`;
}

function cardText(filter: CardFilter, plural = false): string {
  if (filter.anyOf) return filter.anyOf.map((f) => cardText(f, plural)).join(' ou ');
  const names = [
    ...(filter.allTypes ? [filter.allTypes.map((t) => TYPE_PT[t]?.[0] ?? t).reverse().join(' ')] : []),
    ...filter.types.map((t) => TYPE_PT[t]?.[0] ?? t),
    ...filter.subtypes.map((s) => localizeTokenSubtype(s)),
  ].join(' ou ');
  const kind = [names, filter.basic ? 'básico' : '', filter.permanent ? 'permanente' : ''].filter(Boolean).join(' ');
  return [
    plural ? 'cartas' : 'carta',
    kind ? `de ${kind}` : '',
    filter.legendary ? 'lendária' : '',
    filter.colors ? colorText(filter.colors, true, false) : '',
    filter.nonland ? 'que não seja terreno' : '',
    filter.nonartifact ? 'que não seja artefato' : '',
    filter.noncreature ? 'que não seja criatura' : '',
    filter.maxMv !== undefined ? `com valor de mana ${filter.maxMv} ou menos` : '',
    filter.minMv !== undefined ? `com valor de mana ${filter.minMv} ou mais` : '',
    filter.mv !== undefined ? `com valor de mana ${filter.mv}` : '',
    filter.maxPower !== undefined ? `com poder ${filter.maxPower} ou menos` : '',
    filter.notSubtypes ? `que não seja ${filter.notSubtypes.map((t) => localizeTokenSubtype(t)).join(' ou ')}` : '',
    filter.withKeyword ? `com ${localizeTokenKeywords([filter.withKeyword]).join('')}` : '',
    filter.multicolored ? 'multicolorida' : '',
    filter.colorless ? 'incolor' : '',
    filter.historic ? 'histórica' : '',
    filter.withX ? 'com X no custo' : '',
    filter.name ? `chamada ${filter.name}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

const cards = (n: string) => (n === '1' ? '1 carta' : `${n} cartas`);
const signed = (value: ScriptAmount) => {
  if (typeof value === 'number') return value < 0 ? String(value) : `+${value}`;
  return value.times < 0 ? '-X' : '+X';
};

function conditionText(cond: ScriptCondition, script: AbilityScript): string {
  const not = 'not' in cond && cond.not ? 'não ' : '';
  switch (cond.is) {
    case 'ALL':
      return cond.of.map((c) => conditionText(c, script)).join(' e ');
    case 'ANY':
      return cond.of.map((c) => conditionText(c, script)).join(' ou ');
    case 'NOT':
      return `não for verdade que ${conditionText(cond.of, script)}`;
    case 'COMPARE': {
      const what = typeof cond.amount === 'number' ? String(cond.amount) : kindOfAmount(cond.amount, script);
      const say = (v: ScriptAmount) => (typeof v === 'number' ? String(v) : kindOfAmount(v, script));
      if (cond.min !== undefined && cond.max !== undefined) return `${what} for exatamente ${say(cond.min)}`;
      return cond.min !== undefined ? `${what} for ${say(cond.min)} ou mais` : `${what} for ${say(cond.max ?? 0)} ou menos`;
    }
    case 'MATCHES':
      return `${refText(cond.ref, script)} ${not}for ${noun(cond.filter, false).text}${owner(cond.filter)}`;
    case 'ATTACKED_THIS_TURN':
      return `esta criatura ${not}tiver atacado neste turno`;
    case 'YOUR_TURN':
      return `${not}for o seu turno`;
    case 'KICKED':
      return `o reforço ${not}tiver sido pago`;
    case 'RAID':
      return `você ${not}tiver atacado neste turno`;
    case 'MOST_LIFE':
      return 'o jogador atacado tiver a maior vida';
    case 'BLOODTHIRST':
      return 'um oponente tiver sofrido dano neste turno';
    case 'MORBID':
      return `${not}tiver morrido uma criatura neste turno`;
    case 'REVOLT':
      return `${not}tiver saído um permanente seu neste turno`;
    case 'WAS_CAST':
      return `${not}tiver sido conjurada`;
    case 'MONARCH':
      return `você ${not}for o monarca`;
    case 'COMMANDER':
      return `você ${not}controlar um comandante`;
    case 'MAIN_PHASE':
      return `${not}for uma fase principal`;
    case 'TOP_CARD':
      return 'a carta do topo do seu grimório for do tipo pedido';
    case 'BEFORE_COMBAT':
      return 'for antes do combate';
    case 'EVENT_MOST':
      return `esse jogador tiver mais ${cond.what === 'HAND' ? 'cartas na mão' : cond.what === 'LANDS' ? 'terrenos' : 'vida'} que cada outro jogador`;
    case 'CAST_BEFORE':
      return 'você já tiver conjurado outra mágica com este nome nesta partida';
    case 'HAD_COUNTERS':
      return 'ela tinha marcadores';
    case 'HAS_COUNTERS':
      return 'esta carta tiver marcadores';
    case 'NEW_NAME':
      return 'ela não tiver o nome de outra criatura sua nem de um card de criatura no seu cemitério';
    case 'HANDS_EMPTY':
      return 'nenhum jogador tiver cartas na mão';
    case 'HIDES':
      return 'ainda houver carta exilada com ela';
    case 'OPPONENT_HURT':
      return `um oponente tiver sofrido ${cond.min} ou mais de dano neste turno`;
    case 'ATTACKING_YOU':
      return `${cond.min} ou mais dessas criaturas estiverem atacando você`;
    case 'LIBRARY_AT_MOST':
      return `algum grimório tiver ${cond.max} cartas ou menos`;
    case 'EVENT_TURN':
      return `${not}for o turno desse jogador`;
    case 'ATTACHED':
      return `${not}estiver anexada a uma criatura`;
    case 'FIRST_COMBAT':
      return 'for a primeira fase de combate do turno';
    case 'IN_COMBAT':
      return 'for durante o combate';
    case 'NO_SPELLS_LAST_TURN':
      return 'ninguém tiver conjurado mágicas no turno anterior';
    case 'TWO_SPELLS_LAST_TURN':
      return 'alguém tiver conjurado duas ou mais mágicas no turno anterior';
    case 'PREPARED':
      return cond.not ? 'se ela não estiver preparada' : 'se ela estiver preparada';
    case 'SOURCE_TAPPED':
      return `esta carta ${not}estiver virada`;
    case 'SOURCE_ATTACKING':
      return `esta carta ${not}estiver atacando`;
    case 'FROM_YARD':
      return `${not}tiver sido conjurada de um cemitério`;
    case 'RESOLVED':
      return `esta for a ${cond.times}ª vez que esta habilidade resolve neste turno`;
    case 'DID_THIS_TURN':
      return { CRIME: 'você tiver cometido um crime neste turno', DESCENDED: 'um card de permanente tiver ido para o seu cemitério neste turno', YARD_LEFT: 'uma carta tiver saído do seu cemitério neste turno' }[cond.what];
    case 'DAYTIME':
      return { DAY: 'for dia', NIGHT: 'for noite', NEITHER: 'não for dia nem noite' }[cond.when];
    case 'FROM_HAND':
      return `esta mágica ${not}tiver sido conjurada da sua mão`;
    case 'MONSTROUS':
      return `esta criatura ${not}for monstruosa`;
    case 'BLESSED':
      return `você ${not}tiver a bênção da cidade`;
    case 'DISCARDED_CARD':
      return `a carta descartada ${not}for uma ${cardText(cond.filter)}`;
    case 'NONE_IN_HAND':
      return `você não tiver ${cardText(cond.filter, true)} na mão`;
    case 'MOVED_CARD':
      return `ela for uma ${cardText(cond.filter)}`;
    case 'EVENT_CARD':
      return `a mágica for ${cardText(cond.filter)}`;
    case 'EXILED_CARD':
      return `uma ${cardText(cond.filter)} tiver sido exilada assim`;
    case 'THEIR_TURN':
      return `${not}for o turno daquele jogador`;
    case 'SOURCE_HERE':
      return `esta carta ${not}estiver no campo`;
    case 'STRONGEST':
      return 'ela tiver mais poder que todas as outras criaturas';
    case 'FORETOLD':
      return 'esta mágica tiver sido prevista';
    case 'DECLARING':
      return 'for a etapa de declarar atacantes';
    case 'PRIME':
      return `${typeof cond.amount === 'number' ? cond.amount : kindOfAmount(cond.amount, script)} for um número primo`;
    case 'CHOSE':
      return `você tiver escolhido ${cond.kind[0].toUpperCase()}${cond.kind.slice(1)}`;
    case 'HOST_MONARCH':
      return 'quem a controla for o monarca';
  }
}

/** "{1}{G}, virar, sacrificar uma criatura". */
export function describeCost(cost: AbilityCost): string {
  const some = (n: number, filter: PermFilter) => {
    const { text, fem } = noun({ ...filter, controller: undefined, other: undefined }, n > 1);
    return n > 1 ? `${n} ${text}` : `${filter.other ? (fem ? 'outra' : 'outro') : fem ? 'uma' : 'um'} ${text}`;
  };
  return [
    cost.mana ? `pagar ${cost.mana}` : '',
    cost.tap ? 'virar esta carta' : '',
    cost.untap ? 'desvirar esta carta' : '',
    cost.life > 0 ? `pagar ${cost.life} de vida` : '',
    cost.energy ? `pagar ${cost.energy} de energia` : '',
    cost.sacrificeSelf ? 'sacrificar esta carta' : '',
    cost.exileSelf ? 'exilar esta carta' : '',
    cost.bounceSelf ? 'devolver esta carta para a mão' : '',
    cost.sacrifice ? `sacrificar ${some(cost.sacrifice.count, cost.sacrifice.filter)}` : '',
    cost.bounce ? `devolver para a mão ${some(cost.bounce.count, cost.bounce.filter)}` : '',
    cost.tapOthers ? `virar ${some(cost.tapOthers.count, cost.tapOthers.filter)}` : '',
    cost.discardHand ? 'descartar a mão' : '',
    cost.discard > 0 ? `descartar ${cost.discard > 1 ? `${cost.discard} ` : ''}${cardText(cost.discardFilter ?? { types: [], subtypes: [] }, cost.discard > 1)}` : '',
    cost.removeCounters ? `tirar ${cost.removeCounters.count} marcador(es) ${COUNTER_PT[cost.removeCounters.counter]}` : '',
    cost.addCounters ? `pôr ${cost.addCounters.count} marcador(es) ${COUNTER_PT[cost.addCounters.counter]} nesta carta` : '',
    cost.exileFromGraveyard
      ? `exilar do seu cemitério ${cost.exileFromGraveyard.count} ${cardText(cost.exileFromGraveyard.filter, cost.exileFromGraveyard.count > 1)}`
      : '',
    cost.exileFromHand ? `exilar da sua mão ${cost.exileFromHand.count > 1 ? `${cost.exileFromHand.count} ` : 'uma '}${cardText(cost.exileFromHand.filter, cost.exileFromHand.count > 1)}` : '',
    cost.blight ? `pôr ${cost.blight} marcador(es) -1/-1 numa criatura sua` : '',
    cost.tapPower ? `virar criaturas com poder total ${cost.tapPower} ou mais` : '',
    cost.mill ? `triturar ${cards(String(cost.mill))}` : '',
    cost.lifeX ? 'pagar X de vida' : '',
    cost.show ? `mostrar ${cardText(cost.show.hand, false)} da sua mão${cost.show.board ? ' ou do seu campo' : ''}` : '',
  ]
    .filter(Boolean)
    .map((part, i) => (i === 0 ? part[0].toUpperCase() + part.slice(1) : part))
    .join(', ');
}

const lines = (ops: ScriptOp[], script: AbilityScript) => ops.map((op) => describeOp(op, script)[1]).join('; ');

/** [short label for the button, full sentence] */
/** Prevention in words: what is stopped, for whom and from where. */
function shieldText({ combat, to, by, stops, next, once, sure, then, atMost }: Shield, script: AbilityScript): string {
  const dano = `dano${combat === undefined ? '' : combat ? ' de combate' : ' que não seja de combate'}`;
  const things = (filter: PermFilter) => refText({ ref: 'EACH', filter }, script);
  const wheres = by && [
    ...(by.refs ?? []).map((ref) => refText(ref, script)),
    ...(by.except ? [`criaturas, menos ${refText(by.except, script)}`] : by.refs ? [] : [by.choice ? 'uma fonte à sua escolha' : by.facing ? 'criaturas no mesmo bloqueio' : by.perms ? (by.perms.types.length + by.perms.subtypes.length > 0 ? things(by.perms) : 'essas fontes') : 'mágicas']),
  ];
  const whom = to && [
    ...(to.player ? [{ YOU: 'você', ANY: 'jogadores', OPPONENT: 'oponentes' }[to.player]] : []),
    ...(to.refs ?? []).map((ref) => refText(ref, script)),
    ...(to.slots ? [slotsText(script, to.slots)] : []),
    ...(to.perms ?? []).map(things),
  ];
  const tail = `${whom ? ` a ${whom.join(' e ')}` : ''}${wheres ? ` por ${wheres.join(' e ')}` : ''}`;
  if (sure) return `o ${dano} causado${tail} não pode ser prevenido`;
  const some = (value: ScriptAmount) => amountText(value, script);
  const what =
    next !== undefined
      ? `os próximos ${some(next).n} de ${dano} causados${tail}${some(next).tail}`
      : stops === 'ALL'
        ? `${once ? 'o próximo' : 'todo o'} ${dano} causado${tail}`
        : `${'some' in stops ? some(stops.some).n : 'allBut' in stops ? `tudo menos ${stops.allBut}` : 'metade'} de cada ${dano} causado${tail}`;
  return `previne ${what}${atMost ? ` (até ${atMost} de dano)` : ''}${then ? ` e, com o dano prevenido, ${lines(then.ops, then)}` : ''}`;
}

function describeOp(op: ScriptOp, script: AbilityScript): [string, string] {
  const amount = (value: ScriptAmount) => amountText(value, script);
  const on = (ref: ScriptRef) => refText(ref, script);
  const many = (ref: ScriptRef) => ref.ref === 'EACH' || (ref.ref === 'TARGET' && (ref.slots?.length ?? 1) > 1);
  switch (op.op) {
    case 'TOKEN': {
      const { n, tail } = amount(op.amount);
      const { power, toughness, subtype, keywords, size } = op.token;
      const sized = size === undefined ? { n: '', tail: '' } : amount(size);
      const stats = size === undefined ? `${power}/${toughness}` : `${sized.n}/${sized.n}`;
      const kind = localizeTokenSubtype(subtype);
      if (op.token.noncreature) return [`Criar ${n} ${kind}`, `cria ${n} ficha${n === '1' ? '' : 's'} de artefato ${kind} com "${op.token.text}"${tail}`];
      const kws = keywords.length > 0 ? ` com ${localizeTokenKeywords(keywords).join(' e ')}` : '';
      const own = op.token.text ? ` com "${op.token.text}"` : '';
      const state = op.attacking ? ' virada(s) e atacando' : op.tapped ? ' virada(s)' : '';
      const by = op.who && op.who !== 'YOU' ? `${who(op.who, script)} ` : '';
      return [
        `Criar ${n} ${kind} ${stats}`,
        `${by}cria ${n} ficha${n === '1' ? '' : 's'} de ${kind} ${stats}${kws}${own}${state}${tail || sized.tail}`,
      ];
    }
    case 'ARTIFACT_TOKEN': {
      const { n, tail } = amount(op.amount);
      const kind = localizeTokenSubtype(op.kind[0] + op.kind.slice(1).toLowerCase());
      const by = op.who && op.who !== 'YOU' ? `${who(op.who, script)} ` : '';
      return [`Criar ${n} ${kind}`, `${by}cria ${n} ficha${n === '1' ? '' : 's'} de ${kind}${tail}`];
    }
    case 'COPY_TOKEN': {
      const { n, tail } = amount(op.amount);
      const kws = op.size ? ` ${op.size.join('/')}${op.keywords.includes('Type: Zombie') ? ' Zumbi' : ''}` : op.keywords.length > 0 ? ` com ${localizeTokenKeywords(op.keywords).join(' e ')}` : '';
      return ['Criar cópia', `cria ${n} ficha${n === '1' ? '' : 's'} que é cópia de ${on(op.on)}${kws}${tail}`];
    }
    case 'COUNTERS': {
      const { n, tail } = amount(op.amount);
      const label = `${n} marcador${n === '1' ? '' : 'es'} ${COUNTER_PT[op.counter]}`;
      return [label, `coloca ${label} em ${on(op.on)}${tail}`];
    }
    case 'REMOVE_COUNTERS': {
      const { n, tail } = op.amount === 'ALL' ? { n: 'todos os', tail: '' } : amount(op.amount);
      return ['Tirar marcadores', `tira ${n} marcador(es) ${COUNTER_PT[op.counter]} de ${on(op.on)}${tail}`];
    }
    case 'DOUBLE_COUNTERS':
      return ['Dobrar marcadores', `dobra os marcadores ${op.all ? 'de cada tipo' : '+1/+1'} de ${on(op.on)}`];
    case 'KEYWORD_COUNTER': {
      const kw = localizeTokenKeywords([op.keyword]).join('');
      return [`Marcador de ${kw}`, `coloca um marcador de ${kw} em ${on(op.on)}`];
    }
    case 'PUMP': {
      const kws = localizeTokenKeywords(op.keywords).join(' e ');
      const stats = op.power === 0 && op.toughness === 0 ? '' : `${signed(op.power)}/${signed(op.toughness)}`;
      const gain = [stats, kws].filter(Boolean).join(' e ');
      const until = op.forever ? '' : ' até o fim do turno';
      return [`${gain}${op.forever ? '' : ' no turno'}`, `${on(op.on)} ${many(op.on) ? 'recebem' : 'recebe'} ${gain}${until}${amount(op.power).tail || amount(op.toughness).tail}`];
    }
    case 'DOUBLE_POWER':
      return ['Dobrar poder', `dobra o poder${op.toughness ? ' e a resistência' : ''} de ${on(op.on)} até o fim do turno`];
    case 'SET_BASE': {
      const stats = `${amount(op.power).n}/${amount(op.toughness).n}`;
      return [`Virar ${stats}`, `${on(op.on)} tem base ${stats} até o fim do turno${amount(op.power).tail}`];
    }
    case 'ADD_TYPE':
      return ['Ganhar tipo', `${on(op.on)} também é ${op.types.map((t) => localizeTokenSubtype(t)).join(' e ')}`];
    case 'COMES_BACK':
      return ['Voltar ao campo', `quando ${on(op.on)} morrer ou for exilado, volta ao campo virado`];
    case 'TEMPT':
      return ['O Anel tenta você', 'o Anel tenta você'];
    case 'LOSE_KEYWORDS': {
      const what = op.keywords === 'ALL' ? 'todas as habilidades' : localizeTokenKeywords(op.keywords).join(' e ');
      return ['Perder habilidades', `${on(op.on)} perde ${what} ${op.until ? 'enquanto esta carta estiver no campo' : 'até o fim do turno'}`];
    }
    case 'RESTRICT': {
      const what: Record<string, string> = {
        "Can't Block": 'não pode bloquear neste turno',
        "Can't Attack": 'não pode atacar neste turno',
        "Can't Attack|Can't Block": 'não pode atacar nem bloquear neste turno',
        "Can't Be Blocked": 'não pode ser bloqueada neste turno',
        Menace: 'só pode ser bloqueada por duas ou mais criaturas',
        'Must Attack': 'ataca neste turno se puder',
        'Must Be Blocked': 'precisa ser bloqueada neste turno, se possível',
        'Skip Untap': 'não desvira na próxima vez',
        'Must Block ~': 'bloqueia esta criatura neste turno, se puder',
        "Can't Block ~": 'não pode bloquear esta criatura neste turno',
      };
      const text = what[op.what] ?? localizeTokenKeywords([op.what]).join('');
      return [text[0].toUpperCase() + text.slice(1).replace(' neste turno', ''), `${on(op.on)} ${text}`];
    }
    case 'DRAW':
    case 'DISCARD':
    case 'MILL': {
      const { n, tail } = amount(op.amount);
      const verb = { DRAW: ['Comprar', 'compra'], DISCARD: ['Descartar', 'descarta'], MILL: ['Triturar', 'tritura'] }[op.op];
      return [`${verb[0]} ${cards(n)}`, `${who(op.who, script)} ${verb[1]} ${cards(n)}${op.random ? ' ao acaso' : ''}${tail}`];
    }
    case 'GAIN_LIFE':
    case 'LOSE_LIFE': {
      const { n, tail } = amount(op.amount);
      const gain = op.op === 'GAIN_LIFE';
      return [`${gain ? 'Ganhar' : 'Perder'} ${n} de vida`, `${who(op.who, script)} ${gain ? 'ganha' : 'perde'} ${n} de vida${tail}`];
    }
    case 'DISCARD_HAND':
      return ['Descartar a mão', `${who(op.who, script)} descarta a mão`];
    case 'SET_LIFE': {
      const { n, tail } = amount(op.amount);
      return [`Vida vira ${n}`, `a vida passa a ser ${n}: ${who(op.who, script)}${tail}`];
    }
    case 'POISON':
    case 'ENERGY': {
      const { n, tail } = amount(op.amount);
      const kind = op.op === 'POISON' ? 'de veneno' : 'de energia';
      return [`${n} ${kind}`, `${who(op.who, script)} recebe ${n} marcador(es) ${kind}${tail}`];
    }
    case 'TAKE_FROM_HAND': {
      const end = { GRAVEYARD: 'e a descarta', EXILE: 'e a exila', NOWHERE: '' }[op.to];
      return ['Olhar a mão', `${who(op.who, script)} revela a mão${end ? `; você escolhe uma ${cardText(op.filter)} ${end}` : ''}`];
    }
    case 'DAMAGE': {
      const { n, tail } = amount(op.amount);
      const to = op.to === 'ANY' ? slotsText(script, op.slots ?? [0]) : typeof op.to === 'object' && 'ref' in op.to ? on(op.to) : who(op.to, script);
      return [`${n} de dano`, `${op.by ? `${on(op.by)} ` : ''}causa ${n} de dano a: ${to}${tail}${op.exileIfDies ? ' (se morrer, é exilada)' : ''}`];
    }
    case 'DESTROY':
      return ['Destruir', `destrói ${on(op.on)}`];
    case 'EXILE':
      return ['Exilar', `exila ${on(op.on)}`];
    case 'SACRIFICE':
      return ['Sacrificar', `sacrifica ${on(op.on)}`];
    case 'BOUNCE':
      return ['Devolver à mão', `devolve ${on(op.on)} para a mão do dono`];
    case 'TAP':
      return ['Virar', `vira ${on(op.on)}`];
    case 'UNTAP':
      return ['Desvirar', `desvira ${on(op.on)}`];
    case 'REGENERATE':
      return ['Regenerar', `regenera ${on(op.on)}`];
    case 'GOAD':
      return ['Provocar', `${on(op.on)} precisa atacar no próximo turno`];
    case 'PREPARE':
      return [op.off ? 'Despreparar' : 'Preparar', `${on(op.on)} ${op.off ? 'deixa de estar preparada' : 'fica preparada: a mágica impressa nela pode ser conjurada uma vez'}`];
    case 'PHASE_OUT':
      return ['Sair de fase', `${on(op.on)} sai de fase`];
    case 'REMOVE_FROM_COMBAT':
      return ['Tirar do combate', `tira ${on(op.on)} do combate`];
    case 'TUCK':
      return ['Pôr no grimório', `põe ${on(op.on)} ${{ TOP: 'no topo do', SECOND: 'na segunda posição do', SEVENTH: 'na sétima posição do', BOTTOM: 'no fundo do', SHUFFLE: 'embaralhado no' }[op.to]} grimório do dono${op.orBottom ? ', ou no fundo, como o dono preferir' : ''}`];
    case 'BLINK':
      return ['Exilar e devolver', `exila ${on(op.on)} e devolve ao campo${op.later ? ' no fim do turno' : ''}`];
    case 'EXILE_UNTIL_LEAVES':
      return ['Exilar', `exila ${on(op.on)} até esta carta sair do campo`];
    case 'LEAVE_AT_END':
      return ['Sai no fim do turno', `no fim do turno, ${on(op.on)} ${{ SACRIFICE: 'é sacrificado', EXILE: 'é exilado', HAND: 'volta para a mão' }[op.to]}`];
    case 'GAIN_CONTROL':
      return [op.who ? 'Dar o controle' : 'Tomar o controle', `${who(op.who ?? 'YOU', script)} passa a controlar ${on(op.on)}${{ TURN: ' até o fim do turno', FOREVER: '', SOURCE: ' enquanto esta carta estiver no campo' }[op.until]}`];
    case 'FIGHT': {
      const mine = op.by ? on(op.by) : 'esta criatura';
      return op.biteOnly ? ['Causar dano', `${mine} causa dano igual ao próprio poder a ${on(op.on)}`] : ['Lutar', `${mine} luta com ${on(op.on)}`];
    }
    case 'ATTACH':
      return ['Anexar', `anexa ${op.what ? on(op.what) : 'esta carta'} a ${on(op.on)}`.replace(/ a a /, ' à ').replace(/ a o /, ' ao ')];
    case 'KEEP_ONLY': {
      const kept = op.keep.map((k) => `${k.amount} ${noun(k.filter, k.amount !== 1).text}`).join(', ');
      return ['Ficar com poucos', `${who(op.who, script)} escolhe ${kept} e sacrifica o resto (${noun({ ...op.pool, controller: undefined }, true).text})`];
    }
    case 'BLIGHT': {
      const { n, tail } = amount(op.amount);
      return ['Marcador -1/-1', `${who(op.who, script)} põe ${n} marcador${n === '1' ? '' : 'es'} -1/-1 em uma criatura própria${tail}`];
    }
    case 'EDICT': {
      if (op.half) return ['Sacrificar', `${who(op.who, script)} sacrifica metade de: ${noun({ ...op.filter, controller: undefined }, true).text}, arredondado para cima`];
      const { n, tail } = amount(op.amount);
      if (op.to === 'HAND') return ['Devolver à mão', `${who(op.who, script)} devolve para a mão ${n} ${noun({ ...op.filter, controller: undefined }, n !== '1').text}${tail}`];
      if (op.upTo) return ['Sacrificar', `você sacrifica quantos quiser: ${noun({ ...op.filter, controller: undefined }, true).text}`];
      return ['Forçar sacrifício', `${who(op.who, script)} sacrifica ${n} ${noun({ ...op.filter, controller: undefined }, n !== '1').text}${tail}`];
    }
    case 'SCRY':
    case 'SURVEIL': {
      const { n, tail } = amount(op.amount);
      const by = who(op.who ?? 'YOU', script);
      return op.op === 'SCRY' ? [`Vidência ${n}`, `${by} faz vidência ${n}${tail}`] : [`Vigiar ${n}`, `${by} vigia ${n}${tail}`];
    }
    case 'PICK_TOP':
      return op.to === 'HAND'
        ? ['Escolher do topo', `olha ${cards(String(op.among))} do topo do seu grimório e põe uma delas na mão`]
        : ['Escolher do topo', `põe uma das ${op.among} que ficaram no fundo do grimório`];
    case 'MILL_PLAY': {
      const { n, tail } = amount(op.amount);
      return [`Triturar ${cards(n)}`, `você tritura ${cards(n)} e pode jogar o que triturou neste turno${tail}`];
    }
    case 'RETURN_DEAD':
      return ['Voltar ao campo', `põe essa carta de volta no campo de batalha${op.tapped ? ' virada' : ''} sob ${op.yours ? 'o seu controle' : 'o controle do dono'}${op.counters ? ' com um marcador +1/+1' : ''}`];
    case 'YARD_TO_FIELD':
      return ['Pôr em campo', `põe ${op.one ? 'uma dessas cartas' : 'essas cartas'} no campo de batalha${op.tapped ? ' virada(s)' : ''}`];
    case 'DIG_UNTIL': {
      const { n, tail } = amount(op.count);
      return ['Revelar até achar', `revela cartas do topo do seu grimório até achar ${n === '1' ? 'uma' : n} ${cardText(op.filter)}${tail} e a põe ${op.to === 'HAND' ? 'na mão' : `no campo de batalha${op.attacking ? ' virada e atacando' : op.tapped ? ' virada' : ''}`}; o resto vai ${op.rest === 'GRAVEYARD' ? 'para o cemitério' : op.rest === 'BOTTOM' ? 'para o fundo do grimório' : 'embaralhado para o grimório'}`];
    }
    case 'MILL_UNTIL':
      return ['Triturar', `${who(op.who, script)} revela cartas do topo do grimório até achar uma ${cardText(op.filter)} e põe todas no cemitério`];
    case 'SWAP_WITH_YARDS':
      return ['Trocar com os cemitérios', `cada jogador sacrifica todas as ${op.other ? 'outras ' : ''}criaturas que controla e põe em campo todas as criaturas que já estavam no seu cemitério`];
    case 'ROLL':
      return [`Rolar um d${op.sides}`, `você rola um dado de ${op.sides} lados`];
    case 'PAY_ENERGY':
      return ['Pagar energia', `você pode pagar quanta energia quiser, e X é o que você pagou: ${lines(op.then, script)}`];
    case 'CAST_FROM_TOPS':
      return [
        'Exilar e conjurar',
        `${who(op.who, script)} exila ${op.until ? 'cartas do topo do grimório até exilar uma que não seja terreno' : 'a carta do topo do grimório'}; você pode conjurar ${op.until ? 'a que não é terreno' : 'essas mágicas'} ${op.pay ? 'pagando energia igual ao valor de mana' : 'sem pagar o custo'}`,
      ];
    case 'SET_X':
      return ['Efeito com X', `${lines(op.then, script)}, em que X é ${typeof op.amount === 'number' ? op.amount : kindOfAmount(op.amount, script)}`];
    case 'MANIFEST': {
      const verb = op.cloak ? 'manifesta com Salvaguarda {2}' : 'manifesta';
      if (op.dread) return ['Manifestar pavor', 'olhe as duas cartas do topo do grimório: uma entra virada para baixo como criatura 2/2 e a outra vai para o cemitério'];
      const { n, tail } = amount(op.amount);
      return ['Manifestar', `${verb} ${n} carta${n === '1' ? '' : 's'} ${op.hand ? 'da mão' : 'do topo do grimório'}: entra virada para baixo como criatura 2/2${tail}`];
    }
    case 'TURN_UP':
      return ['Desvirar', `desvira ${on(op.on)}, com a face para cima`];
    case 'TURN_DOWN':
      return ['Virar para baixo', `vira ${on(op.on)} com a face para baixo`];
    case 'COPY_CARD':
      return ['Exilar e copiar', `${op.optional ? 'você pode exilar' : 'exila'} uma ${cardText(op.filter)} de ${op.anyYard ? 'um cemitério' : 'seu cemitério'} e cria uma ficha que é cópia dela${op.size ? `, só que ${op.size.join('/')}` : ''}${op.attacking ? ', virada e atacando' : ''}`];
    case 'JOIN_ATTACK':
      return ['Entrar atacando', 'ela entra virada e atacando'];
    case 'COMMANDER_TO_HAND':
      return ['Comandante para a mão', `põe o seu comandante na sua mão, da zona de comando${op.yard ? ' ou do cemitério' : ''}`];
    case 'SPREAD_COUNTERS':
      return ['Mover marcadores', 'você pode mover marcadores +1/+1 desta criatura para outras criaturas, um de cada vez'];
    case 'SWAP_HAND_YARD':
      return ['Trocar mão e cemitério', 'troca a sua mão pelo seu cemitério'];
    case 'CAST_DISCARDED':
      if (op.drawn) return ['Milagre', 'você conjura a carta que acabou de comprar'];
      return ['Conjurar a carta descartada', 'você conjura a carta que descartou'];
    case 'CONVOKERS_CONNIVE':
      return ['Conluio', 'cada criatura que ajudou a pagar esta mágica faz conluio: você compra uma carta, descarta uma e, se não for terreno, ela ganha um marcador +1/+1'];
    case 'EXPERIENCE':
      return ['Experiência', 'você recebe um marcador de experiência'];
    case 'YARD_BY_VALUE':
      return ['Trazer do cemitério', `escolha uma ${cardText(op.filter)} do seu cemitério: ela vai para o campo se o valor de mana for no máximo ${typeof op.max === 'number' ? op.max : kindOfAmount(op.max, script)}; senão, vai para a sua mão`];
    case 'GRANT_FLASHBACK':
      return ['Dar Recapitular', 'uma mágica instantânea ou feitiço do seu cemitério pode ser conjurada de lá neste turno, pelo custo dela'];
    case 'ATTACKER_TOO':
      return ['O atacante faz o mesmo', 'se for seu oponente'];
    case 'HIDEAWAY':
      return ['Esconderijo', `olha ${op.amount} cartas do topo, exila uma virada para baixo e põe o resto no fundo`];
    case 'PLAY_HIDDEN':
      return ['Jogar a carta escondida', 'você pode jogar de graça a carta exilada por esta permanente'];
    case 'MOVE_COUNTERS':
      return ['Mover marcadores', `todos os marcadores passam para ${on(op.to)}`];
    case 'VOW':
      return ['Juramento', 'as criaturas que ficaram não podem atacar você'];
    case 'RAISE_EACH':
      return ['Voltar do cemitério', 'uma carta do cemitério de cada jogador entra no campo sob o seu controle'];
    case 'OFFER':
      return ['Oferta tentadora', 'cada oponente pode fazer o mesmo; você repete para cada um que aceitar'];
    case 'AS_SEAT':
      return ['', ''];
    case 'CAST_KIN_TOP':
      return ['Revelar o topo', 'se for criatura de um tipo que você controla, pode conjurar de graça; senão, vai para o fundo'];
    case 'TAKE_MILLED':
      return ['Pegar carta triturada', 'uma das cartas que acabaram de ser trituradas vai para a sua mão'];
    case 'HIDDEN_TO_HAND':
      return ['Pegar a carta escondida', 'a carta exilada vai para a mão do dono'];
    case 'MANA_BONUS':
      return ['Mana a mais', 'até o final do turno, os terrenos do texto geram mana adicional ao serem virados para mana'];
    case 'UNATTACH':
      return ['Desanexar', 'volta a ser só ela'];
    case 'PICK_ONE':
      return ['Escolha', `escolhe ${noun(op.filter, false).fem ? 'uma' : 'um'} ${noun({ ...op.filter, controller: undefined }, false).text}${owner(op.filter)}`];
    case 'TAP_OR_UNTAP':
      return ['Virar ou desvirar', refText(op.on, script)];
    case 'LAND_COMBAT':
      return ['Combate adicional', 'suas criaturas desviram no começo dele'];
    case 'BIND_RAISED':
      return ['Prende', 'a esta Aura a criatura que voltou'];
    case 'LEND_CARD':
      return ['Conjurar do cemitério', `${cardText(op.filter)}, se for a única mágica do turno`];
    case 'MATCH_SACRIFICE':
      return ['Cada oponente', 'sacrifica algo do mesmo tipo, ou perde 2 de vida e você compra uma carta'];
    case 'CAVERNS':
      return ['Começar no campo', 'exilando uma carta da mão'];
    case 'MYRIAD':
      return ['Miríade', 'uma cópia atacando cada outro oponente'];
    case 'ENTRY_TOLL':
      return ['Entrar em campo', `${describeCost(op.cost)}; se não, vai ao cemitério`];
    case 'CHOOSE_NAME':
      return ['Escolher um nome', 'escolha o nome de uma carta'];
    case 'CHOOSE_KIND':
      return ['Escolher tipo', 'você escolhe um tipo de card'];
    case 'RAISE_BY_VALUE':
      return ['Voltar do cemitério', `uma carta para cada valor de mana até o limite, do seu cemitério para o campo`];
    case 'CHOOSE_COLOR':
      return ['Escolher uma cor', op.not ? 'diferente da própria' : 'ao entrar'];
    case 'CHOOSE_LAND_TYPE':
      return ['Escolher tipo de terreno', 'escolha um tipo de terreno básico'];
    case 'PLOTTED':
      return ['Conjurar a carta planejada', 'você pode conjurar esta carta do exílio sem pagar o custo'];
    case 'CAST_EXILED':
      return ['Conjurar de novo', 'você conjura esta carta do exílio sem pagar o custo'];
    case 'IMPRINT':
      return ['Gravar', `você exila uma ${cardText(op.filter)} da sua mão`];
    case 'TAKE_IMPRINTED':
      return ['Devolver a carta exilada', 'devolve a carta exilada para a mão do dono'];
    case 'UNTOUCHABLE': {
      const what = [op.hexproof ? 'tem resistência a magia' : '', op.protection ? 'tem proteção contra tudo' : '', op.life ? 'não tem o total de vida mudado' : ''].filter(Boolean).join(' e ');
      return [op.hexproof ? 'Resistência a magia' : op.protection ? 'Proteção contra tudo' : 'Vida travada', `você ${what} até ${op.until === 'TURN' ? 'o fim do turno' : 'o seu próximo turno'}`];
    }
    case 'CHOOSE_KEYWORD':
      return ['Dar habilidade', `${on(op.on)} ganha ${localizeTokenKeywords(op.keywords).join(' ou ')}, à sua escolha, até o fim do turno`];
    case 'IMPULSE': {
      const { n, tail } = amount(op.amount);
      if (op.from) return ['Exilar e conjurar', `exila ${cards(n)} do topo do grimório daquele jogador; você pode conjurar neste turno${tail}`];
      if (op.filter) return ['Exilar e conjurar', `exila ${cards(n)} do topo do seu grimório; se for ${cardText(op.filter)}, você pode conjurar ${op.until ? 'até o fim do seu próximo turno' : 'neste turno'}${tail}`];
      return ['Exilar e jogar', `exila ${cards(n)} do topo do seu grimório; você pode jogar ${op.until ? 'até o fim do seu próximo turno' : 'neste turno'}${tail}`];
    }
    case 'LOOK': {
      const { n, tail } = amount(op.amount);
      if (op.perType) return [`Revelar ${cards(n)}`, `revela ${cards(n)} do topo do grimório; você pode pôr na mão uma carta de cada tipo e o resto no fundo${tail}`];
      const what = op.filter ? `${(op.take ?? 1) >= 99 ? 'quantas quiser:' : `até ${op.take ?? 1}`} ${cardText(op.filter)}` : String(op.take ?? 1);
      const to = (op.to ?? 'HAND') === 'HAND' ? 'na mão' : 'no campo';
      return [`Olhar ${cards(n)}`, `olha ${cards(n)} do topo do grimório, põe ${what} ${to} e o resto ${op.rest === 'GRAVEYARD' ? 'no cemitério' : 'no fundo'}${tail}${op.else ? `. Se não pegar nenhuma: ${lines(op.else, script)}` : ''}`];
    }
    case 'MOVE_CARD': {
      const to = {
        HAND: 'para a mão',
        BATTLEFIELD: 'para o campo',
        BATTLEFIELD_TAPPED: 'virada para o campo',
        EXILE: 'para o exílio',
        LIBRARY_BOTTOM: 'para o fundo do grimório',
        LIBRARY_TOP: 'para o topo do grimório',
        LIBRARY_SHUFFLE: 'embaralhada no grimório',
        GRAVEYARD: 'para o cemitério',
        PLAY_TURN: 'para o exílio, podendo jogá-la neste turno',
        PLAY_NEXT_TURN: 'para o exílio, podendo jogá-la até o fim do seu próximo turno',
        PLAY_YARD: 'poder ser conjurada do cemitério neste turno',
      }[op.to];
      const from = {
        LIBRARY: 'procura no grimório',
        GRAVEYARD: 'escolhe no próprio cemitério',
        HAND: 'escolhe na própria mão',
        ANY_GRAVEYARD: 'escolhe em um cemitério',
        OPPONENT_GRAVEYARD: 'escolhe no cemitério de um oponente',
      }[op.from];
      const title = { LIBRARY: 'Buscar carta', GRAVEYARD: 'Recuperar carta', HAND: 'Usar carta da mão', ANY_GRAVEYARD: 'Carta do cemitério', OPPONENT_GRAVEYARD: 'Carta do cemitério' }[op.from];
      const { n, tail } = amount(op.amount);
      const count = op.all ? 'todas as' : n === '1' ? 'uma' : `até ${n}`;
      return [title, `${op.who && op.who !== 'YOU' ? `${who(op.who, script)} ` : ''}${from} ${count} ${cardText(op.filter, count !== 'uma')}, que vai ${to}${tail}`];
    }
    case 'RETURN_SELF':
      return ['Voltar', `esta carta volta do cemitério para ${op.to === 'HAND' ? 'a mão do dono' : op.to === 'ENCHANTMENT' ? 'o campo como encantamento' : 'o campo'}${op.counters ? ` com ${op.counters} marcador(es) +1/+1` : ''}`];
    case 'YARD_TO_BOTTOM':
      return ['Cemitério para o fundo', `o cemitério vai para o fundo do grimório, em ordem aleatória: ${who(op.who, script)}`];
    case 'EXILE_GRAVEYARD':
      return ['Exilar cemitério', `exila o cemitério: ${who(op.who, script)}`];
    case 'EXILE_TOP': {
      const { n, tail } = amount(op.amount);
      return ['Exilar do grimório', `${who(op.who, script)} exila ${cards(n)} do topo do grimório${tail}`];
    }
    case 'SHUFFLE':
      return ['Embaralhar', `${who(op.who, script)} embaralha o grimório`];
    case 'WHEEL': {
      const { n, tail } = amount(op.draw);
      return ['Trocar a mão', `${who(op.who, script)} ${op.into === 'GRAVEYARD' ? 'descarta a mão' : 'embaralha a mão e o cemitério no grimório'} e compra ${cards(n)}${tail}`];
    }
    case 'ANIMATE': {
      const kws = op.keywords.length > 0 ? ` com ${localizeTokenKeywords(op.keywords).join(' e ')}` : '';
      const stats = op.power === undefined ? '' : ` ${amount(op.power).n}/${amount(op.toughness ?? op.power).n}`;
      return [`Virar criatura${stats}`, `${on(op.on ?? { ref: 'SELF' })} é uma criatura${stats}${kws}${op.hold ? ' enquanto você controlar esta carta' : op.forever ? '' : ' até o fim do turno'}`];
    }
    case 'ADAPT':
      return [`Adaptar ${amount(op.amount).n}`, `se não tiver marcadores +1/+1, recebe ${amount(op.amount).n}`];
    case 'MONSTROSITY':
      return [`Monstruosidade ${amount(op.amount).n}`, `se não for monstruosa, recebe ${amount(op.amount).n} marcador(es) +1/+1 e vira monstruosa`];
    case 'BOLSTER':
      return [`Fortalecer ${amount(op.amount).n}`, `${amount(op.amount).n} marcador(es) +1/+1 na sua criatura de menor resistência`];
    case 'AMASS':
      return [`Reunir ${amount(op.amount).n}`, `põe ${amount(op.amount).n} marcador(es) +1/+1 no seu Exército (ou cria um)`];
    case 'DISCOVER':
      return [`Descobrir ${amount(op.amount).n}`, `revela até achar uma carta de valor ${amount(op.amount).n} ou menos e a conjura de graça`];
    case 'CASCADE':
      return ['Cascata', 'revela até achar uma carta mais barata e a conjura de graça'];
    case 'PROLIFERATE':
      return ['Proliferar', `mais um marcador de cada tipo em quem já tem${op.times === undefined ? '' : `, ${amount(op.times).n} vez(es)${amount(op.times).tail}`}`];
    case 'POPULATE':
      return ['Povoar', 'cria uma cópia de uma ficha de criatura sua'];
    case 'EXTRA_TURN':
      return op.loseAtEnd
        ? ['Turno extra (perde no fim)', `${who(op.who ?? 'YOU', script)} joga mais um turno depois deste e perde o jogo na etapa final dele`]
        : ['Turno extra', `${who(op.who ?? 'YOU', script)} joga mais um turno depois deste`];
    case 'EXTRA_COMBAT':
      return ['Combate extra', 'há uma fase de combate adicional'];
    case 'EXTRA_LAND':
      return ['Terreno extra', 'você pode baixar mais um terreno neste turno'];
    case 'FOG':
      return ['Prevenir combate', 'previne todo o dano de combate neste turno'];
    case 'DEVOUR':
      return ['Devorar', 'ao entrar, você pode sacrificar criaturas para entrar com marcadores +1/+1'];
    case 'AS_UNBLOCKED':
      return ['Ignorar bloqueio', 'pode causar o dano de combate como se não tivesse sido bloqueada'];
    case 'ENTER_COPY':
      return ['Entrar como cópia', 'entra como cópia de uma permanente do campo'];
    case 'BECOME_COPY':
      return ['Virar cópia', `${on(op.who)} vira uma cópia ${'yard' in op.of ? `de ${cardText(op.of.yard, false)} do seu cemitério` : 'seen' in op.of ? `de uma ${cardText(op.of.seen, false)} entre aquelas` : `de ${on(op.of)}`.replace(/^de o /, 'do ').replace(/^de a /, 'da ')}${op.as.until ? ' até o fim do turno' : ''}${op.as.keeps ? ', mas mantém esta habilidade' : ''}`];
    case 'FLIP_FACE':
      return ['Transformar', `transforma ${on(op.on)}`];
    case 'RETURN_TRANSFORMED':
      return ['Transformar', `exila ${on(op.on)} e devolve ao campo com o outro lado para cima`];
    case 'DELAY': {
      const when = { UPKEEP: 'no começo do próximo turno', YOUR_UPKEEP: 'no começo do seu próximo turno', YOUR_MAIN: 'na sua próxima fase principal', YOUR_END_STEP: 'no fim do seu próximo turno', END_STEP: 'no começo da próxima etapa final', END_COMBAT: 'no fim do combate' }[op.at];
      return [describeOp(op.then[0], script)[0], `${when}: ${lines(op.then, script)}`];
    }
    case 'SWITCH_PT':
      return ['Trocar poder e resistência', `troca o poder e a resistência de ${on(op.on)} até o fim do turno`];
    case 'FLIP':
      return [op.clash ? 'Duelar' : 'Jogar a moeda', `${op.clash ? 'compara o valor de mana do topo dos grimórios com um oponente' : 'joga uma moeda'}${op.win.length > 0 ? `; se ganhar: ${lines(op.win, script)}` : ''}${op.lose.length > 0 ? `; se perder: ${lines(op.lose, script)}` : ''}`];
    case 'MONARCH':
      return ['Virar monarca', `${who(op.who, script)} se torna o monarca`];
    case 'DIES_TO_EXILE':
      if (op.always) return ['Marcador de finalidade', `se ${on(op.on)} fosse morrer, é exilada`];
      return ['Exilar se morrer', `se ${on(op.on)} fosse morrer neste turno, é exilada`];
    case 'REVEAL_TOP': {
      const to = (where: RevealTo) =>
        ({ HAND: 'vai para a mão', BATTLEFIELD: 'entra em campo', BATTLEFIELD_TAPPED: 'entra em campo virada', GRAVEYARD: 'vai para o cemitério', BOTTOM: 'vai para o fundo', TOP: 'fica no topo' })[where];
      return ['Revelar o topo', `revela a carta do topo do seu grimório; ${op.filter ? `se for ${cardText(op.filter)}, ela ${op.optional ? 'pode: ' : ''}${to(op.yes)}; se não, ${to(op.no)}` : `ela ${to(op.yes)}`}`];
    }
    case 'ORDER_TOP':
      return ['Ordenar o topo', `olha ${cards(amount(op.amount).n)} do topo do seu grimório e as devolve na ordem que quiser`];
    case 'SPLIT': {
      const { n } = amount(op.amount);
      const among = slotsText(script, op.slots);
      return op.what === 'DAMAGE' ? [`Dividir ${n} de dano`, `divide ${n} de dano entre ${among}`] : [`Dividir ${n} marcadores`, `divide ${n} marcadores +1/+1 entre ${among}`];
    }
    case 'RETARGET':
      return ['Mudar o alvo', `muda o alvo de uma mágica${op.abilities ? ' ou habilidade' : ''} com um único alvo`];
    case 'SILENCE':
      return ['Impedir mágicas', `seus oponentes não podem conjurar mágicas${op.filter ? ' que não sejam de criatura' : ''} neste turno`];
    case 'EMBLEM':
      return ['Emblema', `você recebe um emblema: “${op.text.replace(/~/g, 'este emblema')}”`];
    case 'SWAP_CONTROL':
      return ['Trocar o controle', `troca o controle de ${on(op.a)} e ${on(op.b)}`];
    case 'RESHAPE':
      return [`Virar ${localizeTokenSubtype(op.subtype)}`, `faz ${on(op.on)} perder todas as habilidades e virar uma criatura ${localizeTokenSubtype(op.subtype)} ${op.power}/${op.toughness}`];
    case 'FOR_NOW':
      return [op.until === 'TURN' ? 'Até o fim do turno' : 'Até seu próximo turno', `${op.until === 'TURN' ? 'até o fim do turno' : 'até seu próximo turno'} vale${op.once ? ' uma vez' : ''}: “${op.text}”`];
    case 'FLASH_TURN':
      return ['Lampejo neste turno', 'você pode conjurar mágicas neste turno como se tivessem lampejo'];
    case 'NEXT_SPELL_SAFE':
      return ['Próxima mágica inanulável', 'a próxima mágica que você conjurar neste turno não pode ser anulada'];
    case 'PROTECT':
      return ['Proteção contra uma cor', `${on(op.on)} ganha proteção contra a cor que você escolher até o fim do turno`];
    case 'PEEK':
      return ['Olhar o topo', `olha a carta do topo do grimório: ${who(op.who, script)}`];
    case 'CHOOSE_TYPE':
      return ['Escolher um tipo de criatura', `escolha um tipo de criatura; ${lines(op.then, script)}`];
    case 'LEVEL':
      return [`Nível ${op.level}`, `sobe para o nível ${op.level}`];
    case 'FREE_CAST':
      if (op.yard) return ['Conjurar do cemitério', `você pode conjurar uma ${cardText(op.filter)} ${op.anyYard ? 'de um cemitério' : 'do seu cemitério'} sem pagar o custo${op.stays ? '' : '; depois ela é exilada'}`];
      return ['Conjurar de graça', `você pode conjurar da mão uma ${cardText(op.filter)} sem pagar o custo`];
    case 'WIN':
      return ['Vencer', 'você vence o jogo'];
    case 'LOSE_GAME':
      return ['Perder', `${who(op.who, script)} perde o jogo`];
    case 'EXPLORE':
      return ['Explorar', `${on(op.on)} explora`];
    case 'CONNIVE':
      return ['Conspirar', `${on(op.on)} conspira: compra e descarta, com marcador +1/+1 se não descartar terreno`];
    case 'NO_GAIN':
      return ['Impedir ganho de vida', `${who(op.who, script)} não pode ganhar vida neste turno`];
    case 'PREVENTION':
      return [op.shields[0].sure ? 'Dano garantido' : 'Prevenir dano', `${op.shields.map((shield) => shieldText(shield, script)).join('; ')}${op.until === 'TURN' ? ' neste turno' : ' até o seu próximo turno'}`];
    case 'ADD_MANA': {
      const { n, tail } = amount(op.amount);
      if (op.perColor) return ['Gerar mana', op.perColor === 'EACH' ? 'gera uma mana de cada cor entre os seus permanentes' : 'gera mana de uma cor à escolha, igual à sua devoção a ela'];
      if (op.pair) return ['Gerar mana', `gera ${n} mana em qualquer combinação de {${op.pair[0]}} e {${op.pair[1]}}${tail}`];
      return ['Gerar mana', op.mana ? `gera ${op.mana}${n === '1' ? '' : ` (${n} vezes)`}${tail}` : `gera ${n} mana de uma cor à escolha${tail}`];
    }
    case 'COUNTER_SPELL': {
      const pay = op.pay === undefined ? '' : `, a menos que o dono pague {${amount(op.pay).n}}${amount(op.pay).tail}`;
      if (op.bounce && op.to === 'LIBRARY_SECOND') return ['Devolver mágica', 'põe a mágica no grimório do dono, como a segunda do topo'];
      if (op.bounce) return ['Devolver mágica', 'devolve a mágica do oponente para a mão do dono'];
      return ['Anular', `anula a ${op.abilities === 'ONLY' ? 'habilidade' : op.abilities ? 'mágica ou habilidade' : 'mágica'} do oponente${pay}`];
    }
    case 'RETURN_COPIED':
      return ['Voltar mágica', 'a mágica copiada volta para a mão do dono'];
    case 'COPY_SPELL': {
      const { n, tail } = amount(op.amount);
      return ['Copiar mágica', `copia ${op.what === 'STACK' ? 'a mágica instantânea ou feitiço da pilha' : 'esta mágica'}${n === '1' ? '' : ` ${n} vezes`}${tail}`];
    }
    case 'IF': {
      const cond = conditionText(op.cond, script);
      const then = lines(op.then, script);
      const otherwise = lines(op.else, script);
      const first = op.then[0] ?? op.else[0];
      const title = first ? describeOp(first, script)[0] : 'Efeito';
      if (!then) return [title, `a menos que: ${cond}, ${otherwise}`];
      return [title, `se ${cond}: ${then}${otherwise ? `; se não: ${otherwise}` : ''}`];
    }
    case 'MAY': {
      const then = lines(op.then, script);
      const otherwise = lines(op.else, script);
      const cost = op.cost ? `${describeCost(op.cost)}${op.costTimes === undefined ? '' : ` vezes ${typeof op.costTimes === 'number' ? op.costTimes : kindOfAmount(op.costTimes, script)}`}` : '';
      const lower = cost ? cost[0].toLowerCase() + cost.slice(1) : '';
      const by = op.who && op.who !== 'YOU' ? who(op.who, script) : 'você';
      const first = op.then[0] ?? op.else[0];
      const offer = [lower, then].filter(Boolean).join(' para: ');
      return [first ? describeOp(first, script)[0] : cost, `${by} pode ${(by === 'você' ? offer.replace(/^você /, '') : offer) || 'aceitar'}${otherwise ? `; se não: ${otherwise}` : ''}`];
    }
    case 'EACH_SEAT':
      return [op.ops[0] ? describeOp(op.ops[0], script)[0] : '', `${who(op.who, script)}: ${lines(op.ops, script)}`];
    case 'STRIP_COUNTERS':
      return ['Tirar marcadores', `remove todos os marcadores de ${on(op.on)}`];
    case 'TAP_ANY':
      return ['Virar criaturas', `você pode virar quantas quiser: ${noun(op.filter, true).text}${owner(op.filter)}; sendo X o número delas: ${lines(op.then, script)}`];
    case 'HIT_ATTACKED': {
      const { n, tail } = amount(op.amount);
      return [`Causar ${n} de dano`, `causa ${n} de dano ao jogador ou planeswalker que ela ataca${tail}`];
    }
    case 'REAIM':
      return ['Mudar o ataque', `você pode mudar quem ${on(op.on)} está atacando`];
    case 'INCUBATE': {
      const { n, tail } = amount(op.amount);
      return [`Incubar ${n}`, `cria uma ficha Incubadora com ${n} marcador(es) +1/+1, que por {2} se transforma em criatura${tail}`];
    }
    case 'EMPOWER':
      return [`Fortalecer Jace ${op.amount}`, `põe ${op.amount} marcador(es) de lealdade na sua ficha de Jace (ela é criada antes se não existir)`];
    case 'EXILE_WITH':
      return ['Exilar do cemitério', `você pode exilar ${op.cards ? `uma ${cardText(op.cards)}` : 'uma dessas cartas'} do seu cemitério${op.play ? ' e jogá-la neste turno' : ''}`];
    case 'USE_EXILED':
      return op.cast
        ? ['Conjurar do exílio', 'você pode conjurar de graça uma carta exilada com esta; depois ela vai para o fundo do grimório']
        : ['Usar carta exilada', `põe uma carta exilada com esta no cemitério do dono; se for terreno: ${lines(op.land ?? [], script)}; se não for: ${lines(op.other ?? [], script)}`];
    case 'VOTE':
      return ['Votação', `cada jogador vota; ${op.ballots.map((b) => `${b.label} (X = votos): ${lines(b.then, script)}`).join('; ')}`];
    case 'PILES':
      return ['Separar em pilhas', `revela ${cards(String(op.amount))} do topo; um oponente faz duas pilhas; uma vai para a sua mão e a outra para o cemitério`];
    case 'TAKE_TOTAL':
      return ['Procurar no topo', `olha ${cards(String(op.among))} do topo e põe no campo quantas quiser (${cardText(op.filter, true)}) com valor de mana somado ${op.total} ou menos; o resto vai para o fundo`];
    case 'KEEP_TOP': {
      const { n, tail } = amount(op.amount);
      return ['Olhar o topo', `olha ${cards(n)} do topo, deixa uma ali e põe as outras no fundo${tail}`];
    }
    case 'DIG_KIN':
      return ['Trocar por parente', 'sacrifica uma delas e revela cartas até achar uma criatura com um tipo em comum, que entra em campo'];
    case 'TAKE_SHAPE':
      return ['Copiar o tamanho', 'fica com o poder, a resistência e os tipos de criatura da carta exilada'];
    case 'HAND_OUT':
      return ['Distribuir fichas', 'cada oponente recebe uma das fichas, que é obrigada a atacar'];
    case 'CAST_MILLED':
      return ['Conjurar trituradas', 'você pode conjurar de graça uma das cartas trituradas de cada jogador'];
    case 'SHUFFLE_YARD':
      return ['Embaralhar do cemitério', `até ${cards(String(op.amount))} do cemitério voltam para o grimório: ${who(op.who, script)}`];
    case 'MAKE_GHOST':
      return ['Criar espírito', 'exila a criatura que morreu e cria uma ficha que é cópia dela e também é Espírito'];
    case 'GHOST_BACK':
      return ['Devolver a carta', 'a carta exilada volta para o cemitério do dono'];
    case 'DOUBLE_X':
      return ['Dobrar X', 'se for permanente, dobra o X; se for instantânea, feitiço ou habilidade, copia'];
    case 'CHANNEL':
      return ['Canalizar', 'pague vida para gerar a mesma quantidade de mana incolor'];
    case 'CHOOSE':
      return ['Escolher um efeito', `escolha um: ${op.modes.map((m) => lines(m.script.ops, m.script)).join(' • ')}`];
  }
}

const VERBS: Record<string, string> = { perde: 'perder', recebe: 'receber', devolve: 'devolver', põe: 'pôr', destrói: 'destruir', move: 'mover', remove: 'remover', escolhe: 'escolher', divide: 'dividir', previne: 'prevenir', distribui: 'distribuir', luta: 'lutar', sobe: 'subir', vence: 'vencer' };
const JOINED: Record<string, string> = { em: 'n', de: 'd' };
/** The pieces are glued as they come: this settles contractions and "pode" plus a verb. */
function polish(text: string): string {
  return text
    .replace(/\b([Ee]m|[Dd]e) (as?|os?|est[ae]s?|aquel[ae]s?|ele?s?|el[ae]s?)(?=[ ,.;:]|$)/g, (_, p: string, w: string) => (p[0] === p[0].toUpperCase() ? JOINED[p.toLowerCase()].toUpperCase() : JOINED[p]) + w)
    .replace(/\bpor (as?|os?)(?= )/g, 'pel$1')
    .replace(/ a (as?)(?= )/g, (_, w: string) => (w === 'a' ? ' à' : ' às'))
    .replace(/ a (os?)(?= )/g, ' a$1')
    .replace(/\bpode ([\p{L}]+)/gu, (all, w: string) => `pode ${VERBS[w] ?? (/[^a]a$/.test(w) && w.length > 3 ? `${w}r` : w)}`);
}

export function describeAbilityScript(script: AbilityScript): { title: string; detail: string } {
  const parts = script.ops.map((op) => describeOp(op, script));
  if (parts.length === 0) return { title: '', detail: '' };
  const detail = parts.map(([, text]) => text[0].toUpperCase() + text.slice(1)).join('. ');
  return { title: parts.slice(0, 2).map(([title], i) => (i === 0 ? title : title.toLowerCase())).join(' e '), detail: polish(`${detail}.`) };
}
