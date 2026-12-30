// Cards the table doesn't play whole yet, for the page "Pendentes". The list itself is made by
// scripts/sync-pending.ts and read only on the server (see pendingStore.ts).

/** What kind of text is missing; a mechanic of the game goes by its printed name instead. */
export const MISSING_KINDS = {
  TRIGGER: 'Efeito que dispara',
  ACTIVATED: 'Habilidade com custo',
  LOYALTY: 'Habilidade de lealdade',
  SPELL: 'Efeito da mágica',
  STATIC: 'Regra enquanto está em campo',
} as const;
export type MissingKind = keyof typeof MISSING_KINDS;

export interface PendingCard {
  name: string;
  /** Portuguese name, when it has one of its own. */
  pt?: string;
  type: string;
  rarity: string;
  image?: string;
  /** How many of the tournament and Commander decks of the project play it. */
  decks?: number;
  /** Printed lines that don't work, as shown to the player. */
  missing: string[];
  /** A `MissingKind` or the name of a mechanic, for each different cause. */
  why: string[];
}

export interface PendingFile {
  date: string;
  /** Every official card that was read. */
  total: number;
  cards: PendingCard[];
}

export interface PendingLine {
  text: string;
  missing: boolean;
}

export interface PendingResult extends Omit<PendingCard, 'missing'> {
  lines: PendingLine[];
}

export interface PendingAnswer {
  date: string;
  total: number;
  pending: number;
  inDecks: number;
  /** Causes and how many cards each one holds back, the largest first. */
  causes: Array<{ id: string; cards: number }>;
  found: number;
  cards: PendingResult[];
}

export const PENDING_PAGE = 24;

/** Mechanics whose printed line begins with their own name. */
const MECHANIC =
  /^(?:(Adapt|Affinity|Amplify|Assist|Assemble|Augment|Backup|Banding|Bargain|Blitz|Bloodthirst|Champion|Cipher|Cleave|Companion|Conspire|Craft|Cumulative upkeep|Cycling|Dethrone|Double team|Echo|Emerge|Epic|Escalate|Exhaust|Fabricate|Forecast|Fortify|Freerunning|Frenzy|Gravestorm|Haunt|Hidden agenda|Hideaway|Intensity|Job select|Kicker|Level up|Living metal|Max speed|Miracle|More Than Meets the Eye|Multikicker|Mutate|Myriad|Ninjutsu|Commander ninjutsu|Offering|Outlast|Phasing|Prototype|Provoke|Prowl|Ravenous|Read ahead|Reconfigure|Recover|Ripple|Saddle|Sneak|Soulbond|Specialize|Spectacle|Splice|Spree|Start your engines|Strive|Surge|Suspend|Totem armor|Transfigure|Transmute|Tribute|Umbra armor|Web-slinging)\b)/i;

/** Groups a missing line, from its English wording. */
export function classifyMissing(line: string, typeLine: string): string {
  const text = line.trim();
  const mechanic = text.match(MECHANIC)?.[1];
  if (mechanic) return mechanic[0].toUpperCase() + mechanic.slice(1).toLowerCase();
  const plain = text.replace(/^[A-Z][\w' ]{2,40} — (?=[A-Z{])/, '');
  if (/^[+−–-]?(?:\d+|X): /.test(plain)) return 'LOYALTY';
  if (/^(?:when|whenever|at) |^(?:quando|toda vez|sempre que|no início|no começo|no final) /i.test(plain)) return 'TRIGGER';
  if (/^[^."“]+: /.test(plain)) return 'ACTIVATED';
  return /\b(?:Instant|Sorcery)\b/.test(typeLine.split(' // ')[0]) ? 'SPELL' : 'STATIC';
}

export const causeLabel = (id: string): string => MISSING_KINDS[id as MissingKind] ?? id;

const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").toLowerCase().trim();
const bare = (line: string): string => line.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

/** The whole text of a card with what is missing marked; only the missing lines when the text isn't known. */
export function markLines(whole: string | undefined, missing: ReadonlyArray<string>): PendingLine[] {
  const lost = new Set(missing.flatMap((l) => l.split('\n')).map(bare).filter((l) => l && l !== '//'));
  const out: PendingLine[] = [];
  let inside = false;
  for (const raw of (whole ?? '').split('\n')) {
    const text = bare(raw);
    if (!text || text === '//') continue;
    // Bullets belong to the line that introduces them.
    inside = lost.has(text) || (inside && text.startsWith('•'));
    out.push({ text, missing: inside });
    lost.delete(text);
  }
  return [...out, ...[...lost].map((text) => ({ text, missing: true }))];
}

export interface PendingQuery {
  q?: string;
  cause?: string;
  onlyDecks?: boolean;
  page?: number;
}

/** One page of the list: name in either language, one cause, only cards of decks. */
export function searchPending(file: PendingFile, query: PendingQuery, textOf: (name: string) => string | undefined): PendingAnswer {
  const q = fold(query.q ?? '');
  const causes = new Map<string, number>();
  let inDecks = 0;
  const found: PendingCard[] = [];
  for (const card of file.cards) {
    if (card.decks) inDecks += 1;
    if (query.onlyDecks && !card.decks) continue;
    if (q && !fold(card.name).includes(q) && !fold(card.pt ?? '').includes(q)) continue;
    for (const why of card.why) causes.set(why, (causes.get(why) ?? 0) + 1);
    if (!query.cause || card.why.includes(query.cause)) found.push(card);
  }
  // Whoever types a whole name wants that card first.
  if (q) found.sort((a, b) => rank(b, q) - rank(a, q));
  const from = Math.max(0, query.page ?? 0) * PENDING_PAGE;
  return {
    date: file.date,
    total: file.total,
    pending: file.cards.length,
    inDecks,
    causes: [...causes].map(([id, cards]) => ({ id, cards })).sort((a, b) => b.cards - a.cards || a.id.localeCompare(b.id)),
    found: found.length,
    cards: found.slice(from, from + PENDING_PAGE).map(({ missing, ...card }) => ({ ...card, lines: markLines(textOf(card.name), missing) })),
  };
}

const rank = (card: PendingCard, q: string): number => {
  const names = [fold(card.name), fold(card.pt ?? '')];
  return names.includes(q) ? 2 : names.some((n) => n.startsWith(q)) ? 1 : 0;
};
