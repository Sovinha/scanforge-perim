import { NextResponse } from 'next/server';
import { portugueseOf } from '@/engine/cardsPt';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';
import type { CardPt } from '@/engine/scryfallCard';

/** Portuguese name and text of cards, by English name. */
export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'cards-pt', 30, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: 'Muitos pedidos seguidos. Aguarde um momento.' }, { status: 429 });
  const read = await readJsonBody<{ names?: string[] }>(req, 60000);
  if (!read.ok) return read.response;
  const names = Array.isArray(read.body.names) ? read.body.names.slice(0, 300) : [];
  const cards: Record<string, CardPt> = {};
  for (const name of names) {
    const pt = typeof name === 'string' ? portugueseOf(name) : undefined;
    if (pt) cards[name] = pt;
  }
  return NextResponse.json({ cards });
}
