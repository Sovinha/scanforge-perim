'use client';

import { useCallback, useDeferredValue, useMemo, useRef, useState, type ReactNode } from 'react';
import { Info, LayoutGrid, List, Minus, Plus, Search, Wand2, X } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { isBasicLandId } from '@/engine/collection';
import { getCardPower, rateDeck, type ColorKey } from '@/engine/deckRating';
import { playSfx } from '@/engine/sfx';
import type { CardDef, DeckEntry, ManaColor } from '@/engine/types';
import { isPlaneswalkerCard } from '@/engine/officialMtgRules';
import { getRulesLines } from '@/engine/abilityText';
import { getCardRulesText } from '@/engine/cardRules';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { RARITY_COLOR, RARITY_LABEL } from '@/components/career/careerUi';
import type { TokenChoices } from '@/engine/tokenCatalog';
import { DeckTokens } from './DeckTokens';
import {
  BASIC_LANDS,
  CARD_TYPE_PT,
  CardArt,
  CardInspector,
  CardPeek,
  cardTypeLine,
  CopyGems,
  DeckRow,
  ManaCost,
  ManaCurve,
  PowerBadge,
  RatingBars,
  RulesText,
  StepButton,
} from './deckUi';

const COLORS: ReadonlyArray<{ id: ManaColor; label: string }> = [
  { id: 'W', label: 'Branco' },
  { id: 'U', label: 'Azul' },
  { id: 'B', label: 'Preto' },
  { id: 'R', label: 'Vermelho' },
  { id: 'G', label: 'Verde' },
  { id: 'C', label: 'Incolor' },
];

const SORTS = {
  COST: 'Custo',
  POWER: 'Mais fortes',
  RARITY: 'Raridade',
  NAME: 'Nome',
} as const;
type SortId = keyof typeof SORTS;

const RARITY_ORDER = ['RELIC', 'MYTHIC', 'RARE', 'UNCOMMON', 'COMMON'];
const COLOR_ORDER = 'WUBRG';
const PAGE = 60;

const colorRank = (card: CardDef) => {
  const own = card.colors.filter((c) => c !== 'C');
  return own.length === 0 ? 6 : own.length > 1 ? 5 : COLOR_ORDER.indexOf(own[0]);
};

const COMPARE: Record<SortId, (a: CardDef, b: CardDef) => number> = {
  COST: (a, b) => a.cmc - b.cmc || colorRank(a) - colorRank(b),
  POWER: (a, b) => getCardPower(b) - getCardPower(a),
  RARITY: (a, b) => RARITY_ORDER.indexOf(a.tierCap) - RARITY_ORDER.indexOf(b.tierCap),
  NAME: () => 0,
};

const searchText = new Map<string, string>();
/** Printed text plus the Portuguese one, so "voar" and "flying" both find the card. */
function getSearchText(card: CardDef): string {
  let text = searchText.get(card.id);
  if (text === undefined) {
    text = `${getCardRulesText(card)} ${getRulesLines(card).map((l) => `${l.cost ?? ''} ${l.text}`).join(' ')}`.toLowerCase();
    searchText.set(card.id, text);
  }
  return text;
}

const toggle = <T,>(list: T[], item: T): T[] =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

const SELECT =
  'h-10 min-w-0 flex-1 basis-[104px] sm:flex-none sm:w-[138px] rounded-lg bg-panel-2 px-2.5 text-sm text-slate-100 ring-1 ring-white/10 outline-none focus:ring-[#f2cf84]';

export interface DeckEditorProps {
  /** Cards that can be picked. Basic lands have their own row and are ignored here. */
  pool: ReadonlyArray<CardDef>;
  entries: ReadonlyArray<DeckEntry>;
  targetSize: number;
  /** Most copies of this card the deck may hold. */
  limitOf: (cardId: string) => number;
  /** Copies owned, when the collection matters. */
  ownedOf?: (cardId: string) => number;
  onAdd: (cardId: string) => void;
  onRemove: (cardId: string) => void;
  /** Fills in the basic lands the deck needs. */
  onAutoLands?: () => void;
  /** Commander decks: shown apart from the 99. */
  commander?: CardDef;
  onRemoveCommander?: () => void;
  /** Above the card list. */
  poolNotice?: ReactNode;
  poolExtras?: ReactNode;
  /** Extra controls at the end of the filter bar. */
  toolbar?: ReactNode;
  onSearchEnter?: (query: string) => void;
  onSearchChange?: (query: string) => void;
  emptyText?: ReactNode;
  deckTitle: ReactNode;
  /** Under the strength panel. */
  deckTools?: ReactNode;
  deckExtras?: ReactNode;
  warningOf?: (cardId: string) => string | undefined;
  rowActions?: (card: CardDef) => ReactNode;
  inspectorExtra?: (card: CardDef) => ReactNode;
  showPower?: boolean;
  /** Cards outside the main deck that may also make tokens. */
  extraIds?: string[];
  tokenArts?: TokenChoices;
  /** Absent where the deck does not outlive the run (draft): the drawings stay the default. */
  onTokenArts?: (arts: TokenChoices | undefined) => void;
}

