import { elevenPreview } from './eleven-live.mjs';
const models = ['gemini-live-1', 'gemini-4-live', 'gemini-3.8-live'];
const voices = ['auto', 'Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Aoede', 'Autonoe', 'Callirrhoe', 'Charon', 'Despina', 'Enceladus', 'Erinome', 'Fenrir', 'Gacrux', 'Iapetus', 'Kore', 'Laomedeia', 'Leda', 'Orus', 'Puck', 'Pulcherrima', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat', 'Umbriel', 'Vindemiatrix', 'Zephyr', 'Zubenelgenubi'];
const inFlight = new Set();

export async function geminiLiveToken(request, env, scenarios, isOwner) {
  const respond = (status, payload, headers = {}) =>
    Response.json(payload, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
  if (request.method !== 'POST') return respond(405, { error: 'method' }, { Allow: 'POST' });
  const site = new URL(request.url).origin;
  if (!['https://abanggfaisal.my.id', elevenPreview].includes(site) || request.headers.get('Origin') !== site) {
    return respond(403, { error: 'origin' });
  }
  const key = env.GEMINI_API_KEY?.trim();
  const defaultModel = env.GEMINI_LIVE_MODEL || models[0];
  let voice = env.GEMINI_LIVE_VOICE || 'auto';
  if (!key && site === elevenPreview) return respond(503, { error: 'missing_key' });
  if (!key || !models.includes(defaultModel) || !voices.includes(voice)) {
    return respond(503, { error: 'unavailable' });
  }
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json' ||
      Number(request.headers.get('Content-Length')) > 256) return respond(400, { error: 'request' });
  const input = await request.json().catch(() => null);
  const model = input?.model === undefined ? defaultModel : input.model;
  if (!models.includes(model)) return respond(400, { error: 'model' });
  const id = input?.scenarioId;
  if (typeof id !== 'string' || !Object.hasOwn(scenarios, id)) return respond(400, { error: 'scenario' });
  const role = input.role ?? 'patient';
  if (!['patient', 'examiner'].includes(role)) return respond(400, { error: 'role' });
  const examiner = role === 'examiner';
  if (examiner) voice = 'Charon';
  else if (input.adminVoice && input.adminVoice !== 'auto') {
    if (!voices.includes(input.adminVoice)) return respond(400, { error: 'voice' });
    if (!await isOwner()) return respond(403, { error: 'owner' });
    voice = input.adminVoice;
  }
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return respond(403, { error: 'address' });
  // Short edge cooldown, including failed requests. Serialize simultaneous starts in this isolate.
  const retry = () => respond(429, { error: 'rate_limit' }, { 'Retry-After': '15' });
  const limitKey = role + '/' + ip;
  if (inFlight.has(limitKey)) return retry();
  inFlight.add(limitKey);
  let failure = 'limit_unavailable';
  try {
    const cooldown = new Request(site + '/_osce-live-limit/' + encodeURIComponent(limitKey));
    // Allow one immediate continuation only for the next model after a socket failure.
    const previous = await caches.default.match(cooldown);
    if (previous && await previous.text() !== id + '/' + model) return retry();
    const allowNext = next => caches.default.put(cooldown, new Response(next ? id + '/' + next : '', {
      headers: { 'Cache-Control': 'max-age=15' }
    }));
    await allowNext(null);
    const { defaultVoice, systemPrompt, exams } = scenarios[id];
    const instruction = examiner ? `Anda penguji OSCE pria. Berbicara dalam bahasa Indonesia dengan tenang dan jelas.
Dengarkan permintaan pemeriksaan dokter. Jawab singkat hanya hasil yang diminta sesuai data di bawah. Ucapkan langsung nilainya saja, tanpa mengulang nama pemeriksaan, salam, satuan yang sudah jelas, atau pengantar. Contoh format tekanan darah: angka sistolik per angka diastolik. Jangan mengubah angka atau menambahkan interpretasi.
Jika permintaan belum jelas, minta nama pemeriksaan spesifik. Jika tidak tercantum, katakan "Data tersebut tidak tersedia." Jangan mengarang, memberi diagnosis, membacakan temuan lain, atau berperan sebagai pasien.
Jika dokter meminta kembali ke pasien, cukup jawab "Baik, Dok."
Data pemeriksaan:
${exams.map(group => /khusus kulit/i.test(group.title)
  ? 'Status lokalis kulit: minta dokter menginterpretasikan foto terlebih dahulu. Bacakan temuan hanya setelah menerima pesan Kunci jawaban kulit dibuka beserta datanya.'
  : [group.title, ...group.items.map(item => /^otoskopi\b/i.test(item)
    ? (item.includes(':') ? item.split(':')[0] : 'Otoskopi') + ': minta dokter menginterpretasikan foto terlebih dahulu. Bacakan hanya temuan telinga yang dikirim bersama pesan Kunci jawaban otoskopi dibuka.'
    : item)].join('\n')).join('\n')}` : systemPrompt;
    const now = Date.now();
    const setup = {
      uses: 1,
      newSessionExpireTime: new Date(now + 60000).toISOString(),
      expireTime: new Date(now + 16 * 60000).toISOString(),
      bidiGenerateContentSetup: {
        model: 'models/' + model,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice === 'auto' ? defaultVoice : voice } } }
        },
        systemInstruction: { parts: [{ text: instruction }] },
        inputAudioTranscription: {}, outputAudioTranscription: {}
      }
    };
    // Pages replaces HTTP 502 with an HTML page. Return only bounded error codes.
    const unavailable = error => respond(424, { error });
    failure = 'provider_connection';
    const signal = AbortSignal.timeout(8000);
    let exhausted = false;
    for (const selected of models.slice(models.indexOf(model))) {
      setup.bidiGenerateContentSetup.model = 'models/' + selected;
      const result = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
        method: 'POST', redirect: 'manual', signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(setup)
      });
      const data = await result.json().catch(() => null);
      if (result.ok) {
        const token = data?.name;
        if (typeof token !== 'string' || !/^auth_tokens\/[^\s]+$/.test(token)) return unavailable('provider_response');
        await allowNext(models[models.indexOf(selected) + 1]);
        return respond(200, { token, model: selected, voice, ...(examiner ? { instruction } : {}) });
      }
      if (result.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED' ||
          /RESOURCE_EXHAUSTED/i.test(data?.error?.message || '')) {
        exhausted = true;
        continue;
      }
      const message = data?.error?.message || '';
      if (/API key not valid|invalid api key|API_KEY_INVALID/i.test(message)) return unavailable('provider_key');
      if (/referer|referrer|requests from .*blocked|API_KEY_SERVICE_BLOCKED/i.test(message)) return unavailable('provider_restriction');
      if (/location is not supported|country|region is not supported/i.test(message)) return unavailable('provider_region');
      if (/billing|paid tier/i.test(message)) return unavailable('provider_billing');
      if ([401, 403].includes(result.status)) return unavailable('provider_denied');
      if (result.status === 404 || (result.status === 400 && /model.*(not found|not supported|unavailable)/i.test(message))) continue;
      if (result.status === 400) return unavailable('provider_setup');
      if (result.status >= 500) continue;
      return unavailable('provider_unavailable');
    }
    return unavailable(exhausted ? 'provider_quota' : 'provider_model');
  } catch {
    // Never forward upstream errors, credentials, or request bodies to the client.
  } finally {
    inFlight.delete(limitKey);
  }
  return respond(424, { error: failure });
}
