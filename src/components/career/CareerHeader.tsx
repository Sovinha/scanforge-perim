'use client';

import { Flame, Mail, PackageOpen, Settings } from 'lucide-react';
import {
  CAREER_SEASON_ROUNDS,
  getCareerDeckPower,
  getCareerLeague,
  getCareerLevel,
  getCareerSeasonView,
  getUnclaimedCareerLevels,
  isCareerEmailClaimable,
  type CareerSave,
} from '@/engine/career';
import { PageHero } from '@/components/ui/PageHero';
import { GameButton } from '@/components/ui/GameControls';
import { PowerBadge } from '@/components/deckbuilder/deckUi';
import { Gold, LeagueEmblem, ProgressBar } from './careerUi';

interface CareerHeaderProps {
  save: CareerSave;
  onClaimLevels: () => void;
  onOpenInbox: () => void;
  onOpenBoosters: () => void;
  onOpenSettings: () => void;
  onOpenDeck: () => void;
}

export function CareerHeader({
  save,
  onClaimLevels,
  onOpenInbox,
  onOpenBoosters,
  onOpenSettings,
  onOpenDeck,
}: CareerHeaderProps) {
  const league = getCareerLeague(save);
  const season = getCareerSeasonView(save);
  const level = getCareerLevel(save.xp ?? 0);
  const pendingLevels = getUnclaimedCareerLevels(save).length;
  const credits =
    (save.freeBoosterCredits ?? 0) +
    Object.values(save.editionBoosterCredits ?? {}).reduce((n, qty) => n + qty, 0);
  const inbox = save.inbox ?? [];
  const waiting = inbox.filter((m) => isCareerEmailClaimable(m) || !m.read).length;

  return (
    <PageHero art="Arena of Glory" title={`Liga ${league.name}`} artPosition="50% 55%" className="[&>div]:pt-20 sm:[&>div]:pt-7">
      <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-6">
        <span className="flex h-11 items-center gap-4 rounded-lg bg-black/65 px-4 text-lg">
          <Gold value={save.gold} />
          {save.streak > 1 && (
            <span className="inline-flex items-center gap-1 font-display font-bold text-orange-300" title="Vitórias seguidas">
              <Flame className="h-[1em] w-[1em] fill-orange-400/60" aria-hidden="true" />
              {save.streak}
              <span className="sr-only">vitórias seguidas</span>
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={onOpenInbox}
          aria-label={waiting > 0 ? `Mensagens, ${waiting} pendentes` : 'Mensagens'}
          className={`relative flex h-11 w-11 items-center justify-center rounded-lg bg-black/65 text-slate-100 transition hover:bg-black/85 hover:text-[#f2cf84] ${
            waiting > 0 ? 'claim-glow' : ''
          }`}
        >
          <Mail className="h-5 w-5" />
          {waiting > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f2cf84] px-1 font-display text-xs font-extrabold text-[#140e04]">
              {waiting}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Opções da carreira"
          className="hidden h-11 w-11 items-center justify-center rounded-lg bg-black/65 text-slate-300 transition hover:bg-black/85 hover:text-[#f2cf84] sm:flex"
        >
          <Settings className="h-5 w-5" />
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div className="flex items-center gap-3.5">
          <LeagueEmblem league={league.index} size={64} />
          <div>
            <p className="font-display text-xl font-bold text-white [text-shadow:0_2px_10px_#000]">
              {season.place}º lugar
            </p>
            <p className="text-sm text-slate-200 [text-shadow:0_1px_6px_#000]">
              Temporada {season.index}, duelo {Math.min(season.round + 1, CAREER_SEASON_ROUNDS)} de{' '}
              {CAREER_SEASON_ROUNDS}
            </p>
          </div>
        </div>

        <button type="button" onClick={onOpenDeck} className="rounded-lg bg-black/55 px-4 py-2.5 transition hover:bg-black/80" aria-label={`Abrir o deck, força ${getCareerDeckPower(save)}`}>
          <PowerBadge value={getCareerDeckPower(save)} label="Força do deck" />
        </button>

        <div className="w-full max-w-[300px]">
          <div className="mb-1.5 flex items-baseline justify-between text-sm">
            <span className="font-display font-bold text-white">Nível {level.level}</span>
            <span className="tabular-nums text-slate-300">
              {level.xpInLevel} / {level.xpNeeded} XP
            </span>
          </div>
          <ProgressBar value={level.xpInLevel} max={level.xpNeeded} label="Experiência para o próximo nível" className="h-2.5" />
        </div>

        <div className="flex flex-wrap gap-3">
          {pendingLevels > 0 && (
            <GameButton variant="primary" onClick={onClaimLevels} className="claim-glow">
              {pendingLevels === 1 ? 'Coletar prêmio de nível' : `Coletar ${pendingLevels} prêmios de nível`}
            </GameButton>
          )}
          {credits > 0 && (
            <GameButton variant="arcane" onClick={onOpenBoosters}>
              <PackageOpen className="h-4 w-4" />
              {credits === 1 ? 'Abrir 1 booster grátis' : `Abrir ${credits} boosters grátis`}
            </GameButton>
          )}
        </div>
      </div>
    </PageHero>
  );
}
