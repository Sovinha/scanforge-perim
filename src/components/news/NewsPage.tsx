'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { LEGALITY_UPDATED_AT, type LegalityFormat } from '@/engine/banlist';
import { FORMAT_ANNOUNCEMENTS, formatNewsDate, NEWS_SEEN_KEY, NEWS_VERSION, SITE_NEWS, type FormatChange } from '@/engine/formatNews';
import { MTG_FORMATS } from '@/engine/formats';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { PageHero } from '@/components/ui/PageHero';
import { GameButton } from '@/components/ui/GameControls';
import { CardChecker } from './CardChecker';
import { FormatGuide } from './FormatGuide';
import { MyDecks } from './MyDecks';

const PANEL = 'mtg-frame p-4 sm:p-5';
const FIRST = 4;
const labelOf = (id: LegalityFormat) => MTG_FORMATS.find((f) => f.id === id)?.shortLabel ?? id;

function Change({ change }: { change: FormatChange }) {
  const banned = change.kind === 'BANNED';
  return (
    <li className="flex gap-3.5 py-3">
      <span className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-white/[0.06]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getScryfallArtCropByExactName(change.card)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
      </span>
      <div className="min-w-0">
        <h4 className="text-[15px] font-semibold leading-snug text-white">{change.card}</h4>
        <p className={`text-sm font-semibold ${banned ? 'text-rose-300' : 'text-emerald-300'}`}>
          {banned ? 'Banida' : 'Liberada'} em {labelOf(change.format)}
        </p>
        <p className="mt-0.5 text-sm leading-snug text-slate-300">{change.why}</p>
      </div>
    </li>
  );
}

function RecentChanges() {
  const [format, setFormat] = useState<LegalityFormat | null>(null);
  const [all, setAll] = useState(false);
  const list = FORMAT_ANNOUNCEMENTS.map((a) => ({ ...a, changes: a.changes.filter((c) => !format || c.format === format) })).filter((a) => a.changes.length > 0);
  const shown = all ? list : list.slice(0, FIRST);
  return (
    <section className={PANEL}>
      <NamePlate className="mb-4">Mudanças recentes nos formatos</NamePlate>
      <div role="group" aria-label="Filtrar por formato" className="mb-4 flex flex-wrap gap-2">
        {[null, ...MTG_FORMATS.map((f) => f.id as LegalityFormat)].map((id) => (
          <button
            key={id ?? 'all'}
            type="button"
            aria-pressed={format === id}
            onClick={() => {
              setFormat(id);
              setAll(false);
            }}
            className={`min-h-10 rounded-lg px-3.5 text-sm font-semibold transition ${format === id ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-white/[0.07] text-slate-200 hover:bg-white/15'}`}
          >
            {id ? labelOf(id) : 'Todos'}
          </button>
        ))}
      </div>
      <div className="space-y-6">
        {shown.map((a) => (
          <article key={a.date}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-white/10 pb-1.5">
              <h3 className="font-display text-lg font-bold text-[#fbeecb]">{formatNewsDate(a.date)}</h3>
              <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-[#f2cf84] underline-offset-4 hover:underline">
                Anúncio oficial, em inglês <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <ul className="divide-y divide-white/[0.06]">
              {a.changes.map((c) => (
                <Change key={c.card + c.format} change={c} />
              ))}
            </ul>
          </article>
        ))}
      </div>
      {list.length > shown.length && (
        <GameButton variant="ghost" className="mt-4" onClick={() => setAll(true)}>
          Ver mudanças anteriores
        </GameButton>
      )}
    </section>
  );
}

export function NewsPage() {
  useEffect(() => {
    try {
      localStorage.setItem(NEWS_SEEN_KEY, NEWS_VERSION);
    } catch {
      // The mark on the menu only stays a little longer.
    }
  }, []);
  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-10">
      <PageHero art="Library of Alexandria" title="Novidades" description="Cartas banidas e liberadas, o que vale em cada formato e o que mudou no ScanForge." />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="min-w-0 space-y-6">
          <section className={PANEL}>
            <NamePlate className="mb-4">Posso usar esta carta?</NamePlate>
            <CardChecker />
          </section>
          <RecentChanges />
        </div>
        <aside className="min-w-0 space-y-6">
          <section className={PANEL}>
            <NamePlate className="mb-4">Seus decks hoje</NamePlate>
            <MyDecks />
          </section>
          <section className={PANEL}>
            <NamePlate className="mb-4">O que mudou no site</NamePlate>
            <ul className="divide-y divide-white/[0.07]">
              {SITE_NEWS.map((item) => (
                <li key={item.title} className="py-3.5 first:pt-0 last:pb-0">
                  <h3 className="font-display text-base font-bold text-white">{item.title}</h3>
                  <p className="mt-0.5 text-[13px] text-slate-400">{formatNewsDate(item.date)}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">{item.text}</p>
                  <Link href={item.href} className="mt-1 inline-flex min-h-8 items-center text-sm font-semibold text-[#f2cf84] underline-offset-4 hover:underline">
                    {item.linkLabel}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      <section id="formatos" className={`${PANEL} scroll-mt-20`}>
        <NamePlate className="mb-4" aside={`Listas de ${formatNewsDate(LEGALITY_UPDATED_AT)}`}>
          Guia dos formatos
        </NamePlate>
        <FormatGuide />
      </section>
    </div>
  );
}
