import { getRulesLinesPt, translateKeywordLine } from './rulesTextPt';
import {
  parseCardActivatedAbilities,
  type ParsedActivatedAbility,
} from './activatedAbilities';
import { getCardRulesText, localizeRulesTextForDisplay } from './cardRules';
import { describeFilter, getManaFilter } from './arenaDuel';
import { describeAbilityScript } from './abilityScriptText';
import type { CardDef, ManaColor } from './types';

/**
 * DISPLAY-ONLY wording for abilities. Symbols stay as `{G}` / `{T}` tokens so the
 * UI (`ManaText`) can draw them as real mana icons.
 */
export interface AbilityDisplay {
  /** Everything before the colon, e.g. "{1}{G}, {T}, sacrificar". */
  cost: string;
  /** A few words, for the pill under the card. */
  title: string;
  /** Full sentence, for the ability menu and the inspector. */
  detail: string;
}

const KEYWORD_PT: Record<string, string> = {
  Indestructible: 'indestrutível',
  Flying: 'voar',
  Trample: 'atropelar',
  Lifelink: 'vínculo com a vida',
  'First Strike': 'iniciativa',
  'Double Strike': 'golpe duplo',
  Hexproof: 'resistência a magia',
  Haste: 'ímpeto',
  Vigilance: 'vigilância',
  Deathtouch: 'toque mortífero',
  Menace: 'ameaça',
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function describeEffect(ab: ParsedActivatedAbility): { title: string; detail: string } {
  const n = ab.amount;
  const target = ab.targetMode === 'ANY_TARGET' ? 'qualquer alvo' : 'criatura alvo';
  const stats = `+${ab.powerMod ?? 0}/+${ab.toughnessMod ?? 0}`;
  switch (ab.effectKind) {
    case 'SCRIPT':
      return ab.script ? describeAbilityScript(ab.script) : { title: 'Habilidade', detail: ab.effectText };
    case 'DAMAGE_CREATURES_COUNT':
      return {
        title: 'Dano por criatura',
        detail: `Causa dano a ${target} igual ao número de criaturas que você controla.`,
      };
    case 'DAMAGE_FIXED':
      return ab.targetMode === 'NONE'
        ? { title: `${n} de dano a cada rival`, detail: `Causa ${n} de dano a cada oponente.` }
        : { title: `${n} de dano`, detail: `Causa ${n} de dano a ${target}.` };
    case 'PUMP_SELF':
      return { title: `${stats} no turno`, detail: `Recebe ${stats} até o fim do turno.` };
    case 'ADD_PLUS_ONE_ALL_ARTIFACTS':
      return {
        title: '+1/+1 nos artefatos',
        detail: 'Coloca um marcador +1/+1 em cada criatura artefato que você controla.',
      };
    case 'ADD_PLUS_ONE_SELF':
      return {
        title: `${plural(n, 'marcador', 'marcadores')} +1/+1`,
        detail: `Coloca ${plural(n, 'marcador', 'marcadores')} +1/+1 nesta criatura.`,
      };
    case 'DRAW_CARD':
      return {
        title: `Comprar ${plural(n, 'carta', 'cartas')}`,
        detail: `Compra ${plural(n, 'carta', 'cartas')}.`,
      };
    case 'EXILE_GRAVEYARD_PUMP':
      return {
        title: 'Exilar do cemitério',
        detail:
          'Exila a carta do topo de um cemitério. Se for criatura, ganha um marcador +1/+1 e você ganha 1 ponto de vida.',
      };
    case 'DESTROY_TARGET_CREATURE':
      return { title: 'Destruir criatura', detail: 'Destrói a criatura alvo.' };
    case 'CREATE_TOKEN':
      return { title: 'Criar ficha', detail: 'Cria uma ficha de criatura.' };
    case 'GAIN_LIFE':
      return { title: `Ganhar ${n} de vida`, detail: `Você ganha ${n} de vida.` };
    case 'ANIMATE_SELF':
      return {
        title: `Virar criatura ${ab.powerMod}/${ab.toughnessMod}`,
        detail: `Torna-se uma criatura ${ab.powerMod}/${ab.toughnessMod}.`,
      };
    case 'CONNIVE':
      return {
        title: 'Conluiar',
        detail:
          'Compra uma carta e descarta uma carta. Se descartar uma carta que não seja terreno, recebe um marcador +1/+1.',
      };
    case 'GAIN_KEYWORD_SELF': {
      const kw = KEYWORD_PT[ab.keyword ?? ''] ?? ab.keyword ?? '';
      return { title: `Ganhar ${kw}`, detail: `Ganha ${kw} até o fim do turno.` };
    }
    case 'PUT_CREATURE_FROM_HAND':
      return {
        title: 'Colocar criatura',
        detail:
          'Coloca no campo uma criatura da sua mão com valor de mana igual ao número de marcadores de carga.',
      };
    case 'REVEAL_UNTIL':
      return {
        title: 'Trocar pela próxima criatura',
        detail:
          (ab.targetMode === 'NONE' ? '' : 'A criatura alvo sai do campo. ') +
          'O controlador revela cartas do topo do grimório até achar uma criatura e a coloca no campo.',
      };
  }
}

export function getAbilityDisplay(ab: ParsedActivatedAbility): AbilityDisplay {
  const cost = [
    ab.manaCost,
    ab.requiresTap ? '{T}' : '',
    ab.cost?.exileSelf ? 'exilar esta carta' : ab.requiresSacrificeSelf ? 'sacrificar' : '',
    ab.cost?.sacrifice ? `sacrificar ${describeFilter(ab.cost.sacrifice.filter, ab.cost.sacrifice.count)}` : '',
    ab.cost?.tapOthers ? `virar ${describeFilter(ab.cost.tapOthers.filter, ab.cost.tapOthers.count)}` : '',
    ab.cost?.discard ? `descartar ${plural(ab.cost.discard, 'carta', 'cartas')}` : '',
    ab.cost?.removeCounters ? `tirar ${plural(ab.cost.removeCounters.count, 'marcador', 'marcadores')}` : '',
    ab.cost?.lifePerColor ? 'pagar 1 de vida por cor na identidade do seu comandante' : '',
    ab.lifeCost > 0 ? `${ab.lifeCost} de vida` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const effect = describeEffect(ab);
  // The card's own words already bring its limits ("only once each turn").
  if (ab.textPt) return { cost: cost || 'Grátis', title: effect.title, detail: ab.textPt };
  return {
    cost: cost || 'Grátis',
    title: effect.title,
    detail: [
      effect.detail,
      ab.ownTurnOnly || ab.sorceryOnly ? 'Só no seu turno.' : '',
      ab.once ? 'Só uma vez.' : ab.oncePerTurn ? 'Uma vez por turno.' : '',
    ]
      .filter(Boolean)
      .join(' '),
  };
}

/** Pill for permanents that tap for mana: "{T}: {G}". `{ANY}` is the five-colour symbol. */
export function getManaAbilityLabel(
  card: CardDef,
  producible: ReadonlyArray<ManaColor>
): string {
  if (card.rulesId === 'TAP_ADD_CC') return `{T}: ${getCardRulesText(card).match(/\{T\}: (?:Add |adicione )((?:\{C\}){2,})/i)?.[1] ?? '{C}{C}'}`;
  if (card.rulesId === 'SACRIFICE_ADD_THREE_ANY_COLOR') return '{T}: {ANY}{ANY}{ANY}';
  const filter = getManaFilter(card);
  if (filter?.outputs.length === 1) return `{1}, {T}: ${filter.outputs[0].map((c) => `{${c}}`).join('')}`;
  if (producible.length === 0) return '{T}: {C}';
  if (producible.length >= 5) return '{T}: {ANY}';
  return `{T}: ${producible.map((c) => `{${c}}`).join('/')}`;
}

export interface RulesLine {
  /** Cost side of an activated ability, when the line has one. */
  cost?: string;
  text: string;
}

const COST_START = /^(?:\{[^}]+\}|[+−–-]?\d+\s*:|sacrifice\b|pay\b|discard\b|tap\b|equip\b)/i;

const COST_START_PT = /^(?:\{[^}]+\}|[+−]\d+:|sacrifique\b|pague\b)/i;

function splitCostPt(line: string): RulesLine {
  const colon = line.indexOf(':');
  return colon > 0 && COST_START_PT.test(line)
    ? { cost: line.slice(0, colon).trim(), text: line.slice(colon + 1).trim() }
    : { text: line };
}

/**
 * Splits a card's text into one entry per ability. Abilities the engine parses
 * get the clear Portuguese wording; the rest keep the printed text.
 */
export function getRulesLines(card: CardDef): RulesLine[] {
  const translated = getRulesLinesPt(card.id);
  if (translated) return translated.map(splitCostPt);
  const abilities = parseCardActivatedAbilities(card);
  const lines = localizeRulesTextForDisplay(getCardRulesText(card))
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && line !== '//');

  return lines.map((line) => {
    const keywords = translateKeywordLine(line);
    if (keywords) return { text: keywords };
    const colon = line.indexOf(':');
    if (colon <= 0 || colon > 160 || !COST_START.test(line)) return { text: line };
    const cost = line.slice(0, colon).trim();
    const text = line.slice(colon + 1).trim();
    const parsed = abilities.find((ab) => ab.costText === cost);
    if (!parsed) return { cost, text };
    const display = getAbilityDisplay(parsed);
    return { cost: display.cost, text: display.detail };
  });
}
