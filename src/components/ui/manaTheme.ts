import type { ManaColor } from '@/engine/types';
import { getScryfallArtCropById } from '@/engine/scryfallArt';

/** M is the gold frame of multicolour cards. */
export type SiteMana = ManaColor | 'M';

/** Every area of the site wears one colour of Magic, like a card of that colour. */
const ROUTE_MANA: Record<string, SiteMana> = {
  '/': 'M',
  '/career': 'W',
  '/story': 'U',
  '/duel': 'R',
  '/pvp': 'R',
  '/draft': 'G',
  '/play': 'G',
  '/deckbuilder': 'C',
  '/collection': 'C',
  '/pending': 'B',
  '/news': 'U',
};

export const getRouteMana = (pathname: string | null): SiteMana => ROUTE_MANA[pathname ?? '/'] ?? 'M';

/** Frame of a deck: its own colour, or gold when it has more than one. */
export const getColorsMana = (colors: ReadonlyArray<ManaColor>): SiteMana =>
  colors.length === 1 ? colors[0] : colors.length === 0 ? 'C' : 'M';

/** Land painting behind the whole page. */
const LAND_ART: Record<SiteMana, string> = {
  W: '40aca5ca-a37b-4919-aef6-2510b4779161',
  U: '92daaa39-cd2f-4c03-8f41-92d99d0a3366',
  B: 'dbeae38f-67e3-48fe-81ea-6af5db74cb28',
  R: 'dc3f4154-9347-4ceb-8744-9f1ace90d33f',
  G: 'daff5153-cdb8-4ed2-b17e-7ee2aa689da0',
  C: '60682c00-c661-4a9d-8326-f3f014a04e3e',
  M: '40aca5ca-a37b-4919-aef6-2510b4779161',
};

export const getLandArtUrl = (mana: SiteMana): string => getScryfallArtCropById(LAND_ART[mana]);

/** Frame of each region of Perim. */
export const REGION_MANA: Record<string, SiteMana> = {
  'reg-color-plains': 'W',
  'reg-color-island': 'U',
  'reg-color-swamp': 'B',
  'reg-color-mountain': 'R',
  'reg-color-forest': 'G',
};
