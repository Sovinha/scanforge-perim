import { create } from 'zustand';
import type { CloudSaveInfo, SaveSummary } from '@/engine/cloudStore';
import {
  applySyncData,
  decideSync,
  hasProgress,
  hashSyncData,
  packSyncData,
  readSyncData,
  readSyncMark,
  summarizeSyncData,
  unpackSyncData,
  writeSyncMark,
} from '@/engine/cloudSync';
import { getRankedStatus } from '@/engine/ranked';

export interface AccountUser {
  username: string;
  displayName: string;
  createdAt: number;
  save: CloudSaveInfo | null;
  pvp: { wins: number; losses: number };
}

export type SyncStatus = 'LOADING' | 'OUT' | 'SAVED' | 'SAVING' | 'OFFLINE' | 'CONFLICT' | 'TOO_BIG';
export type AccountView = 'login' | 'register' | 'recover' | 'password' | 'code' | 'conflict' | 'account';

interface AccountState {
  user: AccountUser | null;
  status: SyncStatus;
  view: AccountView | null;
  /** Shown once, right after it is made. */
  recoveryCode: string | null;
  conflict: { here: SaveSummary; account: CloudSaveInfo } | null;
  open: (view?: AccountView) => void;
  close: () => void;
  start: () => Promise<void>;
  /** Sends what changed; quiet when nothing did. */
  sync: (leaving?: boolean) => Promise<void>;
  resolve: (use: 'HERE' | 'ACCOUNT') => Promise<void>;
  submit: (action: 'login' | 'register' | 'recover' | 'change-password', fields: Record<string, string>) => Promise<string | null>;
  logout: () => Promise<void>;
}

const post = (url: string, body: unknown, keepalive = false) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive });

/** As it was when the page opened: pages touch the save by themselves while they load. */
const bootHash = typeof window === 'undefined' ? '' : hashSyncData(readSyncData(window.localStorage));

/** Other tabs still hold the old save in memory and would write it back: they start over too. */
export const RELOAD_KEY = 'scanforge-sync-reload';
const reload = () => {
  window.localStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
};

/** Browsers refuse larger requests from a page that is closing. */
const LEAVING_LIMIT = 60_000;

function publicStats(main: Record<string, any>, career: Record<string, any> | null) {
  const rank = getRankedStatus(main.rankedPips ?? 0);
  return {
    rankTier: rank.tierId,
    rankDivision: rank.division ?? 1,
    rankPips: main.rankedPips,
    rankedWins: main.rankedWins,
    rankedLosses: main.rankedLosses,
    totalWins: main.totalDuelWins,
    totalLosses: (main.duelHistory ?? []).filter((d: { won?: boolean }) => !d.won).length,
    xp: main.xp,
    storyCompletedCount: main.completedStoryChapterIds?.length ?? 0,
    collectionCount: main.scans?.length ?? 0,
    bestTowerFloor: career?.tower?.best ?? 0,
  };
}

