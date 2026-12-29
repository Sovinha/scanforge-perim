'use client';

import { PageHero } from '@/components/ui/PageHero';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Gem,
  Lock,
  Moon,
  PackageOpen,
  Shield,
  Swords,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { getRankedStatus } from '@/engine/ranked';
import { getCharacterPortraitUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { ALL_STORY_CHAPTERS, STORY_EXPANSIONS } from '@/engine/storyCampaign';
import {
  WIN_TITLES,
  buildAchievements,
  getBestTitle,
  hasWinTitle,
} from '@/engine/mastery';
import { loadTowerRecord } from '@/engine/career/careerStorage';
import { loadDraftState } from '@/engine/boosterDraft';
import { PLAYER_AVATAR_CARDS } from '@/engine/playerAvatar';
import { playSfx } from '@/engine/sfx';
import { ProgressBar } from '@/components/career/careerUi';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { GameButton } from '@/components/ui/GameControls';
import { CloudAccountPanel } from '@/components/profile/CloudAccountPanel';
import { useGameStore } from '@/store/useGameStore';

const ACHIEVEMENT_ICON: Record<string, LucideIcon> = {
  'ach-first-blood': Swords,
  'ach-story-scholar': BookOpen,
  'ach-tower-climber': Flame,
  'ach-limited-pro': PackageOpen,
  'ach-draft-trophy': Trophy,
  'ach-collector': Gem,
  'ach-ranked-climber': Shield,
  'ach-omega-slayer': Moon,
};

export default function ProfilePage() {
  const xp = useGameStore((s) => s.xp);
  const scans = useGameStore((s) => s.scans);
  const secret6StarCleared = useGameStore((s) => s.secret6StarCleared);
  const totalDuelWins = useGameStore((s) => s.totalDuelWins);
  const duelHistory = useGameStore((s) => s.duelHistory);
  const rankedPips = useGameStore((s) => s.rankedPips);
  const rankedWins = useGameStore((s) => s.rankedWins);
  const rankedLosses = useGameStore((s) => s.rankedLosses);
  const playerAvatarId = useGameStore((s) => s.playerAvatarId);
  const equippedTitle = useGameStore((s) => s.equippedTitle);
  const setEquippedTitle = useGameStore((s) => s.setEquippedTitle);
  const completedStoryChapterIds = useGameStore(
    (s) => s.completedStoryChapterIds
  );

  const [towerRecord, setTowerRecord] = useState({ best: 0, old: 0 });
  const [draftWins, setDraftWins] = useState(0);
  const [draftTrophies, setDraftTrophies] = useState(0);

  useEffect(() => {
    setTowerRecord(loadTowerRecord());
    const dMeta = loadDraftState().meta;
    setDraftWins(dMeta.totalMatchWins);
    setDraftTrophies(dMeta.trophies30);
  }, []);

  const achievements = buildAchievements({
    totalDuelWins,
    completedStoryCount: completedStoryChapterIds.length,
    scansCount: scans.length,
    rankedPoints: rankedPips * 10,
    // Whoever got there in the old tower keeps the achievement.
    towerBestFloor: Math.max(towerRecord.best, towerRecord.old),
    draftMatchWins: draftWins,
    draftTrophies,
    secret6StarCleared,
  });

  const bestTitle = getBestTitle(totalDuelWins, xp);
  const rank = getRankedStatus(rankedPips);
  const avatarScryfall = PLAYER_AVATAR_CARDS[playerAvatarId] ?? PLAYER_AVATAR_CARDS.jace;
  const completedErasCount = STORY_EXPANSIONS.filter(
    (exp) =>
      exp.chapters.length > 0 &&
      exp.chapters.every((ch) => completedStoryChapterIds.includes(ch.id))
  ).length;

  const rankProgressPct =
    rank.tierId === 'MYTHIC'
      ? 100
      : Math.round((rank.pipsInDivision / Math.max(1, rank.pipsPerDivision)) * 100);

  const rankedTotal = rankedWins + rankedLosses;
  const rankedWinrate =
    rankedTotal > 0 ? Math.round((rankedWins / rankedTotal) * 100) : 0;
  const historyWins = duelHistory.filter((h) => h.won).length;
  const historyWinrate =
    duelHistory.length > 0
      ? Math.round((historyWins / duelHistory.length) * 100)
      : 0;

  return (
    <div className="space-y-5 pb-8">
      {/* HERO PROFILE HEADER */}
      <PageHero art="Omniscience" title={equippedTitle ?? bestTitle} description={`${totalDuelWins} ${totalDuelWins === 1 ? 'vitória' : 'vitórias'} em duelos, ${scans.length} cartas na coleção.`}>
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-[#f2cf84] shadow-[0_0_24px_rgba(242,207,132,0.4)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getCharacterPortraitUrl(playerAvatarId, avatarScryfall)}
                alt={playerAvatarId}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/duel?ranked=1">
              <GameButton variant="primary" size="md">
                <Swords className="h-4 w-4" />
                Jogar ranqueada
              </GameButton>
            </Link>
            <Link href="/story">
              <GameButton variant="secondary" size="md">
                <Trophy className="h-4 w-4" />
                Modo história
              </GameButton>
            </Link>
          </div>
        </div>
      </PageHero>

      <section className="mtg-frame reveal p-4 sm:p-5">
        <NamePlate className="mb-4" aside={rank.tierId === 'MYTHIC' ? 'Topo da escada' : `${rank.pipsInDivision} de ${rank.pipsPerDivision} pontos`}>
          Temporada ranqueada
        </NamePlate>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <div className="flex items-center gap-4">
            <span
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-[3px] bg-black/50"
              style={{ borderColor: rank.accentColor, color: rank.accentColor }}
            >
              <Shield className="h-8 w-8" />
            </span>
            <div>
              <p className="font-display text-3xl font-extrabold leading-none text-white">{rank.displayName}</p>
              <p className="mt-1.5 text-sm text-slate-300">Rivais de {rank.aiDifficultyStars} de 6 estrelas</p>
            </div>
          </div>
          <dl className="flex gap-8 sm:ml-auto">
            {[
              ['Vitórias', rankedWins],
              ['Derrotas', rankedLosses],
              ['Aproveitamento', rankedTotal > 0 ? `${rankedWinrate}%` : '0%'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-slate-400">{label}</dt>
                <dd className="font-display text-2xl font-extrabold text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <ProgressBar value={rankProgressPct} max={100} label="Progresso na divisão" color={rank.accentColor} className="mt-5 h-2.5" />
        <p className="mt-2.5 text-sm text-slate-400">Bronze, Prata, Ouro, Platina, Diamante e Mítico: cada degrau traz rivais uma estrela mais fortes.</p>
      </section>

      <section className="mtg-frame reveal p-4 sm:p-5">
        <NamePlate className="mb-3" aside={`${completedErasCount} de ${STORY_EXPANSIONS.length} eras`}>
          Medalhas da história
        </NamePlate>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-300">
          <p>
            {completedStoryChapterIds.length} de {ALL_STORY_CHAPTERS.length} capítulos vencidos. Toque em uma medalha ganha para usar o título.
          </p>
          {equippedTitle && (
            <GameButton variant="ghost" size="sm" onClick={() => setEquippedTitle(null)}>
              Remover título
            </GameButton>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STORY_EXPANSIONS.map((exp) => {
            const doneCount = exp.chapters.filter((ch) => completedStoryChapterIds.includes(ch.id)).length;
            const completed = exp.chapters.length > 0 && doneCount === exp.chapters.length;
            const medalTitle = exp.expansionMasteryReward?.title ?? exp.name;
            const isEquipped = equippedTitle === medalTitle;
            return (
              <button
                key={exp.id}
                type="button"
                disabled={!completed}
                aria-pressed={isEquipped}
                onClick={() => {
                  playSfx('QUEST_CLAIM');
                  setEquippedTitle(isEquipped ? null : medalTitle);
                }}
                className={`art-tile flex min-h-[128px] flex-col justify-end p-3.5 text-left ${completed ? '' : 'is-locked'} ${isEquipped ? 'outline-2 outline-[#f2cf84]' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={getScryfallArtCropByExactName(exp.bannerScryfallArt)} alt="" loading="lazy" decoding="async" className="art-tile-img" />
                <span className="font-display text-lg font-bold leading-tight text-[#fbeecb]">{medalTitle}</span>
                <span className="mt-0.5 flex items-center justify-between gap-3 text-[13px] text-slate-200">
                  {exp.name}
                  <span className="inline-flex shrink-0 items-center gap-1.5 tabular-nums">
                    {completed ? <Award className="h-4 w-4 text-[#f2cf84]" /> : <Lock className="h-3.5 w-3.5" />}
                    {isEquipped ? 'Em uso' : `${doneCount}/${exp.chapters.length}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mtg-frame reveal p-4 sm:p-5">
        <NamePlate className="mb-3" aside={`${WIN_TITLES.filter((t) => hasWinTitle(t, totalDuelWins, xp)).length} de ${WIN_TITLES.length}`}>
          Títulos de duelista
        </NamePlate>
        <p className="mb-4 text-sm text-slate-300">Cada vitória em duelo conta. Toque em um título ganho para usar no seu nome.</p>
        <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {WIN_TITLES.map((tier) => {
            const earned = hasWinTitle(tier, totalDuelWins, xp);
            const inUse = (equippedTitle ?? bestTitle) === tier.title;
            return (
              <li key={tier.title}>
                <button
                  type="button"
                  disabled={!earned}
                  aria-pressed={inUse}
                  onClick={() => {
                    playSfx('QUEST_CLAIM');
                    setEquippedTitle(tier.title);
                  }}
                  className={`flex h-full w-full flex-col rounded-lg p-3.5 text-left ${inUse ? 'bg-[#3b2c12] outline-2 outline-[#f2cf84]' : earned ? 'bg-black/35 transition-colors hover:bg-[#3b2c12]' : 'bg-black/35'}`}
                >
                  <span className={`font-display text-base font-bold leading-tight ${earned ? 'text-[#fbeecb]' : 'text-slate-400'}`}>{tier.title}</span>
                  <span className="mt-1 text-sm text-slate-300">{tier.wins === 1 ? 'Primeira vitória' : `${tier.wins} vitórias`}</span>
                  <span className="mt-auto flex w-full pt-3">
                    {earned ? (
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-[#f2cf84]">
                        <CheckCircle2 className="h-4 w-4" /> {inUse ? 'Em uso' : 'Conquistado'}
                      </span>
                    ) : (
                      <ProgressBar value={totalDuelWins} max={tier.wins} label={tier.title} className="h-1.5 flex-1" />
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mtg-frame reveal p-4 sm:p-5">
        <NamePlate className="mb-3" aside={`${achievements.filter((a) => a.current >= a.target).length} de ${achievements.length}`}>
          Conquistas
        </NamePlate>
        <p className="mb-4 text-sm text-slate-300">
          {duelHistory.length > 0 ? `${historyWinrate}% de vitórias nos últimos ${duelHistory.length} duelos. ` : ''}
          Melhor andar da torre: {towerRecord.best} de 50. Troféus de draft: {draftTrophies}.
        </p>
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {achievements.map((ach) => {
            const done = ach.current >= ach.target;
            const Icon = ACHIEVEMENT_ICON[ach.id] ?? Trophy;
            return (
              <li key={ach.id} className="flex gap-3 rounded-lg bg-black/35 p-3.5">
                <Icon className={`mt-0.5 h-7 w-7 shrink-0 ${done ? 'text-[#f2cf84]' : 'text-slate-500'}`} aria-hidden="true" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="font-display text-base font-bold leading-tight text-white">{ach.title}</p>
                  <p className="mb-2.5 mt-1 text-sm leading-snug text-slate-300">{ach.description}</p>
                  <div className="mt-auto flex items-center gap-2.5 text-[13px] tabular-nums text-slate-300">
                    <ProgressBar value={ach.current} max={ach.target} label={ach.title} className="h-1.5 flex-1" />
                    {Math.min(ach.current, ach.target)}/{ach.target}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <CloudAccountPanel />
    </div>
  );
}
