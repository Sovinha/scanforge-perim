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
  /** Goes up with a new password, which ends every session opened with the old one. */
  sessionEpoch?: number;
  /** Lets the owner choose a new password: there is no e-mail to write to. */
  recoveryHash?: string;
  recoverySalt?: string;
  save?: CloudSaveInfo;
  /** Counted by the server when an online match ends, never sent by the browser. */
  pvp?: { wins: number; losses: number };
}

/** What is known about a stored save without opening it. */
export interface CloudSaveInfo {
  rev: number;
  savedAt: number;
  summary: SaveSummary;
}

/** The few numbers that let a person tell two saves apart. */
export interface SaveSummary {
  level: number;
  wins: number;
  gold: number;
  decks: number;
  careerSeason: number;
  careerWins: number;
  careerGold: number;
}

interface CloudDatabase {
  users: Record<string, CloudUserRecord>;
}

export const DATA_DIR = process.env.SCANFORGE_DATA_DIR || path.join(process.cwd(), '.data');
const SAVES_DIR = path.join(DATA_DIR, 'saves');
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
  bestTowerFloor: 50,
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

/** Each save has its own file, so storing one never rewrites the accounts. Names were reduced to [a-z0-9_-]. */
const savePath = (username: string) => path.join(SAVES_DIR, `${normalizeUsername(username)}.save`);

export function readCloudSave(username: string): string | null {
  const file = savePath(username);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}

export function writeCloudSave(username: string, save: string, keepOld: boolean): void {
  if (!fs.existsSync(SAVES_DIR)) fs.mkdirSync(SAVES_DIR, { recursive: true, mode: 0o700 });
  const file = savePath(username);
  if (keepOld && fs.existsSync(file)) fs.copyFileSync(file, `${file}.old`);
  fs.writeFileSync(`${file}.tmp`, save, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(`${file}.tmp`, file);
}

export function sanitizeSummary(raw: unknown): SaveSummary {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const n = (key: string) => {
    const value = input[key];
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(99_999_999, Math.floor(value))) : 0;
  };
  return { level: n('level'), wins: n('wins'), gold: n('gold'), decks: n('decks'), careerSeason: n('careerSeason'), careerWins: n('careerWins'), careerGold: n('careerGold') };
}

const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const normalizeRecoveryCode = (raw: unknown): string => String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 32);

/** A new code for the account; only its hash is kept. */
export function issueRecoveryCode(user: CloudUserRecord): string {
  const code = Array.from({ length: 16 }, () => RECOVERY_ALPHABET[crypto.randomInt(RECOVERY_ALPHABET.length)]).join('');
  const { hash, salt } = hashPassword(code);
  user.recoveryHash = hash;
  user.recoverySalt = salt;
  return code.match(/.{4}/g)!.join('-');
}

/** Adds an online result to an account. */
export function recordPvpResult(username: string, won: boolean): void {
  const db = readCloudDb();
  const user = getCloudUser(db, username);
  if (!user) return;
  const pvp = user.pvp ?? { wins: 0, losses: 0 };
  user.pvp = won ? { ...pvp, wins: pvp.wins + 1 } : { ...pvp, losses: pvp.losses + 1 };
  writeCloudDb(db);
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

export function createSessionToken(username: string, epoch = 0): string {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days
  const payload = Buffer.from(JSON.stringify({ u: username, exp, e: epoch })).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

interface SessionToken {
  username: string;
  exp: number;
  epoch: number;
}

function readSessionToken(token: string | undefined | null): SessionToken | null {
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
    ) as { u?: string; exp?: number; e?: number };
    if (!parsed.u || !parsed.exp || parsed.exp < Date.now()) return null;
    return { username: parsed.u, exp: parsed.exp, epoch: parsed.e ?? 0 };
  } catch {
    return null;
  }
}

/** The account behind a request, when its session is still good. */
export function getSessionUser(req: Request): { db: CloudDatabase; user: CloudUserRecord; exp: number } | null {
  const session = readSessionToken(getCookieValue(req, SESSION_COOKIE_NAME));
  if (!session) return null;
  const db = readCloudDb();
  const user = getCloudUser(db, session.username);
  return user && (user.sessionEpoch ?? 0) === session.epoch ? { db, user, exp: session.exp } : null;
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
  pvp: { wins: number; losses: number };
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
      pvp: u.pvp ?? { wins: 0, losses: 0 },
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
