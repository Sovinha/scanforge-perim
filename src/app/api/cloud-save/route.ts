import { NextResponse } from 'next/server';
import {
  getCookieValue,
  readCloudDb,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  writeCloudDb,
  getCloudUser,
  sanitizeCloudStats,
} from '@/engine/cloudStore';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';

/** nginx stops anything above 1 MB. */
const MAX_SAVE_BYTES = 1_000_000;

export async function GET(req: Request) {
  const token = getCookieValue(req, SESSION_COOKIE_NAME);
  const username = verifySessionToken(token);
  if (!username) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }
  const db = readCloudDb();
  const user = getCloudUser(db, username);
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

  const read = await readJsonBody<{ saveData?: Record<string, unknown>; stats?: unknown }>(req, MAX_SAVE_BYTES);
  if (!read.ok) return read.response;
  const { saveData, stats } = read.body;
  if (!saveData || typeof saveData !== 'object' || Array.isArray(saveData)) {
    return NextResponse.json({ error: 'saveData obrigatório.' }, { status: 400 });
  }

  const db = readCloudDb();
  const user = getCloudUser(db, username);
  if (!user) {
    return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404 });
  }

  const now = Date.now();
  // A device without a career must not erase the one already stored.
  const kept = user.saveData ?? {};
  user.saveData = {
    mainSave: saveData.mainSave ?? kept.mainSave ?? null,
    careerSave: saveData.careerSave ?? kept.careerSave ?? null,
    towerSave: saveData.towerSave ?? kept.towerSave ?? null,
    savedAt: now,
  };
  user.updatedAt = now;
  if (stats) user.stats = sanitizeCloudStats(stats, user.stats);

  writeCloudDb(db);
  return NextResponse.json({ ok: true, updatedAt: now, stats: user.stats });
}
