import { NextResponse } from 'next/server';
import { getLeaderboard } from '@/engine/cloudStore';
import { checkApiRateLimit } from '@/engine/rateLimit';

export async function GET(req: Request) {
  if (!checkApiRateLimit(req, 'leaderboard', 60, 60_000).allowed) {
    return NextResponse.json({ error: 'Muitas consultas. Aguarde.' }, { status: 429 });
  }
  return NextResponse.json({
    ok: true,
    leaderboard: getLeaderboard(50),
  });
}