/** Deck table shared by every mode: cards on the left, the deck on the right. */
export function DeckEditor(props: DeckEditorProps) {
  const { pool, entries, targetSize, limitOf, ownedOf, onAdd, onRemove, showPower = true, commander } = props;
  const root = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [colors, setColors] = useState<ManaColor[]>([]);
  const [costs, setCosts] = useState<number[]>([]);
  const [type, setType] = useState<CardDef['type'] | 'ALL'>('ALL');
  const [rarity, setRarity] = useState('ALL');
  const [sort, setSort] = useState<SortId>('COST');
  const [view, setView] = useState<'CARDS' | 'LIST'>('CARDS');
  const [cardWidth, setCardWidth] = useState(190);
  const [shown, setShown] = useState(PAGE);
  const [pane, setPane] = useState<'POOL' | 'DECK'>('POOL');
  const [inspected, setInspected] = useState<CardDef | null>(null);
  const [dropping, setDropping] = useState(false);
  const search = useDeferredValue(query.trim().toLowerCase());

  const inDeck = useMemo(() => new Map(entries.map((e) => [e.cardId, e.qty])), [entries]);
  const rating = useMemo(() => rateDeck(entries, targetSize), [entries, targetSize]);
  const { shape } = rating;
  const tokenSources = useMemo(
    () => [...entries.map((e) => e.cardId), ...(commander ? [commander.id] : []), ...(props.extraIds ?? [])],
    [entries, commander, props.extraIds]
  );

  const cards = useMemo(
    () =>
      pool
        .filter((card) => {
          if (isBasicLandId(card.id)) return false;
          if (type !== 'ALL' && card.type !== type) return false;
          if (rarity !== 'ALL' && card.tierCap !== rarity) return false;
          if (costs.length > 0 && (card.type === 'LAND' || !costs.includes(Math.min(6, card.cmc)))) return false;
          if (colors.length > 0) {
            const own = card.colors.filter((c) => c !== 'C');
            // A gold card only fits when every one of its colours is selected.
            const fits = own.length === 0 ? colors.includes('C') : own.every((c) => colors.includes(c));
            if (!fits) return false;
          }
          return !search || card.name.toLowerCase().includes(search) || getSearchText(card).includes(search);
        })
        .sort((a, b) => Number(a.type === 'LAND') - Number(b.type === 'LAND') || COMPARE[sort](a, b) || a.name.localeCompare(b.name)),
    [pool, type, rarity, costs, colors, search, sort]
  );

  const groups = useMemo(() => {
    const rows = entries
      .map((e) => ({ card: CARDS_BY_ID.get(e.cardId), qty: e.qty }))
      .filter((r): r is { card: CardDef; qty: number } => Boolean(r.card) && r.qty > 0 && !isBasicLandId(r.card!.id))
      .sort((a, b) => a.card.cmc - b.card.cmc || a.card.name.localeCompare(b.card.name));
    const count = (list: typeof rows) => list.reduce((n, r) => n + r.qty, 0);
    return [
      { label: 'Criaturas', rows: rows.filter((r) => r.card.type === 'CREATURE' && !isPlaneswalkerCard(r.card)) },
      { label: 'Planeswalkers', rows: rows.filter((r) => isPlaneswalkerCard(r.card)) },
      { label: 'Mágicas', rows: rows.filter((r) => r.card.type !== 'CREATURE' && r.card.type !== 'LAND' && !isPlaneswalkerCard(r.card)) },
      { label: 'Terrenos especiais', rows: rows.filter((r) => r.card.type === 'LAND') },
    ]
      .filter((g) => g.rows.length > 0)
      .map((g) => ({ ...g, count: count(g.rows) }));
  }, [entries]);

  const add = (id: string) => {
    if ((inDeck.get(id) ?? 0) < limitOf(id)) playSfx('CLICK');
    onAdd(id);
  };
  const remove = (id: string) => {
    playSfx('CLICK');
    onRemove(id);
  };
  const closeInspector = useCallback(() => setInspected(null), []);

  const filtering = Boolean(query) || colors.length > 0 || costs.length > 0 || type !== 'ALL' || rarity !== 'ALL';
  const clear = () => {
    setQuery('');
    props.onSearchChange?.('');
    setColors([]);
    setCosts([]);
    setType('ALL');
    setRarity('ALL');
  };
  const extra = commander ? 1 : 0;
  const complete = shape.total === targetSize;
  const goal = props.onRemoveCommander && targetSize === 99 ? 100 : targetSize;

  return (
    <div ref={root} data-card-peek="true" className="space-y-3">
      <div role="tablist" aria-label="Partes do editor" className="grid grid-cols-2 gap-1 rounded-xl bg-panel p-1 lg:hidden">
        {(['POOL', 'DECK'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={pane === id}
            onClick={() => setPane(id)}
            className={`h-11 rounded-lg font-display text-[15px] font-bold ${pane === id ? 'bg-[#f2cf84] text-[#140e04]' : 'text-slate-300'}`}
          >
            {id === 'POOL' ? 'Cartas' : `Deck ${shape.total + extra}/${goal}`}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <section aria-label="Cartas disponíveis" className={`min-w-0 ${pane === 'POOL' ? '' : 'hidden lg:block'}`}>
          <div className="z-20 -mx-1 space-y-2.5 bg-well/95 px-1 pb-3 pt-1 lg:sticky lg:top-14">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="relative min-w-[210px] flex-1">
                <span className="sr-only">Buscar por nome ou texto</span>
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShown(PAGE);
                    props.onSearchChange?.(e.target.value);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && props.onSearchEnter?.(query.trim())}
                  placeholder="Nome ou texto da carta"
                  className="h-10 w-full rounded-lg bg-panel-2 pl-9 pr-3 text-[15px] text-white ring-1 ring-white/10 outline-none placeholder:text-slate-500 focus:ring-[#f2cf84]"
                />
              </label>
              <div role="group" aria-label="Cores" className="flex items-center gap-1">
                {COLORS.map(({ id, label }) => {
                  const on = colors.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={on}
                      aria-label={label}
                      title={label}
                      onClick={() => setColors(toggle(colors, id))}
                      className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                        on ? 'bg-[#f2cf84]/25 ring-2 ring-[#f2cf84]' : colors.length > 0 ? 'opacity-45 hover:opacity-100' : 'hover:bg-white/10'
                      }`}
                    >
                      <MtgManaIcon color={id} size="lg" />
                    </button>
                  );
                })}
              </div>
              {props.toolbar}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select aria-label="Tipo" value={type} onChange={(e) => setType(e.target.value as typeof type)} className={SELECT}>
                <option value="ALL">Todos os tipos</option>
                {Object.entries(CARD_TYPE_PT).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
              <select aria-label="Raridade" value={rarity} onChange={(e) => setRarity(e.target.value)} className={SELECT}>
                <option value="ALL">Toda raridade</option>
                {RARITY_ORDER.slice(1).reverse().map((id) => (
                  <option key={id} value={id}>{RARITY_LABEL[id]}</option>
                ))}
              </select>
              <select aria-label="Ordenar por" value={sort} onChange={(e) => setSort(e.target.value as SortId)} className={SELECT}>
                {Object.entries(SORTS).map(([id, label]) => (
                  <option key={id} value={id}>Ordem: {label.toLowerCase()}</option>
                ))}
              </select>
              <div role="group" aria-label="Custo de mana" className="flex">
                {[0, 1, 2, 3, 4, 5, 6].map((cost) => (
                  <button
                    key={cost}
                    type="button"
                    aria-pressed={costs.includes(cost)}
                    aria-label={`Custo ${cost === 6 ? '6 ou mais' : cost}`}
                    onClick={() => setCosts(toggle(costs, cost))}
                    className={`h-10 w-8 rounded-md font-display text-sm font-bold ${costs.includes(cost) ? 'bg-[#f2cf84] text-[#140e04]' : 'text-slate-300 hover:bg-white/10'}`}
                  >
                    {cost === 6 ? '6+' : cost}
                  </button>
                ))}
              </div>
              {filtering && (
                <button type="button" onClick={clear} className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-[#f2cf84] hover:bg-white/10">
                  <X className="h-4 w-4" /> Limpar
                </button>
              )}
              <div className="ml-auto flex items-center gap-3">
                <span className="text-sm tabular-nums text-slate-400">{cards.length} cartas</span>
                {view === 'CARDS' && (
                  <input
                    type="range"
                    min={140}
                    max={290}
                    step={10}
                    value={cardWidth}
                    onChange={(e) => setCardWidth(Number(e.target.value))}
                    aria-label="Tamanho das cartas"
                    title="Tamanho das cartas"
                    className="hidden w-24 accent-[#f2cf84] md:block"
                  />
                )}
                <div role="group" aria-label="Modo de exibição" className="flex rounded-lg bg-panel-2 p-0.5 ring-1 ring-white/10">
                  {([['CARDS', LayoutGrid, 'Ver cartas'], ['LIST', List, 'Ver em lista, com texto']] as const).map(([id, Icon, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={view === id}
                      aria-label={label}
                      title={label}
                      onClick={() => setView(id)}
                      className={`flex h-9 w-10 items-center justify-center rounded-md ${view === id ? 'bg-[#f2cf84] text-[#140e04]' : 'text-slate-300 hover:text-white'}`}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {props.poolNotice}
          {props.poolExtras}

          {cards.length === 0 ? (
            <div className="mtg-frame px-6 py-12 text-center text-base text-slate-200">
              <div aria-hidden="true" className="card-back-fan">
                <span />
                <span />
                <span />
              </div>
              {filtering ? 'Nenhuma carta com esses filtros.' : props.emptyText ?? 'Nenhuma carta por aqui ainda.'}
            </div>
          ) : view === 'CARDS' ? (
            <ul className="grid gap-x-3.5 gap-y-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${cardWidth}px, 44%), 1fr))` }}>
              {cards.slice(0, shown).map((card) => (
                <PoolCard key={card.id} card={card} inDeck={inDeck.get(card.id) ?? 0} limit={limitOf(card.id)} owned={ownedOf?.(card.id)} onAdd={() => add(card.id)} onInspect={() => setInspected(card)} />
              ))}
            </ul>
          ) : (
            <ul className="grid gap-2 2xl:grid-cols-2">
              {cards.slice(0, shown).map((card) => (
                <PoolRow key={card.id} card={card} inDeck={inDeck.get(card.id) ?? 0} limit={limitOf(card.id)} owned={ownedOf?.(card.id)} onAdd={() => add(card.id)} onRemove={() => remove(card.id)} onInspect={() => setInspected(card)} />
              ))}
            </ul>
          )}
          {cards.length > shown && (
            <button type="button" onClick={() => setShown(shown + PAGE)} className="mt-5 h-12 w-full rounded-xl bg-panel font-display text-[15px] font-bold text-[#f2cf84] ring-1 ring-white/10 hover:bg-panel-2">
              Mostrar mais {Math.min(PAGE, cards.length - shown)}
            </button>
          )}
        </section>

        <aside
          aria-label="Seu deck"
          onDragOver={(e) => {
            e.preventDefault();
            setDropping(true);
          }}
          onDragLeave={() => setDropping(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDropping(false);
            const id = e.dataTransfer.getData('text/plain');
            if (CARDS_BY_ID.has(id)) add(id);
          }}
          className={`mtg-frame min-w-0 transition lg:sticky lg:top-16 lg:flex lg:max-h-[calc(100dvh-72px)] lg:flex-col ${
            dropping ? 'outline-2 outline-[#f2cf84]' : ''
          } ${pane === 'DECK' ? '' : 'hidden lg:flex'}`}
        >
          <div className="space-y-4 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">{props.deckTitle}</div>
              <p className={`shrink-0 font-display text-xl font-extrabold tabular-nums ${complete ? 'text-emerald-300' : 'text-amber-300'}`}>
                {shape.total + extra}
                <span className="text-sm font-bold text-slate-400">/{goal}</span>
              </p>
            </div>
            {showPower && shape.total > 0 && (
              <div className="flex items-center gap-5">
                <PowerBadge value={rating.overall} />
                <div className="min-w-0 flex-1">
                  <RatingBars rating={rating} />
                </div>
              </div>
            )}
            {props.deckTools}
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4 [scrollbar-width:thin]">
            {rating.tips.length > 0 && (
              <ul className="space-y-1.5 text-[13px] leading-snug text-amber-200">
                {rating.tips.slice(0, 3).map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            )}
            {commander && (
              <div>
                <h3 className="mb-1.5 text-[13px] font-semibold text-slate-300">Comandante</h3>
                <ul>
                  <DeckRow
                    card={commander}
                    qty={1}
                    onRemove={props.onRemoveCommander}
                    actions={
                      <StepButton label={`Ver ${commander.name}`} onClick={() => setInspected(commander)}>
                        <Info className="h-4 w-4" />
                      </StepButton>
                    }
                  />
                </ul>
              </div>
            )}
            {!commander && goal === 100 && (
              <p className="rounded-lg bg-white/5 px-3 py-2 text-[13px] text-slate-300">Falta o comandante: ponha uma criatura lendária no deck e toque na coroa dela.</p>
            )}
            {groups.length === 0 && (
              <p className="rounded-lg border border-dashed border-white/15 px-4 py-8 text-center text-sm text-slate-400">
                Clique nas cartas para pôr no deck.
              </p>
            )}
            {groups.map((group) => (
              <div key={group.label}>
                <h3 className="mb-1.5 flex justify-between text-[13px] font-semibold text-slate-300">
                  {group.label} <span className="tabular-nums">{group.count}</span>
                </h3>
                <ul className="space-y-1">
                  {group.rows.map(({ card, qty }) => (
                    <DeckRow
                      key={card.id}
                      card={card}
                      qty={qty}
                      warning={props.warningOf?.(card.id)}
                      canAdd={qty < limitOf(card.id)}
                      onAdd={() => add(card.id)}
                      onRemove={() => remove(card.id)}
                      actions={
                        <>
                          {props.rowActions?.(card)}
                          <StepButton label={`Ver ${card.name}`} onClick={() => setInspected(card)}>
                            <Info className="h-4 w-4" />
                          </StepButton>
                        </>
                      }
                    />
                  ))}
                </ul>
              </div>
            ))}

            <div>
              <div className="mb-1.5 flex min-h-8 items-center justify-between text-[13px] font-semibold text-slate-300">
                <h3>Terrenos básicos</h3>
                {props.onAutoLands && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('CLICK');
                      props.onAutoLands?.();
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[#f2cf84] hover:bg-white/10"
                  >
                    <Wand2 className="h-3.5 w-3.5" /> Acertar sozinho
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {BASIC_LANDS.map(({ id, label, color }) => {
                  const qty = inDeck.get(id) ?? 0;
                  const wanted = shape.pips[color as ColorKey] > 0;
                  return (
                    <li key={id} className={`flex h-10 items-center gap-2.5 rounded-md bg-panel-2 pl-3 pr-1 ${qty === 0 && !wanted ? 'opacity-55' : ''}`}>
                      <MtgManaIcon color={color} size="md" />
                      <span className="flex-1 text-sm text-slate-100">{label}</span>
                      <StepButton label={`Tirar ${label}`} disabled={qty === 0} onClick={() => remove(id)}>
                        <Minus className="h-4 w-4" />
                      </StepButton>
                      <span className="w-6 text-center font-display text-[15px] font-bold tabular-nums text-white">{qty}</span>
                      <StepButton label={`Pôr ${label}`} disabled={qty >= limitOf(id)} onClick={() => add(id)}>
                        <Plus className="h-4 w-4" />
                      </StepButton>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <h3 className="mb-1.5 text-[13px] font-semibold text-slate-300">Curva de mana</h3>
              <ManaCurve curve={shape.curve} active={costs} onPick={(cost) => setCosts(toggle(costs, cost))} />
            </div>
            {props.onTokenArts && <DeckTokens cardIds={tokenSources} choices={props.tokenArts} onChange={props.onTokenArts} />}
            {props.deckExtras}
          </div>
        </aside>
      </div>

      <CardPeek root={root} />
      {inspected && (
        <CardInspector
          card={inspected}
          inDeck={inDeck.get(inspected.id) ?? 0}
          owned={isBasicLandId(inspected.id) ? undefined : ownedOf?.(inspected.id)}
          canAdd={(inDeck.get(inspected.id) ?? 0) < limitOf(inspected.id)}
          onAdd={() => add(inspected.id)}
          onRemove={() => remove(inspected.id)}
          extra={props.inspectorExtra?.(inspected)}
          onClose={closeInspector}
        />
      )}
    </div>
  );
}

interface PoolItemProps {
  card: CardDef;
  inDeck: number;
  limit: number;
  owned?: number;
  onAdd: () => void;
  onRemove?: () => void;
  onInspect: () => void;
}

const copiesNote = (inDeck: number, limit: number, owned?: number) =>
  owned === undefined ? '' : owned === 0 ? 'Não tem' : inDeck >= limit ? 'Todas no deck' : `Tem ${owned}`;

function PoolCard({ card, inDeck, limit, owned, onAdd, onInspect }: PoolItemProps) {
  const full = inDeck >= limit;
  return (
    <li
      data-peek-id={card.id}
      draggable={!full}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', card.id);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onInspect();
      }}
      className="group relative [content-visibility:auto] [contain-intrinsic-size:auto_300px]"
    >
      <button
        type="button"
        onClick={full ? onInspect : onAdd}
        aria-label={full ? `Ver ${card.name}` : `Pôr ${card.name} no deck`}
        className={`block w-full overflow-hidden rounded-[4.6%/3.4%] shadow-[0_8px_20px_rgba(0,0,0,0.65)] outline-none transition duration-150 focus-visible:ring-2 focus-visible:ring-[#f2cf84] group-hover:-translate-y-1 ${
          inDeck > 0 ? 'ring-2 ring-[#f2cf84]' : ''
        } ${limit === 0 ? 'opacity-45' : ''}`}
      >
        <RealMtgCard card={card} size="normal" disableHoverZoom />
      </button>
      <button
        type="button"
        onClick={onInspect}
        aria-label={`Ler ${card.name}`}
        className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/80 text-white transition hover:bg-[#f2cf84] hover:text-[#140e04] focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
      >
        <Info className="h-[18px] w-[18px]" />
      </button>
      <div className="mt-2 flex min-h-5 items-center justify-between gap-2 px-1 text-[13px] text-slate-400">
        <CopyGems inDeck={inDeck} limit={limit} />
        <span className={full && limit > 0 ? 'text-[#f2cf84]' : ''}>{copiesNote(inDeck, limit, owned)}</span>
      </div>
    </li>
  );
}

function PoolRow({ card, inDeck, limit, owned, onAdd, onRemove, onInspect }: PoolItemProps) {
  return (
    <li data-peek-id={card.id} className={`flex flex-wrap gap-x-3.5 gap-y-2 rounded-xl bg-panel p-2.5 ring-1 sm:flex-nowrap [content-visibility:auto] [contain-intrinsic-size:auto_104px] ${inDeck > 0 ? 'ring-[#f2cf84]/60' : 'ring-white/[0.07]'}`}>
      <button type="button" onClick={onInspect} aria-label={`Ler ${card.name}`} className="h-[63px] w-[84px] shrink-0 overflow-hidden rounded-lg sm:h-[84px] sm:w-[112px]">
        <CardArt card={card} className="h-full w-full" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-base font-bold leading-tight text-white">{card.name}</h3>
          <ManaCost card={card} className="text-[15px]" />
        </div>
        <p className="mt-0.5 text-[13px] text-slate-400">
          {cardTypeLine(card)}, <span style={{ color: RARITY_COLOR[card.tierCap] }}>{RARITY_LABEL[card.tierCap].toLowerCase()}</span>
        </p>
        <RulesText card={card} className="mt-1 text-sm leading-snug text-slate-200" />
      </div>
      <div className="flex w-full shrink-0 items-center justify-between gap-1.5 sm:w-[104px] sm:flex-col sm:justify-center">
        <div className="flex items-center gap-1">
          <StepButton label={`Tirar ${card.name}`} disabled={inDeck === 0} onClick={() => onRemove?.()}>
            <Minus className="h-4 w-4" />
          </StepButton>
          <span className="w-7 text-center font-display text-lg font-bold tabular-nums text-white">{inDeck}</span>
          <StepButton label={`Pôr ${card.name}`} disabled={inDeck >= limit} onClick={onAdd}>
            <Plus className="h-4 w-4" />
          </StepButton>
        </div>
        <span className="text-[13px] text-slate-400">{copiesNote(inDeck, limit, owned)}</span>
      </div>
    </li>
  );
}
