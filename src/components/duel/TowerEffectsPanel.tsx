'use client';

import type { ArenaDuelState } from '@/engine/arenaDuel';
import { extractCardId } from '@/engine/duelTypes';
import { CARDS_BY_ID } from '@/engine/catalog';
import { formatStars, isTowerModifierActiveOnTurn, type RolledTowerModifier } from '@/engine/towerModifiers';
import { GameButton } from '@/components/ui/GameControls';

export type TowerActionId = 'P07' | 'P09' | 'P17';
const ACTIONS: Record<string, string> = { P07: 'Trocar carta', P09: 'Recuperar carta', P17: 'Pagar 2 de vida' };

/** When the effect works: always, or on every third turn of the table. */
function getEffectTiming(mod: RolledTowerModifier, turn: number): string {
  if (mod.kind === 'FIXED') return 'Vale o duelo inteiro';
  if (mod.slot === 3) return isTowerModifierActiveOnTurn(mod, turn) ? 'Vale neste turno' : 'Já aconteceu';
  if (isTowerModifierActiveOnTurn(mod, turn)) return 'Vale neste turno (a cada 3)';
  return `Volta no turno ${Math.floor(turn / 3) * 3 + 3}`;
}

/** Null when it can be used now, otherwise what is missing. */
function getActionBlock(arena: ArenaDuelState, mod: RolledTowerModifier): string | null {
  const used = arena.towerModifiers?.usedThisTurn[mod.modifierId] ?? 0;
  const me = arena.seats.PLAYER;
  if (arena.activeSeatId !== 'PLAYER' || (arena.phase !== 'MAIN_1' && arena.phase !== 'MAIN_2')) return 'Use na sua fase principal';
  if (used >= (mod.modifierId === 'P09' ? 1 : mod.rank)) return 'Já usado neste turno';
  if (mod.modifierId === 'P07' && me.hand.length === 0) return 'Sua mão está vazia';
  if (mod.modifierId === 'P17' && me.life <= 2) return 'Vida baixa demais';
  if (mod.modifierId === 'P09') {
    const found = me.graveyard.some((id) => {
      const card = CARDS_BY_ID.get(extractCardId(id));
      return card && card.type !== 'LAND' && card.cmc <= mod.rank;
    });
    if (!found) return 'Nada barato no cemitério';
  }
  return null;
}

/** The effects of a tower table in plain words, with the button of those the player triggers. */
export function TowerEffectsPanel({ arena, onUse, onClose }: { arena: ArenaDuelState; onUse: (id: TowerActionId) => void; onClose: () => void }) {
  const mods = arena.towerModifiers;
  if (!mods?.enabled) return null;
  const list = [mods.slot1, mods.slot2, ...(mods.slot3 ? [mods.slot3] : [])];
  return (
    <section
      aria-label="Efeitos da mesa"
      data-mana="M"
      className="modal-pop mtg-frame fixed inset-x-2 top-14 z-[48] mx-auto max-h-[calc(100dvh-72px)] max-w-4xl overflow-y-auto p-3 shadow-2xl"
    >
      <ul className="grid gap-2 sm:grid-cols-3">
        {list.map((mod) => {
          const mine = mod.seatId === 'PLAYER';
          const good = mod.polarity === 'POSITIVE';
          const action = mine ? ACTIONS[mod.modifierId] : undefined;
          const block = action ? getActionBlock(arena, mod) : null;
          return (
            <li key={mod.slot} data-mana={good ? 'G' : 'R'} className="mtg-frame flex flex-col p-3">
              <p className="text-[13px] text-slate-300">
                {mod.slot === 3 && 'Anomalia '}
                {mine ? (mod.slot === 3 ? 'em você' : 'Em você') : `${mod.slot === 3 ? 'em' : 'Em'} ${arena.seats[mod.seatId]?.name ?? 'rival'}`}
              </p>
              <p className="font-display text-base font-bold leading-tight text-white">
                {mod.name} <span className="text-[#f2cf84]" aria-label={`força ${mod.rank}`}>{formatStars(mod.rank)}</span>
              </p>
              <p className="mt-1 text-[14px] leading-snug text-slate-100">{mod.effectText}.</p>
              <p className="mt-1 text-[13px] text-slate-300">{getEffectTiming(mod, arena.turn)}</p>
              {action && (
                <GameButton size="sm" variant="primary" className="mt-2 self-start" disabled={Boolean(block)} onClick={() => onUse(mod.modifierId as TowerActionId)}>
                  {block ?? action}
                </GameButton>
              )}
            </li>
          );
        })}
        {!mods.slot3 && (
          <li data-mana="B" className="mtg-frame p-3">
            <p className="text-[13px] text-slate-300">Surpresa</p>
            <p className="font-display text-base font-bold leading-tight text-white">Anomalia</p>
            <p className="mt-1 text-[14px] leading-snug text-slate-100">Um terceiro efeito cai no meio do duelo, em qualquer um dos dois.</p>
          </li>
        )}
      </ul>
      <div className="mt-3 flex justify-end">
        <GameButton size="sm" variant="secondary" onClick={onClose}>
          Entendi
        </GameButton>
      </div>
    </section>
  );
}
