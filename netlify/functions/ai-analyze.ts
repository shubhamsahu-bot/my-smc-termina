import { handleAiAnalyzeRequest } from '../../server/liveBackendCore.ts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > 65_536) {
      return Response.json({ error: 'Payload too large' }, { status: 413 });
    }
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const ip =
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  // Stay safely within Netlify synchronous function limits
  const result = await handleAiAnalyzeRequest(body, ip, 22_000);
  return Response.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store', ...(result.headers ?? {}) },
  });
}
