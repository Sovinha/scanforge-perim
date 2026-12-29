import { useMemo } from 'react';
import { Eye, Gift, Handshake, Layers, PackageOpen, Store, Swords } from 'lucide-react';
import { getCareerAdvice, type CareerAdviceAction, type CareerSave } from '@/engine/career';
import { GameButton } from '@/components/ui/GameControls';
import { PANEL, SectionTitle } from './careerUi';

const ICONS: Record<string, typeof Swords> = {
  collect: Gift,
  sponsor: Handshake,
  boosters: PackageOpen,
  deck: Layers,
  bench: Layers,
  buy: Store,
  scout: Eye,
  'scout-back': Eye,
};

/** The three best next steps, so nobody has to scan the whole page to know what to do. */
export function AdviceBoard({ save, onAct }: { save: CareerSave; onAct: (action: CareerAdviceAction) => void }) {
  const advice = useMemo(() => getCareerAdvice(save), [save]);
  if (advice.length === 0) return null;
  return (
    <section className={PANEL}>
      <SectionTitle>O que fazer agora</SectionTitle>
      <ul className="grid gap-4 md:grid-cols-3 md:gap-6">
        {advice.map(({ id, title, detail, button, action }, i) => {
          const Icon = ICONS[id] ?? Swords;
          return (
            <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 md:flex-col md:items-start">
              <div className="flex min-w-[200px] flex-1 items-start gap-3">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#f2cf84]" aria-hidden="true" />
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold leading-tight text-white">{title}</h3>
                  <p className="mt-1 text-sm leading-snug text-slate-300">{detail}</p>
                </div>
              </div>
              <GameButton
                size="sm"
                variant={i === 0 ? 'primary' : 'secondary'}
                className={`w-full sm:w-auto md:w-full ${action.kind === 'COLLECT' ? 'claim-glow' : ''}`}
                onClick={() => onAct(action)}
              >
                {button}
              </GameButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
