'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { BookOpen, Flame, Gift, Layers, Mail, Map as MapIcon, Medal, PackageOpen, Settings, Store, Swords, TowerControl, Trophy } from 'lucide-react';
import {
  addCareerDays,
  bookCareerGold,
  CAREER_MYTHIC_PITY,
  signCareerSponsor,
  claimCareerAchievement,
  claimCareerAlbum,
  claimCareerDailyBonus,
  claimCareerEmailReward,
  claimCareerLevels,
  claimCareerMission,
  claimCareerWeeklyBonus,
  claimCareerWeeklyGoal,
  claimCareerOccasionGoal,
  claimCareerOccasionPrize,
  countCareerOccasionReady,
  countCareerWeeklyReady,
  swapCareerWeeklyGoal,
  setCareerHardness,
  formatCareerDay,
  getCareerDayEvents,
  getCareerSeasonView,
  getCareerToday,
  isCareerEmailClaimable,
  skipCareerTo,
  type CareerHardness,
  clearCareerSave,
  CAREER_ACHIEVEMENTS,
  createCareerSave,
  getCareerAlbum,
  getCareerBoosterPayment,
  getCareerBoosterPrice,
  getCareerEdition,
  getCareerScoutWait,
  getUnclaimedAlbumMilestones,
  isAchievementReady,
  loadCareerSave,
  markCareerInboxRead,
  prepareEditionBooster,
  updateCareerDeckRules,
  purchaseCareerBooster,
  refreshCareerWeek,
  collectCareerPrizes,
  type CareerAdviceAction,
  resolveCareerMatch,
  resolvePreMatchStake,
  restartCareerTower,
  quitCareerTour,
  saveCareerSave,
  startCareerEvent,
  getCareerDeckIssue,
  loadCareerPrecon,
  type CareerBasicDeckId,
  type CareerPreconId,
  type CareerReward,
  type CareerSave,
  getStoryBoosterClaims,
} from '@/engine/career';
import { hydrateDynamicCardsFromStorage } from '@/engine/dynamicCards';
import type { MtgFormatId } from '@/engine/formats';
import { playSfx } from '@/engine/sfx';
import { useGameStore } from '@/store/useGameStore';
import { SeasonRecapDialog } from '@/components/career/CareerSeason';
import { CareerSetup } from '@/components/career/CareerSetup';
import { CareerHeader } from '@/components/career/CareerHeader';
import { CareerCalendar, CareerDayBar } from '@/components/career/CareerCalendar';
import { CareerCity } from '@/components/career/CareerCity';
import { RankingDialog } from '@/components/career/CareerRanking';
import { CareerHub } from '@/components/career/CareerHub';
import { HardnessPicker } from '@/components/career/HardnessPicker';
import { CareerDialog } from '@/components/career/CareerDialog';
import { CareerInbox } from '@/components/career/CareerInbox';
import { CareerMatchIntro } from '@/components/career/CareerMatchIntro';
import { CareerRewardPopup } from '@/components/career/CareerRewardPopup';
import { Gold } from '@/components/career/careerUi';
import { GameButton } from '@/components/ui/GameControls';

const TabLoading = () => <div className="page-hero animate-pulse" aria-label="Carregando" />;
const CareerBoosters = dynamic(() => import('@/components/career/CareerBoosters').then((m) => m.CareerBoosters), { loading: TabLoading });
const CareerTower = dynamic(() => import('@/components/career/CareerTower').then((m) => m.CareerTower), { loading: TabLoading });
const CareerTour = dynamic(() => import('@/components/career/CareerTour').then((m) => m.CareerTour), { loading: TabLoading });
const CareerMarket = dynamic(() => import('@/components/career/CareerMarket').then((m) => m.CareerMarket), { loading: TabLoading });
const CareerAlbum = dynamic(() => import('@/components/career/CareerAlbum').then((m) => m.CareerAlbum), { loading: TabLoading });
const CareerAchievements = dynamic(() => import('@/components/career/CareerAchievements').then((m) => m.CareerAchievements), { loading: TabLoading });
const CareerBonds = dynamic(() => import('@/components/career/CareerBonds').then((m) => m.CareerBonds), { loading: TabLoading });
const CareerDeckBar = dynamic(() => import('@/components/career/CareerDeckBar').then((m) => m.CareerDeckBar));
const CareerDeckbuilder = dynamic(() => import('@/components/career/CareerDeckbuilder').then((m) => m.CareerDeckbuilder), { loading: TabLoading });
const CareerBoosterOpening = dynamic(() => import('@/components/career/CareerBoosterOpening').then((m) => m.CareerBoosterOpening));

