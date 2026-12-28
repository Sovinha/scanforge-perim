'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Coins, Layers, LogOut, Package, Save, Swords, Trophy, X } from 'lucide-react';
import {
  getCurrentDraftRound,
  getDraftDeckEntries,
  getDraftKeepers,
  getDraftReward,
  type BoosterDraftState,
  type LimitedModeDef,
} from '@/engine/boosterDraft';
import { CARDS_BY_ID } from '@/engine/catalog';
import { rateCardList, rateDeck } from '@/engine/deckRating';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { RealMtgCard } from '@/components/duel/RealMtgCard';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { PANEL, SectionTitle } from '@/components/career/careerUi';
import { GameButton } from '@/components/ui/GameControls';
import { PageHero } from '@/components/ui/PageHero';

const Slots = ({ filled, total, tone, label }: { filled: number; total: number; tone: string; label: string }) => (
  <div>
    <p className="mb-1.5 text-[13px] text-slate-200">
      {label}: {filled} de {total}
    </p>
    <div className="flex gap-1.5" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-3 w-7 rounded-sm ${i < filled ? tone : 'bg-black/60 ring-1 ring-inset ring-white/20'}`} />
      ))}
    </div>
  </div>
);

export function DraftEvent({
  draft,
  mode,
  onEditDeck,
  onSaveDeck,
  onClaim,
  onLeave,
  onNew,
}: {
  draft: BoosterDraftState;
  mode: LimitedModeDef;
  onEditDeck: () => void;
  onSaveDeck: () => void;
  onClaim: () => void;
  onLeave: () => void;
  onNew: () => void;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const next = getCurrentDraftRound(draft);
  const finished = draft.phase === 'FINISHED';
  const trophy = finished && draft.wins >= mode.maxWins;
  const reward = getDraftReward(draft);
  const keepers = getDraftKeepers(draft.playerPool);
  const mine = rateDeck(getDraftDeckEntries(draft), 40).overall;
  const played = draft.rounds.filter((r) => r.result);
  const midMatch = next && next.round.playerGamesWon + next.round.botGamesWon > 0;

  return (
    <div className="space-y-5">
      <PageHero
        art={next ? next.bot.portraitScryfall : trophy ? 'Serra Angel' : 'Jace, Wielder of Mysteries'}
        artPosition="50% 18%"
        title={finished ? (trophy ? 'Troféu do draft' : 'Evento encerrado') : mode.name}
        description={
          finished
            ? `Você terminou com ${draft.wins} ${draft.wins === 1 ? 'vitória' : 'vitórias'} e ${draft.losses} ${draft.losses === 1 ? 'derrota' : 'derrotas'}.`
            : mode.fixedRounds
              ? 'Três rodadas contra rivais que draftaram na sua mesa.'
              : `O evento acaba com ${mode.maxWins} vitórias ou ${mode.maxLosses} derrotas.`
        }
      >
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Slots label="Vitórias" filled={draft.wins} total={mode.maxWins} tone="bg-[#f2cf84]" />
          <Slots label="Derrotas" filled={draft.losses} total={mode.maxLosses} tone="bg-rose-400" />
        </div>
      </PageHero>

      <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {next && (
            <section className={PANEL}>
              <SectionTitle aside={next.round.stageLabel}>{midMatch ? 'A partida continua' : 'Próximo rival'}</SectionTitle>
              <div className="flex flex-wrap items-center gap-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getCharacterPortraitUrl(next.bot.id, next.bot.portraitScryfall)}
                  alt=""
                  className="h-28 w-28 rounded-xl object-cover ring-1 ring-white/20"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-bold text-white">{next.bot.name}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300">
                    {next.bot.preferredColors.map((color) => (
                      <MtgManaIcon key={color} color={color} size="md" />
                    ))}
                    {next.bot.title}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-6">
                    <PowerBadge size="sm" value={mine} label="seu deck" />
                    <PowerBadge size="sm" value={rateCardList(next.bot.builtDeckCardIds, 40).overall} label="deck rival" />
                  </div>
                </div>
              </div>
              {midMatch && (
                <p className="mt-4 text-sm text-slate-200">
                  Jogos: você {next.round.playerGamesWon}, rival {next.round.botGamesWon}. Dá para trocar cartas antes do próximo.
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-2.5">
                <GameButton
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    playSfx('ATTACK');
                    router.push('/duel?draftMode=1');
                  }}
                >
                  <Swords className="h-4 w-4" />
                  {midMatch ? `Jogar o jogo ${next.round.playerGamesWon + next.round.botGamesWon + 1}` : 'Duelar'}
                </GameButton>
                <GameButton size="lg" onClick={onEditDeck}>
                  <Layers className="h-4 w-4" />
                  Mexer no deck
                </GameButton>
              </div>
            </section>
          )}

          {finished && (
            <section className={PANEL}>
              <SectionTitle>{draft.rewardClaimed ? 'Prêmio recebido' : 'Seu prêmio'}</SectionTitle>
              <div className="flex flex-wrap items-center gap-x-8 gap-y-3 font-display text-xl font-bold text-white">
                {trophy && <Trophy className="h-9 w-9 text-[#f2cf84]" aria-label="Troféu" />}
                <span className="inline-flex items-center gap-2">
                  <Coins className="h-5 w-5 text-[#f2cf84]" /> {reward.gold} Gold
                </span>
                <span className="inline-flex items-center gap-2">
                  <Package className="h-5 w-5 text-sky-300" /> {reward.boosters} {reward.boosters === 1 ? 'booster' : 'boosters'}
                </span>
              </div>
              {keepers.length > 0 && (
                <>
                  <p className="mb-3 mt-5 text-sm text-slate-300">
                    {draft.rewardClaimed ? 'Estas cartas foram para a sua coleção:' : 'As melhores raras que você pegou vão para a sua coleção:'}
                  </p>
                  <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                    {keepers.map((id, index) => {
                      const card = CARDS_BY_ID.get(id);
                      return card ? (
                        <li key={`${id}-${index}`}>
                          <RealMtgCard card={card} size="small" />
                        </li>
                      ) : null;
                    })}
                  </ul>
                </>
              )}
              <div className="mt-5">
                {draft.rewardClaimed ? (
                  <GameButton variant="primary" size="lg" onClick={onNew}>
                    <Package className="h-4 w-4" /> Novo draft
                  </GameButton>
                ) : (
                  <GameButton variant="primary" size="lg" onClick={onClaim}>
                    <Coins className="h-4 w-4" /> Receber prêmio
                  </GameButton>
                )}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-5">
          <section className={PANEL}>
            <SectionTitle>Partidas</SectionTitle>
            {played.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhuma ainda. O primeiro resultado aparece aqui.</p>
            ) : (
              <ul className="divide-y divide-white/[0.08]">
                {played.map((round) => {
                  const won = round.result === 'WIN';
                  return (
                    <li key={round.round} className="flex items-center gap-3 py-2.5 text-sm">
                      {won ? <Check className="h-5 w-5 text-emerald-400" aria-hidden="true" /> : <X className="h-5 w-5 text-rose-400" aria-hidden="true" />}
                      <span className="min-w-0 flex-1 truncate text-white">{draft.bots.find((b) => b.seatIndex === round.opponentSeatIndex)?.name}</span>
                      <span className={won ? 'text-emerald-300' : 'text-rose-300'}>
                        {won ? 'Vitória' : 'Derrota'}
                        {round.bestOf === 3 && ` ${round.playerGamesWon} a ${round.botGamesWon}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section className={PANEL}>
            <SectionTitle>{finished ? 'Seu deck' : 'Prêmio até aqui'}</SectionTitle>
            <p className="text-sm leading-relaxed text-slate-300">
              {finished
                ? 'O evento acabou. Guarde o deck se quiser usá-lo em duelos livres.'
                : `O prêmio atual é ${reward.gold} Gold e ${reward.boosters} ${reward.boosters === 1 ? 'booster' : 'boosters'}, mas só sai quando o evento termina. Cada vitória aumenta o valor.`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <GameButton
                disabled={saved}
                onClick={() => {
                  onSaveDeck();
                  setSaved(true);
                }}
              >
                <Save className="h-4 w-4" /> {saved ? 'Salvo em Decks' : 'Guardar o deck'}
              </GameButton>
              {!finished && (
                <GameButton variant="ghost" onClick={onLeave}>
                  <LogOut className="h-4 w-4" /> Desistir
                </GameButton>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
