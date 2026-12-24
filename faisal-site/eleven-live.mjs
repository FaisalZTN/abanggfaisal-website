export const elevenPreview = 'https://codex-osce-eleven.abanggfaisall.pages.dev';
const pending = new Set();

export async function elevenSession(request, env, scenarios) {
  const reply = (status, body) => {
    // Log only server-defined codes, never the signed URL or provider response.
    console.info('OSCE_DIAG ' + (body.error || 'signed') + ' ' + (body.status || status));
    return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  };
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
  const rawAgent = env.ELEVENLABS_AGENT_ID?.trim();
  const agent = rawAgent?.match(/(?:^|[/?=&])(agent_[a-zA-Z0-9_-]+)(?=$|[/?&#])/)?.[1] || rawAgent;
  if (!key) return reply(503, { error: 'missing_key' });
  if (!agent) return reply(503, { error: 'missing_agent' });
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return reply(403, { error: 'address' });
  if (pending.has(ip)) return reply(429, { error: 'limit' });
  pending.add(ip);
  let failure = 'limit_unavailable';
  try {
    const cooldown = new Request(elevenPreview + '/_eleven-limit/' + encodeURIComponent(ip));
    if (await caches.default.match(cooldown)) return reply(429, { error: 'limit' });
    await caches.default.put(cooldown, new Response('1', { headers: { 'Cache-Control': 'max-age=15' } }));
    failure = 'upstream';
    const url = new URL('https://api.elevenlabs.io/v1/convai/conversation/get-signed-url');
    const options = {
      headers: { 'xi-api-key': key }, redirect: 'manual', signal: AbortSignal.timeout(8000)
    };
    const sign = agentId => {
      url.searchParams.set('agent_id', agentId);
      return fetch(url, options);
    };
    let response = await sign(agent);
    // Preview only. Recover a stale ID only for one exact, unarchived match.
    if (response.status === 404) {
      const list = new URL('https://api.elevenlabs.io/v1/convai/agents');
      list.searchParams.set('search', 'Pasien OSCE');
      list.searchParams.set('archived', 'false');
      const result = await fetch(list, options);
      if (result.ok) {
        const data = await result.json();
        const matches = data.agents?.filter(item =>
          item.name?.trim().toLowerCase() === 'pasien osce' && !item.archived && item.agent_id);
        if (data.has_more === false && matches?.length === 1 && matches[0].agent_id !== agent) {
          response = await sign(matches[0].agent_id);
        }
      } else if ([401, 403].includes(result.status)) {
        return reply(502, { error: 'agent_lookup', status: result.status });
      }
    }
    if (!response.ok) {
      const reason = { 401: 'provider_key', 403: 'provider_denied', 404: 'agent', 429: 'provider_quota' };
      const body = await response.json().catch(() => null);
      const detail = JSON.stringify(body?.detail || {}).toLowerCase();
      const error = /missing_permissions|insufficient_permissions/.test(detail) ? 'provider_denied'
        : /quota_exceeded/.test(detail) ? 'provider_quota'
        : /agent_not_found|invalid_agent_id/.test(detail) ? 'agent'
        : reason[response.status] || 'provider';
      return reply(502, { error, status: response.status });
    }
    failure = 'response';
    const signed = new URL((await response.json()).signed_url);
    if (signed.origin !== 'wss://api.elevenlabs.io' || signed.pathname !== '/v1/convai/conversation' ||
        !(signed.searchParams.get('conversation_signature') || signed.searchParams.get('token'))) return reply(502, { error: 'response' });
    return reply(200, { signedUrl: signed.href });
  } catch (err) {
    return reply(503, { error: err?.name === 'TimeoutError' ? 'timeout' : failure });
  } finally {
    pending.delete(ip);
  }
}
