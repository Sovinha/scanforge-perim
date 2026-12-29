import { ManaText } from '@/components/duel/ManaText';
import type { CardDef } from '@/engine/types';
import { getUnplayedText } from '@/engine/unplayedText';

/** What is printed on the card and the table doesn't do yet. Nothing when everything works. */
export function UnplayedNotice({ card, className = '' }: { card: CardDef; className?: string }) {
  const lines = getUnplayedText(card);
  if (lines.length === 0) return null;
  return (
    <div className={`rounded-lg bg-amber-400/10 px-3 py-2 text-[13px] leading-snug text-amber-100 ${className}`}>
      <p className="font-bold">Ainda não funciona por completo no jogo:</p>
      <ul className="mt-1 list-disc space-y-1 pl-4">
        {lines.map((line, i) => (
          <li key={i}>
            <ManaText text={line} />
          </li>
        ))}
      </ul>
    </div>
  );
}
