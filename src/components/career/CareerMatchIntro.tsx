'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, Target } from 'lucide-react';
import { buildCareerTableDeck, expandCareerDeck, getCareerDeckPower, getCareerPartner, getCareerOpponentAce, rateCareerOpponent, type CareerSave } from '@/engine/career';
import { CARDS_BY_ID } from '@/engine/catalog';
import { getBracket, getFightLevel, readDeckBracket } from '@/engine/commanderBrackets';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import { GameButton } from '@/components/ui/GameControls';
import { useGameStore } from '@/store/useGameStore';
import { NextWinBonus } from './TowerPoster';
import { FightBadge, Gold } from './careerUi';

interface CareerMatchIntroProps {
  save: CareerSave;
  onStake: (accept: boolean) => void;
  onPlay: () => void;
  onForfeit: () => void;
  onClose: () => void;
}

const TABLE_NOTE: Record<string, string> = {
  '2V2': 'Você e um parceiro contra uma dupla rival.',
  FFA4: 'Quatro jogadores na mesa, só um vence.',
};

/** Versus screen between paying the entry and sitting at the table. */
export function CareerMatchIntro({ save, onStake, onPlay, onForfeit, onClose }: CareerMatchIntroProps) {
  const [confirmQuit, setConfirmQuit] = useState(false);
  const avatarId = useGameStore((s) => s.playerAvatarId);
  const pending = save.pendingMatch;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!pending) return null;
  const pre = pending.preEvent;
  const stakeOpen = pre?.kind === 'STAKE_CHOICE' && Boolean(pre.stakeAmount) && !pending.stakeSettled;
  const canCover = save.gold >= (pre?.stakeAmount ?? 0);
  const partner = pending.arenaFormat === '2V2' ? getCareerPartner(save) : undefined;
  const note = pending.rivalLife
    ? `Começa com ${pending.rivalLife} de vida a mais que você.`
    : partner
      ? `${partner.name} joga ao seu lado contra uma dupla rival.`
      : TABLE_NOTE[pending.arenaFormat];
  const mine = getCareerDeckPower(save);
  const theirs = pending.opponent ? rateCareerOpponent(pending.opponent, save.formatId) : null;
  const isCommander = save.formatId === 'COMMANDER';
  const level = isCommander ? (pending.opponent?.difficulty ?? pending.difficulty) : pending.difficulty;
  const table = pending.opponent && isCommander ? buildCareerTableDeck(pending.opponent, save.formatId) : undefined;
  const changers = (table?.gameChangers ?? []).map((id) => CARDS_BY_ID.get(id)!.name);
  const myBracket = isCommander ? readDeckBracket([...expandCareerDeck(save.deck).main, ...(save.deck.commanderCardId ? [save.deck.commanderCardId] : [])]) : undefined;
  const leaderId = table?.commanderCardId ?? pending.opponent?.commander;
  const leader = leaderId ? CARDS_BY_ID.get(leaderId) : undefined;
  const ace = pending.opponent ? getCareerOpponentAce(pending.opponent, save.formatId) : undefined;
  const gap = theirs ? mine - theirs.overall : 0;

  return (
    <div role="dialog" aria-modal="true" aria-label={`Duelo: ${pending.label}`} className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-well">
      <div className="relative grid min-h-[52dvh] flex-1 grid-cols-2 overflow-hidden">
        <div className="vs-left relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getCharacterPortraitUrl(avatarId, 'Jace, the Mind Sculptor')} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
          <div className="absolute inset-0 bg-gradient-to-t from-well via-transparent to-transparent" />
          <div className="absolute inset-x-0 bottom-5 px-5 sm:px-10">
            <p className="font-display text-xl font-extrabold text-white sm:text-4xl">Você</p>
            <p className="text-sm text-slate-200">
              {save.wins} vitórias, {save.losses} derrotas
            </p>
            <div className="mt-2"><PowerBadge value={mine} /></div>
          </div>
        </div>
        <div className="vs-right relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getCharacterPortraitUrl(pending.opponent?.id ?? '', pending.opponent?.portrait)} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
          <div className="absolute inset-0 bg-gradient-to-t from-well via-transparent to-transparent" />
          <div className="absolute inset-x-0 bottom-5 px-5 text-right sm:px-10">
            <p className="font-display text-xl font-extrabold text-white sm:text-4xl">{pending.opponent?.name ?? 'Adversário'}</p>
            <p className="text-sm text-slate-200">{pending.opponent?.title}</p>
            {theirs && (
              <div className="mt-2 flex items-center justify-end gap-3">
                <span className="flex gap-1">
                  {theirs.shape.colors.map((c) => (
                    <MtgManaIcon key={c} color={c} size="md" />
                  ))}
                </span>
                <PowerBadge value={theirs.overall} />
              </div>
            )}
          </div>
        </div>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="vs-slam font-display text-6xl font-extrabold italic text-[#fbeecb] [text-shadow:0_0_40px_rgba(242,207,132,0.9),0_4px_0_#6f5322] sm:text-8xl">
            VS
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="absolute left-4 top-4 inline-flex h-11 items-center gap-2 rounded-lg bg-black/70 px-4 text-sm text-slate-100 hover:bg-black"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao circuito
        </button>
      </div>

      <div className="rise-in mx-auto w-full max-w-3xl px-5 pb-8 pt-4 text-center [animation-delay:500ms]">
        <h2 className="font-display text-2xl font-bold text-[#fbeecb]">{pending.label}</h2>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-base text-slate-200">
          <span>
            Prêmio <Gold value={pending.rewardGold} />
          </span>
          <FightBadge level={level} formatId={save.formatId} />
          {note && <span className="text-sm">{note}</span>}
        </div>
        <p className="mt-2 text-[15px] text-slate-100">{getFightLevel(level, save.formatId).description}</p>
        {myBracket && (
          <p className="mt-1 text-sm text-slate-300">
            {myBracket.minimum === 2
              ? 'Pelas cartas, seu deck fica nos Brackets 1 e 2.'
              : `Pelas cartas, seu deck é de Bracket ${myBracket.minimum} (${getBracket(myBracket.minimum).name}) ou mais.`}
          </p>
        )}
        {theirs && (
          <p className="mt-1 text-sm text-slate-300">
            {myBracket && level >= 3 && level > myBracket.minimum ? 'O deck dele é de um Bracket acima do seu. Jogue com cuidado e segure as respostas.' : gap >= 5 ? 'Seu deck é mais forte. O favoritismo é seu.' : gap <= -5 ? 'O deck adversário é mais forte. Jogue com cuidado e segure as respostas.' : 'Decks equilibrados: quem jogar melhor leva.'}
          </p>
        )}
        {leader && (
          <p className="mt-1 text-sm text-slate-300">
            Comandante dele: <strong className="text-white">{leader.name}</strong>
          </p>
        )}
        {ace && ace.id !== leader?.id && (
          <p className="mt-1 text-sm text-slate-300">
            Carta mais forte dele: <strong className="text-white">{ace.name}</strong>
          </p>
        )}
        {changers.length > 0 && (
          <p className="mx-auto mt-1 max-w-xl text-sm text-slate-300">
            Game Changers no deck dele ({changers.length}): <span className="text-white">{changers.join(', ')}</span>
          </p>
        )}
        {pending.tableEffects && <p className="mt-3 text-[15px] text-[#f2cf84]">Esta mesa tem regras próprias. Elas se revelam quando o duelo começar.</p>}
        {pending.type !== 'RIFT' && <NextWinBonus save={save} className="mx-auto mt-4 w-fit" />}
        {pending.challenge && (
          <p className="mx-auto mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-950/60 px-4 py-2 text-[15px] text-sky-100 ring-1 ring-sky-400/30">
            <Target className="h-4 w-4" aria-hidden="true" />
            Desafio da mesa: {pending.challenge.label.toLowerCase()} e leve mais <Gold value={pending.challenge.gold} />
          </p>
        )}

        {pre && (
          <div className="mx-auto mt-5 max-w-xl rounded-xl bg-panel-2 px-5 py-4 ring-1 ring-white/10">
            <p className="font-display font-bold text-white">{pre.label}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">{pre.description}</p>
            {pre.kind === 'GOLD_GIFT' && Boolean(pre.goldDelta) && (
              <p className="mt-1 text-sm text-emerald-300">Vencendo este duelo você leva mais {pre.goldDelta} Gold.</p>
            )}
            {stakeOpen && (
              <div className="mt-3 flex flex-wrap justify-center gap-3">
                <GameButton variant="danger" disabled={!canCover} onClick={() => onStake(true)}>
                  {canCover ? `Apostar ${pre.stakeAmount} e valer ${(pre.stakeAmount ?? 0) * 2}` : `Aposta de ${pre.stakeAmount}: falta Gold`}
                </GameButton>
                <GameButton variant="ghost" onClick={() => onStake(false)}>
                  Recusar
                </GameButton>
              </div>
            )}
            {pre.kind === 'STAKE_CHOICE' && pending.stakeSettled && (
              <p className={`mt-2 text-sm font-semibold ${pending.stake ? 'text-orange-300' : 'text-slate-400'}`}>
                {pending.stake ? `Aposta de ${pending.stake} Gold valendo. Vencer devolve ${pending.stake * 2}.` : 'Aposta recusada.'}
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col items-center gap-4">
          <GameButton variant="primary" size="lg" onClick={onPlay} className="arena-cta-shimmer min-w-64 !py-4 !text-lg">
            Ir para a mesa
          </GameButton>
          {confirmQuit ? (
            <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-slate-200">
              Desistir conta como derrota e a taxa não volta.
              <GameButton size="sm" variant="danger" onClick={onForfeit}>
                Desistir do duelo
              </GameButton>
              <GameButton size="sm" variant="ghost" onClick={() => setConfirmQuit(false)}>
                Manter
              </GameButton>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmQuit(true)} className="min-h-10 px-3 text-sm text-slate-400 underline-offset-4 hover:text-rose-300 hover:underline">
              Desistir
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
