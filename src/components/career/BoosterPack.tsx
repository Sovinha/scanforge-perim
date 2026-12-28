import type { CSSProperties } from 'react';
import type { SetIndexEntry } from '@/engine/fullCatalog';
import { getEditionBoosterProfile, type EditionBoosterKind } from '@/engine/career';
import { getEditionArtUrl } from './editionArt';

const FOIL: Record<EditionBoosterKind, string> = {
  VINTAGE: '#8a6a3f',
  CLASSIC: '#7c8794',
  DRAFT: '#3f7fb5',
  PLAY: '#b88a3a',
  MASTERS: '#8f4fc0',
  COMMANDER: '#b0483d',
};

/** Sealed booster wrapped in the edition's own painting, scaled by its container width. */
export function BoosterPack({
  entry,
  className = '',
  tearing = false,
}: {
  entry: SetIndexEntry;
  className?: string;
  tearing?: boolean;
}) {
  const profile = getEditionBoosterProfile(entry);
  const style = { '--pack-foil': FOIL[profile.kind] } as CSSProperties;
  return (
    <div className={`relative ${className}`} style={style}>
      <div className={`pack ${tearing ? 'pack-tear-body' : ''}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getEditionArtUrl(entry.code)} alt="" loading="lazy" decoding="async" className="pack-art" />
        <div className="absolute inset-x-0 bottom-0 top-[42%] bg-gradient-to-t from-black/90 via-black/55 to-transparent" />
        <div className="absolute inset-x-[7%] bottom-[10%] text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={entry.iconUri} alt="" loading="lazy" className="mx-auto mb-[4cqw] h-[17cqw] w-[17cqw] object-contain opacity-95 invert" />
          <p className="line-clamp-3 font-display text-[10cqw] font-extrabold leading-[1.05] text-white [text-shadow:0_1px_6px_#000]">{entry.name}</p>
          <p className="mt-[2.5cqw] text-[6.5cqw] font-semibold text-white/85">{profile.label}</p>
        </div>
        <span className="pack-crimp bottom-0" />
        <span className="pack-sheen" />
      </div>
      <div className={`pack-top absolute inset-x-0 top-0 ${tearing ? 'pack-tear-top' : ''}`} style={{ height: '7%' }}>
        <span className="pack-crimp !inset-0 !h-full rounded-t-sm" />
      </div>
    </div>
  );
}
