import { CARDS_BY_ID } from './catalog';
import { getCardScripts } from './cardScripts';
import { extractCardId } from './duelTypes';
import { protectionOf, type StaticAbility } from './staticText';
import { amountOf, holds, looseRun } from './scriptRunner';
import { getArenaPermanentCardDef, matchesPermFilter, type ArenaDuelState, type ArenaPermanent, type EquipmentGrant, type SeatId } from './arenaDuel';

/** Grants kept on a permanent under this prefix are worked out again every time something changes. */
export const STATIC_KEY = 'static:';

interface Source {
  seatId: SeatId;
  permId: string;
  cardId: string;
  abilities: StaticAbility[];
}

function sourcesOf(state: ArenaDuelState): Source[] {
  const out: Source[] = [];
  for (const seatId of state.seatOrder) {
    const seat = state.seats[seatId];
    if (seat.eliminated) continue;
    for (const perm of seat.battlefield) {
      const card = getArenaPermanentCardDef(perm);
      const abilities = card ? getCardScripts(card).statics : [];
      if (card && abilities.length > 0) out.push({ seatId, permId: perm.instanceId, cardId: card.id, abilities });
    }
    for (const emblem of seat.emblems ?? []) {
      const card = CARDS_BY_ID.get(extractCardId(emblem.cardId));
      const abilities = card ? getCardScripts(card).emblems.find((e) => e.text === emblem.text)?.statics : undefined;
      if (card && abilities) out.push({ seatId, permId: emblem.id, cardId: card.id, abilities });
    }
  }
  return out;
}

const only = (perm: ArenaPermanent, keep: (key: string) => boolean): Array<[string, EquipmentGrant]> =>
  Object.entries(perm.attachedGrants ?? {}).filter(([key]) => keep(key));

function pass(state: ArenaDuelState, sources: Source[]): ArenaDuelState {
  const grants = new Map<string, Array<[string, EquipmentGrant]>>();
  for (const { seatId, permId, cardId, abilities } of sources) {
    abilities.forEach((ability, i) => {
      const run = looseRun(seatId, cardId, permId);
      // Some records keep a number where the card prints "*".
      const printed = ability.sets ? CARDS_BY_ID.get(extractCardId(cardId)) : undefined;
      if (ability.condition && !holds(state, run, ability.condition)) return;
      const grant: EquipmentGrant = {
        equipCost: 0,
        power: amountOf(state, run, ability.power) - (ability.sets?.power ? printed?.power ?? 0 : 0),
        toughness: amountOf(state, run, ability.toughness) - (ability.sets?.toughness ? printed?.toughness ?? 0 : 0),
        keywords: ability.keywords,
        losesKeywords: [],
        protectionColors: protectionOf(ability.keywords).colors,
        ...(ability.cantAttack ? { cantAttack: true } : {}),
        ...(ability.cantBlock ? { cantBlock: true } : {}),
        ...(ability.notCreature ? { notCreature: true } : {}),
        ...(ability.noDamage ? { noDamage: true } : {}),
        ...(ability.becomes
          ? {
              becomes: {
                power: amountOf(state, run, ability.becomes.power ?? 0),
                toughness: amountOf(state, run, ability.becomes.toughness ?? 0),
                types: ability.becomes.types,
                ...(ability.becomes.noWalker ? { noWalker: true } : {}),
              },
            }
          : {}),
      };
      for (const sid of state.seatOrder) {
        for (const perm of state.seats[sid].battlefield) {
          const hit = ability.filter ? matchesPermFilter(state, seatId, perm, ability.filter, permId) : perm.instanceId === permId;
          // An effect that sets the size takes the place of the printed "*".
          if (!hit || (ability.sets && perm.basePower !== undefined)) continue;
          grants.set(perm.instanceId, [...(grants.get(perm.instanceId) ?? []), [`${STATIC_KEY}${permId}:${i}`, grant]]);
        }
      }
    });
  }
  let seats = state.seats;
  for (const sid of state.seatOrder) {
    let changed = false;
    const battlefield = state.seats[sid].battlefield.map((perm) => {
      const was = only(perm, (k) => k.startsWith(STATIC_KEY));
      const now = grants.get(perm.instanceId) ?? [];
      if (was.length === now.length && JSON.stringify(was) === JSON.stringify(now)) return perm;
      changed = true;
      const all = [...only(perm, (k) => !k.startsWith(STATIC_KEY)), ...now];
      return { ...perm, attachedGrants: all.length > 0 ? Object.fromEntries(all) : undefined };
    });
    if (changed) seats = { ...seats, [sid]: { ...seats[sid], battlefield } };
  }
  return seats === state.seats ? state : { ...state, seats };
}

/** Works out again every continuous bonus read from the cards on the table. Same object when nothing changed. */
export function refreshStatics(state: ArenaDuelState): ArenaDuelState {
  const sources = sourcesOf(state);
  if (sources.length === 0 && !state.seatOrder.some((sid) => state.seats[sid].battlefield.some((p) => p.attachedGrants && only(p, (k) => k.startsWith(STATIC_KEY)).length > 0))) return state;
  let next = state;
  // One bonus can depend on another (a count of creatures with flying, a power that grew).
  for (let i = 0; i < 3; i += 1) {
    const after = pass(next, sources);
    if (after === next) break;
    next = after;
  }
  return next;
}
