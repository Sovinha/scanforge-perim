import { NextResponse } from 'next/server';
import { getLeaderboard } from '@/engine/cloudStore';

export async function GET() {
  return NextResponse.json({
    ok: true,
    leaderboard: getLeaderboard(50),
  });
}
