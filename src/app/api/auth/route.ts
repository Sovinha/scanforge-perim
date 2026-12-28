import { NextResponse } from 'next/server';
import {
  createSessionToken,
  getCloudUser,
  getCookieValue,
  hashPassword,
  isReservedUsername,
  normalizeUsername,
  readCloudDb,
  SESSION_COOKIE_NAME,
  verifyPassword,
  verifySessionToken,
  writeCloudDb,
} from '@/engine/cloudStore';
import { checkApiRateLimit, hitRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';

const MIN_NEW_PASSWORD = 8;
/** Checked when the account does not exist, so both answers take the same time. */
const DECOY = hashPassword('nobody-uses-this-password');

function buildSessionCookieHeader(token: string, maxAgeSec: number): string {
  const isProd = process.env.NODE_ENV === 'production';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isProd ? '; Secure' : ''}`;
}

export async function GET(req: Request) {
  const token = getCookieValue(req, SESSION_COOKIE_NAME);
  const username = verifySessionToken(token);
  if (!username) {
    return NextResponse.json({ user: null });
  }
  const db = readCloudDb();
  const user = getCloudUser(db, username);
  if (!user) {
    return NextResponse.json({ user: null });
  }
  return NextResponse.json({
    user: {
      username: user.username,
      displayName: user.displayName,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      hasSave: Boolean(user.saveData),
      stats: user.stats,
    },
  });
}

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'auth', 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitas tentativas. Aguarde 1 minuto.' },
      { status: 429 }
    );
  }

  const read = await readJsonBody<{ action?: unknown; username?: unknown; password?: unknown }>(req, 4096);
  if (!read.ok) return read.response;
  const { action, ...body } = read.body;

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true, user: null });
    res.headers.set('Set-Cookie', buildSessionCookieHeader('', 0));
    return res;
  }

  const displayName = String(body.username ?? '').replace(/[<>\p{C}]/gu, '').trim().slice(0, 24);
  const username = normalizeUsername(displayName);
  const password = String(body.password ?? '');

  if (username.length < 3 || username.length > 20) {
    return NextResponse.json(
      { error: 'Usuário deve ter entre 3 e 20 caracteres (letras, números, _ ou -).' },
      { status: 400 }
    );
  }
  // Accounts from before this rule keep their password.
  const shortest = action === 'register' ? MIN_NEW_PASSWORD : 4;
  if (password.length < shortest || password.length > 64) {
    return NextResponse.json(
      { error: `A senha deve ter de ${shortest} a 64 caracteres.` },
      { status: 400 }
    );
  }

  const db = readCloudDb();

  if (action === 'register') {
    if (!checkApiRateLimit(req, 'auth-register', 5, 60 * 60_000).allowed) {
      return NextResponse.json({ error: 'Muitas contas criadas daqui. Tente mais tarde.' }, { status: 429 });
    }
    if (isReservedUsername(username) || getCloudUser(db, username)) {
      return NextResponse.json(
        { error: 'Este nome de Planeswalker já está em uso.' },
        { status: 409 }
      );
    }
    const { hash, salt } = hashPassword(password);
    const now = Date.now();
    db.users[username] = {
      username,
      displayName: displayName || username,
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
      saveData: null,
    };
    writeCloudDb(db);

    const token = createSessionToken(username);
    const res = NextResponse.json({
      ok: true,
      user: {
        username,
        displayName: db.users[username].displayName,
        createdAt: now,
        updatedAt: now,
        hasSave: false,
        stats: db.users[username].stats,
      },
    });
    res.headers.set(
      'Set-Cookie',
      buildSessionCookieHeader(token, 30 * 24 * 60 * 60)
    );
    return res;
  }

  if (action === 'login') {
    if (!hitRateLimit(`login:${username}`, 10, 10 * 60_000).allowed) {
      return NextResponse.json({ error: 'Muitas tentativas nesta conta. Aguarde 10 minutos.' }, { status: 429 });
    }
    const existing = getCloudUser(db, username);
    const valid = verifyPassword(password, existing?.salt ?? DECOY.salt, existing?.passwordHash ?? DECOY.hash);
    if (!existing || !valid) {
      return NextResponse.json(
        { error: 'Usuário ou senha incorretos.' },
        { status: 401 }
      );
    }
    const token = createSessionToken(username);
    const res = NextResponse.json({
      ok: true,
      user: {
        username: existing.username,
        displayName: existing.displayName,
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
        hasSave: Boolean(existing.saveData),
        stats: existing.stats,
      },
    });
    res.headers.set(
      'Set-Cookie',
      buildSessionCookieHeader(token, 30 * 24 * 60 * 60)
    );
    return res;
  }

  return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
}
