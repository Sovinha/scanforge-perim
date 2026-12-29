'use client';

import { useMemo, useState } from 'react';
import { getBannedNames, getStandardSetCodes, type LegalityFormat } from '@/engine/banlist';
import { formatNewsDate, STANDARD_ROTATION } from '@/engine/formatNews';
import { MTG_FORMATS } from '@/engine/formats';
import { SETS_INDEX } from '@/engine/fullCatalog';

const RULES: Record<LegalityFormat, ReadonlyArray<string>> = {
  STANDARD: ['60 cartas ou mais, até 4 cópias de cada.', '20 de vida, um contra um.', 'Só valem as coleções da lista abaixo. As mais antigas saem uma vez por ano.'],
  PAUPER: ['60 cartas ou mais, até 4 cópias de cada.', '20 de vida, um contra um.', 'Vale a carta que já saiu como comum pelo menos uma vez, em qualquer coleção.'],
  COMMANDER: ['100 cartas contando o comandante, 1 cópia de cada.', '40 de vida, em geral com quatro jogadores.', 'O comandante é uma criatura lendária, e o deck só usa as cores dele.'],
  MODERN: ['60 cartas ou mais, até 4 cópias de cada.', '20 de vida, um contra um.', 'Valem as coleções principais desde 2003 e as feitas para o Modern. Nada sai com o tempo.'],
  LEGACY: ['60 cartas ou mais, até 4 cópias de cada.', '20 de vida, um contra um.', 'Valem cartas de quase todas as coleções. Nada sai com o tempo.'],
};

const SET_NAME = new Map(SETS_INDEX.map((s) => [s.code, s.name]));
const nameOf = (code: string) => SET_NAME.get(code) ?? code.toUpperCase();
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function StandardSets() {
  const codes = getStandardSetCodes();
  const leaving = codes.filter((c) => (STANDARD_ROTATION.sets as ReadonlyArray<string>).includes(c));
  const staying = codes.filter((c) => !leaving.includes(c));
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <h4 className="mb-1.5 text-sm font-semibold text-emerald-300">Valem hoje e continuam</h4>
        <ul className="space-y-1 text-sm text-slate-200">
          {staying.map((c) => (
            <li key={c}>{nameOf(c)}</li>
          ))}
        </ul>
      </div>
      {leaving.length > 0 && (
        <div>
          <h4 className="mb-1.5 text-sm font-semibold text-amber-200">Valem hoje, mas saem no começo de 2027</h4>
          <ul className="space-y-1 text-sm text-slate-200">
            {leaving.map((c) => (
              <li key={c}>{nameOf(c)}</li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] leading-snug text-slate-300">
            As seis mais antigas saem depois do pré-lançamento de {STANDARD_ROTATION.newSet}, que chega às lojas em {formatNewsDate(STANDARD_ROTATION.newSetDate)}.
          </p>
        </div>
      )}
    </div>
  );
}

export function FormatGuide() {
  const [format, setFormat] = useState<LegalityFormat>('STANDARD');
  const [query, setQuery] = useState('');
  const names = useMemo(() => getBannedNames(format), [format]);
  const found = names.filter((n) => plain(n).includes(plain(query.trim())));
  const label = MTG_FORMATS.find((f) => f.id === format)?.shortLabel ?? format;
  return (
    <div>
      <div role="group" aria-label="Formato" className="mb-5 flex flex-wrap gap-2">
        {MTG_FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={format === f.id}
            onClick={() => {
              setFormat(f.id as LegalityFormat);
              setQuery('');
            }}
            className={`min-h-10 rounded-lg px-4 font-display text-[15px] font-bold transition ${format === f.id ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-white/[0.07] text-slate-200 hover:bg-white/15'}`}
          >
            {f.shortLabel}
          </button>
        ))}
      </div>
      <div className="grid gap-7 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <div>
            <h3 className="mb-2 font-display text-base font-bold text-white">Como montar o deck</h3>
            <ul className="space-y-1.5 text-[15px] leading-relaxed text-slate-200">
              {RULES[format].map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
          {format === 'STANDARD' && (
            <div>
              <h3 className="mb-2 font-display text-base font-bold text-white">Coleções do Padrão</h3>
              <StandardSets />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 font-display text-base font-bold text-white">
            {names.length} cartas banidas em {label}
          </h3>
          {names.length > 20 && (
            <label className="mb-3 block">
              <span className="sr-only">Filtrar cartas banidas em {label}</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtrar pelo nome"
                className="h-10 w-full rounded-lg bg-panel-2 px-3 text-base text-white outline-none ring-1 ring-white/10 placeholder:text-slate-400 focus:ring-[#f2cf84]"
              />
            </label>
          )}
          {found.length === 0 ? (
            <p className="text-sm text-slate-300">Nenhuma carta banida com esse nome.</p>
          ) : (
            <ul tabIndex={0} aria-label={`Banidas em ${label}`} className="max-h-[420px] gap-x-6 overflow-y-auto pr-2 text-sm leading-snug text-slate-200 sm:columns-2">
              {found.map((n) => (
                <li key={n} className="break-inside-avoid py-1">
                  {n}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
