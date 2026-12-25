'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Lock,
  PackageOpen,
  Shield,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { getPlaneswalkerLevel } from '@/engine/quests';
import { getRankedStatus } from '@/engine/ranked';
import { getCharacterPortraitUrl } from '@/engine/scryfallArt';
import { ALL_STORY_CHAPTERS, STORY_EXPANSIONS } from '@/engine/storyCampaign';
import {
  MASTERY_TRACK,
  buildAchievements,
  loadClaimedMasteryLevels,
  markMasteryLevelClaimed,
} from '@/engine/mastery';
import { loadTowerState } from '@/engine/roguelikeTower';
import { loadDraftState } from '@/engine/boosterDraft';
import { playSfx } from '@/engine/sfx';
import { GameButton, GamePanel } from '@/components/ui/GameControls';
import { CloudAccountPanel } from '@/components/profile/CloudAccountPanel';
import { useGameStore } from '@/store/useGameStore';

const AVATAR_NAMES: Record<string, string> = {
  jace: 'Jace, the Mind Sculptor',
  chandra: 'Chandra, Torch of Defiance',
  liliana: 'Liliana, Dreadhorde General',
  gideon: 'Gideon Blackblade',
  nissa: 'Nissa, Who Shakes the World',
  elspeth: 'Elspeth Resplendent',
};

