import editionArtIds from '@/data/editionArtIds.json';
import { getScryfallArtCropByExactName, getScryfallArtCropById } from '@/engine/scryfallArt';

const IDS = editionArtIds as Record<string, string>;

/** Signature painting of an edition, for packs, tiles and album covers. */
export function getEditionArtUrl(setCode: string): string {
  const id = IDS[setCode.toLowerCase()];
  return id ? getScryfallArtCropById(id) : getScryfallArtCropByExactName('Mana Confluence');
}
