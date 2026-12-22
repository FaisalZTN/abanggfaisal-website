import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './dist/_worker.js';

const origin = 'https://abanggfaisal.my.id';
const url = origin + '/api/gemini-live-token';
const env = { GEMINI_API_KEY: 'test-only-placeholder' };
function issue(ip, overrides = {}, config = env) {
  return worker.fetch(new Request(url, {
    method: 'POST',
    headers: { Origin: origin, 'CF-Connecting-IP': ip, 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenarioId: 'ksi-05', model: 'untrusted', voice: 'untrusted' }),
    ...overrides
  }), config, {});
}
const hits = new Set();
globalThis.caches = { default: {
  match: async req => hits.has(req.url),
  put: async req => hits.add(req.url)
} };

test('token sekali pakai dikunci ke skenario dan model server', async t => {
  let sent;
  t.mock.method(globalThis, 'fetch', async (endpoint, options) => {
    sent = {endpoint, options};
    return Response.json({ name: 'auth_tokens/example', private: 'ignored' });
  });
  const result = await issue('192.0.2.1');
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await result.json(), { token: 'auth_tokens/example', model: 'gemini-live-1', voice: 'auto' });
  assert.equal(sent.endpoint, 'https://generativelanguage.googleapis.com/v1beta/auth_tokens');
  assert.equal(sent.options.redirect, 'manual');
  assert.equal(new Headers(sent.options.headers).get('x-goog-api-key'), env.GEMINI_API_KEY);
  const body = JSON.parse(sent.options.body);
  assert.equal(body.uses, 1);
  assert.ok(Date.parse(body.newSessionExpireTime) - Date.now() <= 60000);
  const setup = body.bidiGenerateContentSetup;
  assert.equal(setup.model, 'models/gemini-live-1');
  assert.equal(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Kore');
  assert.ok(setup.systemInstruction.parts[0].text);
  assert.equal((await issue('192.0.2.1')).status, 429);
});

test('menolak origin, metode, dan skenario tak sah sebelum menghubungi Google', async t => {
  const network = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected fetch'); });
  const ip = '192.0.2.2';
  assert.equal((await worker.fetch(new Request(url),env,{})).status,405);
  for (const Origin of ['', origin + '.example', 'http://abanggfaisal.my.id']) {
    assert.equal((await issue(ip, {headers:{Origin}})).status,403);
  }
  assert.equal((await issue(ip, {body:'{'})).status,400);
  assert.equal((await issue(ip, {body:'{"scenarioId":"__proto__"}'})).status,400);
  assert.equal((await issue(ip, {}, {})).status,503);
  assert.equal(network.mock.callCount(),0);
});

test('konfigurasi alternatif dan respons gagal tidak membocorkan kredensial', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({name:'auth_tokens/test'}));
  const result = await issue('192.0.2.3', {}, {...env,GEMINI_LIVE_MODEL:'gemini-4-live',GEMINI_LIVE_VOICE:'Puck'});
  assert.deepEqual(await result.json(),{token:'auth_tokens/test',model:'gemini-4-live',voice:'Puck'});
  mock.mock.mockImplementation(async () => new Response(env.GEMINI_API_KEY,{status:403}));
  const failed = await issue('192.0.2.4');
  assert.equal(failed.status,424);
  assert.deepEqual(await failed.json(),{error:'provider_denied'});
});

test('hanya halaman latihan yang mengizinkan mikrofon', async () => {
  const fetch = async () => new Response('asset',{headers:{'Permissions-Policy':'microphone=()'}});
  for (const path of ['/ruang-belajar/osce-live/', '/ruang-belajar/']) {
    const res = await worker.fetch(new Request(origin + path),{ASSETS:{fetch}},{});
    assert.equal(res.headers.get('Permissions-Policy').includes('microphone=(self)'),path.endsWith('osce-live/'));
  }
});

test('halaman dan rute terbangun dengan 36 skenario tanpa jalur API key klien', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const live = '/ruang-belajar/osce-live/';
  const routes = JSON.parse(read('dist/_routes.json')).include;
  assert.ok(routes.includes(live) && routes.includes('/api/gemini-live-token'));
  assert.ok(read('dist/ruang-belajar/index.html').includes('href="' + live + '"'));
  const page = read('dist' + live + 'index.html');
  const script = read('dist' + page.match(/src="(\/generated\/osce-live\.[a-f0-9]+\.js)"/)[1]);
  assert.doesNotMatch(page + script, /apiKeyInput|engineSelect|GEMINI_API_KEY|[?&]key=|AIza[\w-]{35}/);
  const cases = JSON.parse(read('osce-live.json'));
  assert.equal(new Set(cases.map(sc => sc.id)).size, 36);
  for (const block of ['KMS','KSI','KNP']) {
    assert.equal(cases.filter(sc => sc.block === block).length, 12);
  }
  for (const sc of cases) {
    assert.ok(script.includes(JSON.stringify(sc.id)));
    assert.ok(sc.defaultVoice && sc.systemPrompt && sc.evalKeywords.length && sc.exams.length);
  }
});

test('model tidak tersedia beralih ke alternatif tanpa mengubah batas sesi', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    calls.push(JSON.parse(options.body));
    return calls.length === 1 ? Response.json({error:{message:'model not found'}}, {status:404}) :
      Response.json({name:'auth_tokens/other'});
  });
  const result = await issue('192.0.2.5');
  assert.equal((await result.json()).model, 'gemini-4-live');
  calls[0].bidiGenerateContentSetup.model = 'models/gemini-4-live';
  assert.deepEqual(calls[1], calls[0]);
});
