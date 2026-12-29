'use client';

import { useEffect, useState } from 'react';
import { Crown, Layers, Swords } from 'lucide-react';
import { arenaFlipCoin, type ArenaDuelState, type CoinFace } from '@/engine/arenaDuel';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import { playSfx } from '@/engine/sfx';
import { GameButton } from '@/components/ui/GameControls';

interface CoinFlipOverlayProps {
  arena: ArenaDuelState;
  avatarId: string;
  /** Called when the coin has landed (and, if the rival won it, once the result was seen). */
  onSettled: (next: ArenaDuelState) => void;
  onChooseOrder: (goFirst: boolean) => void;
}

const FLIP_MS = 1500;

function CoinSide({ face, avatarId }: { face: CoinFace; avatarId: string }) {
  return (
    <span className={`duel-coin-side ${face === 'COROA' ? 'duel-coin-back' : ''}`}>
      {face === 'CARA' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={getCharacterPortraitUrl(avatarId, 'Jace, the Mind Sculptor')} alt="" draggable={false} />
      ) : (
        <Crown className="h-1/2 w-1/2" strokeWidth={1.4} aria-hidden="true" />
      )}
    </span>
  );
}

/** Heads or tails: pick a face on the coin itself, watch it land, then choose who starts. */
export function CoinFlipOverlay({ arena, avatarId, onSettled, onChooseOrder }: CoinFlipOverlayProps) {
  const [toss, setToss] = useState<{ call: CoinFace; next: ArenaDuelState; landed: boolean } | null>(null);
  const [turns, setTurns] = useState(0);
  const choosing = arena.coinFlip.status === 'CHOOSE_ORDER';
  const result = toss?.next.coinFlip.result;
  const rivalWon = toss?.landed && toss.next.coinFlip.winner === 'AI';
  const rival = arena.seats.AI_1.name;

  useEffect(() => {
    if (!toss || toss.landed) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      const won = toss.next.coinFlip.winner === 'PLAYER';
      playSfx(won ? 'MANA' : 'CLICK');
      setToss({ ...toss, landed: true });
      if (won) onSettled(toss.next);
    }, still ? 150 : FLIP_MS);
    return () => window.clearTimeout(timer);
  }, [toss, onSettled]);

  const flip = (call: CoinFace) => {
    if (toss) return;
    playSfx('CLICK');
    const next = arenaFlipCoin(arena, call);
    // Whole turns in the air, ending on the side that came up.
    setTurns(1800 + (next.coinFlip.result === 'COROA' ? 180 : 0));
    setToss({ call, next, landed: false });
  };

  const title = choosing
    ? 'Você venceu o sorteio'
    : rivalWon
      ? `${rival} venceu o sorteio`
      : toss
        ? 'A moeda está no ar'
        : 'Cara ou coroa?';
  const detail = choosing
    ? `Caiu ${(arena.coinFlip.result ?? '').toLowerCase()}. Quem começa age primeiro, mas não compra carta no turno 1.`
    : rivalWon
      ? `Caiu ${(result ?? '').toLowerCase()}. ${rival} escolheu começar, e você compra uma carta no seu primeiro turno.`
      : toss
        ? `Você pediu ${toss.call.toLowerCase()}.`
        : 'Quem acertar escolhe quem começa o duelo.';

  return (
    <div role="dialog" aria-modal="true" aria-label="Sorteio de quem começa" className="pregame-stage">
      <div className="flex w-full max-w-xl flex-col items-center gap-6 text-center">
        <div className="duel-coin-air" data-flying={Boolean(toss && !toss.landed)}>
          <div className="duel-coin" style={{ transform: `rotateX(${turns}deg)`, transitionDuration: `${FLIP_MS}ms` }}>
            <CoinSide face="CARA" avatarId={avatarId} />
            <CoinSide face="COROA" avatarId={avatarId} />
          </div>
        </div>
        <div aria-live="polite">
          <h3 className="font-display text-3xl font-extrabold text-[#fbeecb] sm:text-4xl">{title}</h3>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-slate-200">{detail}</p>
        </div>

        {choosing ? (
          <div className="grid w-full gap-3 sm:grid-cols-2">
            <button type="button" data-mana="R" className="pregame-choice mtg-frame" onClick={() => onChooseOrder(true)}>
              <Swords className="h-7 w-7 text-[#f2cf84]" aria-hidden="true" />
              <span className="font-display text-lg font-bold text-white">Jogar Primeiro</span>
              <span className="text-sm text-slate-200">Você ataca antes, mas não compra no turno 1.</span>
            </button>
            <button type="button" data-mana="U" className="pregame-choice mtg-frame" onClick={() => onChooseOrder(false)}>
              <Layers className="h-7 w-7 text-[#8be0ff]" aria-hidden="true" />
              <span className="font-display text-lg font-bold text-white">Comprar Primeiro</span>
              <span className="text-sm text-slate-200">O rival começa e você joga com uma carta a mais.</span>
            </button>
          </div>
        ) : rivalWon ? (
          <GameButton variant="primary" size="lg" autoFocus onClick={() => toss && onSettled(toss.next)}>
            Ver minha mão
          </GameButton>
        ) : (
          <div className={`grid w-full max-w-md grid-cols-2 gap-4 transition-opacity ${toss ? 'pointer-events-none opacity-30' : ''}`}>
            {(['CARA', 'COROA'] as const).map((face) => (
              <button
                key={face}
                type="button"
                disabled={Boolean(toss)}
                onClick={() => flip(face)}
                className="pregame-choice mtg-frame"
              >
                <span className="relative block h-16 w-16">
                  <CoinSide face={face} avatarId={avatarId} />
                </span>
                <span className="font-display text-xl font-bold text-white">{face === 'CARA' ? 'Cara' : 'Coroa'}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
