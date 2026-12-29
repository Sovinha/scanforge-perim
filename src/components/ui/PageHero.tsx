'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { ManaAmbient } from './ManaAmbient';
import { getRouteMana } from './manaTheme';

interface PageHeroProps {
  /** Exact English card name whose painting fills the banner. */
  art: string;
  title: string;
  description?: ReactNode;
  /** Vertical focus of the painting, as a CSS object-position. */
  artPosition?: string;
  className?: string;
  children?: ReactNode;
}

/** Page banner used across the site: a Magic painting fading into the obsidian table. */
export function PageHero({
  art,
  title,
  description,
  artPosition = '50% 35%',
  className = '',
  children,
}: PageHeroProps) {
  const mana = getRouteMana(usePathname());
  return (
    <section className={`page-hero ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={getScryfallArtCropByExactName(art)}
        alt=""
        decoding="async"
        fetchPriority="high"
        className="page-hero-art"
        style={{ objectPosition: artPosition }}
      />
      <ManaAmbient mana={mana} className="page-hero-air" />
      <div className="relative flex min-h-[inherit] flex-col justify-end gap-4 p-5 sm:p-7">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-extrabold leading-tight text-[#fbeecb] [text-shadow:0_2px_14px_rgba(0,0,0,0.9)] sm:text-4xl">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-200 [text-shadow:0_1px_8px_rgba(0,0,0,0.95)]">
              {description}
            </p>
          )}
        </div>
        {children}
      </div>
    </section>
  );
}
