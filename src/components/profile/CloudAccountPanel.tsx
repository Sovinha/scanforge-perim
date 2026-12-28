'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CloudDownload,
  CloudUpload,
  LogIn,
  LogOut,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import { STORAGE_KEY, useGameStore } from '@/store/useGameStore';
import { getRankedStatus } from '@/engine/ranked';
import { loadTowerState, saveTowerState, type TowerPersistedPayload } from '@/engine/roguelikeTower';
import { loadCareerSave, normalizeCareerSave, saveCareerSave } from '@/engine/career';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { GameButton, GamePanel } from '@/components/ui/GameControls';

interface CloudUser {
  username: string;
  displayName: string;
  createdAt: number;
  updatedAt: number;
  hasSave: boolean;
}

interface LeaderboardRow {
  rank: number;
  username: string;
  displayName: string;
  winrate: number;
  updatedAt: number;
  stats: {
    rankTier: string;
    rankDivision: number;
    rankPips: number;
    rankedWins: number;
    rankedLosses: number;
    totalWins: number;
    totalLosses: number;
    xp: number;
    storyCompletedCount: number;
    collectionCount: number;
    bestTowerFloor: number;
  };
}

const TIER_BADGE: Record<string, string> = {
  MYTHIC: 'border-amber-400/70 bg-amber-500/20 text-amber-200',
  DIAMOND: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200',
  PLATINUM: 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200',
  GOLD: 'border-yellow-400/60 bg-yellow-500/20 text-yellow-200',
  SILVER: 'border-slate-300/50 bg-slate-400/20 text-slate-200',
  BRONZE: 'border-orange-400/50 bg-orange-500/20 text-orange-200',
};

