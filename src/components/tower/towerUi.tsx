'use client';

import type { ReactNode } from 'react';
import { TOWER_RELICS_BY_ID, type TowerNodeKind, type TowerRelicDef } from '@/engine/roguelikeTower';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';

export const RELIC_RARITY: Record<TowerRelicDef['rarity'], { label: string; color: string }> = {
  COMMON: { label: 'Comum', color: '#c3cddb' },
  UNCOMMON: { label: 'Incomum', color: '#8fd0ea' },
  RARE: { label: 'Rara', color: '#f2cf84' },
  LEGENDARY: { label: 'Lendária', color: '#ff9a5c' },
};

export const NODE_LABEL: Record<TowerNodeKind, string> = {
  NORMAL: 'Guardião',
  ELITE: 'Elite',
  BOSS: 'Chefe',
};

export const NODE_COLOR: Record<TowerNodeKind, string> = {
  NORMAL: '#c3cddb',
  ELITE: '#f2cf84',
  BOSS: '#ff7a86',
};

export function RelicArt({ relicId, className = '' }: { relicId: string; className?: string }) {
  const relic = TOWER_RELICS_BY_ID.get(relicId);
  if (!relic) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={getScryfallArtCropByExactName(relic.art)} alt="" loading="lazy" decoding="async" className={`object-cover ${className}`} />
  );
}

/** Relic as a wide painted plate: art, name, effect, then whatever action the screen needs. */
export function RelicPlate({ relicId, children }: { relicId: string; children?: ReactNode }) {
  const relic = TOWER_RELICS_BY_ID.get(relicId);
  if (!relic) return null;
  const rarity = RELIC_RARITY[relic.rarity];
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl bg-[#10141d] ring-1 ring-white/10">
      <RelicArt relicId={relicId} className="h-32 w-full" />
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[13px]" style={{ color: rarity.color }}>
          {rarity.label}
        </p>
        <h3 className="font-display text-base font-bold text-white">{relic.name}</h3>
        <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-200">{relic.description}</p>
        {children && <div className="mt-4">{children}</div>}
      </div>
    </article>
  );
}
