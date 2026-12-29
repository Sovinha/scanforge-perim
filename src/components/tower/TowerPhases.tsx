'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Coins, Dices, FlaskConical, Heart, Scissors, Swords } from 'lucide-react';
import { CARDS_BY_ID } from '@/engine/catalog';
import {
  TOWER_EVENTS_BY_ID,
  TOWER_MAX_RELICS,
  TOWER_MIN_DECK,
  TOWER_RELICS_BY_ID,
  computeRelicTotals,
  getTowerEncounter,
  getTowerEventOptions,
  type TowerMetaRecord,
  type TowerRunState,
} from '@/engine/roguelikeTower';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { CareerDialog } from '@/components/career/CareerDialog';
import { PANEL, SectionTitle } from '@/components/career/careerUi';
import { STORY_STYLE } from '@/engine/story/storyProgress';
import { RulesText } from '@/components/deckbuilder/deckUi';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { GameButton } from '@/components/ui/GameControls';
import { TowerDeck, towerDeckSize } from './TowerHud';
import { NODE_COLOR, NODE_LABEL, RelicPlate } from './towerUi';

const REROLL_PRICE = 12;
const HEAL_PRICE = 20;
const REMOVE_PRICE = 25;

export function TowerFloor({ run }: { run: TowerRunState }) {
  const router = useRouter();
  const enemy = getTowerEncounter(run.floor);
  const totals = computeRelicTotals(run.relicIds);
  const bonus = enemy.kind === 'NORMAL' ? 0 : totals.bossExtraHp;
  const first = Math.floor((run.floor - 1) / 10) * 10 + 1;
  const style = STORY_STYLE[enemy.enemyProfile];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
      <section className="art-tile flex min-h-[460px] flex-col justify-end p-5 sm:p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getCharacterPortraitUrl(`tower-${enemy.floor}`, enemy.enemyPortraitScryfall)} alt="" className="art-tile-img" />
        {run.lastEventMessage && (
          <p role="status" className="mb-auto max-w-xl self-start rounded-lg bg-well/90 px-4 py-2.5 text-sm text-[#f6e4ba]">
            {run.lastEventMessage}
          </p>
        )}
        <p className="font-display text-sm font-bold" style={{ color: NODE_COLOR[enemy.kind] }}>
          {enemy.enemyTitle}
        </p>
        <h2 className="font-display text-3xl font-extrabold text-white sm:text-4xl">{enemy.enemyName}</h2>
        <dl className="mt-3 flex flex-wrap gap-x-7 gap-y-2 text-sm text-slate-300">
          <div>
            <dd className="font-display text-lg font-bold text-white">
              {run.hp + bonus} contra {20 + enemy.enemyLifeBonus}
            </dd>
            <dt>vida{bonus > 0 && `, já com os ${bonus} da Coroa`}</dt>
          </div>
          <div>
            <dd className="font-display text-lg font-bold text-white">{enemy.difficulty} de 6</dd>
            <dt>dificuldade</dt>
          </div>
          <div>
            <dd className="font-display text-lg font-bold text-[#f2cf84]">{Math.round(enemy.rewardCoinsBase * totals.goldMult)}</dd>
            <dt>moedas pela vitória</dt>
          </div>
        </dl>
        <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-slate-200">
          {enemy.blindName ? `${enemy.blindName}: ${enemy.blindDesc} ` : ''}
          {style.tip}
        </p>
        <div className="mt-5">
          <GameButton
            variant="primary"
            size="lg"
            onClick={() => {
              playSfx('ATTACK');
              router.push('/duel?towerMode=1');
            }}
          >
            <Swords className="h-4 w-4" /> Enfrentar
          </GameButton>
        </div>
        <p className="mt-4 text-[13px] text-slate-300">
          Cada duelo sorteia um efeito para você e um para o rival. No turno 5, ou quando alguém cai à metade da vida, entra um terceiro.
        </p>
      </section>

      <aside className={PANEL}>
        <SectionTitle>{enemy.stratumName}</SectionTitle>
        <ol className="space-y-0.5">
          {Array.from({ length: 10 }, (_, i) => first + 9 - i).map((floor) => {
            const node = getTowerEncounter(floor);
            const here = floor === run.floor;
            const done = floor < run.floor;
            return (
              <li
                key={floor}
                aria-current={here ? 'step' : undefined}
                className={`flex items-center gap-3 rounded-lg px-2 py-1.5 ${here ? 'bg-[#f2cf84]/14 ring-1 ring-[#f2cf84]/70' : ''}`}
              >
                <span className={`w-7 text-right font-display text-sm font-bold tabular-nums ${here ? 'text-[#f2cf84]' : 'text-slate-500'}`}>{floor}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getCharacterPortraitUrl(`tower-${floor}`, node.enemyPortraitScryfall)}
                  alt=""
                  loading="lazy"
                  className={`h-9 w-9 rounded-md object-cover ${done ? 'opacity-40' : ''}`}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm ${done ? 'text-slate-500' : 'text-slate-100'}`}>{node.enemyName}</span>
                  {node.kind !== 'NORMAL' && (
                    <span className="block text-[13px]" style={{ color: NODE_COLOR[node.kind] }}>
                      {NODE_LABEL[node.kind]}
                    </span>
                  )}
                </span>
                {done && <Check className="h-4 w-4 text-emerald-400" aria-label="Vencido" />}
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );
}

export function TowerEvent({ run, onChoose }: { run: TowerRunState; onChoose: (choice: 'A' | 'B') => void }) {
  const room = TOWER_EVENTS_BY_ID.get(run.activeEventId ?? '');
  const options = getTowerEventOptions(run);
  if (!room || !options) return null;
  return (
    <section className="art-tile mx-auto flex min-h-[520px] max-w-4xl flex-col justify-end p-5 sm:p-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getScryfallArtCropByExactName(room.art)} alt="" className="art-tile-img" />
      <p className="text-sm text-[#f2cf84]">Antes do andar {run.floor}</p>
      <h2 className="font-display text-3xl font-extrabold text-white">{room.title}</h2>
      <p className="mt-2 max-w-[60ch] text-base leading-relaxed text-slate-100">{room.description}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {(['A', 'B'] as const).map((id) => {
          const option = options[id];
          return (
            <button
              key={id}
              type="button"
              disabled={Boolean(option.blocked)}
              onClick={() => {
                playSfx('QUEST_CLAIM');
                onChoose(id);
              }}
              className="rounded-xl bg-well/92 p-4 text-left ring-1 ring-[#f2cf84]/40 transition enabled:hover:bg-[#1b1710] enabled:hover:ring-[#f2cf84] disabled:ring-white/10"
            >
              <strong className={`block font-display text-lg ${option.blocked ? 'text-slate-400' : 'text-[#f6e4ba]'}`}>{option.label}</strong>
              <span className="mt-1 block text-sm leading-relaxed text-slate-200">{option.detail}</span>
              {option.blocked && <span className="mt-1.5 block text-sm text-rose-200">{option.blocked}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function TowerReward({
  run,
  onPick,
  onSkip,
  onReroll,
}: {
  run: TowerRunState;
  onPick: (cardId: string) => void;
  onSkip: () => void;
  onReroll: () => void;
}) {
  const won = run.lastRewardSummary?.floorCleared === run.floor ? run.lastRewardSummary : undefined;
  const totals = computeRelicTotals(run.relicIds);
  const owed = run.bonusDrafts ?? 0;
  const free = run.draftFreeRerollsLeft > 0;
  return (
    <section className="space-y-5">
      {won && (
        <div className={`${PANEL} flex flex-wrap items-center gap-x-8 gap-y-3`}>
          <h2 className="font-display text-xl font-extrabold text-emerald-300">Andar {won.floorCleared} vencido</h2>
          <p className="text-sm text-slate-300">
            <strong className="font-display text-lg text-white">{won.scoreAdded} pontos</strong> ({won.chips} vezes {won.mult.toLocaleString('pt-BR')})
          </p>
          <p className="inline-flex items-center gap-1.5 text-sm text-slate-300">
            <Coins className="h-4 w-4 text-[#f2cf84]" />
            <strong className="font-display text-lg text-white">{won.coinsAdded}</strong> moedas
            {won.interestAdded > 0 && `, ${won.interestAdded} pelas que você guardou`}
          </p>
          <p className="inline-flex items-center gap-1.5 text-sm text-slate-300">
            <Heart className="h-4 w-4 text-rose-400" />
            cura de até <strong className="font-display text-lg text-white">{won.healed}</strong>
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#fbeecb]">Escolha uma carta para o deck</h2>
          <p className="mt-1 text-sm text-slate-300">
            {totals.duplicateDraft && 'O Espelho de Kiki-Jiki põe duas cópias. '}
            {owed > 0
              ? `Depois desta, ainda ${owed === 1 ? 'falta 1 escolha' : `faltam ${owed} escolhas`} antes da loja.`
              : 'Pelo menos duas combinam com as cores do seu deck.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <GameButton disabled={!free && run.coins < REROLL_PRICE} onClick={onReroll}>
            <Dices className="h-4 w-4" />
            {free ? 'Trocar as três, grátis' : `Trocar as três por ${REROLL_PRICE}`}
          </GameButton>
          <GameButton variant="ghost" onClick={onSkip}>
            <Coins className="h-4 w-4" /> Pular e ganhar 15
          </GameButton>
        </div>
      </div>

      <ul key={run.draftOptions.join()} className="modal-pop grid gap-5 sm:grid-cols-3">
        {run.draftOptions.map((id) => {
          const card = CARDS_BY_ID.get(id);
          if (!card) return null;
          const have = run.deckEntries.find((e) => e.cardId === id)?.qty ?? 0;
          return (
            <li key={id} className={`${PANEL} flex gap-4 sm:flex-col sm:items-center`}>
              <div className="w-36 shrink-0 sm:w-full sm:max-w-[250px]">
                <RealMtgCard card={card} size="normal" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col sm:w-full">
                <h3 className="font-display text-base font-bold text-white sm:sr-only">{card.name}</h3>
                <div className="flex-1 text-sm leading-relaxed text-slate-200">
                  <RulesText card={card} />
                </div>
                {have > 0 && <p className="mt-2 text-[13px] text-slate-400">Você já tem {have} no deck.</p>}
                <GameButton
                  variant="primary"
                  className="mt-3 w-full"
                  disabled={have >= 4}
                  onClick={() => {
                    playSfx('QUEST_CLAIM');
                    onPick(id);
                  }}
                >
                  {have >= 4 ? 'Já tem quatro cópias' : 'Pôr no deck'}
                </GameButton>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function TowerShop({
  run,
  onBuyRelic,
  onHeal,
  onRemoveCard,
  onAdvance,
}: {
  run: TowerRunState;
  onBuyRelic: (relicId: string) => void;
  onHeal: () => void;
  onRemoveCard: (cardId: string) => void;
  onAdvance: () => void;
}) {
  const [removing, setRemoving] = useState(false);
  const full = run.relicIds.length >= TOWER_MAX_RELICS;
  const size = towerDeckSize(run.deckEntries);
  const healBlock = run.shopHealUsed ? 'Já comprada' : run.hp >= run.maxHp ? 'Vida cheia' : run.coins < HEAL_PRICE ? 'Faltam moedas' : '';
  const removeBlock = run.shopRemoveUsed ? 'Já usado' : size <= TOWER_MIN_DECK ? 'Mínimo de 40 cartas' : run.coins < REMOVE_PRICE ? 'Faltam moedas' : '';

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#fbeecb]">Loja da torre</h2>
          <p className="mt-1 text-sm text-slate-300">
            Você tem {run.coins} moedas. {full ? 'Seus espaços de relíquia estão cheios: toque numa relíquia lá em cima para vender.' : 'Guardar moedas também rende: 3 extras a cada 25.'}
          </p>
        </div>
        <GameButton
          variant="primary"
          size="lg"
          onClick={() => {
            playSfx('CLICK');
            onAdvance();
          }}
        >
          Subir para o andar {run.floor + 1} <ArrowRight className="h-4 w-4" />
        </GameButton>
      </div>

      {run.shopRelicOfferIds.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-3">
          {run.shopRelicOfferIds.map((id) => {
            const relic = TOWER_RELICS_BY_ID.get(id);
            if (!relic) return null;
            const short = relic.cost - run.coins;
            return (
              <li key={id}>
                <RelicPlate relicId={id}>
                  <GameButton
                    className="w-full"
                    disabled={full || short > 0}
                    onClick={() => {
                      playSfx('QUEST_CLAIM');
                      onBuyRelic(id);
                    }}
                  >
                    <Coins className="h-4 w-4" />
                    {full ? 'Sem espaço' : short > 0 ? `${relic.cost}, faltam ${short}` : `Comprar por ${relic.cost}`}
                  </GameButton>
                </RelicPlate>
              </li>
            );
          })}
        </ul>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={`${PANEL} flex items-center gap-4`}>
          <FlaskConical className="h-8 w-8 shrink-0 text-rose-300" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-bold text-white">Poção de Éter</h3>
            <p className="text-sm text-slate-300">Recupera 8 de vida.</p>
          </div>
          <GameButton disabled={Boolean(healBlock)} onClick={onHeal}>
            {healBlock || `${HEAL_PRICE} moedas`}
          </GameButton>
        </div>
        <div className={`${PANEL} flex items-center gap-4`}>
          <Scissors className="h-8 w-8 shrink-0 text-sky-300" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-bold text-white">Tirar uma carta</h3>
            <p className="text-sm text-slate-300">Um deck menor acha as melhores cartas mais rápido.</p>
          </div>
          <GameButton disabled={Boolean(removeBlock)} onClick={() => setRemoving(true)}>
            {removeBlock || `${REMOVE_PRICE} moedas`}
          </GameButton>
        </div>
      </div>

      {removing && (
        <CareerDialog title="Qual carta sai do deck?" onClose={() => setRemoving(false)} wide>
          <p className="mb-4 text-sm text-slate-300">Toque na carta. Uma cópia sai do deck até o fim da escalada e você paga {REMOVE_PRICE} moedas.</p>
          <TowerDeck
            run={run}
            onRemove={(id) => {
              playSfx('CLICK');
              onRemoveCard(id);
              setRemoving(false);
            }}
          />
        </CareerDialog>
      )}
    </section>
  );
}

export function TowerEnd({ run, meta, onAgain }: { run: TowerRunState; meta: TowerMetaRecord; onAgain: () => void }) {
  const won = run.phase === 'VICTORY';
  const enemy = getTowerEncounter(run.floor);
  const record = run.score > 0 && run.score >= meta.bestScore;
  return (
    <section className="art-tile mx-auto flex min-h-[520px] max-w-4xl flex-col justify-end p-5 sm:p-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={getCharacterPortraitUrl(`tower-${enemy.floor}`, enemy.enemyPortraitScryfall)} alt="" className="art-tile-img" />
      <h2 className="font-display text-3xl font-extrabold text-white sm:text-4xl">{won ? 'Você venceu a torre' : `A escalada parou no andar ${run.floor}`}</h2>
      <p className="mt-2 text-base text-slate-100">
        {won ? 'Cem andares, nenhuma queda.' : `${enemy.enemyName} derrubou você.`}
        {record && ' Novo recorde de pontos.'}
      </p>
      <dl className="mt-5 flex flex-wrap gap-x-9 gap-y-3 text-sm text-slate-300">
        {(
          [
            ['pontos', run.score.toLocaleString('pt-BR')],
            ['andares vencidos', String(run.streak)],
            ['relíquias', String(run.relicIds.length)],
            ['cartas no deck', String(towerDeckSize(run.deckEntries))],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dd className="font-display text-2xl font-extrabold tabular-nums text-[#f2cf84]">{value}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
      {!won && meta.bestFloor >= 10 && (
        <p className="mt-4 text-sm text-slate-200">Você já pode começar do andar {Math.min(9, Math.floor(meta.bestFloor / 10)) * 10 + 1}.</p>
      )}
      <div className="mt-6">
        <GameButton variant="primary" size="lg" onClick={onAgain}>
          <Swords className="h-4 w-4" /> Nova escalada
        </GameButton>
      </div>
    </section>
  );
}
