'use client';

import { useMemo, useState } from 'react';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getDynamicCardRecord } from '@/engine/dynamicCards';
import { getAlbumMilestones, getAlbumTotal, getCareerAlbum, getCareerEdition, getUnclaimedAlbumMilestones, isCareerEditionAllowed, type CareerSave } from '@/engine/career';
import { getScryfallCardImageUrl } from '@/engine/scryfallArt';
import { PageHero } from '@/components/ui/PageHero';
import { GameButton } from '@/components/ui/GameControls';
import { CareerDialog } from './CareerDialog';
import { getEditionArtUrl } from './editionArt';
import { ProgressBar, RewardChips, SectionTitle } from './careerUi';

interface CareerAlbumProps {
  save: CareerSave;
  onClaim: (setCode: string) => void;
  onBrowseBoosters: () => void;
}

export function CareerAlbum({ save, onClaim, onBrowseBoosters }: CareerAlbumProps) {
  const [openCode, setOpenCode] = useState<string | null>(null);
  const pages = useMemo(
    () =>
      [...getCareerAlbum(save)]
        .map(([code, ids]) => ({ code, ids, entry: getCareerEdition(code), ready: getUnclaimedAlbumMilestones(save, code, ids.length) }))
        // Loose cards of editions the format does not sell are no page to fill.
        .filter((p) => p.entry && (isCareerEditionAllowed(p.code, save.formatId) || p.ids.length >= (getAlbumMilestones(p.code, save.formatId)[0]?.cards ?? Infinity)))
        .sort((a, b) => b.ready.length - a.ready.length || b.ids.length - a.ids.length),
    [save]
  );
  const total = Object.keys(save.collection).length;
  const page = pages.find((p) => p.code === openCode);

  return (
    <div className="space-y-6">
      <PageHero
        art="Library of Alexandria"
        title="Álbum"
        artPosition="50% 60%"
        description={`${total} cartas diferentes em ${pages.length} ${pages.length === 1 ? 'edição' : 'edições'}. Cada edição paga prêmios pelo caminho e um maior quando você completa.`}
      />
      <section>
        <SectionTitle>Suas edições</SectionTitle>
        {pages.length === 0 ? (
          <div className="flex flex-col items-start gap-4 py-6">
            <p className="text-sm text-slate-300">Abra um booster para começar a primeira página.</p>
            <GameButton variant="primary" onClick={onBrowseBoosters}>Ver boosters</GameButton>
          </div>
        ) : (
          <div className="stagger grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {pages.map(({ code, ids, entry, ready }) => {
              const next = getAlbumMilestones(code, save.formatId).find((m) => m.cards > ids.length);
              const total = Math.max(ids.length, getAlbumTotal(code, save.formatId));
              return (
                <article key={code} className="art-tile is-live flex min-h-[210px] flex-col justify-end p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={getEditionArtUrl(code)} alt="" loading="lazy" decoding="async" className="art-tile-img" />
                  <button type="button" onClick={() => setOpenCode(code)} className="text-left after:absolute after:inset-0">
                    <span className="block font-display text-base font-bold leading-tight text-[#fbeecb]">{entry!.name}</span>
                    <span className="text-[13px] text-slate-300">
                      {ids.length === total ? `Completa, com ${total} cartas` : `${ids.length} de ${total} cartas`}
                    </span>
                  </button>
                  <div className="mt-2.5">
                    {ready.length > 0 ? (
                      <GameButton variant="primary" size="sm" className="claim-glow relative z-10 w-full" onClick={() => onClaim(code)}>
                        Coletar prêmio do álbum
                      </GameButton>
                    ) : next ? (
                      <>
                        <ProgressBar value={ids.length} max={next.cards} label={`Até ${next.cards} cartas`} className="h-1.5" />
                        <p className="mt-2 flex justify-between text-[13px] text-slate-300">
                          {next.full ? 'Edição completa' : `Com ${next.cards} cartas`}
                          <RewardChips reward={next.reward} />
                        </p>
                      </>
                    ) : (
                      <p className="text-[13px] text-emerald-300">Todos os prêmios coletados</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {page && (
        <CareerDialog title={page.entry!.name} onClose={() => setOpenCode(null)} wide>
          <p className="mb-4 text-sm text-slate-300">O total conta só as cartas que saem nos seus boosters: as que o jogo aceita e o seu formato permite.</p>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
            {page.ids.map((id) => {
              const name = CARDS_BY_ID.get(id)?.name ?? getDynamicCardRecord(id)?.exactName ?? id;
              const url = getScryfallCardImageUrl(id, 'normal');
              const qty = save.collection[id] ?? 0;
              return (
                <li key={id}>
                  <div className="aspect-[5/7] overflow-hidden rounded-[5%] bg-panel-2">
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center p-2 text-center text-sm">{name}</span>
                    )}
                  </div>
                  <p className="mt-1 text-center text-[13px] text-slate-400">{qty} {qty === 1 ? 'cópia' : 'cópias'}</p>
                </li>
              );
            })}
          </ul>
        </CareerDialog>
      )}
    </div>
  );
}
