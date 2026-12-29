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
    body: JSON.stringify({ scenarioId: 'ksi-05', voice: 'untrusted' }),
    ...overrides
  }), config, {});
}
const hits = new Map();
globalThis.caches = { default: {
  match: async req => hits.get(req.url)?.clone(),
  put: async (req, response) => hits.set(req.url, response)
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
  assert.equal(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Sulafat');
  assert.match(setup.systemInstruction.parts[0].text, /ucapkan hanya salam/);
  assert.match(setup.systemInstruction.parts[0].text, /Mata anak saya merah, Dok\./);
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
  assert.equal((await issue(ip, {body: JSON.stringify({scenarioId:'ksi-05',model:'unknown'})})).status,400);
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

test('mikrofon dibatasi ke origin sendiri di dashboard dan halaman latihan', async () => {
  const fetch = async () => new Response('asset',{headers:{'Permissions-Policy':'microphone=()'}});
  for (const path of ['/ruang-belajar/osce-live/', '/ruang-belajar/', '/about/']) {
    const res = await worker.fetch(new Request(origin + path),{ASSETS:{fetch}},{});
    assert.equal(res.headers.get('Permissions-Policy').includes('microphone=(self)'),path !== '/about/');
    if (path.endsWith('osce-live/')) assert.match(res.headers.get('Content-Security-Policy'), /frame-ancestors 'self'/);
  }
});

test('halaman dan rute terbangun dengan 53 skenario tanpa jalur API key klien', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const live = '/ruang-belajar/osce-live/';
  const routes = JSON.parse(read('dist/_routes.json')).include;
  assert.ok(routes.includes(live) && routes.includes('/api/gemini-live-token'));
  assert.ok(read('dist/ruang-belajar/index.html').includes('href="' + live + '"'));
  const page = read('dist' + live + 'index.html');
  const script = read('dist' + page.match(/src="(\/generated\/osce-live\.[a-f0-9]+\.js)"/)[1]);
  assert.doesNotMatch(page + script, /apiKeyInput|engineSelect|GEMINI_API_KEY|[?&]key=|AIza[\w-]{35}/);
  const cases = JSON.parse(read('osce-live.json'));
  assert.equal(new Set(cases.map(sc => sc.id)).size, 53);
  for (const block of ['KMS','KSI','KNP']) {
    assert.equal(cases.filter(sc => sc.block === block).length, {KMS:22, KSI:13, KNP:18}[block]);
  }
  for (const sc of cases) {
    assert.ok(script.includes(JSON.stringify(sc.id)));
    assert.match(sc.briefComplaint, /^[^.!?]+, Dok\.$/);
    if (sc.id === 'kms-07') {
      assert.ok(script.includes(sc.briefComplaint));
    } else {
      const detailMatch = script.match(new RegExp(`"id":\\s*${JSON.stringify(sc.id)}[^}]*"detailsUrl":\\s*"([^"]+)"`));
      assert.ok(detailMatch, sc.id);
      assert.ok(read('dist' + detailMatch[1]).includes(sc.briefComplaint), sc.id);
    }
    assert.doesNotMatch(sc.systemPrompt, /Kalimat yang harus dimunculkan|Saat momen yang relevan/);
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

test('53 skenario memakai suara sesuai narasumber dan token', async t => {
  const cases = JSON.parse(readFileSync('osce-live.json','utf8'));
  const groups = {
    female: 'Leda Zephyr Autonoe Laomedeia Sulafat Callirrhoe Aoede Despina Erinome Pulcherrima Achernar Vindemiatrix Gacrux Kore'.split(' '),
    male: 'Puck Zubenelgenubi Sadachbia Fenrir Achird Umbriel Iapetus Schedar Alnilam Rasalgethi Sadaltager Charon Orus Algieba Algenib Enceladus'.split(' ')
  };
  assert.equal(cases.length, 53);
  const young = ['Puck','Sadachbia','Zubenelgenubi','Achird','Iapetus'];
  for (const sc of cases.filter(s => s.gender === 'male')) {
    const age = Number(sc.demographics.match(/\d+/)[0]);
    if (sc.id === 'kms-01-ian') assert.equal(sc.defaultVoice, 'Enceladus');
    else if (sc.id === 'knp-07' || age <= 30) assert.ok(young.includes(sc.defaultVoice), sc.id);
  }
  assert.deepEqual(cases.filter(s => s.isAllo).map(s => [s.id,s.gender]), [
    ['kms-15','female'],['ksi-05','female'],['ksi-11','female'],['knp-06','female'],['knp-07','male'],['knp-12','female'],['knp-13','female'],['knp-14','female'],['knp-15','female']
  ]);
  let name;
  t.mock.method(globalThis,'fetch',async (_, options) => {
    name = JSON.parse(options.body).bidiGenerateContentSetup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName;
    return Response.json({name:'auth_tokens/test'});
  });
  for (const [i,sc] of cases.entries()) {
    assert.ok(groups[sc.gender].includes(sc.defaultVoice),sc.id);
    assert.ok(cases.filter(s=>s.defaultVoice===sc.defaultVoice).length <= 3);
    const res = await issue('192.0.2.'+(100+i),{body:JSON.stringify({scenarioId:sc.id})});
    assert.equal(res.status,200);
    assert.equal(name,sc.defaultVoice,sc.id);
  }
  const override = {body:JSON.stringify({scenarioId:'ksi-05',adminVoice:'Achird'})};
  assert.equal((await issue('192.0.2.144',override)).status,403);
});

test('hanya pemilik yang dapat melihat dan mengganti suara Gemini', async t => {
  const {createHash} = await import('node:crypto');
  const owner = 'dummyowner@gmail.com';
  let identity = 'dummy-member';
  const config = {...env, STUDY_GOOGLE_ORIGIN:origin, ADMIN_SITE_IMAGES:{}, ADMIN_SITE_OWNER:owner,
    STUDY_GOOGLE_CLIENT_ID:'dummy', STUDY_GOOGLE_CLIENT_SECRET:'dummy',
    ADMIN_SITE_DB:{prepare:()=>({bind:()=>({first:async()=>({admin_email_hash:identity})})})}};
  const headers = {Cookie:'__Host-admin-session=dummy', Origin:origin,'CF-Connecting-IP':'192.0.2.180','Content-Type':'application/json'};
  const access = () => worker.fetch(new Request(origin+'/api/study-account/admin-preview/voice-access',{headers}),config,{});
  const override = () => issue('',{headers,body:JSON.stringify({scenarioId:'kms-02',adminVoice:'Algenib'})},config);
  assert.equal((await access()).status,403);
  assert.equal((await override()).status,403);
  identity = createHash('sha256').update(owner).digest('hex');
  assert.deepEqual(await (await access()).json(),{owner:true});
  let voice;
  t.mock.method(globalThis,'fetch',async (_, options) => {
    voice = JSON.parse(options.body).bidiGenerateContentSetup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName;
    return Response.json({name:'auth_tokens/test'});
  });
  assert.equal((await (await override()).json()).voice,'Algenib');
  assert.equal(voice,'Algenib');
});

test('kuota dan kegagalan socket melanjutkan urutan satu kali tanpa mengganti suara', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const setup = JSON.parse(options.body).bidiGenerateContentSetup;
    calls.push(setup.model);
    assert.equal(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Achird');
    if (calls.length === 1) return new Response('', {status:429});
    if (calls.length === 2) return Response.json({error:{status:'RESOURCE_EXHAUSTED'}}, {status:400});
    return Response.json({name:'auth_tokens/test'});
  });
  const start = model => issue('192.0.2.201', {body:JSON.stringify({scenarioId:'knp-07', model})});
  assert.equal((await (await start()).json()).model,'gemini-3.8-live');
  assert.equal((await start('gemini-4-live')).status,429);
  assert.equal((await start('gemini-2.5-flash-native-audio-dialog')).status,400);
  assert.equal((await start()).status,429);
  assert.deepEqual(calls,['models/gemini-live-1','models/gemini-4-live','models/gemini-3.8-live']);
});

test('kuota habis pada model ketiga mengakhiri percobaan', async t => {
  const provider = t.mock.method(globalThis,'fetch',async () => new Response('',{status:429}));
  const res = await issue('192.0.2.202',{body:JSON.stringify({scenarioId:'kms-01',model:'gemini-3.8-live'})});
  assert.equal(provider.mock.callCount(),1);
  assert.deepEqual(await res.json(),{error:'provider_quota'});
});

test('penguji memakai suara pria dan data kasus yang dikunci terpisah dari pasien', async t => {
  const setups = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    setups.push(JSON.parse(options.body).bidiGenerateContentSetup);
    return Response.json({name:'auth_tokens/exam'});
  });
  const ip = '192.0.2.220';
  const ask = role => issue(ip, {body: JSON.stringify({scenarioId:'kms-01', role})});
  assert.equal((await ask('other')).status, 400);
  assert.equal((await ask('patient')).status, 200);
  const res = await ask('examiner');
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.voice, 'Charon');
  assert.equal(setups[1].generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, data.voice);
  assert.equal(setups[1].systemInstruction.parts[0].text, data.instruction);
  assert.match(data.instruction, /penguji OSCE/i);
  const sc = JSON.parse(readFileSync('osce-live.json','utf8'))[0];
  assert.ok(data.instruction.includes(sc.exams[0].items[0]));
  assert.ok(!data.instruction.includes(sc.systemPrompt));
  assert.equal((await ask('examiner')).status, 429);
});

test('penguji menunggu interpretasi foto kulit dan otoskopi sebelum membacakan temuan', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ name: 'auth_tokens/exam' }));
  const scenarios = JSON.parse(readFileSync('osce-live.json', 'utf8'));
  for (const [index, scenarioId] of ['ksi-01', 'ksi-09'].entries()) {
    const res = await issue('192.0.2.' + (225 + index), { body: JSON.stringify({ scenarioId, role: 'examiner' }) });
    assert.equal(res.status, 200);
    const { instruction } = await res.json();
    const scenario = scenarios.find(sc => sc.id === scenarioId);
    const hidden = scenario.exams.flatMap(group => /khusus kulit/i.test(group.title)
      ? group.items : group.items.filter(item => /^otoskopi/i.test(item)));
    assert.ok(hidden.length);
    for (const item of hidden) assert.ok(!instruction.includes(item.split(': ').at(-1)), scenarioId + ' ' + item.slice(0,60));
    assert.match(instruction, /menginterpretasikan foto/);
  }
});
