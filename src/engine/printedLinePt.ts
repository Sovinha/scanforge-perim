import { getCardRulesText } from './cardRules';
import { getRulesLinesPt } from './rulesTextPt';
import type { CardDef } from './types';

const bare = (line: string) => line.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

/** The printed lines that say something (reminder text is not one), each with its Portuguese wording. */
export function printedLines(card: CardDef): Array<{ en: string; pt: string }> {
  const [front, half] = (getCardRulesText(card) ?? '').split('\n//\n');
  const en = front.split('\n').map(bare).filter(Boolean);
  const all = getRulesLinesPt(card.id)?.filter((l) => !l.startsWith('Aventura: ')).map(bare).filter(Boolean);
  // A split card brings the lines of both halves.
  const pt = half && all && all.length > en.length ? all.slice(0, en.length) : all;
  return pt?.length === en.length ? en.map((line, i) => ({ en: line, pt: pt[i] })) : [];
}

/** Portuguese wording of one printed line, unless its modes come in the lines below it. */
export function printedLinePt(card: CardDef, fits: (en: string) => boolean): string | undefined {
  const lines = printedLines(card);
  const at = lines.findIndex((l) => fits(l.en));
  return at >= 0 && !lines[at + 1]?.en.startsWith('•') ? lines[at].pt : undefined;
}
