const site = 'https://abanggfaisal.my.id';
const models = ['gemini-live-1', 'gemini-4-live'];
const voices = ['auto', 'Kore', 'Puck', 'Aoede', 'Charon', 'Fenrir'];
const inFlight = new Set();

export async function geminiLiveToken(request, env, scenarios) {
  const respond = (status, payload, headers = {}) =>
    Response.json(payload, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
  if (request.method !== 'POST') return respond(405, { error: 'method' }, { Allow: 'POST' });
  if (new URL(request.url).origin !== site || request.headers.get('Origin') !== site) {
    return respond(403, { error: 'origin' });
  }
  const key = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_LIVE_MODEL || models[0];
  const voice = env.GEMINI_LIVE_VOICE || 'auto';
  if (!key || !models.includes(model) || !voices.includes(voice)) {
    return respond(503, { error: 'unavailable' });
  }
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json' ||
      Number(request.headers.get('Content-Length')) > 256) return respond(400, { error: 'request' });
  const id = (await request.json().catch(() => null))?.scenarioId;
  if (typeof id !== 'string' || !Object.hasOwn(scenarios, id)) return respond(400, { error: 'scenario' });
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return respond(403, { error: 'address' });
  // Short edge cooldown, including failed requests. Serialize simultaneous starts in this isolate.
  const retry = () => respond(429, { error: 'rate_limit' }, { 'Retry-After': '15' });
  if (inFlight.has(ip)) return retry();
  inFlight.add(ip);
  try {
    const cooldown = new Request(site + '/_osce-live-limit/' + encodeURIComponent(ip));
    if (await caches.default.match(cooldown)) return retry();
    await caches.default.put(cooldown, new Response('wait', { headers: { 'Cache-Control': 'max-age=15' } }));
    const { defaultVoice, systemPrompt } = scenarios[id];
    const now = Date.now();
    const result = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        uses: 1,
        newSessionExpireTime: new Date(now + 60000).toISOString(),
        expireTime: new Date(now + 16 * 60000).toISOString(),
        bidiGenerateContentSetup: {
          model: 'models/' + model,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice === 'auto' ? defaultVoice : voice } } }
          },
          systemInstruction: { parts: [{ text: systemPrompt }] },
          inputAudioTranscription: {}, outputAudioTranscription: {}
        }
      })
    });
    if (result.status === 429) return retry();
    const token = result.ok && (await result.json()).name;
    if (typeof token === 'string' && /^auth_tokens\/[^\s]+$/.test(token)) {
      return respond(200, { token, model, voice });
    }
  } catch {
    // Never forward upstream errors, credentials, or request bodies to the client.
  } finally {
    inFlight.delete(ip);
  }
  return respond(502, { error: 'token_unavailable' });
}
