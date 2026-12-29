import { NextResponse } from 'next/server';
import { getSessionUser, readCloudSave, sanitizeCloudStats, sanitizeSummary, writeCloudDb, writeCloudSave } from '@/engine/cloudStore';
import { checkApiRateLimit, hitRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';

/** nginx stops anything above 1 MB. The browser sends the save already compressed. */
const MAX_BODY_BYTES = 1_000_000;

export async function GET(req: Request) {
  if (!checkApiRateLimit(req, 'cloud-load', 30, 60_000).allowed) {
    return NextResponse.json({ error: 'Muitas consultas seguidas. Aguarde.' }, { status: 429 });
  }
  const session = getSessionUser(req);
  if (!session) return NextResponse.json({ error: 'Entre na conta primeiro.' }, { status: 401 });
  const { user } = session;
  const data = user.save ? readCloudSave(user.username) : null;
  return NextResponse.json({ ok: true, save: data ? user.save : null, data });
}

export async function POST(req: Request) {
  if (!checkApiRateLimit(req, 'cloud-save', 40, 60_000).allowed) {
    return NextResponse.json({ error: 'Muitos salvamentos seguidos. Aguarde.' }, { status: 429 });
  }
  const session = getSessionUser(req);
  if (!session) return NextResponse.json({ error: 'Entre na conta para salvar.' }, { status: 401 });
  if (!hitRateLimit(`save:${session.user.username}`, 20, 60_000).allowed) {
    return NextResponse.json({ error: 'Muitos salvamentos seguidos. Aguarde.' }, { status: 429 });
  }

  const read = await readJsonBody<{ username?: unknown; data?: unknown; summary?: unknown; stats?: unknown; baseRev?: unknown; force?: unknown }>(req, MAX_BODY_BYTES);
  if (!read.ok) return read.response;
  const { data, summary, stats, baseRev, force } = read.body;
  // "g:" is gzip in base64, "j:" plain JSON from browsers that can't compress.
  if (typeof data !== 'string' || !(/^g:[A-Za-z0-9+/=]+$/.test(data) || data.startsWith('j:{'))) {
    return NextResponse.json({ error: 'Save inválido.' }, { status: 400 });
  }

  // Read again: the body took time to arrive and another device may have saved meanwhile.
  const now = getSessionUser(req);
  // A tab left open from another account must not write over this one.
  if (!now || read.body.username !== now.user.username) return NextResponse.json({ error: 'Entre na conta para salvar.' }, { status: 401 });
  const { db, user } = now;
  const rev = user.save?.rev ?? 0;
  if (force !== true && baseRev !== rev) {
    return NextResponse.json({ error: 'Outro aparelho salvou depois deste.', conflict: true, save: user.save ?? null }, { status: 409 });
  }
  writeCloudSave(user.username, data, force === true);
  user.save = { rev: rev + 1, savedAt: Date.now(), summary: sanitizeSummary(summary) };
  user.updatedAt = user.save.savedAt;
  if (stats) user.stats = sanitizeCloudStats(stats, user.stats);
  writeCloudDb(db);
  return NextResponse.json({ ok: true, save: user.save });
}
