'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { playSfx } from '@/engine/sfx';
import { getDeckTokens, loadTokenMakers, tokenArtUrl, type TokenChoices, type TokenKind } from '@/engine/tokenCatalog';
import { localizeTokenSubtype } from '@/engine/tokenArt';
import { CareerDialog } from '@/components/career/CareerDialog';
import { useTokenCatalog } from '@/components/duel/TokenArts';

const PAGE = 24;
const label = (kind: TokenKind) => `${localizeTokenSubtype(kind.name)}${kind.size ? ` ${kind.size}` : ''}`;
const chosenArt = (kind: TokenKind, choices?: TokenChoices) => kind.arts.find(([id]) => id === choices?.[kind.id])?.[0] ?? kind.arts[0][0];

/** Tokens the deck can make: the player picks which official drawing each one uses. */
export function DeckTokens({ cardIds, choices, onChange }: { cardIds: string[]; choices?: TokenChoices; onChange: (choices: TokenChoices | undefined) => void }) {
  const catalog = useTokenCatalog();
  const [makers, setMakers] = useState<Record<string, string[]> | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    let gone = false;
    loadTokenMakers().then((m) => !gone && setMakers(m), () => undefined);
    return () => {
      gone = true;
    };
  }, []);
  const tokens = useMemo(() => (catalog && makers ? getDeckTokens(cardIds, makers) : []), [catalog, makers, cardIds]);
  if (!catalog || tokens.length === 0) return null;
  const current = tokens.find((t) => t.kind.id === open);

  const pick = (kind: TokenKind, art: string) => {
    playSfx('CLICK');
    const next = { ...choices };
    // The first drawing is the default: nothing to remember.
    if (art === kind.arts[0][0]) delete next[kind.id];
    else next[kind.id] = art;
    onChange(Object.keys(next).length > 0 ? next : undefined);
    setOpen(null);
  };

  return (
    <div>
      <h3 className="mb-1.5 flex justify-between text-[13px] font-semibold text-slate-300">
        Fichas que o deck cria <span className="tabular-nums">{tokens.length}</span>
      </h3>
      <ul className="grid grid-cols-4 gap-2">
        {tokens.map(({ kind }) => (
          <li key={kind.id}>
            <button
              type="button"
              onClick={() => {
                playSfx('CLICK');
                setShown(PAGE);
                setOpen(kind.id);
              }}
              aria-label={`Escolher a arte da ficha ${label(kind)}`}
              className="block w-full rounded-md text-left hover:brightness-110"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tokenArtUrl(chosenArt(kind, choices), 'small')} alt="" loading="lazy" decoding="async" className="aspect-[5/7] w-full rounded-md bg-panel-2 object-cover ring-1 ring-white/15" />
              <span className="mt-1 block truncate text-xs text-slate-200">{label(kind)}</span>
              <span className="block text-xs text-slate-400">{kind.arts.length === 1 ? '1 arte' : `${kind.arts.length} artes`}</span>
            </button>
          </li>
        ))}
      </ul>

      {current && (
        <CareerDialog title={`Ficha: ${label(current.kind)}`} onClose={() => setOpen(null)} wide>
          <p className="text-sm text-slate-300">
            Criada por {[...new Set(current.madeBy.map((id) => CARDS_BY_ID.get(id)?.name ?? id))].join(', ')}. A arte escolhida vale só para este deck.
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {current.kind.arts.slice(0, shown).map(([id, set, year], i) => {
              const on = chosenArt(current.kind, choices) === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick(current.kind, id)}
                    className={`relative block w-full rounded-xl p-1 text-left ring-2 ${on ? 'ring-[#f2cf84]' : 'ring-transparent hover:ring-white/40'}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={tokenArtUrl(id, 'normal')} alt={`${label(current.kind)}, arte ${i + 1}`} loading="lazy" decoding="async" className="aspect-[5/7] w-full rounded-lg bg-panel-2 object-cover" />
                    {on && (
                      <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#f2cf84] text-[#140e04]">
                        <Check className="h-4 w-4" />
                      </span>
                    )}
                    <span className="mt-1.5 block px-1 text-[13px] leading-snug text-slate-300">
                      {catalog.sets[set] ?? set.toUpperCase()}, {year}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {current.kind.arts.length > shown && (
            <button type="button" onClick={() => setShown(shown + PAGE)} className="mt-4 h-11 w-full rounded-lg bg-panel-2 text-sm font-semibold text-slate-100 ring-1 ring-white/15 hover:ring-[#f2cf84]">
              Mostrar mais {Math.min(PAGE, current.kind.arts.length - shown)}
            </button>
          )}
        </CareerDialog>
      )}
    </div>
  );
}
