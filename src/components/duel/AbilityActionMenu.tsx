'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ManaText } from './ManaText';

export interface AbilityPromptAction {
  id: string;
  /** Mana or action cost, drawn with symbols. */
  cost?: string;
  title: string;
  detail?: string;
  needsTarget?: boolean;
  /** Why it cannot be used now; absent when it can. */
  blocked?: string;
  run: () => void;
}

interface AbilityActionMenuProps {
  cardName: string;
  actions: ReadonlyArray<AbilityPromptAction>;
  /** The permanent on the table: the balloon opens next to it. */
  permId: string;
  onClose: () => void;
}

const WIDTH = 264;

/**
 * Small balloon beside the clicked permanent asking whether to use its ability. It never
 * covers the table: any click elsewhere closes it and still does what it was meant to do.
 */
export function AbilityActionMenu({ cardName, actions, permId, onClose }: AbilityActionMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    const card = [...document.querySelectorAll(`[data-perm-id="${permId}"]`)].at(-1)?.getBoundingClientRect();
    if (!box) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!card) {
      setPos({ left: (vw - box.width) / 2, top: (vh - box.height) / 2 });
      return;
    }
    const gap = 10;
    const clampY = (y: number) => Math.max(8, Math.min(vh - box.height - 8, y));
    const clampX = (x: number) => Math.max(8, Math.min(vw - box.width - 8, x));
    // Beside the card when there is room, so it hides neither the card nor its row; else above or below.
    if (vw - card.right >= box.width + gap + 8) setPos({ left: card.right + gap, top: clampY(card.top) });
    else if (card.left >= box.width + gap + 8) setPos({ left: card.left - gap - box.width, top: clampY(card.top) });
    else if (card.top >= box.height + gap + 8) setPos({ left: clampX(card.left + card.width / 2 - box.width / 2), top: card.top - gap - box.height });
    else setPos({ left: clampX(card.left + card.width / 2 - box.width / 2), top: clampY(card.bottom + gap) });
  }, [permId, actions.length]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const usable = actions.filter((a) => !a.blocked).length;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Habilidades de ${cardName}`}
      style={{ width: WIDTH, left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}
      className="modal-pop fixed z-[82] max-h-[70dvh] max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl bg-[#111723] p-2.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] ring-1 ring-[#f2cf84]/60"
    >
      <p className="px-1 pb-2 font-display text-sm font-bold text-[#f6e4ba]">{usable > 1 ? 'Ativar qual habilidade?' : 'Ativar habilidade?'}</p>
      <ul className="space-y-1.5">
        {actions.map((action) => (
          <li key={action.id}>
            <button
              type="button"
              disabled={Boolean(action.blocked)}
              onClick={() => {
                onClose();
                action.run();
              }}
              className="w-full rounded-lg bg-white/[0.07] px-3 py-2.5 text-left transition-colors enabled:hover:bg-[#f2cf84]/20 enabled:active:bg-[#f2cf84]/30 disabled:opacity-55"
            >
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-display text-sm font-bold text-white">
                {action.cost && (
                  <span className="text-[#f2cf84]">
                    <ManaText text={action.cost} />
                  </span>
                )}
                <ManaText text={action.title} />
              </span>
              {action.detail && action.detail !== action.title && (
                <span className="mt-0.5 block text-[13px] leading-snug text-slate-300">
                  <ManaText text={action.detail} />
                </span>
              )}
              {action.blocked ? (
                <span className="mt-0.5 block text-[13px] text-rose-200">{action.blocked}</span>
              ) : (
                action.needsTarget && <span className="mt-0.5 block text-[13px] text-sky-200">Você escolhe o alvo em seguida.</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onClose} className="mt-1.5 h-10 w-full rounded-lg font-display text-sm font-bold text-slate-300 hover:bg-white/10 hover:text-white">
        Agora não
      </button>
    </div>
  );
}
