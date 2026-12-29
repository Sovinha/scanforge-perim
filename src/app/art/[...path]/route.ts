import { readArt } from '@/engine/artStore';

/** The site's own copy of a card picture, used when Scryfall's image server fails. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const data = await readArt((await params).path.join('/'));
  if (!data) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=2592000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
