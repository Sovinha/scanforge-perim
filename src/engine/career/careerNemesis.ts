import { getCareerHardness } from './careerCalendar';
import type { CareerOpponentDef } from './careerOpponents';
import { getCareerLeague } from './careerProgress';
import { getCareerSeason } from './careerRanking';
import { getCareerSeasonDeck } from './careerRoster';
import { getCareerDeckPower } from './careerSeason';
import type { CareerSave } from './careerTypes';

// One rival for the whole career. The deck changes with the season and follows the strength of the player's own.

export const CAREER_NEMESIS_NAME = 'Kaelen, o Fúria';
export const CAREER_NEMESIS_ID = 'career-rival-0';


export interface CareerNemesis {
  opponent: CareerOpponentDef;
  wins: number;
  losses: number;
  /** How the relationship stands, for the poster. */
  stage: string;
  line: string;
}

export function getCareerNemesis(save: CareerSave): CareerNemesis {
  const { wins, losses } = save.nemesis ?? { wins: 0, losses: 0 };
  // The deck of the season; the strength is his own.
  const deck = getCareerSeasonDeck(CAREER_NEMESIS_ID, getCareerSeason(save).index, save.formatId)!;
  const mine = getCareerDeckPower(save);
  // Every defeat makes him train harder; hardness and league set the ceiling.
  const training = Math.min(8, wins) + getCareerLeague(save).index * 2 + getCareerHardness(save).shift * 5;
  const power = Math.max(48, Math.min(92, Math.round(mine - 10 + training)));
  const level = power < 56 ? 1 : power < 62 ? 2 : power < 70 ? 3 : power < 82 ? 4 : 5;
  const played = wins + losses;
  const stage =
    played === 0 ? 'Vocês ainda não se enfrentaram' : `${wins} a ${losses} ${wins > losses ? 'para você' : wins < losses ? 'para ele' : 'no confronto'}`;
  const line =
    played === 0
      ? 'Você é a novidade da liga? Eu já vi novidade durar uma semana.'
      : wins > losses + 2
        ? 'Refiz o deck inteiro por sua causa. Desta vez é diferente.'
        : wins > losses
          ? 'Você ganhou. Eu anotei cada jogada.'
          : wins === losses
            ? 'Estamos quites. Não gosto de ficar quite.'
            : losses > wins + 2
              ? 'De novo? Admiro a coragem.'
              : 'Quando quiser a revanche, sabe onde me achar.';
  return {
    opponent: { id: CAREER_NEMESIS_ID, name: CAREER_NEMESIS_NAME, title: `${deck.name} · ${deck.style}`, style: deck.style, colors: deck.colors, commander: deck.commander, difficulty: level, seed: deck.seed, power },
    wins,
    losses,
    stage,
    line,
  };
}

export function recordCareerNemesis(save: CareerSave, won: boolean): CareerSave {
  const { wins, losses } = save.nemesis ?? { wins: 0, losses: 0 };
  return { ...save, nemesis: { wins: wins + (won ? 1 : 0), losses: losses + (won ? 0 : 1) } };
}
