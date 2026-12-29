import { NextResponse } from 'next/server';
import { queueArt } from '@/engine/artStore';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';
import { resolveCardNames } from '@/engine/scryfallResolve';

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'scryfall-resolve', 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitas resoluções seguidas. Aguarde um momento.' },
      { status: 429 }
    );
  }

  const read = await readJsonBody<{ names?: string[] }>(req, 20000);
  if (!read.ok) return read.response;
  const body = read.body;

  const rawNames = Array.isArray(body.names) ? body.names : [];
  const uniqueNames = Array.from(
    new Set(
      rawNames
        .map((n) => String(n ?? '').trim())
        .filter((n) => n.length >= 2 && n.length <= 120)
    )
  ).slice(0, 100);

  if (uniqueNames.length === 0) {
    return NextResponse.json({ resolved: [], notFound: [] });
  }

  const result = await resolveCardNames(uniqueNames);
  queueArt(result.resolved.flatMap((r) => [r.imageNormal, r.imageArtCrop, r.back?.imageNormal, r.back?.imageArtCrop]));
  // Deck import lists what is missing, whatever the reason.
  return NextResponse.json({ ok: true, ...result, notFound: [...result.notFound, ...result.failed] });
}
