'use client';

import { useState } from 'react';
import { ManaText } from '@/components/duel/ManaText';
import { XValuePicker } from '@/components/duel/XValuePicker';
import { getAbilityDisplay } from '@/engine/abilityText';
import { permanentAbilities, type ParsedActivatedAbility } from '@/engine/activatedAbilities';
import { arenaCanAffordActivatedAbility, arenaCanAffordWithAutoTap, getAbilityMaxX } from '@/engine/arenaAutomation';
import {
  arenaGetEffectiveStats,
  getAbilityTargets,
  getEquipmentEquipCost,
  isEquipmentCard,
  makeCostStub,
  getArenaPermanentCardDef,
  isLegalAbilityTarget,
  isPermanentCurrentlyCreature,
  type ArenaDuelState,
  type ArenaPermanent,
  type ArenaTarget,
  type SeatId,
} from '@/engine/arenaDuel';

export interface PvpAbilityUse {
  permId: string;
  abilityId: string;
  targetPermId?: string;
  targetFace?: 'ME' | 'OPPONENT';
  xValue?: number;
}

const DIALOG = 'max-h-[80dvh] w-full max-w-sm space-y-3 overflow-y-auto rounded-2xl border border-amber-400/70 bg-well/98 p-5 shadow-[0_24px_65px_rgba(0,0,0,0.92)]';
const BUTTON = 'flex min-h-9 items-center gap-1.5 rounded border border-[#d6a954]/50 bg-[#d6a954]/15 px-2 py-1 text-left text-xs font-bold text-[#f5d58d] hover:bg-[#d6a954]/30 disabled:opacity-40';

