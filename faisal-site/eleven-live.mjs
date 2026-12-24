export const elevenPreview = 'https://codex-osce-eleven.abanggfaisall.pages.dev';
const pending = new Set();

export async function elevenSession(request, env, scenarios) {
  const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (new URL(request.url).origin !== elevenPreview || request.headers.get('Origin') !== elevenPreview)
    return reply(403, { error: 'origin' });
  if (request.method !== 'POST') return reply(405, { error: 'method' });
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json' ||
      Number(request.headers.get('Content-Length')) > 128) return reply(400, { error: 'request' });
  const input = await request.json().catch(() => null);
  const id = input?.scenarioId;
  if (typeof id !== 'string' || !Object.hasOwn(scenarios, id) || Object.keys(input).length !== 1)
    return reply(400, { error: 'scenario' });
  const key = env.ELEVENLABS_API_KEY?.trim();
  const agent = env.ELEVENLABS_AGENT_ID?.trim();
  if (!key) return reply(503, { error: 'missing_key' });
  if (!agent) return reply(503, { error: 'missing_agent' });
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return reply(403, { error: 'address' });
  if (pending.has(ip)) return reply(429, { error: 'limit' });
  pending.add(ip);
  try {
    const cooldown = new Request(elevenPreview + '/_eleven-limit/' + encodeURIComponent(ip));
    if (await caches.default.match(cooldown)) return reply(429, { error: 'limit' });
    await caches.default.put(cooldown, new Response('1', { headers: { 'Cache-Control': 'max-age=15' } }));
    const url = new URL('https://api.elevenlabs.io/v1/convai/conversation/get-signed-url');
    url.searchParams.set('agent_id', agent);
    const response = await fetch(url, {
      headers: { 'xi-api-key': key }, redirect: 'error', signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) {
      const reason = { 401: 'provider_key', 403: 'provider_denied', 404: 'agent', 429: 'provider_quota' };
      return reply(502, { error: reason[response.status] || 'provider' });
    }
    const signed = new URL((await response.json()).signed_url);
    if (signed.origin !== 'wss://api.elevenlabs.io' || signed.pathname !== '/v1/convai/conversation' ||
        !(signed.searchParams.get('conversation_signature') || signed.searchParams.get('token'))) return reply(502, { error: 'response' });
    return reply(200, { signedUrl: signed.href });
  } catch {
    return reply(503, { error: 'unavailable' });
  } finally {
    pending.delete(ip);
  }
}
