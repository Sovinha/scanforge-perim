'use client';

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type { ArenaDuelState, ArenaPermanent, SeatId } from '@/engine/arenaDuel';
import { getTokenCatalog, onTokenCatalog, type TokenCatalog, type TokenChoices } from '@/engine/tokenCatalog';


const NOTHING = () => () => {};
/** Redraws when the token catalog arrives; it is only downloaded by who asks for it. */
export const useTokenCatalog = (wanted = true): TokenCatalog | null =>
  useSyncExternalStore(wanted ? onTokenCatalog : NOTHING, getTokenCatalog, () => null);

type SeatArts = Partial<Record<SeatId, TokenChoices>>;
const Arts = createContext<SeatArts>({});

/** Tells the table which token drawings each deck chose. */
export function TokenArtsProvider({ state, children }: { state: ArenaDuelState | null; children: ReactNode }) {
  // Compared by content: the state is a new object after every play.
  const key = JSON.stringify(Object.values(state?.seats ?? {}).map((s) => [s.seatId, s.tokenArts]));
  const value = useMemo(() => Object.fromEntries((JSON.parse(key) as Array<[SeatId, TokenChoices?]>).filter(([, arts]) => arts)) as SeatArts, [key]);
  return <Arts.Provider value={value}>{children}</Arts.Provider>;
}

/** Drawings chosen by whoever made this token. */
export const tokenArtsOf = (state: ArenaDuelState | null, perm: ArenaPermanent | undefined): TokenChoices | undefined =>
  perm && state?.seats[perm.owner ?? perm.controller]?.tokenArts;

export const useTokenArts = (perm: ArenaPermanent): TokenChoices | undefined => useContext(Arts)[perm.owner ?? perm.controller];
