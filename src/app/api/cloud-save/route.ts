import { NextResponse } from 'next/server';
import {
  getCookieValue,
  readCloudDb,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  writeCloudDb,
  type CloudProfileStats,
} from '@/engine/cloudStore';
import { checkApiRateLimit } from '@/engine/rateLimit';

export async function GET(req: Request) {
  const token = getCookieValue(req, SESSION_COOKIE_NAME);
  const username = verifySessionToken(token);
  if (!username) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }
  const db = readCloudDb();
  const user = db.users[username];
  if (!user) {
    return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    updatedAt: user.updatedAt,
    stats: user.stats,
    saveData: user.saveData,
  });
}

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'cloud-save', 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Muitos saves seguidos. Aguarde.' }, { status: 429 });
  }

  const token = getCookieValue(req, SESSION_COOKIE_NAME);
  const username = verifySessionToken(token);
  if (!username) {
    return NextResponse.json({ error: 'Faça login para salvar na nuvem.' }, { status: 401 });
  }

  let body: {
    saveData?: Record<string, unknown>;
    stats?: Partial<CloudProfileStats>;
  };
  try {
    body = (await req.json()) as {
      saveData?: Record<string, unknown>;
      stats?: Partial<CloudProfileStats>;
    };
  } catch {
    return NextResponse.json({ error: 'Payload inválido.' }, { status: 400 });
  }

  if (!body.saveData || typeof body.saveData !== 'object') {
    return NextResponse.json({ error: 'saveData obrigatório.' }, { status: 400 });
  }

  const db = readCloudDb();
  const user = db.users[username];
  if (!user) {
    return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404 });
  }

  const now = Date.now();
  user.saveData = body.saveData;
  user.updatedAt = now;
  if (body.stats) {
    user.stats = {
      rankTier: String(body.stats.rankTier ?? user.stats.rankTier ?? 'BRONZE'),
      rankDivision: Number(body.stats.rankDivision ?? user.stats.rankDivision ?? 4),
      rankPips: Number(body.stats.rankPips ?? user.stats.rankPips ?? 0),
      rankedWins: Number(body.stats.rankedWins ?? user.stats.rankedWins ?? 0),
      rankedLosses: Number(body.stats.rankedLosses ?? user.stats.rankedLosses ?? 0),
      totalWins: Number(body.stats.totalWins ?? user.stats.totalWins ?? 0),
      totalLosses: Number(body.stats.totalLosses ?? user.stats.totalLosses ?? 0),
      xp: Number(body.stats.xp ?? user.stats.xp ?? 0),
      storyCompletedCount: Number(
        body.stats.storyCompletedCount ?? user.stats.storyCompletedCount ?? 0
      ),
      collectionCount: Number(
        body.stats.collectionCount ?? user.stats.collectionCount ?? 0
      ),
      bestTowerFloor: Number(
        body.stats.bestTowerFloor ?? user.stats.bestTowerFloor ?? 0
      ),
    };
  }

  writeCloudDb(db);
  return NextResponse.json({ ok: true, updatedAt: now, stats: user.stats });
}
