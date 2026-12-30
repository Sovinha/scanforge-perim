/**
 * Last touch on the texts the translator wrote by itself: token sentences that kept the English order
 * ("Verde 1/1 Splinter ficha de criatura") and creature types left in English ("Aliado", not "Ally").
 */
import types from '../src/data/creatureTypesPt.json';

const TYPES = types as Record<string, string>;
const COLOR = '(?:brancas?|azul|azuis|pretas?|vermelhas?|verdes?|incolor(?:es)?)';
const COLORS = `${COLOR}(?: e ${COLOR})*`;
const NAME = '[A-Z][\\w\'’-]+(?: [A-Z][\\w\'’-]+)*';
/** Counters "on it" the translator dropped, by the English name of the card. */
const ON_IT: Record<string, string> = { Ferocity: 'nela', 'Mighty Emergence': 'nela', 'Veteran of the Depths': 'nele' };

const typeNames = (words: string) => words.split(' ').map((w) => TYPES[w.toLowerCase()] ?? w).join(' ');
const lower = (s: string) => s[0].toLowerCase() + s.slice(1);

export function polishPortuguese(name: string, text: string): string {
  let out = text
    // "crie uma ficha de criatura branca 1/1 Glimmer ficha de criatura encantamento"
    .replace(new RegExp(`ficha de criatura (${COLORS}) (\\d+/\\d+) (${NAME}) ficha de criatura( artefato| encantamento)?`, 'g'), (_, c, pt, n, kind = '') => `ficha de criatura${kind} ${n} ${c} ${pt}`)
    // "Verde 1/1 Splinter ficha de criatura", a sentence that lost its verb.
    .replace(new RegExp(`(^|\\. )(Branca|Azul|Preta|Vermelha|Verde|Incolor) (\\d+/\\d+) (${NAME}) ficha de criatura( artefato| encantamento)?`, 'gm'), (_, start, c, pt, n, kind = '') => `${start}Crie uma ficha de criatura${kind} ${n} ${lower(c)} ${pt}`)
    // "crie uma preta e vermelha 3/1 Graveborn ficha de criatura", "crie duas branca 1/1 Tribble fichas de criatura"
    .replace(new RegExp(`\\b([Cc]rie|cria) (?:(uma|duas|três|X) )?(?:(${COLORS}) )?(\\d+/\\d+) (${NAME}) (fichas?) de criatura( artefato| encantamento)?`, 'g'), (_, verb, n, c, pt, kind, word, extra = '') => `${verb} ${n ?? (word === 'ficha' ? 'uma' : name === 'Sengir Autocrat' ? 'três' : 'as')} ${word} de criatura${extra} ${kind}${c ? ` ${c}` : ''} ${pt}`)
    .replace(new RegExp(`(fichas? de criatura(?: artefato| encantamento)?) (${NAME})(?= (?:${COLOR}|\\d+/\\d+))`, 'g'), (_, head, words) => `${head} ${typeNames(words)}`);
  if (ON_IT[name]) out = out.replace(/(pode colocar (?:um|dois) marcador(?:es)? \+1\/\+1)\.?$/m, `$1 ${ON_IT[name]}.`);
  return out;
}
