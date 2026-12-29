'use client';

import { Check, Lock, Sparkles } from 'lucide-react';
import {
  CAREER_LEAGUES,
  CAREER_RIFT_FLOORS,
  describeTableEffects,
  getCareerEventLock,
  getCareerEventOpponent,
  getCareerEventTerms,
  getCareerRiftEffects,
  getCareerRiftEvent,
  getCareerRiftFloor,
  rateCareerOpponent,
  type CareerSave,
} from '@/engine/career';
import { formatStars, type TableEffects } from '@/engine/towerModifiers';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { GameButton } from '@/components/ui/GameControls';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { RewardChips } from './careerUi';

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

/** Weekly climb of the career: the tower's table effects against career decks. */
export function RiftPoster({ save, onStart }: { save: CareerSave; onStart: (eventId: string) => void }) {
  const event = getCareerRiftEvent(save);
  const done = getCareerRiftFloor(save);
  const league = CAREER_LEAGUES[save.league ?? 0]?.prizeMultiplier ?? 1;
  const lock = event && getCareerEventLock(save, event);
  const terms = event && getCareerEventTerms(save, event);
  const opponent = event && getCareerEventOpponent(save, event);
  const effects = event && getCareerRiftEffects(save, event);
  const poor = terms ? save.gold < terms.entryCost : false;
  return (
    <section data-mana="B" className="mtg-frame relative isolate overflow-hidden p-4 sm:p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName('Command Tower')} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" />
      <NamePlate aside={event ? 'Uma subida nova por semana' : 'Subida completa'}>Porta da Torre</NamePlate>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-200">
        Cinco andares com as regras malucas da Torre, jogados com o seu deck da carreira. Perder não derruba você: é só pagar e tentar de novo.
      </p>

      <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {CAREER_RIFT_FLOORS.map((floor, i) => (
          <li
            key={floor.fee}
            className={`rounded-lg px-3 py-2 ${
              i < done ? 'bg-[#f2cf84] text-[#140e04]' : i === done ? 'bg-black/70 text-white ring-2 ring-[#f2cf84]' : 'bg-black/55 text-slate-300'
            }`}
          >
            <span className="flex items-center justify-between font-display text-base font-bold">
              Andar {i + 1}
              {i < done && <Check className="h-4 w-4" aria-label="Vencido" />}
            </span>
            {i >= done && <RewardChips reward={{ gold: Math.round(floor.gold * league), boosters: floor.boosters }} className="!gap-2 text-sm" />}
          </li>
        ))}
      </ol>

      {event && terms && opponent && effects ? (
        lock ? (
          <p className="mt-4 flex items-center gap-2 text-[15px] text-slate-200">
            <Lock className="h-5 w-5 shrink-0" aria-hidden="true" /> {lock}
          </p>
        ) : (
          <>
            <TableEffectList effects={effects} className="mt-4" />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getCharacterPortraitUrl(opponent.id, opponent.portrait)} alt="" loading="lazy" className="h-14 w-14 rounded-full object-cover object-top ring-2 ring-[#c99a45]/70" />
                <div>
                  <p className="font-display text-lg font-bold text-white">{opponent.name}</p>
                  <p className="text-[13px] text-slate-300">Guarda o andar {done + 1}. Continua o mesmo até você vencer.</p>
                </div>
                <PowerBadge size="sm" value={rateCareerOpponent(opponent, save.formatId).overall} />
              </div>
              <GameButton variant={poor ? 'secondary' : 'primary'} size="lg" disabled={poor} onClick={() => onStart(event.id)}>
                <Sparkles className="h-4 w-4" />
                {poor ? `Faltam ${terms.entryCost - save.gold} Gold` : `Subir por ${terms.entryCost}`}
              </GameButton>
            </div>
          </>
        )
      ) : (
        <p className="mt-4 text-[15px] text-[#f2cf84]">Você chegou ao topo. A porta volta na próxima semana, com outros efeitos.</p>
      )}
    </section>
  );
}