/** One button for each ability of a permanent; asks for X and for the target when there is one. */
export function PvpAbilityButtons({
  duel,
  perm,
  seatId,
  disabled,
  onUse,
  onEquip,
}: {
  duel: ArenaDuelState;
  perm: ArenaPermanent;
  seatId: SeatId;
  disabled: boolean;
  onUse: (use: PvpAbilityUse) => void;
  onEquip: (permId: string, targetPermId: string) => void;
}) {
  const [asking, setAsking] = useState<{ ability: ParsedActivatedAbility; x?: number; step: 'X' | 'TARGET' } | null>(null);
  const [equipping, setEquipping] = useState(false);
  const card = getArenaPermanentCardDef(perm);
  const abilities = card ? permanentAbilities(card, perm) : [];
  const equipCost = card && isEquipmentCard(card) ? getEquipmentEquipCost(duel, seatId, card) : null;
  if (!card || (abilities.length === 0 && equipCost === null)) return null;
  const wearers = duel.seats[seatId].battlefield.filter((p) => p.instanceId !== perm.equippedToPermId && isPermanentCurrentlyCreature(duel, p));
  const wearer = duel.seats[seatId].battlefield.find((p) => p.instanceId === perm.equippedToPermId);
  const canEquip =
    duel.activeSeatId === seatId &&
    (duel.phase === 'MAIN_1' || duel.phase === 'MAIN_2') &&
    duel.stack.length === 0 &&
    wearers.length > 0 &&
    (equipCost === 0 || arenaCanAffordWithAutoTap(duel, seatId, makeCostStub('equip_cost', `{${equipCost}}`)));

  const send = (ability: ParsedActivatedAbility, x?: number, target?: ArenaTarget) => {
    setAsking(null);
    onUse({
      permId: perm.instanceId,
      abilityId: ability.id,
      ...(x !== undefined ? { xValue: x } : {}),
      ...(target?.permanentId ? { targetPermId: target.permanentId } : target ? { targetFace: target.seatId === seatId ? 'ME' : 'OPPONENT' } : {}),
    });
  };
  const start = (ability: ParsedActivatedAbility, x?: number) => {
    if (x === undefined && /\{X\}/i.test(ability.manaCost)) setAsking({ ability, step: 'X' });
    else if (ability.targetMode !== 'NONE') setAsking({ ability, x, step: 'TARGET' });
    else send(ability, x);
  };
  const targetLabel = (t: ArenaTarget): string => {
    const seat = duel.seats[t.seatId];
    if (!t.permanentId) return t.seatId === seatId ? 'Você' : seat.name;
    const p = seat.battlefield.find((b) => b.instanceId === t.permanentId)!;
    const stats = isPermanentCurrentlyCreature(duel, p) ? arenaGetEffectiveStats(duel, p) : null;
    return `${p.tokenName ?? getArenaPermanentCardDef(p)?.name ?? 'Permanente'}${stats ? ` ${stats.power}/${stats.toughness}` : ''}${p.tapped ? ' (virada)' : ''}`;
  };
  const targets =
    asking?.step === 'TARGET'
      ? getAbilityTargets(duel, seatId, card, asking.ability, perm.instanceId).filter((t) =>
          isLegalAbilityTarget(duel, seatId, card, asking.ability, t, perm.instanceId, asking.x)
        )
      : [];
  const option = 'min-h-11 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-left text-sm text-white hover:border-[#d6a954] hover:bg-[#d6a954]/15';

  return (
    <>
      {wearer && <p className="mt-1 text-[11px] text-sky-200">Em {targetLabel({ seatId, permanentId: wearer.instanceId })}</p>}
      <div className="mt-1.5 flex flex-col gap-1">
        {equipCost !== null && (
          <button type="button" disabled={disabled || !canEquip} onClick={() => setEquipping(true)} className={BUTTON}>
            <ManaText text={`{${equipCost}}`} />
            <span>Equipar</span>
          </button>
        )}
        {abilities.map((ability) => {
          const { cost, title, detail } = getAbilityDisplay(ability);
          return (
            <button
              key={ability.id}
              type="button"
              disabled={disabled || !arenaCanAffordActivatedAbility(duel, seatId, perm, ability)}
              title={detail}
              onClick={() => start(ability)}
              className={BUTTON}
            >
              <ManaText text={cost} />
              <span>{title}</span>
            </button>
          );
        })}
      </div>
      {asking?.step === 'X' && (
        <XValuePicker
          cardName={card.name}
          max={Math.max(0, getAbilityMaxX(duel, seatId, asking.ability))}
          onPick={(x) => start(asking.ability, x)}
          onClose={() => setAsking(null)}
        />
      )}
      {equipping && (
        <div className="fixed inset-0 z-[84] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={() => setEquipping(false)}>
          <div role="dialog" aria-modal="true" aria-label={`Equipar ${card.name}`} onClick={(e) => e.stopPropagation()} className={DIALOG}>
            <h3 className="font-display text-base font-extrabold text-white">Equipar {card.name} em qual criatura?</h3>
            {wearers.map((p) => (
              <button
                key={p.instanceId}
                type="button"
                onClick={() => {
                  setEquipping(false);
                  onEquip(perm.instanceId, p.instanceId);
                }}
                className={option}
              >
                {targetLabel({ seatId, permanentId: p.instanceId })}
              </button>
            ))}
            <button type="button" onClick={() => setEquipping(false)} className="min-h-11 w-full rounded-lg border border-white/15 px-4 text-sm text-slate-200">
              Cancelar
            </button>
          </div>
        </div>
      )}
      {asking?.step === 'TARGET' && (
        <div className="fixed inset-0 z-[84] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={() => setAsking(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Escolha o alvo de ${card.name}`}
            onClick={(e) => e.stopPropagation()}
            className={DIALOG}
          >
            <div>
              <h3 className="font-display text-base font-extrabold text-white">{card.name}: escolha o alvo</h3>
              <p className="mt-1 text-[13px] text-slate-300">
                <ManaText text={getAbilityDisplay(asking.ability).detail ?? ''} />
              </p>
            </div>
            {duel.seatOrder.map((sid) => {
              const here = targets.filter((t) => t.seatId === sid);
              if (here.length === 0) return null;
              return (
                <div key={sid} className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-400">{sid === seatId ? 'Seu lado' : `Lado de ${duel.seats[sid].name}`}</p>
                  {here.map((t) => (
                    <button key={t.permanentId ?? 'face'} type="button" onClick={() => send(asking.ability, asking.x, t)} className={option}>
                      {targetLabel(t)}
                    </button>
                  ))}
                </div>
              );
            })}
            {targets.length === 0 && <p className="text-sm text-slate-300">Nenhum alvo válido na mesa.</p>}
            {asking.ability.script?.target?.optional && (
              <button type="button" onClick={() => send(asking.ability, asking.x)} className={option}>
                Usar sem alvo
              </button>
            )}
            <button type="button" onClick={() => setAsking(null)} className="min-h-11 w-full rounded-lg border border-white/15 px-4 text-sm text-slate-200">
              Cancelar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
