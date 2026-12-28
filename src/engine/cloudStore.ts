import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface CloudProfileStats {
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
}

export interface CloudUserRecord {
  username: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  createdAt: number;
  updatedAt: number;
  stats: CloudProfileStats;
  saveData: Record<string, unknown> | null;
}

interface CloudDatabase {
  users: Record<string, CloudUserRecord>;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'cloud-db.json');
const SECRET_PATH = path.join(DATA_DIR, 'session.secret');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  ensureDataDir();
  if (fs.existsSync(SECRET_PATH)) {
    return fs.readFileSync(SECRET_PATH, 'utf8').trim();
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_PATH, secret, { encoding: 'utf8', mode: 0o600 });
  return secret;
}

export function readCloudDb(): CloudDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    return { users: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as CloudDatabase;
    if (parsed && parsed.users && typeof parsed.users === 'object') return parsed;
    throw new Error('missing users');
  } catch (error) {
    // An empty answer here would let the next write erase every account.
    throw new Error(`cloud-db.json could not be read: ${String(error)}`);
  }
}

/** Own keys only: names such as "constructor" or "__proto__" are not accounts. */
export function getCloudUser(db: CloudDatabase, username: string): CloudUserRecord | undefined {
  return Object.hasOwn(db.users, username) ? db.users[username] : undefined;
}

const RESERVED_USERNAMES = new Set(['__proto__', 'constructor', 'prototype', 'admin', 'scanforge']);
export const isReservedUsername = (username: string): boolean => RESERVED_USERNAMES.has(username);

const RANK_TIERS = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'MYTHIC'];
const STAT_LIMITS: Record<Exclude<keyof CloudProfileStats, 'rankTier'>, number> = {
  rankDivision: 4,
  rankPips: 1000,
  rankedWins: 100_000,
  rankedLosses: 100_000,
  totalWins: 100_000,
  totalLosses: 100_000,
  xp: 10_000_000,
  storyCompletedCount: 200,
  collectionCount: 200_000,
  bestTowerFloor: 100,
};

/** The leaderboard is public, so only known tiers and sane whole numbers get in. */
export function sanitizeCloudStats(raw: unknown, previous: CloudProfileStats): CloudProfileStats {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const next = { ...previous };
  if (typeof input.rankTier === 'string' && RANK_TIERS.includes(input.rankTier)) next.rankTier = input.rankTier;
  for (const key of Object.keys(STAT_LIMITS) as Array<keyof typeof STAT_LIMITS>) {
    const value = input[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      next[key] = Math.max(0, Math.min(STAT_LIMITS[key], Math.floor(value)));
    }
  }
  return next;
}

export function writeCloudDb(db: CloudDatabase): void {
  ensureDataDir();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, DB_PATH);
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

export function hashPassword(password: string, salt?: string): {
  hash: string;
  salt: string;
} {
  const usedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .scryptSync(password, usedSalt, 64)
    .toString('hex');
  return { hash, salt: usedSalt };
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string
): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(username: string): string {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { u?: string; exp?: number };
    if (!parsed.u || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.u;
  } catch {
    return null;
  }
}

export function getCookieValue(req: Request, name: string): string | null {
  const raw = req.headers.get('cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k !== name) continue;
    try {
      return decodeURIComponent(rest.join('='));
    } catch {
      return null;
    }
  }
  return null;
}

export const SESSION_COOKIE_NAME = 'sf_session';

const TIER_WEIGHT: Record<string, number> = {
  MYTHIC: 6,
  DIAMOND: 5,
  PLATINUM: 4,
  GOLD: 3,
  SILVER: 2,
  BRONZE: 1,
};

export function getLeaderboard(limit = 50): Array<{
  rank: number;
  username: string;
  displayName: string;
  stats: CloudProfileStats;
  winrate: number;
  updatedAt: number;
}> {
  const db = readCloudDb();
  const rows = Object.values(db.users).map((u) => {
    const totalRanked = u.stats.rankedWins + u.stats.rankedLosses;
    const totalAll = u.stats.totalWins + u.stats.totalLosses;
    const winrate =
      totalRanked > 0
        ? Math.round((u.stats.rankedWins / totalRanked) * 100)
        : totalAll > 0
          ? Math.round((u.stats.totalWins / totalAll) * 100)
          : 0;
    return {
      username: u.username,
      displayName: u.displayName,
      stats: u.stats,
      winrate,
      updatedAt: u.updatedAt,
    };
  });

  rows.sort((a, b) => {
    const ta = TIER_WEIGHT[a.stats.rankTier] ?? 1;
    const tb = TIER_WEIGHT[b.stats.rankTier] ?? 1;
    if (tb !== ta) return tb - ta;
    if (a.stats.rankDivision !== b.stats.rankDivision) {
      return a.stats.rankDivision - b.stats.rankDivision; // Div 1 > Div 4
    }
    if (b.stats.rankPips !== a.stats.rankPips) {
      return b.stats.rankPips - a.stats.rankPips;
    }
    if (b.stats.rankedWins !== a.stats.rankedWins) {
      return b.stats.rankedWins - a.stats.rankedWins;
    }
    return b.stats.xp - a.stats.xp;
  });

  return rows.slice(0, limit).map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));
}
