import { CARDS_BY_ID } from './catalog';
import { getCardScripts } from './cardScripts';
import { grantedCards } from './grants';
import { extractCardId } from './duelTypes';
import { protectionOf, type StaticAbility } from './staticText';
import { amountOf, holds, kinOf, looseRun, inChosenColor, outsideIdentity } from './scriptRunner';
import { abilityTurnKey, getArenaPermanentCardDef, matchesPermFilter, type ArenaDuelState, type ArenaPermanent, type EquipmentGrant, type SeatId } from './arenaDuel';

/** Grants kept on a permanent under this prefix are worked out again every time something changes. */
export const STATIC_KEY = 'static:';

interface Source {
  seatId: SeatId;
  permId: string;
  cardId: string;
  abilities: StaticAbility[];
  /** Tells an ability given to the permanent from its own. */
  key?: string;
}

function sourcesOf(state: ArenaDuelState): Source[] {
  const out: Source[] = [];
  for (const seatId of state.seatOrder) {
    const seat = state.seats[seatId];
    if (seat.eliminated) continue;
    for (const perm of seat.battlefield) {
      if (perm.silenced) continue;
      const card = getArenaPermanentCardDef(perm);
      const abilities = card ? getCardScripts(card).statics.filter((s) => !s.fromYard) : [];
      if (card && abilities.length > 0) out.push({ seatId, permId: perm.instanceId, cardId: card.id, abilities });
      for (const grant of grantedCards(perm)) {
        const given = getCardScripts(grant).statics;
        if (given.length > 0) out.push({ seatId, permId: perm.instanceId, cardId: card?.id ?? grant.id, abilities: given, key: `${grant.id}:` });
      }
    }
    for (const cardId of new Set(seat.graveyard.map((held) => extractCardId(held)))) {
      const card = CARDS_BY_ID.get(cardId);
      const abilities = card ? getCardScripts(card).statics.filter((s) => s.fromYard) : [];
      if (card && abilities.length > 0) out.push({ seatId, permId: `yard:${cardId}`, cardId, abilities });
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

const holderOf = (state: ArenaDuelState, seatId: SeatId, permId: string) => state.seats[seatId].battlefield.find((p) => p.instanceId === permId);

function pass(state: ArenaDuelState, sources: Source[]): ArenaDuelState {
  const grants = new Map<string, Array<[string, EquipmentGrant]>>();
  /** Permanents given another base size, and the abilities that said what it was. */
  const based = new Set<string>();
  const counted = new Set<string>();
  for (const { seatId, permId, cardId, abilities, key = '' } of sources) {
    abilities.forEach((ability, i) => {
      const run = looseRun(seatId, cardId, permId);
      // Some records keep a number where the card prints "*".
      const printed = ability.sets ? CARDS_BY_ID.get(extractCardId(cardId)) : undefined;
      if (ability.condition && !holds(state, run, ability.condition)) return;
      const grant: EquipmentGrant = {
        equipCost: 0,
        power: amountOf(state, run, ability.power) - (ability.sets?.power ? printed?.power ?? 0 : 0),
        toughness: amountOf(state, run, ability.toughness) - (ability.sets?.toughness ? printed?.toughness ?? 0 : 0),
        keywords: outsideIdentity(state, seatId, inChosenColor(ability.keywords, holderOf(state, seatId, permId))),
        losesKeywords: ability.loses ?? [],
        protectionColors: protectionOf(outsideIdentity(state, seatId, inChosenColor(ability.keywords, holderOf(state, seatId, permId)))).colors,
        ...(ability.cantAttack ? { cantAttack: true } : {}),
        ...(ability.cantBlock ? { cantBlock: true } : {}),
      };
      const source = ability.attached ? state.seats[seatId].battlefield.find((p) => p.instanceId === permId) : undefined;
      const on = source?.attachedToPermId ?? source?.equippedToPermId;
      for (const sid of state.seatOrder) {
        for (const perm of state.seats[sid].battlefield) {
          const hit = ability.attached ? perm.instanceId === on && (!ability.wearer || matchesPermFilter(state, seatId, perm, ability.wearer, permId)) : ability.filter ? matchesPermFilter(state, seatId, perm, ability.filter, permId) : perm.instanceId === permId;
          // An effect that sets the size takes the place of the printed "*".
          if (!hit || (ability.sets && perm.basePower !== undefined)) continue;
          if (ability.sets && !ability.attached && !ability.filter) counted.add(`${STATIC_KEY}${permId}:${key}${i}`);
          // "Equipped creature has base power and toughness 10/10": counted from the size of who wears it.
          if ((ability.attached || ability.filter) && ability.sets) {
            if (ability.filter) based.add(perm.instanceId);
            const base = perm.isToken ? { power: perm.tokenPower ?? 0, toughness: perm.tokenToughness ?? 0 } : { power: getArenaPermanentCardDef(perm)?.power ?? 0, toughness: getArenaPermanentCardDef(perm)?.toughness ?? 0 };
            grants.set(perm.instanceId, [...(grants.get(perm.instanceId) ?? []), [`${STATIC_KEY}${permId}:${key}${i}`, { ...grant, power: amountOf(state, run, ability.power) - base.power, toughness: amountOf(state, run, ability.toughness) - base.toughness }]]);
            continue;
          }
          // Coat of Arms: a number for each creature.
          const own = typeof ability.power === 'object' ? ability.power.of : undefined;
          const kin = own === 'KIN' ? kinOf(state, perm) : own === 'ATTACKS_MADE' && perm.attacks?.turn === abilityTurnKey(state) ? perm.attacks.times : 0;
          if (kin > 0) {
            grants.set(perm.instanceId, [...(grants.get(perm.instanceId) ?? []), [`${STATIC_KEY}${permId}:${key}${i}`, { ...grant, power: kin, toughness: own === 'KIN' ? kin : 0 }]]);
            continue;
          }
          grants.set(perm.instanceId, [...(grants.get(perm.instanceId) ?? []), [`${STATIC_KEY}${permId}:${key}${i}`, grant]]);
        }
      }
    });
  }
  for (const id of based) grants.set(id, grants.get(id)!.filter(([key]) => !counted.has(key)));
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
    const after = pass(next, i === 0 ? sources : sourcesOf(next));
    if (after === next) break;
    next = after;
  }
  return next;
}
