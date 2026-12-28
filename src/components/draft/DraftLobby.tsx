'use client';

import { useState } from 'react';
import { Check, Clock, PackageOpen } from 'lucide-react';
import {
  DRAFT_CARDS_PER_PACK,
  LIMITED_BOT_SKILLS,
  LIMITED_MODES,
  type DraftMetaStats,
  type LimitedBotSkill,
  type LimitedModeId,
} from '@/engine/boosterDraft';
import {
  DEFAULT_LIMITED_EXPANSION_ID,
  LIMITED_EXPANSIONS,
  LIMITED_EXPANSIONS_BY_ID,
  type ExpansionCategory,
} from '@/engine/limitedExpansions';
import { getScryfallCardImageUrl, SCRYFALL_EXACT_NAME_BY_ID } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { PANEL, SectionTitle } from '@/components/career/careerUi';
import { GameButton } from '@/components/ui/GameControls';
import { PageHero } from '@/components/ui/PageHero';

const SHELVES: ReadonlyArray<{ id: ExpansionCategory; label: string }> = [
  { id: '2026', label: '2026' },
  { id: '2025', label: '2025' },
  { id: '2024', label: '2024' },
  { id: 'SPECIAL', label: 'Especiais' },
];

const TAB = (on: boolean) =>
  `rounded-lg px-4 py-2.5 font-display text-sm font-bold ${on ? 'bg-[#f2cf84] text-[#140e04]' : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'}`;