export default function ProfilePage() {
  const gold = useGameStore((s) => s.gold);
  const scanShards = useGameStore((s) => s.scanShards);
  const boosterTokens = useGameStore((s) => s.boosterTokens);
  const xp = useGameStore((s) => s.xp);
  const scans = useGameStore((s) => s.scans);
  const secret6StarCleared = useGameStore((s) => s.secret6StarCleared);
  const addScanShards = useGameStore((s) => s.addScanShards);
  const addBoosterTokens = useGameStore((s) => s.addBoosterTokens);
  const recordDuelVictory = useGameStore((s) => s.recordDuelVictory);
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

  const [claimedMastery, setClaimedMastery] = useState<number[]>([]);
  const [towerBestFloor, setTowerBestFloor] = useState(0);
  const [draftWins, setDraftWins] = useState(0);
  const [draftTrophies, setDraftTrophies] = useState(0);

  useEffect(() => {
    setClaimedMastery(loadClaimedMasteryLevels());
    setTowerBestFloor(loadTowerState().meta.bestFloor);
    const dMeta = loadDraftState().meta;
    setDraftWins(dMeta.totalMatchWins);
    setDraftTrophies(dMeta.trophies30);
  }, []);

  const achievements = buildAchievements({
    totalDuelWins,
    completedStoryCount: completedStoryChapterIds.length,
    scansCount: scans.length,
    rankedPoints: rankedPips * 10,
    towerBestFloor,
    draftMatchWins: draftWins,
    draftTrophies,
    secret6StarCleared,
  });

  const levelInfo = getPlaneswalkerLevel(xp);
  const rank = getRankedStatus(rankedPips);
  const avatarScryfall = AVATAR_NAMES[playerAvatarId] ?? AVATAR_NAMES.jace;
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
    <div className="space-y-4">
      {/* HERO PROFILE HEADER */}
      <GamePanel tone="gold" className="p-5">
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
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-extrabold text-[#f6e4ba]">
                  Perfil do Planeswalker
                </h1>
                <span className="rounded border border-[#e8be6c]/60 bg-[#2e2310] px-2 py-0.5 font-mono text-[10px] font-bold text-[#f6dc9c]">
                  Nv.{levelInfo.level}
                </span>
              </div>
              <p className="font-display text-sm font-semibold text-[#5ec2e6]">
                {equippedTitle ? `★ ${equippedTitle}` : levelInfo.rankTitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-slate-300">
                <span className="inline-flex items-center gap-1 text-[#f2cf84]">
                  <Coins className="h-3.5 w-3.5" />
                  {gold}G
                </span>
                <span className="inline-flex items-center gap-1 text-sky-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  {scanShards} Shards
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <PackageOpen className="h-3.5 w-3.5" />
                  {boosterTokens} Ticket(s)
                </span>
                <span>{totalDuelWins} Vitórias totais</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/duel?ranked=1">
              <GameButton variant="primary" size="md">
                <Swords className="h-4 w-4" />
                Jogar Ranked
              </GameButton>
            </Link>
            <Link href="/story">
              <GameButton variant="secondary" size="md">
                <Trophy className="h-4 w-4" />
                Modo História
              </GameButton>
            </Link>
          </div>
        </div>
      </GamePanel>

      {/* MTG ARENA RANKED CARD */}
      <GamePanel tone="obsidian" className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-full border-2 bg-black/50 shadow-xl"
              style={{ borderColor: rank.accentColor, color: rank.accentColor }}
            >
              <Shield className="h-7 w-7" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                Temporada Ranked (Estilo MTG Arena)
              </p>
              <h2 className="font-display text-2xl font-extrabold text-white">
                {rank.displayName}
              </h2>
              <p className="text-xs text-slate-300">
                IA dos NPCs neste rank:{' '}
                <strong className="text-[#f2cf84]">
                  {rank.aiDifficultyStars}★
                </strong>{' '}
                {rank.aiDifficultyStars === 6 && '(Chefe Ω / Gemini)'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center font-mono">
            <div className="rounded-[6px] border border-emerald-500/35 bg-emerald-950/30 px-3 py-2">
              <p className="text-[9.5px] text-emerald-300">Vitórias</p>
              <p className="font-display text-lg font-extrabold text-white">
                {rankedWins}
              </p>
            </div>
            <div className="rounded-[6px] border border-rose-500/35 bg-rose-950/30 px-3 py-2">
              <p className="text-[9.5px] text-rose-300">Derrotas</p>
              <p className="font-display text-lg font-extrabold text-white">
                {rankedLosses}
              </p>
            </div>
            <div className="rounded-[6px] border border-[#c99a45]/40 bg-black/40 px-3 py-2">
              <p className="text-[9.5px] text-[#f2cf84]">Winrate</p>
              <p className="font-display text-lg font-extrabold text-white">
                {rankedWins + rankedLosses > 0
                  ? `${Math.round((rankedWins / (rankedWins + rankedLosses)) * 100)}%`
                  : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Pip Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between font-mono text-[11px] text-slate-400">
            <span>Progresso na divisão</span>
            <span>
              {rank.tierId === 'MYTHIC'
                ? 'Rank Máximo Alcançado'
                : `${rank.pipsInDivision}/${rank.pipsPerDivision} pontos`}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-[4px] border border-[#6f5322]/60 bg-black/60">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${rankProgressPct}%`,
                backgroundColor: rank.accentColor,
              }}
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Escada: <strong>Bronze (1★)</strong> → <strong>Prata (2★)</strong> →{' '}
            <strong>Ouro (3★)</strong> → <strong>Platina (4★)</strong> →{' '}
            <strong>Diamante (5★)</strong> → <strong>Mítico Ω (6★)</strong>.
          </p>
        </div>
      </GamePanel>

      {/* STORY COMPLETION MEDALS (9 ERAS) */}
      <GamePanel tone="obsidian" className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold text-[#f6e4ba]">
              Medalhas do Modo História ({completedErasCount}/{STORY_EXPANSIONS.length} Eras)
            </h2>
            <p className="text-xs text-slate-400">
              {completedStoryChapterIds.length}/{ALL_STORY_CHAPTERS.length}{' '}
              capítulos concluídos · Clique em uma medalha desbloqueada para equipar o título
            </p>
          </div>
          {equippedTitle && (
            <GameButton
              variant="ghost"
              size="sm"
              onClick={() => setEquippedTitle(null)}
            >
              Remover Título
            </GameButton>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STORY_EXPANSIONS.map((exp) => {
            const doneCount = exp.chapters.filter((ch) =>
              completedStoryChapterIds.includes(ch.id)
            ).length;
            const completed =
              exp.chapters.length > 0 && doneCount === exp.chapters.length;
            const medalTitle = exp.expansionMasteryReward?.title ?? exp.name;
            const isEquipped = equippedTitle === medalTitle;

            const rankedTotal = rankedWins + rankedLosses;
  const rankedWinrate =
    rankedTotal > 0 ? Math.round((rankedWins / rankedTotal) * 100) : 0;
  const historyWins = duelHistory.filter((h) => h.won).length;
  const historyWinrate =
    duelHistory.length > 0
      ? Math.round((historyWins / duelHistory.length) * 100)
      : 0;

  return (
              <button
                key={exp.id}
                type="button"
                disabled={!completed}
                onClick={() => {
                  if (!completed) return;
                  playSfx('QUEST_CLAIM');
                  setEquippedTitle(isEquipped ? null : medalTitle);
                }}
                className={`flex items-center gap-3 rounded-[8px] border p-3.5 text-left transition ${
                  isEquipped
                    ? 'border-[#f2cf84] bg-[#332712]/85 shadow-[0_0_18px_rgba(242,207,132,0.3)]'
                    : completed
                      ? 'border-emerald-400/55 bg-emerald-950/25 hover:border-[#f2cf84] cursor-pointer'
                      : 'border-white/[0.07] bg-black/35 opacity-75 cursor-default'
                }`}
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 ${
                    completed
                      ? 'border-[#f2cf84] bg-[#3b2c12] text-[#f2cf84]'
                      : 'border-slate-700 bg-black/60 text-slate-500'
                  }`}
                >
                  {completed ? (
                    <Award className="h-6 w-6" />
                  ) : (
                    <Lock className="h-5 w-5" />
                  )}
                </div>

                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate font-display text-xs font-extrabold text-[#f6e4ba]">
                    Era {exp.eraOrder} · {exp.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-300">
                    {medalTitle}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                    {completed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {isEquipped ? 'Título Equipado' : 'Concluída'}
                      </span>
                    ) : (
                      <span>
                        {doneCount}/{exp.chapters.length} capítulos
                      </span>
                    )}
                    {isEquipped && <Crown className="h-3 w-3 text-[#f2cf84]" />}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </GamePanel>

      {/* MASTERY PASS TRACK (MTG ARENA STYLE) */}
      <GamePanel className="game-surface-gold space-y-3 p-4">
        <div>
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
            Passe de Maestria de Perim (10 Níveis)
          </h2>
          <p className="text-xs text-slate-300">
            Seu XP Atual: {xp} XP · Resgate Gold, Shards, Tickets de Booster e
            Títulos
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {MASTERY_TRACK.map((tier) => {
            const unlocked = xp >= tier.requiredXp;
            const claimed = claimedMastery.includes(tier.level);
            const rankedTotal = rankedWins + rankedLosses;
  const rankedWinrate =
    rankedTotal > 0 ? Math.round((rankedWins / rankedTotal) * 100) : 0;
  const historyWins = duelHistory.filter((h) => h.won).length;
  const historyWinrate =
    duelHistory.length > 0
      ? Math.round((historyWins / duelHistory.length) * 100)
      : 0;

  return (
              <div
                key={tier.level}
                className={`flex flex-col justify-between gap-2 rounded-lg border p-3 ${
                  claimed
                    ? 'border-emerald-500/40 bg-emerald-950/25'
                    : unlocked
                      ? 'border-[#f2cf84] bg-[#2e2310]/80 shadow-[0_0_16px_rgba(242,207,132,0.25)]'
                      : 'border-white/10 bg-black/45 opacity-70'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-bold text-[#f2cf84]">
                      NV.{tier.level}
                    </span>
                    <span className="text-slate-400">{tier.requiredXp} XP</span>
                  </div>
                  <p className="font-display text-xs font-bold text-white">
                    {tier.label}
                  </p>
                  <p className="font-mono text-[10px] text-slate-300">
                    +{tier.rewardGold}G · +{tier.rewardShards}SH · +
                    {tier.rewardBoosterTokens} Ticket
                    {tier.rewardBoosterTokens > 1 ? 's' : ''}
                  </p>
                  {tier.unlockTitle && (
                    <p className="font-mono text-[9.5px] text-amber-300">
                      Título: {tier.unlockTitle}
                    </p>
                  )}
                </div>

                {claimed ? (
                  <span className="inline-flex items-center justify-center gap-1 rounded bg-emerald-950/70 py-1 font-mono text-[10px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Resgatado
                  </span>
                ) : unlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('VICTORY');
                      recordDuelVictory(
                        `mastery-lv-${tier.level}`,
                        tier.rewardGold,
                        undefined,
                        false
                      );
                      addScanShards(tier.rewardShards);
                      addBoosterTokens(tier.rewardBoosterTokens);
                      if (tier.unlockTitle) setEquippedTitle(tier.unlockTitle);
                      setClaimedMastery(markMasteryLevelClaimed(tier.level));
                    }}
                    className="rounded-md border-b-2 border-[#9a3412] bg-gradient-to-b from-[#fb923c] to-[#c2410c] py-1.5 font-display text-[11px] font-extrabold text-white hover:brightness-110"
                  >
                    Resgatar
                  </button>
                ) : (
                  <span className="inline-flex items-center justify-center gap-1 rounded bg-black/50 py-1 font-mono text-[10px] text-slate-500">
                    <Lock className="h-3 w-3" />
                    Bloqueado
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </GamePanel>

      {/* ACHIEVEMENTS GRID */}
      <GamePanel className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#f6e4ba]">
              Conquistas & Winrate do Multiverso
            </h2>
            <p className="text-xs text-slate-300">
              {achievements.filter((a) => a.current >= a.target).length}/
              {achievements.length} desbloqueadas
            </p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-[10.5px]">
            <span className="rounded border border-sky-400/40 bg-sky-950/50 px-2.5 py-1 text-sky-200">
              Ranked WR: {rankedWinrate}% ({rankedWins}V/{rankedLosses}D)
            </span>
            <span className="rounded border border-emerald-400/40 bg-emerald-950/50 px-2.5 py-1 text-emerald-200">
              Arena WR: {historyWinrate}% ({historyWins}/{duelHistory.length})
            </span>
            <span className="rounded border border-orange-400/40 bg-orange-950/50 px-2.5 py-1 text-orange-200">
              Torre: Andar {towerBestFloor}/100
            </span>
            <span className="rounded border border-[#f2cf84]/40 bg-[#2e2310]/60 px-2.5 py-1 text-[#f6dc9c]">
              Draft: {draftTrophies} Troféu(s)
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {achievements.map((ach) => {
            const done = ach.current >= ach.target;
            const pct = Math.round((ach.current / ach.target) * 100);
            const rankedTotal = rankedWins + rankedLosses;
  const rankedWinrate =
    rankedTotal > 0 ? Math.round((rankedWins / rankedTotal) * 100) : 0;
  const historyWins = duelHistory.filter((h) => h.won).length;
  const historyWinrate =
    duelHistory.length > 0
      ? Math.round((historyWins / duelHistory.length) * 100)
      : 0;

  return (
              <div
                key={ach.id}
                className={`rounded-lg border p-3 ${
                  done
                    ? 'border-emerald-400/50 bg-emerald-950/25'
                    : 'border-white/10 bg-black/45'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xl">{ach.icon}</span>
                  <span
                    className={`font-mono text-[10px] font-bold ${
                      done ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {ach.current}/{ach.target}
                  </span>
                </div>
                <p className="mt-1 font-display text-xs font-bold text-white">
                  {ach.title}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {ach.description}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${
                      done ? 'bg-emerald-400' : 'bg-[#d6a954]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </GamePanel>

      <CloudAccountPanel />
    </div>
  );
}
