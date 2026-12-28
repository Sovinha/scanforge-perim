'use client';

import { isCareerEmailClaimable, type CareerSave } from '@/engine/career';
import { GameButton } from '@/components/ui/GameControls';
import { CareerDialog } from './CareerDialog';
import { RewardChips } from './careerUi';

export function CareerInbox({
  save,
  onClaim,
  onClose,
}: {
  save: CareerSave;
  onClaim: (emailId: string) => void;
  onClose: () => void;
}) {
  const inbox = save.inbox ?? [];
  return (
    <CareerDialog title="Mensagens" onClose={onClose}>
      {inbox.length === 0 ? (
        <p className="py-6 text-sm text-slate-400">Nada por aqui ainda. Prêmios de temporada e contratos chegam nesta caixa.</p>
      ) : (
        <ul className="divide-y divide-white/[0.08]">
          {inbox.map((mail) => {
            const claimable = isCareerEmailClaimable(mail);
            const reward = {
              gold: mail.rewardGold,
              boosters: mail.rewardBoosters ?? (mail.rewardBooster ? 1 : 0),
            };
            return (
              <li key={mail.id} className={`py-4 ${claimable || !mail.read ? '' : 'opacity-65'}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-display text-base font-bold text-white">{mail.subject}</p>
                  <time className="shrink-0 text-xs text-slate-400">{new Date(mail.at).toLocaleDateString('pt-BR')}</time>
                </div>
                <p className="text-[13px] text-slate-400">{mail.from}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{mail.body}</p>
                {claimable ? (
                  <GameButton size="md" variant="primary" className="mt-3" onClick={() => onClaim(mail.id)}>
                    Coletar <RewardChips reward={reward} className="[&_*]:text-inherit" />
                  </GameButton>
                ) : (
                  mail.claimed && <p className="mt-2 text-[13px] text-emerald-300">Prêmio coletado</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </CareerDialog>
  );
}
