import { handleSendTelegramRequest } from '../../server/liveBackendCore.ts';

const MAX_BODY_CHARS = 2_200_000;

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_CHARS) {
      return Response.json({ error: 'Payload too large (max ~2 MB).' }, { status: 413 });
    }
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const ip =
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';

  const result = await handleSendTelegramRequest(body, ip);
  return Response.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store', ...(result.headers ?? {}) },
  });
}