const CareerBulkOpening = dynamic(() => import('@/components/career/CareerBulkOpening').then((m) => m.CareerBulkOpening));

const TABS = [
  { id: 'city', label: 'Cidade', icon: MapIcon },
  { id: 'circuit', label: 'Temporada', icon: Swords },
  { id: 'tour', label: 'Torneios', icon: Trophy },
  { id: 'tower', label: 'Torre', icon: TowerControl },
  { id: 'market', label: 'Boosters', icon: PackageOpen },
  { id: 'cards', label: 'Mercado', icon: Store },
  { id: 'album', label: 'Álbum', icon: BookOpen },
  { id: 'deck', label: 'Deck', icon: Layers },
  { id: 'achievements', label: 'Perfil', icon: Medal },
] as const;

type CareerTab = (typeof TABS)[number]['id'];

const lastRecap = (save: CareerSave) => (save.recaps?.[0]?.old ? 0 : (save.recaps?.[0]?.index ?? 0));
const hasNewRecap = (save: CareerSave) => lastRecap(save) > (save.recapSeen ?? 0);

export default function CareerPage() {
  const router = useRouter();
  const storyDone = useGameStore((s) => s.completedStoryChapterIds);
  const [hydrated, setHydrated] = useState(false);
  const [save, setSave] = useState<CareerSave | null>(null);
  const [tab, setTabState] = useState<CareerTab>('city');
  const [dialog, setDialog] = useState<'INBOX' | 'SETTINGS' | 'RECAP' | 'CALENDAR' | 'TABLE' | null>(null);
  const [showIntro, setShowIntro] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [openingMany, setOpeningMany] = useState<string | null>(null);
  const [reward, setReward] = useState<{ title: string; reward: CareerReward } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(false);
  // Async booster opening must always pay from the newest save.
  const saveRef = useRef<CareerSave | null>(null);
  const toastTimer = useRef(0);
  const navRef = useRef<HTMLElement>(null);

  const persist = useCallback((next: CareerSave) => {
    saveRef.current = next;
    saveCareerSave(next);
    setSave(next);
  }, []);

  useEffect(() => {
    // Downloaded cards must be back in the catalog before the collection is read.
    hydrateDynamicCardsFromStorage();
    const loaded = loadCareerSave();
    if (loaded) {
      const fresh = updateCareerDeckRules(refreshCareerWeek(loaded));
      persist(fresh);
      if (hasNewRecap(fresh)) setDialog('RECAP');
    }
    const params = new URLSearchParams(window.location.search);
    const wanted = TABS.find((t) => t.id === params.get('tab'));
    if (wanted) setTabState(wanted.id);
    setTestMode(process.env.NODE_ENV !== 'production' || params.get('dev') === '1');
    setHydrated(true);
    return () => window.clearTimeout(toastTimer.current);
  }, [persist]);

  // On a phone the open tab may start outside the strip.
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current]');
    if (nav && active) nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.clientWidth) / 2;
  }, [tab, hydrated]);

  const setTab = useCallback((next: CareerTab) => {
    playSfx('CLICK');
    setTabState(next);
    const url = new URL(window.location.href);
    if (next === 'city') url.searchParams.delete('tab');
    else url.searchParams.set('tab', next);
    window.history.replaceState(null, '', url);
  }, []);

  const notify = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  /** Applies a claim and celebrates whatever it added to the save. */
  const claim = useCallback(
    (title: string, action: (current: CareerSave) => CareerSave) => {
      const before = saveRef.current;
      if (!before) return;
      const claimed = action(before);
      if (claimed === before) return;
      const next = bookCareerGold(claimed, 'REWARDS', claimed.gold - before.gold);
      persist(next);
      playSfx('QUEST_CLAIM');
      setReward({
        title,
        reward: {
          gold: next.gold - before.gold,
          boosters: (next.freeBoosterCredits ?? 0) - (before.freeBoosterCredits ?? 0),
        },
      });
    },
    [persist]
  );
  const claimWeekly = (index: number) => claim('Objetivo cumprido!', (s) => claimCareerWeeklyGoal(s, index));
  const claimWeeklyBonus = () => claim('Quadro completo!', claimCareerWeeklyBonus);
  const claimOccasion = (index: number) => claim('Objetivo cumprido!', (s) => claimCareerOccasionGoal(s, index));
  const claimOccasionPrize = () => claim('Evento completo!', (s) => claimCareerOccasionPrize(s));
  const handleAdvice = (action: CareerAdviceAction) => {
    if (action.kind === 'RESUME') setShowIntro(true);
    else if (action.kind === 'COLLECT') claim('Tudo coletado!', (s) => collectCareerPrizes(s));
    else if (action.kind === 'SPONSOR') {
      setTab('circuit');
      window.setTimeout(() => document.getElementById('patrocinio')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    } else if (action.kind === 'CALENDAR') setDialog('CALENDAR');
    else if (action.kind === 'EVENT') handleStartEvent(action.eventId);
    else {
      setTab(action.tab);
      window.scrollTo({ top: 0 });
    }
  };
  const swapWeekly = (index: number) => {
    const current = saveRef.current;
    if (!current) return;
    playSfx('CLICK');
    persist(swapCareerWeeklyGoal(current, index));
  };
  const handleSkip = (target: string) => {
    const current = saveRef.current;
    if (!current) return;
    const res = skipCareerTo(current, target);
    if (!res.ok) {
      playSfx('SCAN_ALERT');
      notify(res.error ?? 'Não deu para passar o dia.');
      return;
    }
    playSfx('PORTAL');
    persist(res.save);
    setDialog(hasNewRecap(res.save) ? 'RECAP' : null);
    const [event] = getCareerDayEvents(target, res.save);
    const { place, waiting } = getCareerSeasonView(res.save);
    const table = `Você está em ${place}º${waiting.length > 0 ? `, com ${waiting.length} ${waiting.length === 1 ? 'duelo aberto' : 'duelos abertos'}` : ''}.`;
    notify(`${formatCareerDay(target)}${event ? `: ${event.title}` : ''}. ${table}`);
  };
  const closeReward = useCallback(() => setReward(null), []);
  const closeDialog = useCallback(() => setDialog(null), []);
  const closeIntro = useCallback(() => setShowIntro(false), []);
  const closeOpening = useCallback(() => setOpening(null), []);
  const closeOpeningMany = useCallback(() => setOpeningMany(null), []);

  const handleStart = async (formatId: MtgFormatId, basicDeckId: CareerBasicDeckId, hardness: CareerHardness, precon?: CareerPreconId) => {
    try {
      const starter = precon && (await loadCareerPrecon(precon));
      persist(createCareerSave({ formatId, basicDeckId, hardness, ...(starter ? { starter } : {}) }));
      window.scrollTo({ top: 0 });
    } catch {
      playSfx('SCAN_ALERT');
      notify('Não foi possível baixar o deck. Confira a internet e tente de novo.');
    }
  };

  const handleStartEvent = (eventId: string) => {
    if (!save) return;
    const res = startCareerEvent(save, eventId);
    if (!res.ok || !res.save) {
      playSfx('SCAN_ALERT');
      notify(res.error ?? 'Não foi possível entrar no evento.');
      return;
    }
    playSfx('ATTACK');
    persist(res.save);
    setShowIntro(true);
  };

  const handlePlay = () => {
    if (!save) return;
    // The deck may have been swapped after entering the event.
    const issue = getCareerDeckIssue(save);
    if (issue) {
      playSfx('SCAN_ALERT');
      notify(issue);
      return;
    }
    // Sitting down without answering the bet is a "no".
    if (save.pendingMatch?.preEvent?.kind === 'STAKE_CHOICE' && !save.pendingMatch.stakeSettled) {
      persist(resolvePreMatchStake(save, false));
    }
    playSfx('PORTAL');
    router.push('/duel?careerMode=1&autostart=1');
  };

  const handleOpenPack = useCallback(
    async (setCode: string) => {
      const current = saveRef.current;
      if (!current) return { ok: false, error: 'Carreira não carregada.' };
      if (!getCareerBoosterPayment(current, setCode)) {
        return { ok: false, error: `Faltam ${getCareerBoosterPrice(setCode) - current.gold} Gold para este booster.` };
      }
      const prep = await prepareEditionBooster(setCode, {
        formatId: current.formatId,
        rngSeed: current.rngSeed,
        rngCursor: current.rngCursor,
        guaranteeMythic: (current.mythicPity ?? 0) >= CAREER_MYTHIC_PITY,
      });
      if (!prep.ok) return { ok: false, error: prep.error };
      const res = purchaseCareerBooster(saveRef.current ?? current, {
        setCode,
        setName: getCareerEdition(setCode)?.name,
        pack: prep.pack,
      });
      if (!res.ok || !res.save || !res.outcome) return { ok: false, error: res.error };
      persist(res.save);
      return { ok: true, outcome: res.outcome };
    },
    [persist]
  );

  if (!hydrated) return <TabLoading />;
  if (!save) return <CareerSetup onStart={handleStart} />;

  const dailyMissionsReady =
    (save.daily?.missions.filter((m) => !m.claimed && m.progress >= m.target).length ?? 0) +
    (save.daily && !save.daily.bonusClaimed && save.daily.missions.every((m) => m.claimed) ? 1 : 0);
  const freeBoosterTotal =
    (save.freeBoosterCredits ?? 0) +
    Object.values(save.editionBoosterCredits ?? {}).reduce((n, qty) => n + qty, 0);
  const unreadMail = (save.inbox ?? []).filter((m) => isCareerEmailClaimable(m) || !m.read).length;
  const collectPreview = collectCareerPrizes(save);
  const hasCollectable = collectPreview !== save;

  const badges: Partial<Record<CareerTab, number>> = {
    city: countCareerWeeklyReady(save) + countCareerOccasionReady(save),
    circuit: dailyMissionsReady,
    market: freeBoosterTotal + getStoryBoosterClaims(save, storyDone).length,
    achievements: CAREER_ACHIEVEMENTS.filter((a) => isAchievementReady(save, a)).length,
    // The auction calls once per Sunday, until its first lot opens.
    cards: (getCareerScoutWait(save) === 0 ? 1 : 0) + (save.auction?.lots.every((l) => l.status === 'WAITING') ? 1 : 0),
    album: [...getCareerAlbum(save)].filter(([code, ids]) => getUnclaimedAlbumMilestones(save, code, ids.length).length > 0).length,
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 pb-10">
      {/* Persistent Career HUD across every single tab */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-panel px-3 py-2 ring-1 ring-white/10">
        <span className="flex h-9 items-center gap-2.5 rounded-lg bg-black/45 px-3 text-base ring-1 ring-white/[0.08]">
          <Gold value={save.gold} />
          {save.streak > 1 && (
            <span
              title={
                save.streak >= 5
                  ? `Sequência em chamas (${save.streak}): +30% Gold e +1 booster a cada 5 vitórias!`
                  : save.streak >= 3
                    ? `Sequência quente (${save.streak}): +15% Gold nas vitórias!`
                    : `${save.streak} vitórias seguidas (3+ dá bônus de Gold)`
              }
              className="inline-flex items-center gap-0.5 font-display text-sm font-extrabold text-orange-300"
            >
              <Flame className="h-4 w-4 fill-orange-400/70" aria-hidden="true" />
              {save.streak}
            </span>
          )}
        </span>

        <button
          type="button"
          onClick={() => setTab('deck')}
          title="Abrir seu deck ativo"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-black/45 px-3 font-display text-xs font-bold text-slate-100 ring-1 ring-white/[0.08] transition hover:text-[#f2cf84] hover:ring-[#f2cf84]/60"
        >
          <Layers className="h-4 w-4 text-[#f2cf84]" aria-hidden="true" />
          Meu deck
        </button>

        {freeBoosterTotal > 0 && (
          <button
            type="button"
            onClick={() => setTab('market')}
            className="claim-glow inline-flex h-9 items-center gap-1.5 rounded-lg bg-sky-950/80 px-3 font-display text-xs font-extrabold text-sky-200 ring-1 ring-sky-400/50 transition hover:bg-sky-900"
          >
            <PackageOpen className="h-4 w-4" />
            {freeBoosterTotal} {freeBoosterTotal === 1 ? 'Booster' : 'Boosters'}
          </button>
        )}

        {hasCollectable && (
          <GameButton
            size="sm"
            variant="primary"
            className="claim-glow !h-9"
            onClick={() => claim('Tudo coletado!', (s) => collectCareerPrizes(s))}
          >
            <Gift className="h-4 w-4" />
            Coletar tudo
          </GameButton>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDialog('INBOX')}
            aria-label={unreadMail > 0 ? `Mensagens, ${unreadMail} pendentes` : 'Mensagens'}
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg bg-black/45 text-slate-100 ring-1 ring-white/10 transition hover:text-[#f2cf84] ${unreadMail > 0 ? 'claim-glow' : ''}`}
          >
            <Mail className="h-4 w-4" />
            {unreadMail > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#f2cf84] px-1 font-display text-[10px] font-extrabold text-[#140e04]">
                {unreadMail}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setDialog('SETTINGS')}
            aria-label="Opções da carreira"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-black/45 text-slate-300 ring-1 ring-white/10 transition hover:text-[#f2cf84]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      <nav ref={navRef} aria-label="Seções da carreira" className="no-scrollbar relative -mx-1 flex gap-1 overflow-x-auto px-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setTab(id)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-4 font-display text-[15px] font-bold transition ${
                active ? 'bg-[#f2cf84] text-[#140e04]' : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {Boolean(badges[id]) && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-xs text-white">
                  {badges[id]}
                  <span className="sr-only"> para ver</span>
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {(tab === 'city' || tab === 'circuit' || tab === 'cards') && (
        <CareerDayBar
          save={save}
          onOpen={() => setDialog('CALENDAR')}
          onNextDay={() => handleSkip(addCareerDays(getCareerToday(save), 1))}
        />
      )}

      <div key={tab} className="page-enter space-y-7">
        {tab === 'city' && (
          <CareerCity
            save={save}
            onSave={persist}
            notify={notify}
            onAdvice={handleAdvice}
            onStartEvent={handleStartEvent}
            onResumeMatch={() => setShowIntro(true)}
            onClaimWeekly={claimWeekly}
            onClaimWeeklyBonus={claimWeeklyBonus}
            onSwapWeekly={swapWeekly}
            onClaimOccasion={claimOccasion}
            onClaimOccasionPrize={claimOccasionPrize}
            onOpenTable={() => setDialog('TABLE')}
            onOpenTab={setTab}
            onOpenInbox={() => setDialog('INBOX')}
            onOpenSettings={() => setDialog('SETTINGS')}
          />
        )}
        {tab === 'circuit' && (
          <>
            <CareerHeader
              save={save}
              onClaimLevels={() => claim('Subiu de nível!', claimCareerLevels)}
              onOpenInbox={() => setDialog('INBOX')}
              onOpenBoosters={() => setTab('market')}
              onOpenSettings={() => setDialog('SETTINGS')}
              onOpenDeck={() => setTab('deck')}
            />
            <CareerHub
              save={save}
              onAdvice={handleAdvice}
              onStartEvent={handleStartEvent}
              onResumeMatch={() => setShowIntro(true)}
              onClaimMission={(i) => claim('Missão cumprida!', (s) => claimCareerMission(s, i))}
              onClaimDailyBonus={() => claim('Três de três!', claimCareerDailyBonus)}
              onSignSponsor={(id) => {
                const next = signCareerSponsor(save, id);
                if (next === save) return;
                persist(next);
                playSfx('QUEST_CLAIM');
                notify(`${next.club?.sponsor?.name} é o seu patrocinador nesta temporada.`);
              }}
              onOpenRecaps={() => setDialog('RECAP')}
              onOpenTable={() => setDialog('TABLE')}
              onOpenTower={() => setTab('tower')}
              onOpenTour={() => setTab('tour')}
              onClaimWeekly={claimWeekly}
              onClaimWeeklyBonus={claimWeeklyBonus}
              onSwapWeekly={swapWeekly}
              onClaimOccasion={claimOccasion}
              onClaimOccasionPrize={claimOccasionPrize}
            />
          </>
        )}
        {tab === 'tour' && (
          <CareerTour
            save={save}
            onStart={handleStartEvent}
            onResumeMatch={() => setShowIntro(true)}
            onQuit={() => persist(quitCareerTour(save))}
            onOpenDeck={() => setTab('deck')}
          />
        )}
        {tab === 'tower' && (
          <CareerTower
            save={save}
            onStart={handleStartEvent}
            onResumeMatch={() => setShowIntro(true)}
            onRestart={() => {
              persist(restartCareerTower(save));
              playSfx('PORTAL');
            }}
            onOpenDeck={() => setTab('deck')}
          />
        )}
        {tab === 'market' && <CareerBoosters save={save} onSave={persist} onOpen={setOpening} onOpenMany={setOpeningMany} notify={notify} />}
        {tab === 'cards' && <CareerMarket save={save} onSave={persist} notify={notify} onOpenBoosters={() => setTab('market')} />}
        {tab === 'album' && (
          <CareerAlbum save={save} onClaim={(code) => claim('Página do álbum premiada!', (s) => claimCareerAlbum(s, code))} onBrowseBoosters={() => setTab('market')} />
        )}
        {tab === 'deck' && (
          <>
            <CareerDeckBar save={save} onSave={persist} notify={notify} />
            <CareerDeckbuilder key={`${save.deckSlot ?? 0}:${save.otherDecks?.length ?? 0}`} save={save} onSave={persist} notify={notify} />
          </>
        )}
        {tab === 'achievements' && (
          <div className="space-y-7">
            <CareerBonds
              save={save}
              onSave={persist}
              notify={notify}
              onChallengeNemesis={handleStartEvent}
              onOpenCity={() => setTab('city')}
            />
            <CareerAchievements save={save} onClaim={(id) => claim('Conquista!', (s) => claimCareerAchievement(s, id))} />
          </div>
        )}
      </div>

      {dialog === 'INBOX' && (
        <CareerInbox
          save={save}
          onClaim={(id) => claim('Prêmio recebido!', (s) => claimCareerEmailReward(s, id))}
          onClose={() => {
            persist(markCareerInboxRead(saveRef.current ?? save));
            closeDialog();
          }}
        />
      )}
      {dialog === 'CALENDAR' && <CareerCalendar save={save} onSkip={handleSkip} onClose={closeDialog} />}
      {dialog === 'TABLE' && <RankingDialog save={save} onClose={closeDialog} />}
      {dialog === 'RECAP' && (
        <SeasonRecapDialog
          recaps={save.recaps ?? []}
          onClose={() => {
            const current = saveRef.current ?? save;
            persist({ ...current, recapSeen: lastRecap(current) });
            closeDialog();
          }}
        />
      )}
      {dialog === 'SETTINGS' && (
        <CareerDialog title="Opções da carreira" onClose={closeDialog}>
          <h3 className="mb-3 font-display text-base font-bold text-[#f6e4ba]">Dificuldade</h3>
          <HardnessPicker narrow value={save.hardness ?? 'NORMAL'} onChange={(level) => persist(setCareerHardness(saveRef.current ?? save, level))} />
          <p className="mb-7 mt-2 text-[13px] text-slate-400">Vale a partir do próximo duelo.</p>
          <h3 className="mb-2 font-display text-base font-bold text-[#f6e4ba]">Recomeçar</h3>
          <p className="text-sm leading-relaxed text-slate-200">
            Recomeçar apaga Gold, coleção, deck, ligas e troféus desta carreira. Não dá para desfazer.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <GameButton
              variant="danger"
              onClick={() => {
                clearCareerSave();
                saveRef.current = null;
                setSave(null);
                closeDialog();
              }}
            >
              Apagar e recomeçar
            </GameButton>
            <GameButton variant="ghost" onClick={closeDialog}>
              Manter carreira
            </GameButton>
          </div>
          {testMode && (
            <GameButton variant="arcane" className="mt-6" onClick={() => persist({ ...save, gold: save.gold + 1000 })}>
              Teste: +1000 Gold
            </GameButton>
          )}
        </CareerDialog>
      )}
      {showIntro && save.pendingMatch && (
        <CareerMatchIntro
          save={save}
          onStake={(accept) => {
            playSfx(accept ? 'QUEST_CLAIM' : 'CLICK');
            persist(resolvePreMatchStake(save, accept));
          }}
          onPlay={handlePlay}
          onForfeit={() => {
            playSfx('DEFEAT');
            persist(resolveCareerMatch(save, { won: false, turns: 0 }).save);
            closeIntro();
            notify('Você desistiu do duelo.');
          }}
          onClose={closeIntro}
        />
      )}
      {opening && <CareerBoosterOpening save={save} setCode={opening} onOpenPack={handleOpenPack} onSave={persist} onClose={closeOpening} />}
      {openingMany && <CareerBulkOpening save={save} setCode={openingMany} onOpenPack={handleOpenPack} onSave={persist} onClose={closeOpeningMany} />}
      {reward && <CareerRewardPopup title={reward.title} reward={reward.reward} onDone={closeReward} />}
      {toast && (
        <div role="status" className="rise-in fixed inset-x-0 bottom-6 z-[75] mx-auto w-fit max-w-[90vw] rounded-lg bg-panel-2 px-5 py-3 text-sm font-semibold text-white shadow-2xl ring-1 ring-[#f2cf84]/50">
          {toast}
        </div>
      )}
    </div>
  );
}
