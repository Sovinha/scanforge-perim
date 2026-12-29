'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Ban, Check, X } from 'lucide-react';
import { isCardBannedInFormat } from '@/engine/banlist';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getDynamicCardsVersion, hydrateDynamicCardsFromStorage, subscribeDynamicCards } from '@/engine/dynamicCards';
import { getDeckFormatIssue, guessDeckFormat, MTG_FORMATS, MTG_FORMATS_BY_ID, type MtgFormatId } from '@/engine/formats';
import { hasSpells } from '@/engine/loanDecks';
import type { DeckEntry } from '@/engine/types';
import { useGameStore } from '@/store/useGameStore';

interface OwnDeck {
  id: string;
  name: string;
  href: string;
  entries: DeckEntry[];
  commander?: string;
  format?: MtgFormatId;
}

function DeckRow({ deck }: { deck: OwnDeck }) {
  const format = deck.format ?? guessDeckFormat(deck.entries, deck.commander);
  const issues = new Map(MTG_FORMATS.map((f) => [f.id, getDeckFormatIssue(deck.entries, f.id, deck.commander)]));
  const issue = issues.get(format);
  const label = MTG_FORMATS_BY_ID.get(format)?.shortLabel ?? format;
  const banned = [...deck.entries.map((e) => e.cardId), ...(deck.commander ? [deck.commander] : [])]
    .filter((id, i, all) => all.indexOf(id) === i && isCardBannedInFormat(id, format))
    .map((id) => CARDS_BY_ID.get(id)?.name ?? id);
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-display text-base font-bold text-white">{deck.name}</h3>
        <Link href={deck.href} className="text-sm font-semibold text-[#f2cf84] underline-offset-4 hover:underline">
          Abrir o deck
        </Link>
      </div>
      <p className={`mt-1 text-sm leading-snug ${issue ? 'text-slate-200' : 'text-emerald-300'}`}>{issue ? `Em ${label}: ${issue}` : `Pronto para jogar em ${label}.`}</p>
      {banned.length > 0 && (
        <p className="mt-1 flex items-start gap-1.5 text-sm leading-snug text-rose-200">
          <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Troque {banned.join(', ')}: {banned.length === 1 ? 'está banida' : 'estão banidas'} em {label}.
        </p>
      )}
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]" aria-label="Formatos em que o deck vale">
        {MTG_FORMATS.map((f) => {
          const ok = !issues.get(f.id);
          return (
            <li key={f.id} className={`inline-flex items-center gap-1 ${ok ? 'text-emerald-300' : 'text-slate-400'}`}>
              {ok ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}
              {f.shortLabel}
              <span className="sr-only">{ok ? ': vale' : ': não vale'}</span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

/** The player's own decks against today's lists. */
export function MyDecks() {
  const saved = useGameStore((s) => s.decks);
  const version = useSyncExternalStore(subscribeDynamicCards, getDynamicCardsVersion, () => 0);
  const [career, setCareer] = useState<OwnDeck | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    hydrateDynamicCardsFromStorage();
    void import('@/engine/career/careerStorage')
      .then(({ loadCareerSave }) => {
        const save = loadCareerSave();
        if (save) setCareer({ id: 'career', name: 'Deck da carreira', href: '/career?tab=deck', entries: save.deck.entries, commander: save.deck.commanderCardId, format: save.formatId });
      })
      .finally(() => setReady(true));
  }, []);
  const decks = useMemo<OwnDeck[]>(
    () => [
      ...(career ? [career] : []),
      ...saved.filter(hasSpells).map((d) => ({ id: d.id, name: d.name, href: '/deckbuilder', entries: d.entries, commander: d.commanderCardId })),
    ],
    // Imported cards arrive after the first paint and change what counts as a deck.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [career, saved, version]
  );
  if (!ready) return <p className="py-3 text-sm text-slate-300">Conferindo os seus decks.</p>;
  if (decks.length === 0) {
    return (
      <p className="text-[15px] leading-relaxed text-slate-300">
        Você ainda não tem um deck montado.{' '}
        <Link href="/deckbuilder" className="font-semibold text-[#f2cf84] underline-offset-4 hover:underline">
          Monte ou importe um
        </Link>{' '}
        e ele aparece aqui, conferido com as listas de hoje.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-white/[0.07]">
      {decks.map((deck) => (
        <DeckRow key={deck.id} deck={deck} />
      ))}
    </ul>
  );
}
