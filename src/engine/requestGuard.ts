import { NextResponse } from 'next/server';

/**
 * Shared door check for the API: refuses requests sent by other sites and bodies
 * larger than the route needs, before anything is parsed.
 */
export async function readJsonBody<T>(
  req: Request,
  maxBytes: number
): Promise<{ ok: true; body: T } | { ok: false; response: NextResponse }> {
  const refuse = (error: string, status: number) => ({
    ok: false as const,
    response: NextResponse.json({ error }, { status }),
  });
  if (!isSameOrigin(req)) return refuse('Origem não permitida.', 403);
  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) return refuse('Envio grande demais.', 413);
  let text: string;
  try {
    text = await req.text();
  } catch {
    return refuse('Envio inválido.', 400);
  }
  if (Buffer.byteLength(text) > maxBytes) return refuse('Envio grande demais.', 413);
  try {
    const body: unknown = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return refuse('JSON inválido.', 400);
    return { ok: true, body: body as T };
  } catch {
    return refuse('JSON inválido.', 400);
  }
}

/** Browsers always send Origin on a POST; tools without one carry no cookies of the player. */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return req.headers.get('sec-fetch-site') !== 'cross-site';
  try {
    return new URL(origin).host === req.headers.get('host');
  } catch {
    return false;
  }
}
