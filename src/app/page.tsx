'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Download, Lock, Play, RotateCcw, Trophy, Upload } from 'lucide-react';
import {
  ALL_REGIONS,
  CARDS_BY_ID,
  TOP200_ARCHETYPES,
} from '@/engine/catalog';
import {
  PERIM_QUESTS,
  getPlaneswalkerLevel,
  type QuestMetrics,
} from '@/engine/quests';
import { playSfx } from '@/engine/sfx';
import { CUPS_BY_ID, PERIM_CUPS } from '@/engine/tournament';
import { hasSpells } from '@/engine/loanDecks';
import { LESSON_DONE_KEY } from '@/engine/lesson';
import { useGameStore } from '@/store/useGameStore';
import { getRegionMapArtUrl, getScryfallArtCropByExactName } from '@/engine/scryfallArt';
import { MtgManaIcon } from '@/components/duel/MtgManaIcon';
import { ManaPentagon, NamePlate } from '@/components/ui/ManaPentagon';
import { REGION_MANA, getRouteMana } from '@/components/ui/manaTheme';
import { PageHero } from '@/components/ui/PageHero';
import { LeagueEmblem, ProgressBar } from '@/components/career/careerUi';

const MODES = [
  { href: '/duel', title: 'Mesa de duelo', description: 'Jogue contra a IA em 1v1, 2v2 ou mesa de quatro.', art: "Duelist's Heritage" },
  { href: '/pvp', title: 'PvP online', description: 'Crie uma sala e desafie um amigo.', art: 'Lightning Bolt' },
  { href: '/draft', title: 'Draft e Selado', description: 'Abra boosters e monte o deck na hora.', art: 'Ponder' },
  { href: '/career?tab=tower', title: 'Torre', description: '50 guardiões contra o seu deck da carreira.', art: 'Reliquary Tower' },
  { href: '/story', title: 'Modo História', description: 'Reviva as grandes guerras do Magic, da Guerra dos Irmãos à Guerra da Centelha.', art: 'Nicol Bolas, Dragon-God', wide: true },
  { href: '/play', title: 'Mapa de Perim', description: 'Explore regiões e capture cartas.', art: 'Expedition Map' },
  { href: '/deckbuilder', title: 'Decks', description: `${TOP200_ARCHETYPES.length} arquétipos prontos para copiar.`, art: 'Open the Armory' },
];

/** Name bar with the mana of the place, as on a card. */
function ModeName({ href, children, big }: { href: string; children: string; big?: boolean }) {
  const mana = getRouteMana(href);
  return (
    <span className={`mtg-plate font-display font-bold ${big ? 'text-2xl sm:text-3xl' : 'text-lg'}`}>
      {children}
      {mana === 'M' ? <ManaPentagon className="h-6 w-6" /> : <MtgManaIcon color={mana} size="lg" className={big ? '!h-8 !w-8' : ''} />}
    </span>
  );
}


const SAVE_BUTTON =
  'inline-flex h-10 items-center gap-2 rounded-lg px-3.5 font-semibold text-slate-200 ring-1 ring-white/15 transition hover:text-white hover:ring-white/40';
const CTA_CLASS =
  'arena-cta-shimmer inline-flex h-12 items-center rounded-lg bg-gradient-to-b from-[#f2cf84] to-[#b8862f] px-7 font-display text-lg font-bold text-[#140e04] shadow-[0_4px_0_#4a3512] transition hover:brightness-110 active:translate-y-0.5 active:shadow-[0_2px_0_#4a3512]';
const PANEL = 'mtg-frame p-4 sm:p-5';

