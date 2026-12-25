'use client';

import { Suspense } from 'react';
import { DuelBoard } from '@/components/duel/DuelBoard';

export default function DuelPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-80px)] items-center justify-center rounded-xl border border-white/10 bg-[#111620] font-display text-xs tracking-wider text-slate-400">
          CARREGANDO MESA...
        </div>
      }
    >
      <DuelBoard />
    </Suspense>
  );
}
