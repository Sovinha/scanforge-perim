'use client';

import Link from 'next/link';
import { claimStoryBoosters, describeCareerEditionPrize, getCareerEdition, getStoryBoosterClaims, getStoryChapterEdition, isCareerEditionAllowed, type CareerSave } from '@/engine/career';
import { getStoryResume, STORY_CHAPTER_TOTAL } from '@/engine/story/storyProgress';
import { playSfx } from '@/engine/sfx';
import { useGameStore } from '@/store/useGameStore';
import { GameButton } from '@/components/ui/GameControls';
import { BoosterPack } from './BoosterPack';
import { PANEL, SectionTitle } from './careerUi';

/** Story wins waiting to become boosters of the era they belong to. */
export function StoryExchange({ save, onSave, notify }: { save: CareerSave; onSave: (next: CareerSave) => void; notify: (message: string) => void }) {
  const done = useGameStore((s) => s.completedStoryChapterIds);
  const claims = getStoryBoosterClaims(save, done);
  const packs = new Map<string, number>();
  let free = 0;
  for (const { setCode } of claims) {
    if (isCareerEditionAllowed(setCode, save.formatId)) packs.set(setCode, (packs.get(setCode) ?? 0) + 1);
    else free += 1;
  }
  const total = claims.length;
  const next = done.length < STORY_CHAPTER_TOTAL ? getStoryResume(done).chapter : null;

  return (
    <section className={PANEL}>
      <SectionTitle aside={`${done.length} de ${STORY_CHAPTER_TOTAL} capítulos`}>Boosters da história</SectionTitle>
      {total > 0 ? (
        <>
          <ul className="flex flex-wrap gap-3">
            {[...packs].map(([code, qty]) => {
              const entry = getCareerEdition(code);
              return (
                entry && (
                  <li key={code} className="w-20 sm:w-24">
                    <BoosterPack entry={entry} />
                    {qty > 1 && <span className="mt-1 block text-center text-sm font-semibold text-white">{qty} boosters</span>}
                  </li>
                )
              );
            })}
          </ul>
          {free > 0 && (
            <p className={`text-sm leading-relaxed text-slate-200 ${packs.size > 0 ? 'mt-4' : ''}`}>
              {free === 1 ? '1 booster à sua escolha' : `${free} boosters à sua escolha`}: a edição do capítulo não vale no seu formato, então você abre a que quiser entre as que valem.
            </p>
          )}
          <GameButton
            variant="primary"
            className="mt-4"
            onClick={() => {
              playSfx('QUEST_CLAIM');
              onSave(claimStoryBoosters(save, done));
              notify(total === 1 ? 'Booster da história recebido.' : `${total} boosters da história recebidos.`);
            }}
          >
            {total === 1 ? 'Trocar vitória por 1 booster' : `Trocar vitórias por ${total} boosters`}
          </GameButton>
        </>
      ) : next ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-sm leading-relaxed text-slate-200">
            Vença &quot;{next.title}&quot; na história e troque a vitória por um {describeCareerEditionPrize(getStoryChapterEdition(next.id) ?? '', save.formatId)}. Terminar uma
            era vale mais um.
          </p>
          <Link href="/story" className="rounded-lg bg-white/10 px-4 py-2.5 font-display text-sm font-bold text-white hover:bg-white/20">
            Ir para a história
          </Link>
        </div>
      ) : (
        <p className="text-sm text-slate-200">Você terminou a história e já trocou todas as vitórias.</p>
      )}
    </section>
  );
}
