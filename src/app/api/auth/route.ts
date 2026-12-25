import { NextResponse } from 'next/server';
import {
  createSessionToken,
  getCookieValue,
  hashPassword,
  normalizeUsername,
  readCloudDb,
  SESSION_COOKIE_NAME,
  verifyPassword,
  verifySessionToken,
  writeCloudDb,
} from '@/engine/cloudStore';
import { checkApiRateLimit } from '@/engine/rateLimit';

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
  const user = db.users[username];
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

  let body: { action?: string; username?: string; password?: string };
  try {
    body = (await req.json()) as {
      action?: string;
      username?: string;
      password?: string;
    };
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const action = body.action;

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true, user: null });
    res.headers.set('Set-Cookie', buildSessionCookieHeader('', 0));
    return res;
  }

  const displayName = (body.username ?? '').trim().slice(0, 24);
  const username = normalizeUsername(displayName);
  const password = String(body.password ?? '');

  if (username.length < 3 || username.length > 20) {
    return NextResponse.json(
      { error: 'Usuário deve ter entre 3 e 20 caracteres (letras, números, _ ou -).' },
      { status: 400 }
    );
  }
  if (password.length < 4 || password.length > 64) {
    return NextResponse.json(
      { error: 'Senha deve ter pelo menos 4 caracteres.' },
      { status: 400 }
    );
  }

  const db = readCloudDb();

  if (action === 'register') {
    if (db.users[username]) {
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
    const existing = db.users[username];
    if (!existing || !verifyPassword(password, existing.salt, existing.passwordHash)) {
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
