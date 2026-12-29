'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { SYNC_TEXT } from '@/components/account/AccountCenter';
import { NamePlate } from '@/components/ui/ManaPentagon';
import { GameButton, GamePanel } from '@/components/ui/GameControls';
import { useAccount } from '@/store/useAccount';

interface LeaderboardRow {
  rank: number;
  username: string;
  displayName: string;
  winrate: number;
  updatedAt: number;
  pvp: { wins: number; losses: number };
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
  const { user, status, open } = useAccount();
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const loadBoard = useCallback(async () => {
    setLoadingBoard(true);
    try {
      const res = await fetch('/api/leaderboard', { cache: 'no-store' });
      if (res.ok) setLeaderboard(((await res.json()) as { leaderboard?: LeaderboardRow[] }).leaderboard ?? []);
    } catch {
      // The board stays as it was.
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  const savedAt = user?.save?.savedAt;
  useEffect(() => {
    void loadBoard();
  }, [loadBoard, savedAt]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <GamePanel className="lg:col-span-5 p-4">
        <NamePlate>Sua conta</NamePlate>
        {user ? (
          <div className="mt-3 space-y-3">
            <p className="font-display text-xl font-bold text-white">{user.displayName}</p>
            <p className="text-sm text-slate-300">
              {SYNC_TEXT[status]}
              {status === 'SAVED' && savedAt ? ` em ${new Date(savedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}. Seu progresso é salvo sozinho enquanto você joga.
            </p>
            <GameButton variant="secondary" onClick={() => open()} className="w-full justify-center">
              Gerenciar conta
            </GameButton>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-slate-200">
              Hoje seu progresso fica só neste aparelho. Com uma conta, a coleção, os decks, a carreira e a torre são salvos sozinhos e você continua de onde parou em qualquer lugar.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <GameButton variant="primary" onClick={() => open('register')} className="justify-center">
                Criar conta
              </GameButton>
              <GameButton variant="secondary" onClick={() => open('login')} className="justify-center">
                Entrar
              </GameButton>
            </div>
          </div>
        )}
      </GamePanel>

      {/* Global Ranked Leaderboard */}
      <GamePanel className="lg:col-span-7 p-4">
        <NamePlate
          aside={
          <button
            type="button"
            onClick={() => void loadBoard()}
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
            Ninguém no placar ainda. Crie sua conta e seja o primeiro.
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
                  <th className="px-3 py-2 text-right">PvP</th>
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
                    <td className="px-3 py-2 text-right tabular-nums text-slate-200">
                      {row.pvp.wins}V {row.pvp.losses}D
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
