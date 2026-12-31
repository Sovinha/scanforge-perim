import artCropIds from '@/data/artCropIds.json';
import bracketCards from '@/data/cards.brackets.json';
import legendCards from '@/data/cards.legends.json';
import standardCards from '@/data/cards.standard.json';
import manifest from '@/data/cardImageManifest.json';
import editionArtIds from '@/data/editionArtIds.json';
import { getLandArtUrl } from '@/components/ui/manaTheme';
import { artPathOf } from './artPath';
import { getScryfallArtCropById } from './scryfallArt';
import { TOKEN_IMAGE_URLS } from './tokenArt';

/** Every picture the site shows without the player importing anything. */
export function siteArtPaths(): string[] {
  const urls = new Set<string>(TOKEN_IMAGE_URLS);
  // These files hold full addresses, wherever they are.
  for (const file of [manifest, standardCards, legendCards, bracketCards]) {
    for (const m of JSON.stringify(file).matchAll(/https:\/\/cards\.scryfall\.io\/[^"\\]+/g)) urls.add(m[0]);
  }
  for (const id of [...Object.values(artCropIds), ...Object.values(editionArtIds)]) urls.add(getScryfallArtCropById(id));
  for (const mana of ['W', 'U', 'B', 'R', 'G', 'C', 'M'] as const) urls.add(getLandArtUrl(mana));
  return [...new Set([...urls].map(artPathOf).filter((p): p is string => p !== null))].sort();
}