export function CloudAccountPanel() {
  const xp = useGameStore((s) => s.xp);
  const scans = useGameStore((s) => s.scans);
  const rankedPips = useGameStore((s) => s.rankedPips);
  const rankedWins = useGameStore((s) => s.rankedWins);
  const rankedLosses = useGameStore((s) => s.rankedLosses);
  const totalDuelWins = useGameStore((s) => s.totalDuelWins);
  const duelHistory = useGameStore((s) => s.duelHistory);
  const completedStoryChapterIds = useGameStore(
    (s) => s.completedStoryChapterIds
  );

  const [user, setUser] = useState<CloudUser | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const fetchSessionAndBoard = useCallback(async () => {
    setLoadingBoard(true);
    try {
      const [meRes, lbRes] = await Promise.all([
        fetch('/api/auth', { cache: 'no-store' }),
        fetch('/api/leaderboard', { cache: 'no-store' }),
      ]);
      if (meRes.ok) {
        const meJson = (await meRes.json()) as { user: CloudUser | null };
        setUser(meJson.user);
      }
      if (lbRes.ok) {
        const lbJson = (await lbRes.json()) as {
          leaderboard?: LeaderboardRow[];
        };
        setLeaderboard(lbJson.leaderboard ?? []);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  useEffect(() => {
    void fetchSessionAndBoard();
  }, [fetchSessionAndBoard]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: authMode,
          username: usernameInput,
          password: passwordInput,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        user?: CloudUser;
      };
      if (!res.ok || !data.ok || !data.user) {
        setErrorMsg(data.error ?? 'Falha na autenticação.');
      } else {
        setUser(data.user);
        setPasswordInput('');
        setNotice(
          authMode === 'register'
            ? `Conta ${data.user.displayName} criada! Clique em "Salvar na nuvem" para sincronizar seu progresso.`
            : `Bem-vindo de volta, ${data.user.displayName}!`
        );
        void fetchSessionAndBoard();
      }
    } catch {
      setErrorMsg('Erro de conexão com a nuvem.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
      setUser(null);
      setNotice('Sessão encerrada.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloudUpload = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const rawMain = localStorage.getItem(STORAGE_KEY);
      const parsedMain = rawMain ? JSON.parse(rawMain) : null;
      const rank = getRankedStatus(rankedPips);
      const tower = loadTowerState();
      const towerBest = tower.meta.bestFloor;
      const totalLosses = duelHistory.filter((d) => !d.won).length;

      const res = await fetch('/api/cloud-save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          saveData: {
            mainSave: parsedMain,
            // Empty ones go as null and the server keeps what it already has.
            careerSave: loadCareerSave(),
            towerSave: tower.run || tower.meta.totalRuns > 0 ? tower : null,
            savedAt: Date.now(),
          },
          stats: {
            rankTier: rank.tierId,
            rankDivision: rank.division ?? 1,
            rankPips: rankedPips,
            rankedWins,
            rankedLosses,
            totalWins: totalDuelWins,
            totalLosses,
            xp,
            storyCompletedCount: completedStoryChapterIds.length,
            collectionCount: scans.length,
            bestTowerFloor: towerBest,
          },
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error ?? 'Não foi possível salvar na nuvem.');
      } else {
        setNotice(
          'Coleção, carreira e torre salvas na nuvem. Placar atualizado.'
        );
        void fetchSessionAndBoard();
      }
    } catch {
      setErrorMsg('Falha ao enviar save para a nuvem.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloudDownload = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/cloud-save', { cache: 'no-store' });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        saveData?: { mainSave?: unknown; careerSave?: unknown; towerSave?: unknown } | null;
      };
      const stored = data.saveData;
      // Someone who only played the career has no main save yet.
      if (!res.ok || !data.ok || !(stored?.mainSave || stored?.careerSave || stored?.towerSave)) {
        setErrorMsg(
          data.error ?? 'Nenhum save encontrado na nuvem ainda para esta conta.'
        );
      } else {
        if (stored.mainSave) localStorage.setItem(STORAGE_KEY, JSON.stringify(stored.mainSave));
        const career = normalizeCareerSave(stored.careerSave);
        if (career) saveCareerSave(career);
        if (stored.towerSave) saveTowerState(stored.towerSave as TowerPersistedPayload);
        setNotice('Save baixado da nuvem! Recarregando seu perfil...');
        setTimeout(() => window.location.reload(), 650);
      }
    } catch {
      setErrorMsg('Falha ao baixar save da nuvem.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Cloud Account & Sync */}
      <GamePanel className="lg:col-span-5 p-4">
        <NamePlate>Conta e save na nuvem</NamePlate>

        {user ? (
          <div className="mt-3 space-y-3">
            <div className="rounded-lg border border-cyan-400/30 bg-cyan-950/25 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm text-cyan-200/80">
                    Conectado como Planeswalker
                  </p>
                  <p className="font-display text-base font-bold text-white">
                    {user.displayName}{' '}
                    <span className="tabular-nums text-xs text-slate-400">
                      @{user.username}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sair
                </button>
              </div>
              <p className="mt-1.5 text-sm text-slate-400">
                Última sincronização:{' '}
                {new Date(user.updatedAt).toLocaleString('pt-BR')}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <GameButton
                variant="primary"
                onClick={handleCloudUpload}
                disabled={busy}
                className="justify-center"
              >
                <CloudUpload className="h-4 w-4" /> Salvar na nuvem
              </GameButton>
              <GameButton
                variant="secondary"
                onClick={handleCloudDownload}
                disabled={busy}
                className="justify-center"
              >
                <CloudDownload className="h-4 w-4" /> Carregar da nuvem
              </GameButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAuthSubmit} className="mt-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/40 p-1">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`rounded-md h-10 text-sm font-bold transition ${
                  authMode === 'login'
                    ? 'bg-[#d6a954] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`rounded-md h-10 text-sm font-bold transition ${
                  authMode === 'register'
                    ? 'bg-[#d6a954] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Criar conta
              </button>
            </div>

            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Nome de Planeswalker (ex: Sovinha)"
              required
              minLength={3}
              maxLength={20}
              className="w-full rounded-lg border border-white/15 bg-black/50 h-12 px-3.5 text-base text-white placeholder:text-slate-500 focus:border-[#d6a954] focus:outline-none"
            />
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder={authMode === 'register' ? 'Senha (mín. 8 caracteres)' : 'Senha'}
              autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={authMode === 'register' ? 8 : 4}
              maxLength={64}
              className="w-full rounded-lg border border-white/15 bg-black/50 h-12 px-3.5 text-base text-white placeholder:text-slate-500 focus:border-[#d6a954] focus:outline-none"
            />

            <GameButton
              type="submit"
              variant="primary"
              disabled={busy}
              className="w-full justify-center"
            >
              {authMode === 'register' ? (
                <>
                  <UserPlus className="h-4 w-4" /> Criar conta
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" /> Entrar na conta
                </>
              )}
            </GameButton>
          </form>
        )}

        {notice && (
          <p className="mt-2.5 rounded-md border border-emerald-400/40 bg-emerald-950/40 px-2.5 py-1.5 text-sm text-emerald-200">
            {notice}
          </p>
        )}
        {errorMsg && (
          <p className="mt-2.5 rounded-md border border-rose-400/40 bg-rose-950/40 px-2.5 py-1.5 text-sm text-rose-200">
            {errorMsg}
          </p>
        )}
      </GamePanel>

      {/* Global Ranked Leaderboard */}
      <GamePanel className="lg:col-span-7 p-4">
        <NamePlate
          aside={
          <button
            type="button"
            onClick={() => void fetchSessionAndBoard()}
            disabled={loadingBoard}
            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-sm text-slate-300 hover:bg-white/10"
          >
            <RefreshCw
              className={`h-3 w-3 ${loadingBoard ? 'animate-spin' : ''}`}
            />{' '}
            Atualizar
          </button>
          }
        >
          Placar ranqueado
        </NamePlate>

        {leaderboard.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-white/15 bg-black/30 p-6 text-center text-sm text-slate-400">
            Nenhum Planeswalker sincronizado ainda. Crie sua conta ao lado e
            clique em <strong>Salvar na nuvem</strong> para inaugurar o Top 1
            Global!
          </div>
        ) : (
          <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border border-white/10 bg-black/40">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#101522] text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Planeswalker</th>
                  <th className="px-3 py-2">Rank</th>
                  <th className="px-3 py-2 text-right">Winrate</th>
                  <th className="px-3 py-2 text-right">História</th>
                  <th className="px-3 py-2 text-right">Torre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {leaderboard.map((row) => (
                  <tr
                    key={row.username}
                    className={
                      user?.username === row.username
                        ? 'bg-[#d6a954]/15 text-white'
                        : 'text-slate-200 hover:bg-white/5'
                    }
                  >
                    <td className="px-3 py-2 tabular-nums font-bold text-[#f0c76b]">
                      #{row.rank}
                    </td>
                    <td className="px-3 py-2 font-semibold">
                      {row.displayName}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex rounded border px-1.5 py-0.5 tabular-nums text-xs font-bold ${
                          TIER_BADGE[row.stats.rankTier] ?? TIER_BADGE.BRONZE
                        }`}
                      >
                        {row.stats.rankTier} {row.stats.rankDivision}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-emerald-300">
                      {row.winrate}%
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-300">
                      {row.stats.storyCompletedCount}/46
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-amber-300">
                      A{row.stats.bestTowerFloor}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GamePanel>
    </div>
  );
}
