'use client';

import { ArrowUp, Sparkles } from 'lucide-react';
import {
  CAREER_TOWER_FLOORS,
  describeCareerBoon,
  describeTableEffects,
  getCareerTowerFloor,
  getCareerTowerProgress,
  getNextCareerBoons,
  type CareerBoon,
  type CareerSave,
} from '@/engine/career';
import { formatStars, type TableEffects } from '@/engine/towerModifiers';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { GameButton } from '@/components/ui/GameControls';
import { NamePlate } from '@/components/ui/ManaPentagon';

/** "+10% de Gold e 1 booster" */
export function listBoons(boons: ReadonlyArray<CareerBoon>): string {
  const texts = boons.map(describeCareerBoon);
  return texts.length < 2 ? texts.join('') : `${texts.slice(0, -1).join(', ')} e ${texts.at(-1)}`;
}

/** The two effects known before the duel, and the reminder of the secret one. */
export function TableEffectList({ effects, className = '' }: { effects: TableEffects; className?: string }) {
  return (
    <ul className={`grid gap-2 text-left sm:grid-cols-3 ${className}`}>
      {describeTableEffects(effects).map((effect) => (
        <li key={effect.name} data-mana={effect.good ? 'G' : 'R'} className="mtg-frame p-3">
          <p className="text-[13px] text-slate-300">{effect.mine ? 'Em você' : 'No rival'}</p>
          <p className="font-display text-base font-bold text-white">
            {effect.name} <span className="text-[#f2cf84]" aria-label={`força ${effect.rank}`}>{formatStars(effect.rank)}</span>
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-slate-200">{effect.text}.</p>
        </li>
      ))}
      <li data-mana="B" className="mtg-frame p-3">
        <p className="text-[13px] text-slate-300">Surpresa</p>
        <p className="font-display text-base font-bold text-white">Anomalia</p>
        <p className="mt-0.5 text-[13px] leading-snug text-slate-200">Um terceiro efeito cai no meio do duelo, em qualquer um dos dois.</p>
      </li>
    </ul>
  );
}

/** What the next win outside the tower will pay on top of its prize. */
export function NextWinBonus({ save, className = '' }: { save: CareerSave; className?: string }) {
  const next = getNextCareerBoons(save);
  if (next.length === 0) return null;
  const waiting = (save.boons?.length ?? 0) - next.length;
  return (
    <p className={`flex items-start gap-2 rounded-lg bg-[#2a2112] px-4 py-2.5 text-left text-[15px] leading-snug text-[#f6e4ba] ring-1 ring-[#f2cf84]/40 ${className}`}>
      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#f2cf84]" aria-hidden="true" />
      <span>
        Bônus da Torre na próxima vitória: <strong className="text-white">{listBoons(next)}</strong>
        {waiting > 0 && `. Mais ${waiting} ${waiting === 1 ? 'guardado' : 'guardados'} para as seguintes`}.
      </span>
    </p>
  );
}

/** Invitation to the tower shown at the arena and on the season page. */
export function TowerPoster({ save, onOpen }: { save: CareerSave; onOpen: () => void }) {
  const beaten = getCareerTowerProgress(save);
  const top = beaten >= CAREER_TOWER_FLOORS;
  const next = getCareerTowerFloor(beaten + 1);
  return (
    <section data-mana="B" className="mtg-frame relative isolate overflow-hidden p-4 sm:p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName(next.stratum.art)} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30" />
      <NamePlate aside={`${beaten} de ${CAREER_TOWER_FLOORS} andares`}>Torre do Éter</NamePlate>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getCharacterPortraitUrl(next.guardian.id, next.guardian.portrait)} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-full object-cover object-top ring-2 ring-[#c99a45]/70" />
          <div className="min-w-0">
            <p className="font-display text-lg font-bold text-white">{top ? 'Você chegou ao topo' : `Andar ${next.floor}: ${next.guardian.name}`}</p>
            <p className="text-[15px] text-slate-200">
              {top ? 'Os guardiões aceitam uma nova subida, mais fortes.' : <>Vencer deixa um bônus: <strong className="text-[#f2cf84]">{describeCareerBoon(next.boon)}</strong></>}
            </p>
          </div>
        </div>
        <GameButton variant="primary" size="lg" onClick={onOpen}>
          <ArrowUp className="h-4 w-4" /> Ir para a Torre
        </GameButton>
      </div>
    </section>
  );
}
