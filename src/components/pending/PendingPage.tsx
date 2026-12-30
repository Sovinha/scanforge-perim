'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Search, TriangleAlert } from 'lucide-react';
import { formatNewsDate } from '@/engine/formatNews';
import { causeLabel, type PendingAnswer, type PendingResult } from '@/engine/pendingCards';
import { GameButton } from '@/components/ui/GameControls';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { PageHero } from '@/components/ui/PageHero';

const PANEL = 'mtg-frame p-4 sm:p-5';
const RARITY: Record<string, string> = { common: 'Comum', uncommon: 'Incomum', rare: 'Rara', mythic: 'Mítica', special: 'Especial', bonus: 'Bônus' };
/** Causes offered before "ver todas". */
const FIRST = 10;
const number = (n: number) => n.toLocaleString('pt-BR');
const imageUrl = (id: string) => `https://cards.scryfall.io/normal/front/${id[0]}/${id[1]}/${id}.jpg`;

const chip = (on: boolean) => `min-h-10 rounded-lg px-3 text-left text-sm font-semibold transition ${on ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-white/[0.07] text-slate-100 hover:bg-white/15'}`;

function Card({ card }: { card: PendingResult }) {
  const works = card.lines.filter((l) => !l.missing).length;
  return (
    <li className="flex gap-4 rounded-xl bg-white/[0.04] p-3 sm:p-4">
      {card.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl(card.image)} alt="" loading="lazy" decoding="async" className="aspect-[488/680] w-24 shrink-0 self-start rounded-[4.6%/3.4%] bg-black/40 object-cover sm:w-32" />
      )}
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg font-bold leading-tight text-[#fbeecb]">{card.pt ?? card.name}</h3>
        {card.pt && <p className="text-[13px] text-slate-300">{card.name}</p>}
        <p className="mt-0.5 text-[13px] text-slate-400">
          {RARITY[card.rarity] ?? card.rarity}
          {card.decks ? `, em ${card.decks} ${card.decks === 1 ? 'deck' : 'decks'} de torneio ou Commander` : ''}
        </p>
        <p className={`mt-1.5 text-sm font-semibold ${works > 0 ? 'text-amber-200' : 'text-rose-300'}`}>{works > 0 ? 'Funciona em parte' : 'Nenhum efeito funciona ainda'}</p>
        <ul className="mt-2 space-y-1.5">
          {card.lines.map((line, i) => (
            <li key={i} className={`flex gap-2 text-sm leading-snug ${line.missing ? 'text-white' : 'text-slate-400'}`}>
              {line.missing ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" /> : <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400/80" aria-hidden="true" />}
              <span className="min-w-0 break-words">
                <span className="sr-only">{line.missing ? 'Não funciona: ' : 'Funciona: '}</span>
                {line.text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

export function PendingPage() {
  const [query, setQuery] = useState('');
  const [cause, setCause] = useState('');
  const [onlyDecks, setOnlyDecks] = useState(false);
  const [allCauses, setAllCauses] = useState(false);
  const [data, setData] = useState<PendingAnswer | null>(null);
  const [state, setState] = useState<'LOADING' | 'IDLE' | 'ERROR'>('LOADING');
  const [retry, setRetry] = useState(0);
  const page = useRef(0);
  const ticket = useRef(0);

  const load = async (at: number) => {
    const mine = ++ticket.current;
    setState('LOADING');
    try {
      const params = new URLSearchParams({ page: String(at) });
      if (query.trim()) params.set('q', query.trim());
      if (cause) params.set('cause', cause);
      if (onlyDecks) params.set('decks', '1');
      const res = await fetch(`/api/pending-cards?${params}`);
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as PendingAnswer;
      if (mine !== ticket.current) return;
      page.current = at;
      setData((before) => (at > 0 && before ? { ...next, cards: [...before.cards, ...next.cards] } : next));
      setState('IDLE');
    } catch {
      if (mine === ticket.current) setState('ERROR');
    }
  };

  useEffect(() => {
    // Typing waits a moment, so each letter isn't a request.
    const t = window.setTimeout(() => void load(0), query ? 300 : 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, cause, onlyDecks, retry]);

  const causes = data?.causes ?? [];
  const shown = allCauses ? causes : causes.filter((c, i) => i < FIRST || c.id === cause);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-10">
      <PageHero art="Unfinished Business" title="Cartas pendentes" description="As cartas que o jogo ainda não executa por inteiro, e o efeito que falta em cada uma." />
      <section className={PANEL}>
        <NamePlate className="mb-4" aside={data ? `Lista de ${formatNewsDate(data.date)}` : undefined}>
          O que falta
        </NamePlate>
        {data && (
          <p className="mb-4 max-w-[70ch] text-[15px] leading-relaxed text-slate-200">
            {number(data.total - data.pending)} das {number(data.total)} cartas oficiais funcionam por inteiro. Faltam {number(data.pending)}, e {number(data.inDecks)} delas aparecem nos decks de torneio e Commander. Carta pendente não vem em booster nem em deck de rival.
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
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
          <button type="button" aria-pressed={onlyDecks} onClick={() => setOnlyDecks(!onlyDecks)} className={`${chip(onlyDecks)} h-11 shrink-0`}>
            Só as dos decks
          </button>
        </div>
        {causes.length > 0 && (
          <div role="group" aria-label="Filtrar pelo que falta" className="mt-4 flex flex-wrap gap-2">
            <button type="button" aria-pressed={!cause} onClick={() => setCause('')} className={chip(!cause)}>
              Todas
            </button>
            {shown.map((c) => (
              <button key={c.id} type="button" aria-pressed={cause === c.id} onClick={() => setCause(cause === c.id ? '' : c.id)} className={chip(cause === c.id)}>
                {causeLabel(c.id)} <span className="font-normal opacity-75">{number(c.cards)}</span>
              </button>
            ))}
            {causes.length > FIRST && (
              <button type="button" aria-expanded={allCauses} onClick={() => setAllCauses(!allCauses)} className="min-h-10 px-2 text-sm font-semibold text-[#f2cf84] underline-offset-4 hover:underline">
                {allCauses ? 'Mostrar menos' : `Ver mais ${causes.length - FIRST}`}
              </button>
            )}
          </div>
        )}
      </section>

      <section className={PANEL}>
        <NamePlate className="mb-4">
          <span aria-live="polite">{data ? `${number(data.found)} ${data.found === 1 ? 'carta' : 'cartas'}` : 'Cartas'}</span>
        </NamePlate>
        <p className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <TriangleAlert className="h-4 w-4 text-amber-300" aria-hidden="true" /> Ainda não funciona
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-4 w-4 text-emerald-400/80" aria-hidden="true" /> Já funciona
          </span>
        </p>
        {state === 'ERROR' && (
          <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 text-sm text-rose-200">
            A lista não abriu.
            <GameButton variant="ghost" size="sm" onClick={() => setRetry(retry + 1)}>
              Tentar de novo
            </GameButton>
          </div>
        )}
        {data?.found === 0 && state === 'IDLE' && <p className="text-[15px] text-slate-200">{query.trim() ? 'Nenhuma carta pendente com esse nome. Se ela existe no Magic, já funciona por inteiro.' : 'Nenhuma carta pendente com esses filtros.'}</p>}
        <ul className={`grid grid-cols-1 gap-3 transition-opacity lg:grid-cols-2 ${state === 'LOADING' && data ? 'opacity-60' : ''}`}>
          {data?.cards.map((card) => <Card key={card.name} card={card} />)}
        </ul>
        {!data && state === 'LOADING' && <p className="text-sm text-slate-300">Abrindo a lista...</p>}
        {data && data.cards.length < data.found && (
          <GameButton variant="secondary" className="mt-5" disabled={state === 'LOADING'} onClick={() => void load(page.current + 1)}>
            {state === 'LOADING' ? 'Carregando' : 'Ver mais cartas'}
          </GameButton>
        )}
      </section>
    </div>
  );
}