export const useAccount = create<AccountState>()((set, get) => {
  let sending = false;
  /** The page is about to reload with another save: nothing may be sent any more. */
  let replacing = false;

  const push = async (user: AccountUser, baseRev: number, force = false, leaving = false): Promise<void> => {
    if (sending || replacing) return;
    sending = true;
    set({ status: 'SAVING' });
    try {
      const data = readSyncData(window.localStorage);
      const hash = hashSyncData(data);
      const packed = await packSyncData(data);
      const main = JSON.parse(data['scanforge-perim-save-v2'] ?? '{}').state ?? {};
      const career = JSON.parse(data['scanforge-career-v1'] ?? 'null');
      const body = { username: user.username, data: packed, summary: summarizeSyncData(data), stats: publicStats(main, career), baseRev, ...(force ? { force: true } : {}) };
      const res = await post('/api/cloud-save', body, leaving && packed.length < LEAVING_LIMIT);
      const reply = (await res.json()) as { ok?: boolean; conflict?: boolean; save?: CloudSaveInfo | null };
      if (reply.ok && reply.save) {
        writeSyncMark(window.localStorage, { username: user.username, rev: reply.save.rev, hash });
        set({ status: 'SAVED', user: { ...user, save: reply.save } });
      } else if (reply.conflict) {
        sending = false;
        await meet({ ...user, save: reply.save ?? null }, hash);
      } else if (res.status === 401) {
        // Signed out, or into another account, in another tab.
        sending = false;
        set({ user: null, status: 'OUT' });
        await get().start();
      }
      else set({ status: res.status === 413 ? 'TOO_BIG' : 'OFFLINE' });
    } catch {
      set({ status: 'OFFLINE' });
    } finally {
      sending = false;
    }
  };

  const pull = async (user: AccountUser): Promise<void> => {
    set({ status: 'SAVING' });
    try {
      const res = await fetch('/api/cloud-save', { cache: 'no-store' });
      const reply = (await res.json()) as { save?: CloudSaveInfo | null; data?: string | null };
      if (!res.ok || !reply.save || !reply.data) throw new Error('sem save');
      const data = await unpackSyncData(reply.data);
      replacing = true;
      applySyncData(window.localStorage, data);
      writeSyncMark(window.localStorage, { username: user.username, rev: reply.save.rev, hash: hashSyncData(data) });
      reload();
    } catch {
      replacing = false;
      set({ status: 'OFFLINE' });
    }
  };

  /** Puts the device and the account in agreement. */
  const meet = async (user: AccountUser, hash: string): Promise<void> => {
    const data = readSyncData(window.localStorage);
    const step = decideSync({
      username: user.username,
      mark: readSyncMark(window.localStorage),
      hash,
      progress: hasProgress(data),
      serverRev: user.save?.rev ?? 0,
    });
    set({ user, conflict: null });
    if (step === 'NOTHING') set({ status: 'SAVED' });
    else if (step === 'UPLOAD') await push(user, user.save?.rev ?? 0);
    else if (step === 'DOWNLOAD') await pull(user);
    else if (step === 'CLEAR') {
      replacing = true;
      applySyncData(window.localStorage, {});
      writeSyncMark(window.localStorage, { username: user.username, rev: 0, hash: '' });
      reload();
    } else {
      const playing = /^\/(duel|pvp)/.test(window.location.pathname);
      set({ status: 'CONFLICT', conflict: { here: summarizeSyncData(data), account: user.save! }, ...(playing ? {} : { view: 'conflict' as const }) });
    }
  };

  return {
    user: null,
    status: 'LOADING',
    view: null,
    recoveryCode: null,
    conflict: null,
    open: (view) => {
      const { user, conflict } = get();
      set({ view: view ?? (conflict ? 'conflict' : user ? 'account' : 'login') });
    },
    close: () => set({ view: null, recoveryCode: null }),
    start: async () => {
      try {
        const res = await fetch('/api/auth', { cache: 'no-store' });
        const { user } = (await res.json()) as { user: AccountUser | null };
        if (!user) set({ user: null, status: 'OUT' });
        else await meet(user, bootHash);
      } catch {
        set({ status: 'OFFLINE' });
      }
    },
    sync: async (leaving = false) => {
      const { user, status, view } = get();
      if (status === 'CONFLICT' || view === 'code' || replacing) return;
      if (!user) {
        // The first contact failed: try again now that there may be a connection.
        if (status === 'OFFLINE' && !leaving) await get().start();
        return;
      }
      const mark = readSyncMark(window.localStorage);
      const hash = hashSyncData(readSyncData(window.localStorage));
      if (mark?.username === user.username && mark.hash === hash) {
        if (status !== 'SAVED') set({ status: 'SAVED' });
        return;
      }
      if (mark?.username === user.username) await push(user, mark.rev, false, leaving);
      else await meet(user, hash);
    },
    resolve: async (use) => {
      const { user, conflict } = get();
      if (!user || !conflict) return;
      set({ conflict: null, view: null });
      if (use === 'HERE') await push(user, conflict.account.rev, true);
      else await pull(user);
    },
    submit: async (action, fields) => {
      try {
        const res = await post('/api/auth', { action, ...fields });
        const reply = (await res.json()) as { ok?: boolean; error?: string; user?: AccountUser; recoveryCode?: string };
        if (!res.ok || !reply.ok || !reply.user) return reply.error ?? 'Não deu certo. Tente de novo.';
        set({ user: reply.user, recoveryCode: reply.recoveryCode ?? null, view: reply.recoveryCode ? 'code' : null });
        // The code must be read before a reload takes it off the screen.
        if (reply.recoveryCode) return null;
        await meet(reply.user, hashSyncData(readSyncData(window.localStorage)));
        return null;
      } catch {
        return 'Sem conexão com o site. Tente de novo.';
      }
    },
    logout: async () => {
      await get().sync();
      if (get().status !== 'SAVED' && !window.confirm('O progresso deste aparelho ainda não foi salvo na conta. Sair mesmo assim? Ele continua guardado aqui.')) return;
      try {
        await post('/api/auth', { action: 'logout' });
        set({ user: null, status: 'OUT', view: null, conflict: null });
      } catch {
        set({ status: 'OFFLINE' });
      }
    },
  };
});

/** After the recovery code was read, the device and the account can meet. */
export const continueAfterCode = async (): Promise<void> => {
  const { user, start, close } = useAccount.getState();
  close();
  if (user) await start();
};
