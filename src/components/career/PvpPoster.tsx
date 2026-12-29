'use client';

import { useRouter } from 'next/navigation';
import { Swords } from 'lucide-react';
import { CAREER_PVP_DAILY, getCareerPvp, getCareerPvpGold, type CareerSave } from '@/engine/career';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { GameButton } from '@/components/ui/GameControls';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { Gold } from './careerUi';

/** Way to the duels against other careers. */
export function PvpPoster({ save }: { save: CareerSave }) {
  const router = useRouter();
  const { left, booster, wins, losses } = getCareerPvp(save);
  return (
    <section data-mana="R" className="mtg-frame relative isolate overflow-hidden p-4 sm:p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName('Fight to the Death')} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30" />
      <NamePlate aside={wins + losses > 0 ? `${wins}V ${losses}D` : `${CAREER_PVP_DAILY} por dia`}>Duelos contra jogadores</NamePlate>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 max-w-xl">
          <p className="font-display text-lg font-bold text-white">Sua carreira contra a de outra pessoa</p>
          <p className="text-[15px] leading-snug text-slate-200">
            {left > 0 ? (
              <>
                {left === 1 ? 'Falta 1 duelo valendo' : `Faltam ${left} duelos valendo`} hoje. Vitória paga <Gold value={getCareerPvpGold(save)} />
                {booster && ' e a primeira do dia dá um booster'}.
              </>
            ) : (
              'Os duelos valendo de hoje acabaram. Ainda dá para jogar por diversão.'
            )}
          </p>
        </div>
        <GameButton variant="primary" size="lg" onClick={() => router.push('/pvp?career=1')}>
          <Swords className="h-4 w-4" aria-hidden="true" /> Procurar adversário
        </GameButton>
      </div>
    </section>
  );
}
