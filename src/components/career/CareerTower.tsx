'use client';

import { useState } from 'react';
import { Check, Heart, Layers, RotateCcw, Swords } from 'lucide-react';
import {
  CAREER_TOWER_FLOORS,
  CAREER_TOWER_STRATA,
  describeCareerBoon,
  getCareerDeckPower,
  getCareerEventTerms,
  getCareerTowerEffects,
  getCareerTowerEvent,
  getCareerTowerExtraLife,
  getCareerTowerFloor,
  getCareerTowerOpponent,
  getCareerTowerProgress,
  getNextCareerBoons,
  rateCareerOpponent,
  type CareerSave,
} from '@/engine/career';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { GameButton } from '@/components/ui/GameControls';
import { PageHero } from '@/components/ui/PageHero';
import { TableEffectList } from './TowerPoster';
import { Gold, PANEL, ProgressBar, SectionTitle, Stars } from './careerUi';

interface CareerTowerProps {
  save: CareerSave;
  onStart: (eventId: string) => void;
  onResumeMatch: () => void;
  onRestart: () => void;
  onOpenDeck: () => void;
}

/** The long challenge of the career: fifty guardians against the career deck. */
export function CareerTower({ save, onStart, onResumeMatch, onRestart, onOpenDeck }: CareerTowerProps) {
  const beaten = getCareerTowerProgress(save);
  const event = getCareerTowerEvent(save);
  const [block, setBlock] = useState(() => Math.floor(Math.min(beaten, CAREER_TOWER_FLOORS - 1) / 10));
  const floors = Array.from({ length: 10 }, (_, i) => getCareerTowerFloor(block * 10 + 10 - i));
  const stratum = CAREER_TOWER_STRATA[Math.floor(Math.min(beaten, CAREER_TOWER_FLOORS - 1) / 10)];
  const clears = save.tower?.clears ?? 0;

  return (
    <div className="space-y-6">
      <PageHero
        art={stratum.art}
        title="Torre do Éter"
        description="Cinquenta guardiões, um por andar, contra o seu deck da carreira. Cada andar vencido deixa um bônus para a sua próxima vitória fora da Torre."
      >
        <div className="max-w-xl">
          <p className="mb-1.5 flex justify-between text-sm text-slate-200">
            <span className="font-display font-bold text-white">{beaten} de {CAREER_TOWER_FLOORS} andares</span>
            <span>
              Recorde: {save.tower?.best ?? 0}
              {clears > 0 && `, ${clears} ${clears === 1 ? 'subida completa' : 'subidas completas'}`}
            </span>
          </p>
          <ProgressBar value={beaten} max={CAREER_TOWER_FLOORS} label="Andares vencidos" className="h-2.5" />
        </div>
      </PageHero>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-5">
          {event ? (
            <NextGuardian save={save} onStart={onStart} onResumeMatch={onResumeMatch} onOpenDeck={onOpenDeck} />
          ) : (
            <section className={PANEL}>
              <h2 className="font-display text-2xl font-extrabold text-[#fbeecb]">Você venceu a Torre</h2>
              <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-slate-200">
                Numa nova subida os guardiões voltam com decks melhores e mais vida, e os bônus podem ser ganhos outra vez.
              </p>
              <GameButton variant="primary" size="lg" className="mt-4" onClick={() => { setBlock(0); onRestart(); }}>
                <RotateCcw className="h-4 w-4" /> Começar nova subida
              </GameButton>
            </section>
          )}
          <StoredBoons save={save} />
        </div>

        <aside className={PANEL}>
          <SectionTitle aside={`${block * 10 + 1} a ${block * 10 + 10}`}>{CAREER_TOWER_STRATA[block].name}</SectionTitle>
          <div role="group" aria-label="Blocos da Torre" className="mb-3 grid grid-cols-5 gap-1.5">
            {CAREER_TOWER_STRATA.map(({ name }, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={i === block}
                aria-label={`Andares ${i * 10 + 1} a ${i * 10 + 10}: ${name}`}
                onClick={() => setBlock(i)}
                className={`h-11 rounded-lg font-display text-[15px] font-bold tabular-nums transition ${
                  i === block ? 'bg-[#f2cf84] text-[#140e04]' : 'bg-black/45 text-slate-200 hover:bg-white/10'
                }`}
              >
                {i * 10 + 10}
              </button>
            ))}
          </div>
          <ol className="space-y-1">
            {floors.map(({ floor, guardian, boss, boon }) => {
              const done = floor <= beaten;
              const here = floor === beaten + 1;
              return (
                <li
                  key={floor}
                  aria-current={here ? 'step' : undefined}
                  className={`flex items-center gap-3 rounded-lg px-2 py-1.5 ${here ? 'bg-[#f2cf84]/15 ring-1 ring-[#f2cf84]/70' : ''}`}
                >
                  <span className={`w-6 shrink-0 text-right font-display text-sm font-bold tabular-nums ${here ? 'text-[#f2cf84]' : 'text-slate-400'}`}>{floor}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getCharacterPortraitUrl(guardian.id, guardian.portrait)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className={`h-11 w-11 shrink-0 rounded-md object-cover object-top ${done ? 'opacity-40' : ''} ${boss ? 'ring-2 ring-rose-500' : ''}`}
                  />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className={`block truncate text-[15px] font-semibold ${done ? 'text-slate-400' : 'text-white'}`}>
                      {guardian.name}
                      {boss && <span className="ml-1.5 text-[13px] font-bold text-rose-300">Chefe</span>}
                    </span>
                    <span className="block text-[13px] text-slate-300">{guardian.style}</span>
                    <span className={`block text-[13px] ${done ? 'text-slate-400' : 'text-[#f2cf84]'}`}>{describeCareerBoon(boon)}</span>
                  </span>
                  {done && <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Vencido" />}
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}

function NextGuardian({ save, onStart, onResumeMatch, onOpenDeck }: Omit<CareerTowerProps, 'onRestart'>) {
  const event = getCareerTowerEvent(save);
  if (!event) return null;
  const floor = getCareerTowerFloor(getCareerTowerProgress(save) + 1);
  const terms = getCareerEventTerms(save, event);
  const guardian = getCareerTowerOpponent(save, event);
  const rating = rateCareerOpponent(guardian, save.formatId);
  const effects = getCareerTowerEffects(save, event);
  const extraLife = getCareerTowerExtraLife(save, event) ?? 0;
  const baseLife = save.formatId === 'COMMANDER' ? 40 : 20;
  const poor = save.gold < terms.entryCost;
  return (
    <>
      <section className="art-tile flex min-h-[440px] flex-col justify-end p-5 sm:p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getCharacterPortraitUrl(guardian.id, guardian.portrait)} alt="" decoding="async" className="art-tile-img" />
        <p className={`font-display text-[15px] font-bold ${floor.boss ? 'text-rose-300' : 'text-[#f2cf84]'}`}>
          Andar {floor.floor}{floor.boss && ', chefe do bloco'}
        </p>
        <h2 className="font-display text-3xl font-extrabold text-white sm:text-4xl">{guardian.name}</h2>
        <p className="text-[15px] text-slate-200">{guardian.title}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] text-slate-200">
          <PowerBadge value={rating.overall} />
          <span className="flex items-center gap-1.5">
            {rating.shape.colors.map((c) => <MtgManaIcon key={c} color={c} size="md" />)}
            {guardian.style}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Heart className="h-4 w-4 text-rose-400" aria-hidden="true" /> {baseLife + extraLife} de vida
          </span>
          <Stars value={terms.difficulty} />
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-100">
          Vencer paga <Gold value={terms.rewardGold} /> agora e guarda <strong className="text-[#f2cf84]">{describeCareerBoon(floor.boon)}</strong> para a próxima vitória fora da Torre.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {save.pendingMatch ? (
            <GameButton variant="primary" size="lg" onClick={onResumeMatch}>
              <Swords className="h-4 w-4" /> Continuar: {save.pendingMatch.label}
            </GameButton>
          ) : (
            <GameButton variant={poor ? 'secondary' : 'primary'} size="lg" disabled={poor} onClick={() => onStart(event.id)}>
              <Swords className="h-4 w-4" />
              {poor ? `Faltam ${terms.entryCost - save.gold} Gold` : `Enfrentar por ${terms.entryCost}`}
            </GameButton>
          )}
          <GameButton size="lg" onClick={onOpenDeck}>
            <Layers className="h-4 w-4" /> Ajustar deck ({getCareerDeckPower(save)})
          </GameButton>
        </div>
      </section>
      {effects && (
        <section>
          <SectionTitle>Regras desta mesa</SectionTitle>
          <TableEffectList effects={effects} />
          <p className="mt-2.5 text-[15px] text-slate-300">Continuam as mesmas até você vencer. Perder custa só a taxa, você não desce de andar.</p>
        </section>
      )}
    </>
  );
}

function StoredBoons({ save }: { save: CareerSave }) {
  const next = getNextCareerBoons(save);
  const rest = (save.boons ?? []).filter((b) => !next.includes(b));
  return (
    <section className={PANEL}>
      <SectionTitle aside={next.length + rest.length > 0 ? `${next.length + rest.length} guardados` : undefined}>Bônus para fora da Torre</SectionTitle>
      {next.length === 0 ? (
        <p className="text-[15px] leading-relaxed text-slate-200">Nenhum guardado. Vença um andar e o bônus dele cai na sua próxima vitória no circuito, na copa, num amistoso ou contra um chefe da história.</p>
      ) : (
        <>
          <p className="mb-3 text-[15px] text-slate-200">Sua próxima vitória fora da Torre usa estes. Se perder, eles continuam aqui.</p>
          <ul className="flex flex-wrap gap-2">
            {next.map((b) => (
              <li key={b.kind} className="rounded-lg bg-[#f2cf84] px-3 py-2 font-display text-[15px] font-bold text-[#140e04]">{describeCareerBoon(b)}</li>
            ))}
          </ul>
          {rest.length > 0 && (
            <>
              <p className="mb-2 mt-4 text-[15px] text-slate-300">Para as vitórias seguintes, um de cada tipo por vez:</p>
              <ul className="flex flex-wrap gap-2">
                {rest.map((b, i) => (
                  <li key={i} className="rounded-lg bg-black/45 px-3 py-1.5 text-sm text-slate-100 ring-1 ring-white/10">{describeCareerBoon(b)}</li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