export default function DashboardPage() {
  const router = useRouter();
  const scans = useGameStore((state) => state.scans);
  const decks = useGameStore((state) => state.decks);
  const activeDeckId = useGameStore((state) => state.activeDeckId);
  const unlockedRegionIds = useGameStore((state) => state.unlockedRegionIds);
  const ownedGearIds = useGameStore((state) => state.ownedGearIds);
  const totalDuelWins = useGameStore((state) => state.totalDuelWins);
  const rivalWins = useGameStore((state) => state.rivalWins);
  const xp = useGameStore((state) => state.xp);
  const claimedQuestIds = useGameStore((state) => state.claimedQuestIds);
  const activeTournament = useGameStore((state) => state.activeTournament);
  const tournamentsWon = useGameStore((state) => state.tournamentsWon);

  const setCurrentRegion = useGameStore((state) => state.setCurrentRegion);
  const claimQuest = useGameStore((state) => state.claimQuest);
  const startTournament = useGameStore((state) => state.startTournament);
  const claimTournamentReward = useGameStore(
    (state) => state.claimTournamentReward
  );
  const abandonTournament = useGameStore((state) => state.abandonTournament);
  const exportSaveJson = useGameStore((state) => state.exportSaveJson);
  const importSaveJson = useGameStore((state) => state.importSaveJson);
  const resetSave = useGameStore((state) => state.resetSave);

  /** Known only in the browser. Somebody with no wins and no deck starts by learning. */
  const [taught, setTaught] = useState(true);
  useEffect(() => setTaught(localStorage.getItem(LESSON_DONE_KEY) !== null), []);
  const isNew = !taught && totalDuelWins === 0 && !decks.some(hasSpells);

  const [toast, setToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [career, setCareer] = useState<{ place: number; gold: number; league: number; leagueName: string } | null>(null);
  // Loaded after the page is up: only the career tile needs this code.
  useEffect(() => {
    void Promise.all([
      import('@/engine/career/careerStorage'),
      import('@/engine/career/careerLogic'),
      import('@/engine/career/careerProgress'),
    ]).then(([storage, logic, progress]) => {
      const save = storage.loadCareerSave();
      if (!save) return;
      const league = progress.getCareerLeague(save);
      setCareer({ place: logic.getCareerSeasonView(save).place, gold: save.gold, league: league.index, leagueName: league.name });
    });
  }, []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCup = activeTournament
    ? CUPS_BY_ID.get(activeTournament.cupId)
    : null;

  const handleExportSave = () => {
    const json = exportSaveJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scanforge-perim-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    playSfx('CLICK');
    setToast('Backup do save exportado.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importSaveJson(String(reader.result ?? ''));
      if (res.ok) {
        playSfx('QUEST_CLAIM');
        setToast('Save importado com sucesso.');
      } else {
        playSfx('SCAN_ALERT');
        setToast(res.error ?? 'Falha ao importar save.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeDeck = decks.find((deck) => deck.id === activeDeckId) ?? decks[0];
  const prismaticCount = scans.filter((s) => s.quality === 'PRISMATIC').length;
  const levelInfo = getPlaneswalkerLevel(xp);

  const questMetrics: QuestMetrics = {
    totalScans: scans.length,
    prismaticScans: prismaticCount,
    totalDuelWins,
    rivalWins,
    unlockedRegionsCount: unlockedRegionIds.length,
    decksCount: decks.length,
    ownedGearCount: ownedGearIds.length,
  };

  const jumpToRegion = (regionId: string, unlockReq: number) => {
    const unlocked =
      unlockReq <= totalDuelWins || unlockedRegionIds.includes(regionId);
    if (!unlocked) return;
    playSfx('PORTAL');
    setCurrentRegion(regionId);
    router.push('/play');
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 pb-8">
      <PageHero
        art="Interplanar Beacon"
        title="Bem-vindo a Perim"
        artPosition="50% 45%"
        className="!min-h-[270px]"
        description={`${levelInfo.rankTitle}, nível ${levelInfo.level}. Seu deck ativo é ${activeDeck?.name ?? 'o inicial'}.`}
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link href={isNew ? '/duel?learn=1' : '/duel'} onClick={() => playSfx('PORTAL')} className={CTA_CLASS}>
            {isNew ? 'Aprender jogando' : 'Jogar agora'}
          </Link>
          <Link href={isNew ? '/duel' : '/duel?learn=1'} onClick={() => playSfx('CLICK')} className="inline-flex min-h-11 items-center font-semibold text-slate-100 underline-offset-4 hover:underline">
            {isNew ? 'Já sei jogar' : 'Partida guiada'}
          </Link>
          <div className="w-56">
            <p className="mb-1.5 flex justify-between text-sm text-slate-200">
              <span>Próximo nível</span>
              <span className="tabular-nums">
                {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP
              </span>
            </p>
            <ProgressBar value={levelInfo.pct} max={100} label="Experiência" />
          </div>
        </div>
      </PageHero>

      {toast && (
        <p role="status" className="rise-in rounded-lg bg-emerald-950/60 px-4 py-3 text-sm text-emerald-200 ring-1 ring-emerald-400/30">
          {toast}
        </p>
      )}

      <section aria-label="Modos de jogo" className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:grid-rows-[repeat(3,190px)]">
        <Link href="/career" data-mana={getRouteMana('/career')} onClick={() => playSfx('CLICK')} className="art-tile col-span-2 row-span-2 flex min-h-[280px] flex-col justify-end p-3 sm:p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getScryfallArtCropByExactName('Arena of Glory')} alt="" className="art-tile-img" />
          <ModeName href="/career" big>
            Carreira
          </ModeName>
          <span className="mt-2.5 max-w-lg px-1.5 text-[15px] leading-relaxed text-slate-200">
            {career
              ? `Você está em ${career.place}º lugar na temporada, com ${career.gold} Gold na banca.`
              : 'Comece com um deck simples, abra boosters de todas as edições e suba da Liga Bronze à Mítica.'}
          </span>
          {career && (
            <span className="mt-3 flex items-center gap-3 px-1.5">
              <LeagueEmblem league={career.league} size={48} />
              <span className="font-display text-lg font-bold text-white">Liga {career.leagueName}</span>
            </span>
          )}
        </Link>
        {MODES.map((mode) => (
          <Link
            key={mode.href}
            href={mode.href}
            data-mana={getRouteMana(mode.href)}
            onClick={() => playSfx('CLICK')}
            className={`art-tile flex min-h-[190px] flex-col justify-end p-2.5 ${mode.wide ? 'col-span-2' : ''}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={getScryfallArtCropByExactName(mode.art)} alt="" loading="lazy" decoding="async" className="art-tile-img" />
            <ModeName href={mode.href}>{mode.title}</ModeName>
            <span className="mt-2 min-h-9 px-1.5 text-[13px] leading-snug text-slate-200">{mode.description}</span>
          </Link>
        ))}
      </section>

      {/* Split Lower Deck: Regions + Tournaments */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        {/* Fast-Travel Regions */}
        <section className={`${PANEL} xl:col-span-7`}>
          <NamePlate className="mb-3.5" aside={`${unlockedRegionIds.length} de ${ALL_REGIONS.length} abertos`}>
            Portais
          </NamePlate>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {ALL_REGIONS.map((reg) => {
              const unlocked = reg.unlockWinsRequired <= totalDuelWins || unlockedRegionIds.includes(reg.id);
              return (
                <button
                  key={reg.id}
                  type="button"
                  data-mana={REGION_MANA[reg.id] ?? 'M'}
                  disabled={!unlocked}
                  onClick={() => jumpToRegion(reg.id, reg.unlockWinsRequired)}
                  className={`art-tile flex min-h-[92px] flex-col justify-end p-3 text-left ${unlocked ? '' : 'is-locked cursor-not-allowed'}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={getRegionMapArtUrl(reg.id)} alt="" loading="lazy" decoding="async" className="art-tile-img" />
                  <span className="text-sm font-semibold leading-tight text-white">{reg.name}</span>
                  {!unlocked && (
                    <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-300">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Abre com {reg.unlockWinsRequired} {reg.unlockWinsRequired === 1 ? 'vitória' : 'vitórias'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Perim Cups */}
        <section className={`${PANEL} xl:col-span-5`}>
          <NamePlate
            className="mb-3.5"
            aside={`Troféus: ${(tournamentsWon.CUP_COLORS ?? 0) + (tournamentsWon.CUP_GUILDS ?? 0) + (tournamentsWon.CUP_RIFTS ?? 0)}`}
          >
            Copas de Perim
          </NamePlate>

          {activeTournament && activeCup ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#f0cb7f]">
                    {activeCup.name}
                  </h3>
                  <p className="text-xs text-slate-400">{activeCup.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => abandonTournament()}
                  className="rounded-md border border-white/10 px-2 py-1 text-[13px] text-slate-300 hover:text-white"
                >
                  Encerrar
                </button>
              </div>

              <div className="space-y-1.5">
                {activeCup.rounds.map((r) => {
                  const done =
                    activeTournament.completed ||
                    r.roundIndex < activeTournament.currentRound;
                  const current =
                    !activeTournament.completed &&
                    r.roundIndex === activeTournament.currentRound;
                  return (
                    <div
                      key={r.npc.id}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                        done
                          ? 'border-emerald-500/30 bg-emerald-950/20'
                          : current
                            ? 'border-[#d6a954]/50 bg-[#d6a954]/10'
                            : 'border-white/[0.05] bg-well opacity-60'
                      }`}
                    >
                      <div>
                        <span className="text-xs text-slate-400">
                          {r.stageLabel}
                        </span>
                        <p className="font-display font-semibold text-white">
                          {r.npc.name}
                        </p>
                      </div>
                      <span className="text-xs text-slate-300">
                        {done ? '✓ Vencida' : current ? 'Atual' : 'Bloqueada'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {!activeTournament.completed ? (
                <button
                  type="button"
                  onClick={() => {
                    playSfx('ATTACK');
                    router.push('/duel?cupMode=1');
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border-b-[3px] border-[#966a1d] bg-gradient-to-b from-[#e8bf6f] to-[#c9963a] py-2 font-display text-xs font-bold text-[#0a0d13] shadow-md transition hover:brightness-110 active:translate-y-[1px] active:border-b"
                >
                  <Play className="h-3.5 w-3.5" />
                  Jogar Rodada {activeTournament.currentRound + 1}/3
                </button>
              ) : !activeTournament.rewardClaimed ? (
                <button
                  type="button"
                  onClick={() => {
                    const res = claimTournamentReward();
                    if (res.ok) {
                      playSfx('VICTORY');
                      const cardName = res.prizeScan
                        ? CARDS_BY_ID.get(res.prizeScan.cardId)?.name ?? 'Carta'
                        : '';
                      setToast(
                        `Copa vencida: +${res.gold}G, +${res.shards}SH + PRISMATIC ${cardName}`
                      );
                    }
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 font-display text-sm font-bold text-white hover:bg-emerald-500"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Resgatar Troféu + PRISMATIC
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-2">
              {PERIM_CUPS.map((cup) => {
                const unlocked = totalDuelWins >= cup.minWinsRequired;
                const wins = tournamentsWon[cup.id] ?? 0;
                return (
                  <div
                    key={cup.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-well p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-display text-sm font-bold text-white">
                          {cup.name}
                        </h3>
                        {wins > 0 && (
                          <span className="text-xs text-[#d6a954]">
                            ×{wins}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        +{cup.rewardGold}G · +{cup.rewardShards}SH · PRISMATIC
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        const res = startTournament(cup.id);
                        if (res.ok) {
                          playSfx('PORTAL');
                          router.push('/duel?cupMode=1');
                        }
                      }}
                      className="shrink-0 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 font-display text-xs font-semibold text-white hover:border-[#d6a954]/60 hover:text-[#f0cb7f] disabled:opacity-40"
                    >
                      {unlocked ? 'Jogar' : `${cup.minWinsRequired} ${cup.minWinsRequired === 1 ? 'vitória' : 'vitórias'}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Compact Quests Grid */}
      <section className={PANEL}>
        <NamePlate className="mb-3.5" aside={`${claimedQuestIds.length} de ${PERIM_QUESTS.length} concluídas`}>
          Missões de Perim
        </NamePlate>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {PERIM_QUESTS.map((quest) => {
            const raw = quest.getProgress(questMetrics);
            const clamped = Math.min(quest.target, raw);
            const pct = Math.round((clamped / quest.target) * 100);
            const claimed = claimedQuestIds.includes(quest.id);
            const ready = !claimed && raw >= quest.target;

            return (
              <div
                key={quest.id}
                className={`flex flex-col justify-between gap-2.5 rounded-lg border p-3 ${
                  claimed
                    ? 'border-white/[0.04] bg-well opacity-65'
                    : ready
                      ? 'border-[#d6a954]/50 bg-[#d6a954]/10'
                      : 'border-white/[0.06] bg-well'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-white">
                      {quest.title}
                    </h3>
                    {claimed && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                  </div>
                  <p className="text-[13px] text-slate-300">
                    {quest.description}
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {clamped}/{quest.target}
                    </span>
                    <span className="text-[#d6a954]">
                      +{quest.rewardGold}G · +{quest.rewardShards}SH
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className={`h-full rounded-full ${
                        claimed || ready ? 'bg-emerald-400' : 'bg-[#5ec2e6]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {ready && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = claimQuest(quest.id);
                      if (res.ok) {
                        playSfx('QUEST_CLAIM');
                        setToast(
                          `Missão resgatada: +${res.gold}G, +${res.shards}SH, +${res.xp} XP.`
                        );
                      }
                    }}
                    className="w-full rounded-md bg-[#d6a954] py-1.5 font-display text-[11px] font-bold text-[#0a0d13] hover:bg-[#e3ba68]"
                  >
                    Resgatar
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <footer className="flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-5 text-sm text-slate-300">
        <span className="mr-auto">Seu progresso fica salvo neste navegador.</span>
        <button type="button" onClick={handleExportSave} className={SAVE_BUTTON}>
          <Download className="h-4 w-4" /> Fazer backup
        </button>
        <button type="button" onClick={() => fileInputRef.current?.click()} className={SAVE_BUTTON}>
          <Upload className="h-4 w-4" /> Restaurar backup
        </button>
        <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
        {confirmReset ? (
          <span className="inline-flex flex-wrap items-center gap-3">
            Apagar decks, coleção e progresso?
            <button
              type="button"
              onClick={() => {
                resetSave();
                setConfirmReset(false);
                setToast('Progresso apagado.');
              }}
              className={`${SAVE_BUTTON} !text-rose-200 !ring-rose-400/60`}
            >
              Apagar tudo
            </button>
            <button type="button" onClick={() => setConfirmReset(false)} className={SAVE_BUTTON}>
              Manter
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className={SAVE_BUTTON}>
            <RotateCcw className="h-4 w-4" /> Recomeçar do zero
          </button>
        )}
      </footer>
    </div>
  );
}