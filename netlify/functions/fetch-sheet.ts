import { handleFetchSheetRequest } from '../../server/liveBackendCore.ts';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }
  let body: { url?: unknown };
  try {
    const text = await req.text();
    if (text.length > 8192) {
      return Response.json({ error: 'Request too large' }, { status: 413 });
    }
    body = JSON.parse(text) as { url?: unknown };
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const result = await handleFetchSheetRequest(body?.url);
  return Response.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store', ...(result.headers ?? {}) },
  });
}