/** Three choices and one button: collection, kind of event, rivals. */
export function DraftLobby({
  meta,
  onStart,
}: {
  meta: DraftMetaStats;
  onStart: (mode: LimitedModeId, skill: LimitedBotSkill, expansionId: string) => void;
}) {
  const [expansionId, setExpansionId] = useState(DEFAULT_LIMITED_EXPANSION_ID);
  const [shelf, setShelf] = useState<ExpansionCategory>(
    LIMITED_EXPANSIONS_BY_ID.get(DEFAULT_LIMITED_EXPANSION_ID)?.category ?? '2026'
  );
  const [modeId, setModeId] = useState<LimitedModeId>('QUICK_DRAFT');
  const [skill, setSkill] = useState<LimitedBotSkill>('MEDIUM');

  const expansion = LIMITED_EXPANSIONS_BY_ID.get(expansionId) ?? LIMITED_EXPANSIONS[0];
  const allowed = (sealed: boolean) => (sealed ? expansion.supportsSealed : expansion.supportsDraft);
  const mode =
    LIMITED_MODES.find((m) => m.id === modeId && allowed(m.isSealed)) ??
    LIMITED_MODES.find((m) => allowed(m.isSealed)) ??
    LIMITED_MODES[0];
  const rivals = LIMITED_BOT_SKILLS.find((s) => s.id === skill)!;

  return (
    <div className="space-y-6 pb-24">
      <PageHero
        art={SCRYFALL_EXACT_NAME_BY_ID[expansion.bannerCardId] ?? 'Jace, Wielder of Mysteries'}
        title="Draft"
        description="Abra boosters, escolha uma carta por vez e monte um deck de 40 com o que pegou. No fim, as melhores raras ficam na sua coleção."
      >
        {meta.draftsCompleted > 0 && (
          <dl className="flex gap-8">
            {(
              [
                ['Troféus', meta.trophies30],
                ['Vitórias', meta.totalMatchWins],
                ['Eventos', meta.draftsCompleted],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dd className="font-display text-2xl font-extrabold tabular-nums text-[#f2cf84]">{value}</dd>
                <dt className="text-[13px] text-slate-300">{label}</dt>
              </div>
            ))}
          </dl>
        )}
      </PageHero>

      <section>
        <SectionTitle>Coleção</SectionTitle>
        <div className="mb-3 flex gap-1 overflow-x-auto">
          {SHELVES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={shelf === id} onClick={() => setShelf(id)} className={TAB(shelf === id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {LIMITED_EXPANSIONS.filter((e) => e.category === shelf && (e.supportsDraft || e.supportsSealed)).map((item) => {
            const on = item.id === expansion.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  playSfx('CLICK');
                  setExpansionId(item.id);
                }}
                className={`art-tile flex h-36 flex-col justify-end p-3 text-left sm:h-40 sm:p-4 ${on ? 'outline outline-2 outline-[#f2cf84]' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getScryfallCardImageUrl(item.bannerCardId, 'art_crop') ?? undefined} alt="" loading="lazy" decoding="async" className="art-tile-img" />
                {on && (
                  <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#f2cf84] text-[#140e04]">
                    <Check className="h-4 w-4" />
                  </span>
                )}
                <span className="font-display text-base font-bold leading-tight text-white">{item.name}</span>
                <span className="mt-1.5 flex items-center gap-1">
                  {item.packProfile?.colorBias?.map((color) => <MtgManaIcon key={color} color={color} size="sm" />)}
                  {!item.supportsSealed && <span className="ml-auto text-[13px] text-slate-300">Só draft</span>}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] text-slate-400">
          As cartas vêm do catálogo do jogo. A coleção decide quais cores e tipos aparecem mais nos pacotes.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <SectionTitle>Tipo de evento</SectionTitle>
          <div className="space-y-2">
            {LIMITED_MODES.map((item) => {
              const on = item.id === mode.id;
              const open = allowed(item.isSealed);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!open}
                  onClick={() => {
                    playSfx('CLICK');
                    setModeId(item.id);
                  }}
                  className={`block w-full rounded-xl p-4 text-left ring-1 transition disabled:opacity-40 ${on ? 'bg-[#f2cf84]/10 ring-2 ring-[#f2cf84]' : 'bg-[#10141d] ring-white/[0.07] enabled:hover:ring-white/30'}`}
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <strong className="font-display text-base text-white">{item.name}</strong>
                    <span className="inline-flex items-center gap-1.5 text-[13px] text-[#f2cf84]">
                      {item.pickTimerSeconds && <Clock className="h-3.5 w-3.5" />}
                      {open ? item.badge : 'Não existe nesta coleção'}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-slate-300">{item.description}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="space-y-6">
          <section>
            <SectionTitle>Rivais da mesa</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {LIMITED_BOT_SKILLS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={skill === item.id}
                  onClick={() => {
                    playSfx('CLICK');
                    setSkill(item.id);
                  }}
                  className={`h-12 rounded-xl font-display text-sm font-bold ring-1 ${skill === item.id ? 'bg-[#f2cf84] text-[#140e04] ring-[#f2cf84]' : 'bg-[#10141d] text-slate-200 ring-white/[0.07] hover:ring-white/30'}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-slate-300">{rivals.subtitle}</p>
          </section>

          <section className={PANEL}>
            <SectionTitle>Como escolher bem</SectionTitle>
            <ol className="space-y-2.5 text-sm leading-relaxed text-slate-200">
              <li>Nas primeiras escolhas, pegue a carta mais forte, de qualquer cor.</li>
              <li>Depois da quinta ou sexta, feche em duas cores.</li>
              <li>Prefira remoções e criaturas que voam a cartas de efeito raro.</li>
              <li>Junte pelo menos seis jogadas de custo 1 e 2.</li>
              <li>O deck final leva 23 cartas e 17 terrenos. Terrenos básicos são grátis.</li>
            </ol>
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0a0d13]/95">
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-4 px-4 py-3">
          <p className="min-w-0 text-sm text-slate-300">
            <strong className="block truncate font-display text-base text-white">{expansion.name}</strong>
            <span className="block truncate">
              {mode.name}, {mode.isSealed ? 6 * DRAFT_CARDS_PER_PACK : 3 * DRAFT_CARDS_PER_PACK} cartas
            </span>
          </p>
          <GameButton variant="primary" size="lg" className="shrink-0" onClick={() => onStart(mode.id, skill, expansion.id)}>
            <PackageOpen className="h-4 w-4" />
            Abrir boosters
          </GameButton>
        </div>
      </div>
    </div>
  );
}
