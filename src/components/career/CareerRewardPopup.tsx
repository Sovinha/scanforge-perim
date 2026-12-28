'use client';

import { useEffect } from 'react';
import type { CareerReward } from '@/engine/career';
import { RewardChips } from './careerUi';

/** Short celebration after any claim. Closes by itself, or on click / Escape. */
export function CareerRewardPopup({
  title,
  reward,
  onDone,
}: {
  title: string;
  reward: CareerReward;
  onDone: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2600);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onDone();
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone]);

  return (
    <button
      type="button"
      onClick={onDone}
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-hidden bg-black/85"
    >
      <span className="reward-rays" aria-hidden="true" />
      <span role="status" className="reward-pop relative flex flex-col items-center gap-3 text-center">
        <span className="font-display text-xl font-bold text-[#fbeecb]">{title}</span>
        <RewardChips reward={reward} className="text-5xl [text-shadow:0_0_30px_rgba(242,207,132,0.6)]" />
        <span className="text-sm text-slate-300">
          {reward.boosters ? 'Abra seus boosters na aba Boosters.' : 'Já está na sua banca.'}
        </span>
      </span>
    </button>
  );
}
