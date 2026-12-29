import { localizeTokenKeywords } from './cardRules';
import { localizeTokenSubtype } from './tokenArt';
import type { AbilityScript, CardFilter, PermFilter, ScriptAmount, ScriptOp, ScriptPlayers, ScriptRef } from './abilityScript';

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

function noun(filter: PermFilter, plural: boolean): { text: string; fem: boolean } {
  const at = plural ? 1 : 0;
  const names = [
    ...(filter.allTypes ? [plural ? 'criaturas artefato' : 'criatura artefato'] : []),
    ...filter.types.map((t) => TYPE_PT[t]?.[at] ?? t),
    ...filter.subtypes.map((s) => localizeTokenSubtype(s)),
  ];
  const fem = filter.allTypes !== undefined || TYPE_PT[filter.types[0]]?.[2] === 'f' || Boolean(filter.token);
  const s = plural ? 's' : '';
  const o = (fem ? 'a' : 'o') + s;
  const text = [
    names.length > 0 ? names.join(' ou ') : filter.token ? `ficha${s}` : `permanente${s}`,
    filter.legendary ? `lendári${o}` : '',
    filter.attacking ? `atacante${s}` : '',
    filter.attacking && filter.blocking ? 'ou' : '',
    filter.blocking ? `bloqueador${fem ? 'a' : plural ? 'e' : ''}${s}` : '',
    filter.tapped === true ? `virad${o}` : filter.tapped === false ? `desvirad${o}` : '',
    filter.nonland ? 'que não seja terreno' : '',
    filter.noncreature ? 'que não seja criatura' : '',
    filter.nontoken ? 'que não seja ficha' : '',
    filter.maxPower !== undefined ? `com poder ${filter.maxPower} ou menos` : '',
    filter.minPower !== undefined ? `com poder ${filter.minPower} ou mais` : '',
    filter.maxMv !== undefined ? `com valor de mana ${filter.maxMv} ou menos` : '',
    filter.withKeyword ? `com ${localizeTokenKeywords([filter.withKeyword]).join('')}` : '',
    filter.withoutKeyword ? `sem ${localizeTokenKeywords([filter.withoutKeyword]).join('')}` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return { text, fem };
}

const owner = (filter: PermFilter) =>
  filter.controller === 'YOU' ? ' que você controla' : filter.controller === 'OPPONENT' ? ' de um oponente' : '';

function amountText(value: ScriptAmount): { n: string; tail: string } {
  if (typeof value === 'number') return { n: String(value), tail: '' };
  const times = Math.abs(value.times) > 1 ? `${Math.abs(value.times)} vezes ` : '';
  const what =
    value.of === 'HAND'
      ? 'o número de cartas na sua mão'
      : value.of === 'GRAVEYARD'
        ? 'o número de cartas no seu cemitério'
        : value.of === 'SOURCE_POWER'
          ? 'o poder desta criatura'
          : 'filter' in value
            ? `o número de ${noun(value.filter, true).text}${owner(value.filter)}`
            : '';
  return { n: 'X', tail: `, em que X é ${times}${what}` };
}

function refText(ref: ScriptRef, script: AbilityScript): string {
  if (ref.ref === 'SELF') return 'esta carta';
  if (ref.ref === 'TARGET') {
    const filter = script.target?.filter;
    if (!filter) return 'o alvo';
    const { text, fem } = noun(filter, false);
    return `${script.target?.optional ? 'até ' : ''}${filter.other ? (fem ? 'outra ' : 'outro ') : fem ? 'a ' : 'o '}${text} alvo${owner(filter)}`;
  }
  const { text, fem } = noun(ref.filter, true);
  return `${ref.filter.other ? (fem ? 'as outras ' : 'os outros ') : fem ? 'as ' : 'os '}${text}${owner(ref.filter)}`;
}

function who(players: ScriptPlayers, script: AbilityScript): string {
  if (players === 'YOU') return 'você';
  if (players === 'EACH_OPPONENT') return 'cada oponente';
  if (players === 'EACH_PLAYER') return 'cada jogador';
  return script.target?.players === 'OPPONENT' ? 'o oponente alvo' : 'o jogador alvo';
}

function cardText(filter: CardFilter): string {
  const names = [
    ...filter.types.map((t) => TYPE_PT[t]?.[0] ?? t),
    ...filter.subtypes.map((s) => localizeTokenSubtype(s)),
  ].join(' ou ');
  const kind = `${names}${filter.basic ? ' básico' : ''}${filter.permanent ? 'permanente' : ''}`;
  return `carta${kind ? ` de ${kind}` : ''}${filter.maxMv !== undefined ? ` com valor de mana ${filter.maxMv} ou menos` : ''}`;
}

const cards = (n: string) => (n === '1' ? '1 carta' : `${n} cartas`);
const signed = (value: ScriptAmount) => {
  const { n } = amountText(value);
  if (typeof value === 'number') return value < 0 ? n : `+${n}`;
  return value.times < 0 ? `-${n}` : `+${n}`;
};

/** [short label for the button, full sentence] */
function describeOp(op: ScriptOp, script: AbilityScript): [string, string] {
  switch (op.op) {
    case 'TOKEN': {
      const { n, tail } = amountText(op.amount);
      const { power, toughness, subtype, keywords } = op.token;
      const kind = localizeTokenSubtype(subtype);
      const kws = keywords.length > 0 ? ` com ${localizeTokenKeywords(keywords).join(' e ')}` : '';
      return [
        `Criar ${n} ${kind} ${power}/${toughness}`,
        `cria ${n} ficha${n === '1' ? '' : 's'} de ${kind} ${power}/${toughness}${kws}${op.tapped ? ' virada(s)' : ''}${tail}`,
      ];
    }
    case 'ARTIFACT_TOKEN': {
      const { n, tail } = amountText(op.amount);
      const kind = localizeTokenSubtype(op.kind[0] + op.kind.slice(1).toLowerCase());
      return [`Criar ${n} ${kind}`, `cria ${n} ficha${n === '1' ? '' : 's'} de ${kind}${tail}`];
    }
    case 'COUNTERS': {
      const { n, tail } = amountText(op.amount);
      const kind = { plusOne: '+1/+1', minusOne: '-1/-1', charge: 'de carga', stun: 'de atordoamento' }[op.counter];
      const label = `${n} marcador${n === '1' ? '' : 'es'} ${kind}`;
      return [label, `coloca ${label} em ${refText(op.on, script)}${tail}`];
    }
    case 'KEYWORD_COUNTER': {
      const kw = localizeTokenKeywords([op.keyword]).join('');
      return [`Marcador de ${kw}`, `coloca um marcador de ${kw} em ${refText(op.on, script)}`];
    }
    case 'PUMP': {
      const kws = localizeTokenKeywords(op.keywords).join(' e ');
      const stats = op.power === 0 && op.toughness === 0 ? '' : `${signed(op.power)}/${signed(op.toughness)}`;
      const gain = [stats, kws].filter(Boolean).join(' e ');
      const plural = op.on.ref === 'EACH' ? 'recebem' : 'recebe';
      return [`${gain} no turno`, `${refText(op.on, script)} ${plural} ${gain} até o fim do turno${amountText(op.power).tail || amountText(op.toughness).tail}`];
    }
    case 'RESTRICT': {
      const what = op.what === "Can't Block" ? 'bloquear' : 'ser bloqueada';
      return [`Não pode ${what}`, `${refText(op.on, script)} não pode ${what} neste turno`];
    }
    case 'DRAW':
    case 'DISCARD':
    case 'MILL': {
      const { n, tail } = amountText(op.amount);
      const verb = { DRAW: ['Comprar', 'compra'], DISCARD: ['Descartar', 'descarta'], MILL: ['Triturar', 'tritura'] }[op.op];
      return [`${verb[0]} ${cards(n)}`, `${who(op.who, script)} ${verb[1]} ${cards(n)}${tail}`];
    }
    case 'GAIN_LIFE':
    case 'LOSE_LIFE': {
      const { n, tail } = amountText(op.amount);
      const gain = op.op === 'GAIN_LIFE';
      return [`${gain ? 'Ganhar' : 'Perder'} ${n} de vida`, `${who(op.who, script)} ${gain ? 'ganha' : 'perde'} ${n} de vida${tail}`];
    }
    case 'DAMAGE': {
      const { n, tail } = amountText(op.amount);
      const any = script.target?.players && script.target.filter;
      const to = typeof op.to === 'string' ? (op.to === 'TARGET' && any ? 'qualquer alvo permitido' : who(op.to, script)) : refText(op.to, script);
      return [`${n} de dano`, `causa ${n} de dano a: ${to}${tail}`];
    }
    case 'DESTROY':
      return ['Destruir', `destrói ${refText(op.on, script)}`];
    case 'EXILE':
      return ['Exilar', `exila ${refText(op.on, script)}`];
    case 'SACRIFICE':
      return ['Sacrificar', `sacrifica ${refText(op.on, script)}`];
    case 'BOUNCE':
      return ['Devolver à mão', `devolve ${refText(op.on, script)} para a mão do dono`];
    case 'TAP':
      return ['Virar', `vira ${refText(op.on, script)}`];
    case 'UNTAP':
      return ['Desvirar', `desvira ${refText(op.on, script)}`];
    case 'FIGHT':
      return ['Lutar', `esta criatura luta com ${refText(op.on, script)}`];
    case 'SCRY':
      return [`Vidência ${op.amount}`, `você faz vidência ${op.amount}`];
    case 'SURVEIL':
      return [`Vigiar ${op.amount}`, `você vigia ${op.amount}`];
    case 'IMPULSE':
      return ['Exilar e jogar', `exila ${cards(String(op.amount))} do topo do seu grimório; você pode jogar neste turno`];
    case 'LOOK':
      return [
        `Olhar ${cards(String(op.amount))}`,
        `olha ${cards(String(op.amount))} do topo do grimório, põe 1 na mão e o resto ${op.rest === 'GRAVEYARD' ? 'no cemitério' : 'no fundo'}`,
      ];
    case 'MOVE_CARD': {
      const to = {
        HAND: 'para a sua mão',
        BATTLEFIELD: 'para o campo',
        BATTLEFIELD_TAPPED: 'virada para o campo',
        EXILE: 'para o exílio',
        LIBRARY_BOTTOM: 'para o fundo do grimório',
      }[op.to];
      const from = {
        LIBRARY: 'procura no grimório',
        GRAVEYARD: 'escolhe no seu cemitério',
        HAND: 'escolhe na sua mão',
        ANY_GRAVEYARD: 'escolhe em um cemitério',
      }[op.from];
      const title = { LIBRARY: 'Buscar carta', GRAVEYARD: 'Recuperar carta', HAND: 'Baixar da mão', ANY_GRAVEYARD: 'Exilar do cemitério' }[op.from];
      return [title, `${from} ${op.amount > 1 ? `até ${op.amount}×` : 'uma'} ${cardText(op.filter)}, que vai ${to}`];
    }
    case 'EXILE_GRAVEYARD':
      return ['Exilar cemitério', `exila o cemitério: ${who(op.who, script)}`];
    case 'ANIMATE': {
      const kws = op.keywords.length > 0 ? ` com ${localizeTokenKeywords(op.keywords).join(' e ')}` : '';
      const stats = op.power === undefined ? '' : ` ${op.power}/${op.toughness}`;
      return [`Virar criatura${stats}`, `esta carta é uma criatura${stats}${kws} até o fim do turno`];
    }
    case 'ADAPT':
      return [`Adaptar ${op.amount}`, `se não tiver marcadores +1/+1, recebe ${op.amount}`];
    case 'PROLIFERATE':
      return ['Proliferar', 'mais um marcador de cada tipo em quem já tem'];
  }
}

export function describeAbilityScript(script: AbilityScript): { title: string; detail: string } {
  const parts = script.ops.map((op) => describeOp(op, script));
  const detail = parts.map(([, text]) => text[0].toUpperCase() + text.slice(1)).join('. ');
  return { title: parts.slice(0, 2).map(([title], i) => (i === 0 ? title : title.toLowerCase())).join(' e '), detail: `${detail}.` };
}
