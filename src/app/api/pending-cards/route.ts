import { NextResponse } from 'next/server';
import { findPending } from '@/engine/pendingStore';
import { checkApiRateLimit } from '@/engine/rateLimit';

/** Cards with an effect the table doesn't play yet, a page at a time. */
export async function GET(req: Request) {
  if (!checkApiRateLimit(req, 'pending-cards', 90, 60_000).allowed) {
    return NextResponse.json({ error: 'Muitas consultas seguidas. Aguarde um momento.' }, { status: 429 });
  }
  const params = new URL(req.url).searchParams;
  const page = Number(params.get('page') ?? 0);
  try {
    return NextResponse.json(
      findPending({
        q: (params.get('q') ?? '').slice(0, 80),
        cause: (params.get('cause') ?? '').slice(0, 40) || undefined,
        onlyDecks: params.get('decks') === '1',
        page: Number.isInteger(page) && page > 0 && page < 1000 ? page : 0,
      })
    );
  } catch (error) {
    console.error('[cartas pendentes]', (error as Error).message);
    return NextResponse.json({ error: 'A lista não abriu.' }, { status: 500 });
  }
}
