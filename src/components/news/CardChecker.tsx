'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Ban, Check, Minus, Search } from 'lucide-react';
import type { LegalityFormat } from '@/engine/banlist';
import { describeCardStatus, type CardStatus } from '@/engine/formatNews';
import { MTG_FORMATS } from '@/engine/formats';
import { GameButton } from '@/components/ui/GameControls';

interface FoundCard {
  id: string;
  name: string;
  printed_name?: string;
  pt?: { name: string };
  type_line?: string;
  legalities?: Record<string, string>;
  image_uris?: { normal?: string };
  card_faces?: Array<{ image_uris?: { normal?: string } }>;
}

const TONE: Record<CardStatus, { icon: typeof Check; className: string }> = {
  LEGAL: { icon: Check, className: 'text-emerald-300' },
  BANNED: { icon: Ban, className: 'text-rose-300' },
  OUT: { icon: Minus, className: 'text-slate-300' },
};

const SHOWN = 8;

async function searchCards(q: string): Promise<FoundCard[]> {
  const res = await fetch(`/api/scryfall?q=${encodeURIComponent(q)}&order=name&unique=cards`);
  if (!res.ok) throw new Error(String(res.status));
  const found = ((await res.json()) as { data?: FoundCard[] }).data ?? [];
  return found.map((c) => ({ ...c, printed_name: c.printed_name ?? c.pt?.name }));
}

function CardVerdict({ card }: { card: FoundCard }) {
  const image = card.image_uris?.normal ?? card.card_faces?.[0]?.image_uris?.normal;
  const basic = card.type_line?.startsWith('Basic ');
  return (
    <article className="mt-5 flex flex-col gap-5 sm:flex-row" aria-live="polite">
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={card.name} className="mx-auto aspect-[488/680] w-48 shrink-0 rounded-[4.6%/3.4%] bg-black/40 object-cover text-center text-sm text-slate-300 sm:mx-0" />
      )}
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-xl font-extrabold leading-tight text-[#fbeecb]">{card.printed_name ?? card.name}</h3>
        {card.printed_name && card.printed_name !== card.name && <p className="text-sm text-slate-300">{card.name}</p>}
        <ul className="mt-3 divide-y divide-white/[0.07]">
          {MTG_FORMATS.map((format) => {
            const verdict = describeCardStatus(card.legalities?.[format.id.toLowerCase()], format.id as LegalityFormat);
            const { icon: Icon, className } = TONE[verdict.status];
            return (
              <li key={format.id} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
                <span className="font-semibold text-white">{format.shortLabel}</span>
                <span className={`inline-flex items-center gap-2 text-right ${className}`}>
                  {verdict.status === 'LEGAL' && basic ? 'Sem limite de cópias' : verdict.text}
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
}

export function CardChecker() {
  const [query, setQuery] = useState('');
  const [cards, setCards] = useState<FoundCard[] | null>(null);
  const [picked, setPicked] = useState<FoundCard | null>(null);
  const [state, setState] = useState<'IDLE' | 'LOADING' | 'ERROR'>('IDLE');
  const ticket = useRef(0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const name = query.replace(/["\\]/g, ' ').trim();
    if (name.length < 2) return;
    const mine = ++ticket.current;
    setState('LOADING');
    try {
      let found = await searchCards(`name:"${name}"`);
      // Nothing in English: the player may know the card by its Portuguese name.
      if (found.length === 0) found = await searchCards(`lang:pt name:"${name}"`);
      if (mine !== ticket.current) return;
      const rank = (c: FoundCard) => {
        const names = [c.name, c.printed_name ?? ''].map((n) => n.toLowerCase());
        const wanted = name.toLowerCase();
        return names.includes(wanted) ? 0 : names.some((n) => n.startsWith(wanted)) ? 1 : 2;
      };
      const sorted = [...found].sort((a, b) => rank(a) - rank(b));
      setCards(sorted);
      setPicked(sorted.length > 0 && (sorted.length === 1 || rank(sorted[0]) === 0) ? sorted[0] : null);
      setState('IDLE');
    } catch {
      if (mine === ticket.current) setState('ERROR');
    }
  };

  return (
    <div>
      <form onSubmit={submit} role="search" className="flex gap-2.5">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Nome da carta</span>
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={80}
            placeholder="Nome em inglês ou português"
            className="h-11 w-full rounded-lg bg-panel-2 pl-9 pr-3 text-base text-white outline-none ring-1 ring-white/10 placeholder:text-slate-400 focus:ring-[#f2cf84]"
          />
        </label>
        <GameButton type="submit" variant="primary" disabled={state === 'LOADING' || query.trim().length < 2}>
          {state === 'LOADING' ? 'Buscando' : 'Buscar'}
        </GameButton>
      </form>
      {state === 'ERROR' && <p role="alert" className="mt-3 text-sm text-rose-200">A busca não respondeu. Tente de novo em alguns segundos.</p>}
      {cards?.length === 0 && state === 'IDLE' && <p className="mt-3 text-sm text-slate-300">Nenhuma carta com esse nome. Confira a escrita.</p>}
      {cards && cards.length > 1 && (
        <div className="mt-3.5">
          {!picked && <p className="mb-2 text-sm text-slate-300">Qual delas?</p>}
          <div className="flex flex-wrap gap-2">
            {cards.slice(0, SHOWN).map((card) => (
              <button
                key={card.id}
                type="button"
                aria-pressed={picked?.id === card.id}
                onClick={() => setPicked(card)}
                className={`min-h-10 rounded-lg px-3 text-left text-sm font-semibold transition ${picked?.id === card.id ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-white/[0.07] text-slate-100 hover:bg-white/15'}`}
              >
                {card.printed_name ?? card.name}
              </button>
            ))}
          </div>
          {cards.length > SHOWN && <p className="mt-2 text-[13px] text-slate-400">São {cards.length} cartas ou mais. Escreva um nome mais completo para achar a sua.</p>}
        </div>
      )}
      {picked && <CardVerdict card={picked} />}
    </div>
  );
}
