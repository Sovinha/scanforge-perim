import { NextResponse } from 'next/server';
import {
  createSessionToken,
  getCloudUser,
  getSessionUser,
  hashPassword,
  isReservedUsername,
  issueRecoveryCode,
  normalizeRecoveryCode,
  normalizeUsername,
  readCloudDb,
  SESSION_COOKIE_NAME,
  verifyPassword,
  writeCloudDb,
  type CloudUserRecord,
} from '@/engine/cloudStore';
import { checkApiRateLimit, hitRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 64;
const SESSION_SEC = 30 * 24 * 60 * 60;
/** Checked when the account does not exist, so both answers take the same time. */
const DECOY = hashPassword('nobody-uses-this-password');

function cookieHeader(token: string, maxAgeSec: number): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}

const publicUser = (user: CloudUserRecord) => ({
  username: user.username,
  displayName: user.displayName,
  createdAt: user.createdAt,
  save: user.save ?? null,
  pvp: user.pvp ?? { wins: 0, losses: 0 },
});

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Answers with the account and a fresh session. */
function signedIn(user: CloudUserRecord, extra: Record<string, unknown> = {}) {
  const res = NextResponse.json({ ok: true, user: publicUser(user), ...extra });
  res.headers.set('Set-Cookie', cookieHeader(createSessionToken(user.username, user.sessionEpoch ?? 0), SESSION_SEC));
  return res;
}

export async function GET(req: Request) {
  const session = getSessionUser(req);
  if (!session) return NextResponse.json({ user: null });
  // Whoever keeps playing stays signed in.
  if (session.exp - Date.now() < (SESSION_SEC * 1000) / 2) return signedIn(session.user);
  return NextResponse.json({ user: publicUser(session.user) });
}

export async function POST(req: Request) {
  if (!checkApiRateLimit(req, 'auth', 20, 60_000).allowed) return fail('Muitas tentativas. Aguarde 1 minuto.', 429);

  const read = await readJsonBody<Record<string, unknown>>(req, 4096);
  if (!read.ok) return read.response;
  const { action, ...body } = read.body;

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true, user: null });
    res.headers.set('Set-Cookie', cookieHeader('', 0));
    return res;
  }

  const password = String(body.password ?? '');
  const newPassword = String(body.newPassword ?? '');
  const badPassword = (value: string) => value.length < MIN_PASSWORD || value.length > MAX_PASSWORD;

  if (action === 'change-password') {
    const session = getSessionUser(req);
    if (!session) return fail('Entre na conta primeiro.', 401);
    const { db, user } = session;
    if (!hitRateLimit(`login:${user.username}`, 10, 10 * 60_000).allowed) return fail('Muitas tentativas nesta conta. Aguarde 10 minutos.', 429);
    if (!verifyPassword(password.slice(0, 200), user.salt, user.passwordHash)) return fail('A senha atual não confere.', 401);
    if (badPassword(newPassword)) return fail('A senha nova deve ter de 8 a 64 caracteres.', 400);
    setPassword(user, newPassword);
    writeCloudDb(db);
    return signedIn(user);
  }

  const displayName = String(body.username ?? '').replace(/[<>\p{C}]/gu, '').trim().slice(0, 24);
  const username = normalizeUsername(displayName);
  if (username.length < 3 || username.length > 20) {
    return fail('O nome deve ter de 3 a 20 caracteres: letras sem acento, números, _ ou -.', 400);
  }

  if (action === 'register') {
    if (badPassword(password)) return fail('A senha deve ter de 8 a 64 caracteres.', 400);
    const db = readCloudDb();
    if (isReservedUsername(username) || getCloudUser(db, username)) return fail('Este nome já está em uso. Escolha outro.', 409);
    if (!checkApiRateLimit(req, 'auth-register', 5, 60 * 60_000).allowed) return fail('Muitas contas criadas daqui. Tente mais tarde.', 429);
    const { hash, salt } = hashPassword(password);
    const now = Date.now();
    const user: CloudUserRecord = {
      username,
      displayName,
      passwordHash: hash,
      salt,
      createdAt: now,
      updatedAt: now,
      stats: {
        rankTier: 'BRONZE',
        rankDivision: 4,
        rankPips: 0,
        rankedWins: 0,
        rankedLosses: 0,
        totalWins: 0,
        totalLosses: 0,
        xp: 0,
        storyCompletedCount: 0,
        collectionCount: 0,
        bestTowerFloor: 0,
      },
    };
    const recoveryCode = issueRecoveryCode(user);
    db.users[username] = user;
    writeCloudDb(db);
    return signedIn(user, { recoveryCode });
  }

  if (action !== 'login' && action !== 'recover') return fail('Ação inválida.', 400);
  if (!hitRateLimit(`login:${username}`, 10, 10 * 60_000).allowed) return fail('Muitas tentativas nesta conta. Aguarde 10 minutos.', 429);
  const db = readCloudDb();
  const user = getCloudUser(db, username);

  if (action === 'login') {
    const valid = verifyPassword(password.slice(0, 200), user?.salt ?? DECOY.salt, user?.passwordHash ?? DECOY.hash);
    if (!user || !valid) return fail('Nome ou senha incorretos.', 401);
    return signedIn(user);
  }

  if (badPassword(newPassword)) return fail('A senha nova deve ter de 8 a 64 caracteres.', 400);
  const valid = verifyPassword(normalizeRecoveryCode(body.code), user?.recoverySalt ?? DECOY.salt, user?.recoveryHash ?? DECOY.hash);
  if (!user || !valid) return fail('Nome ou código de recuperação incorretos.', 401);
  setPassword(user, newPassword);
  // The code works once.
  const recoveryCode = issueRecoveryCode(user);
  writeCloudDb(db);
  return signedIn(user, { recoveryCode });
}

/** Every other device has to sign in again. */
function setPassword(user: CloudUserRecord, password: string): void {
  const { hash, salt } = hashPassword(password);
  user.passwordHash = hash;
  user.salt = salt;
  user.sessionEpoch = (user.sessionEpoch ?? 0) + 1;
}
