'use client';

import { Check, GraduationCap } from 'lucide-react';
import Link from 'next/link';
import { GameButton } from '@/components/ui/GameControls';
import { LESSON_TOPICS, type LessonTip, type LessonTopic } from '@/engine/lesson';

/** The teacher at the table: what to do now, and what was already learned. */
export function LessonPanel({ tip, learned }: { tip: LessonTip | null; learned: readonly LessonTopic[] }) {
  return (
    <aside
      aria-label="Partida ensinada"
      className="z-[45] shrink-0 board:z-[55] border-t border-[#c99a45]/60 bg-[#17110a] px-3 py-2 board:absolute board:left-3 board:bottom-[100px] board:w-[270px] board:rounded-xl board:border board:p-4 board:shadow-2xl short:bottom-auto short:top-1/2 short:w-[210px] short:-translate-y-1/2 short:p-2.5"
    >
      <div role="status" className="min-h-[64px] board:min-h-[120px] short:min-h-0">
        {tip && (
          <div key={tip.title} className="rise-in">
            <p className="flex items-center gap-2 font-display text-lg font-extrabold leading-tight text-[#f5d58d] board:text-xl">
              <GraduationCap className="h-5 w-5 shrink-0" /> {tip.title}
            </p>
            <p className="mt-0.5 text-sm leading-snug text-slate-100 board:mt-1.5 board:text-[15px]">{tip.text}</p>
          </div>
        )}
      </div>
      <ul className="mt-2 hidden flex-wrap gap-x-3 gap-y-1 border-t border-white/10 pt-2 text-sm board:flex short:hidden">
        {LESSON_TOPICS.map((topic) => {
          const done = learned.includes(topic.id);
          return (
            <li key={topic.id} className={`flex items-center gap-1 ${done ? 'text-emerald-300' : 'text-slate-400'}`}>
              {done && <Check className="h-3.5 w-3.5" aria-label="feito" />} {topic.label}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

export function LessonEnd({ won, learned, onAgain }: { won: boolean; learned: readonly LessonTopic[]; onAgain: () => void }) {
  const missed = LESSON_TOPICS.filter((t) => !learned.includes(t.id)).map((t) => t.label.toLowerCase());
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4">
      <div role="dialog" aria-modal="true" aria-label="Fim da partida ensinada" className="w-full max-w-md space-y-4 rounded-2xl border border-[#c99a45]/70 bg-panel p-6 text-center shadow-2xl">
        <h2 className="font-display text-3xl font-extrabold text-[#fbeecb]">{won ? 'Você venceu sua primeira partida' : 'Desta vez não deu'}</h2>
        <p className="text-base leading-relaxed text-slate-200">
          {won
            ? 'Agora você já sabe o que acontece em um turno. Na carreira você começa com um deck simples e abre boosters para melhorá-lo.'
            : 'As cartas vêm na mesma ordem, então dá para tentar de outro jeito. Bloquear mais cedo costuma ajudar.'}
        </p>
        {won && missed.length > 0 && <p className="text-sm text-slate-300">Ainda não apareceu: {missed.join(', ')}. Jogue de novo se quiser praticar.</p>}
        <div className="flex flex-wrap justify-center gap-2.5">
          {won && (
            <Link href="/career" className="game-btn-bevel inline-flex min-h-11 items-center justify-center rounded-lg bg-gradient-to-b from-[#f2cf84] to-[#b8862f] px-5 font-display text-base font-bold text-[#140e04]">
              Começar a carreira
            </Link>
          )}
          <GameButton variant={won ? 'secondary' : 'primary'} onClick={onAgain}>
            Jogar de novo
          </GameButton>
          <Link href="/" className="inline-flex min-h-11 items-center px-3 text-base font-semibold text-slate-200 hover:text-white">
            Início
          </Link>
        </div>
      </div>
    </div>
  );
}
