/**
 * Addresses of card pictures. Scryfall is the first source; the site keeps a copy
 * under `/art/` for the days its image server is down.
 */
export const ART_ORIGIN = 'https://cards.scryfall.io/';

const PATH = /^(small|normal|large|art_crop)\/(front|back)\/([0-9a-f])\/([0-9a-f])\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jpg$/;

/** `normal/front/a/b/ab….jpg`, or null for anything that is not a card picture. */
export function cleanArtPath(path: string): string | null {
  const m = PATH.exec(path);
  return m && m[5][0] === m[3] && m[5][1] === m[4] ? path : null;
}

/** Path of a Scryfall picture inside the copy. */
export function artPathOf(url: string | undefined | null): string | null {
  if (!url?.startsWith(ART_ORIGIN)) return null;
  return cleanArtPath(url.slice(ART_ORIGIN.length).split(/[?#]/)[0]);
}

/** Address of the copy of a Scryfall picture on this site. */
export function artCopyUrl(url: string | undefined | null): string | null {
  const path = artPathOf(url);
  return path && `/art/${path}`;
}
