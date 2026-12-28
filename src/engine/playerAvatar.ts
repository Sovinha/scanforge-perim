import { getCharacterPortraitUrl } from './scryfallArt';

export const PLAYER_AVATAR_CARDS: Record<string, string> = {
  jace: 'Jace, the Mind Sculptor',
  chandra: 'Chandra, Torch of Defiance',
  liliana: 'Liliana, Dreadhorde General',
  gideon: 'Gideon Blackblade',
  nissa: 'Nissa, Who Shakes the World',
  elspeth: 'Elspeth Resplendent',
};

export const getPlayerPortraitUrl = (avatarId: string): string =>
  getCharacterPortraitUrl(avatarId, PLAYER_AVATAR_CARDS[avatarId] ?? PLAYER_AVATAR_CARDS.jace);
