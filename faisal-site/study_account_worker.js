const quizAccountPath = '/api/study-account';
const quizPagePath = '/ruang-belajar/latihan-soal/';
const quizBankPaths = new Set(/* BUILD_QUIZ_BANK_PATHS */ []);
const quizPackageKeys = new Set(/* BUILD_QUIZ_PACKAGE_KEYS */ []);
const quizSessionCookie = '__Host-study-session';
const quizFlowCookie = '__Host-study-login';
const quizTTL = 30 * 86400;

function quizResponse(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function quizCookie(request, name) {
  return request.headers.get('Cookie')?.split(';').map(c => c.trim())
    .find(c => c.startsWith(name + '='))?.slice(name.length + 1) ?? '';
}

function quizCookieHeader(name, value, ttl) {
  return name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + ttl;
}

function quizRedirect(target, cookies = []) {
  const headers = new Headers({ Location: target, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

function quizReturn(value) {
  if (!value || value.length > 1024 || !value.startsWith(quizPagePath + '?')) return quizPagePath;
  const input = new URL(value, 'https://return.invalid');
  const query = new URLSearchParams();
  for (const name of ['blok', 'paket', 'mode']) {
    const field = input.searchParams.get(name);
    if (field && /^[a-z0-9-]{1,64}$/.test(field)) query.set(name, field);
  }
  return quizPagePath + (query.size ? '?' + query : '');
}

function quizRandom() {
  return [...crypto.getRandomValues(new Uint8Array(32))].map(n => n.toString(16).padStart(2, '0')).join('');
}

async function quizDigest(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

async function quizHash(value) {
  return [...await quizDigest(value)].map(n => n.toString(16).padStart(2, '0')).join('');
}

async function quizUser(request, db) {
  const cookie = quizCookie(request, quizSessionCookie);
  if (!/^[a-f0-9]{64}$/.test(cookie)) return null;
  return db.prepare('SELECT user_id, account_hint FROM quiz_login WHERE token_hash = ? AND expires > ?')
    .bind(await quizHash(cookie), Date.now()).first();
}

async function quizSignIn(request, env, url) {
  const redirectUri = env.STUDY_GOOGLE_ORIGIN + quizAccountPath + '/callback';
  if (url.pathname.endsWith('/login')) {
    const state = quizRandom();
    const verifier = quizRandom();
    const challenge = btoa(String.fromCharCode(...await quizDigest(verifier)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const target = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    target.search = new URLSearchParams({
      client_id: env.STUDY_GOOGLE_CLIENT_ID, redirect_uri: redirectUri,
      response_type: 'code', scope: 'openid email', prompt: 'select_account',
      state, code_challenge: challenge, code_challenge_method: 'S256',
    });
    const back = quizReturn(url.searchParams.get('return'));
    return quizRedirect(target.href, [quizCookieHeader(quizFlowCookie, state + '.' + verifier + '.' + encodeURIComponent(back), 600)]);
  }
  const clear = quizCookieHeader(quizFlowCookie, '', 0);
  const fail = () => quizRedirect(quizPagePath + '?login=failed', [clear]);
  const [state, verifier, returnTo] = quizCookie(request, quizFlowCookie).split('.');
  const code = url.searchParams.get('code');
  if (!state || state !== url.searchParams.get('state') || !/^[a-f0-9]{64}$/.test(verifier ?? '') || !code) return fail();
  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code, redirect_uri: redirectUri, grant_type: 'authorization_code', code_verifier: verifier,
        client_id: env.STUDY_GOOGLE_CLIENT_ID, client_secret: env.STUDY_GOOGLE_CLIENT_SECRET,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenResponse.ok) return fail();
    const token = await tokenResponse.json();
    if (typeof token.access_token !== 'string') return fail();
    const account = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + token.access_token }, signal: AbortSignal.timeout(8000),
    });
    if (!account.ok) return fail();
    const { sub, email, email_verified } = await account.json();
    if (typeof sub !== 'string' || !/^[A-Za-z0-9_-]{1,255}$/.test(sub)) return fail();
    const user = await quizHash('google:' + sub);
    const verifiedEmail = email_verified === true && typeof email === 'string' && email.length <= 254
      ? /^([^@\s]+)@([^@\s]+)$/.exec(email) : null;
    const hint = verifiedEmail
      ? verifiedEmail[1].slice(0, 2) + '…@' + verifiedEmail[2] + ' · ' + user.slice(0, 8)
      : user.slice(0, 8);
    const session = quizRandom();
    const db = env.STUDY_ACCOUNTS_DB;
    const previous = quizCookie(request, quizSessionCookie);
    await db.batch([
      db.prepare('DELETE FROM quiz_login WHERE expires <= ? OR token_hash = ?').bind(Date.now(), await quizHash(previous)),
      db.prepare('INSERT INTO quiz_login (token_hash, user_id, expires, account_hint) VALUES (?, ?, ?, ?)')
        .bind(await quizHash(session), user, Date.now() + quizTTL * 1000, hint),
    ]);
    return quizRedirect(quizReturn(decodeURIComponent(returnTo ?? '')), [clear, quizCookieHeader(quizSessionCookie, session, quizTTL)]);
  } catch {
    return fail();
  }
}

function quizValidPackageVersion(key, version) {
  if (typeof version !== 'string') return false;
  if (quizPackageKeys.has(key)) return /^\/[a-z0-9-]+\.[a-f0-9]{12}\.json$/.test(version);
  const id = /^impor-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(key)?.[1];
  if (!id || !version.startsWith('/api/study-cbt/' + id + ':')) return false;
  return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(version.split(':')[1]) &&
    version.split(':').length === 2;
}

function quizValidProgress(data) {
  if (!data || typeof data !== 'object' || !Number.isSafeInteger(data.revision) || data.revision < 0 ||
      !data.sessions || typeof data.sessions !== 'object' || Array.isArray(data.sessions) ||
      !Array.isArray(data.history) || data.history.length > 10) return false;
  return Object.entries(data.sessions).every(([key, entry]) =>
    entry && quizValidPackageVersion(key, entry.version) &&
    (entry.state === null || (typeof entry.state === 'object' && !Array.isArray(entry.state))) &&
    (entry.totalXP === undefined || (Number.isSafeInteger(entry.totalXP) && entry.totalXP >= 0)) &&
    Number.isSafeInteger(entry.updated)) &&
    data.history.every(entry => entry && Number.isSafeInteger(entry.date) && entry.date >= 0 && entry.date < 8.64e15 &&
      typeof entry.packageLabel === 'string' && entry.packageLabel.length <= 150 &&
      ['Latihan', 'Simulasi CBT'].includes(entry.mode) && Number.isInteger(entry.score) && entry.score >= 0 && entry.score <= 100 &&
      typeof entry.weakest === 'string' && entry.weakest.length <= 240);
}

async function handleQuizAccount(request, env, url) {
  const bank = quizBankPaths.has(url.pathname);
  // Account authentication protects saved progress. Guests can use the public quiz banks.
  if (bank) return env.ASSETS.fetch(request);
  if (env.STUDY_ACCOUNTS_ENABLED !== '1') {
    return url.pathname === quizAccountPath && request.method === 'GET'
      ? quizResponse({ mode: 'local' }) : quizResponse({ error: 'unavailable' }, 404);
  }
  if (!env.STUDY_ACCOUNTS_DB || !env.STUDY_GOOGLE_CLIENT_ID || !env.STUDY_GOOGLE_CLIENT_SECRET ||
      env.STUDY_GOOGLE_ORIGIN !== url.origin || url.protocol !== 'https:') {
    return quizResponse({ error: 'unavailable' }, 503);
  }
  if (request.method === 'GET' && [quizAccountPath + '/login', quizAccountPath + '/callback'].includes(url.pathname)) {
    return quizSignIn(request, env, url);
  }
  const db = env.STUDY_ACCOUNTS_DB;
  const account = await quizUser(request, db);
  if (url.pathname === quizAccountPath && request.method === 'GET') {
    if (!account) return quizResponse({ mode: 'guest' });
    const row = await db.prepare('SELECT revision, payload FROM quiz_progress WHERE user_id = ?').bind(account.user_id).first();
    return quizResponse({ mode: 'account', accountRef: account.user_id, accountHint: account.account_hint ?? account.user_id.slice(0, 8),
      revision: row?.revision ?? 0, ...(row ? JSON.parse(row.payload) : { sessions: {}, history: [] }) });
  }
  if (!account) return quizResponse({ error: 'sign_in_required' }, 401);
  if (request.headers.get('Origin') !== url.origin) return quizResponse({ error: 'origin' }, 403);
  if (url.pathname === quizAccountPath + '/logout' && request.method === 'POST') {
    await db.prepare('DELETE FROM quiz_login WHERE token_hash = ?')
      .bind(await quizHash(quizCookie(request, quizSessionCookie))).run();
    return quizRedirect(quizReturn(url.searchParams.get('return')), [quizCookieHeader(quizSessionCookie, '', 0)]);
  }
  if (url.pathname !== quizAccountPath || request.method !== 'PUT') return quizResponse({ error: 'not_found' }, 404);
  if (request.headers.get('Content-Type') !== 'application/json') return quizResponse({ error: 'media_type' }, 415);
  const maximum = 512 * 1024;
  const reader = request.body?.getReader();
  if (!reader) return quizResponse({ error: 'invalid_progress' }, 400);
  const decoder = new TextDecoder();
  let input = '', length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maximum) {
      await reader.cancel();
      return quizResponse({ error: 'too_large' }, 413);
    }
    input += decoder.decode(value, { stream: true });
  }
  let data;
  try { data = JSON.parse(input + decoder.decode()); } catch { return quizResponse({ error: 'bad_json' }, 400); }
  if (data?.accountRef !== account.user_id) return quizResponse({ error: 'account_changed' }, 409);
  if (!quizValidProgress(data)) return quizResponse({ error: 'invalid_progress' }, 400);
  const payload = JSON.stringify({ sessions: data.sessions, history: data.history });
  // Do not overwrite a newer snapshot that was written by another device.
  const change = data.revision === 0
    ? await db.prepare('INSERT INTO quiz_progress (user_id, revision, payload) VALUES (?, 1, ?) ON CONFLICT(user_id) DO NOTHING')
      .bind(account.user_id, payload).run()
    : await db.prepare('UPDATE quiz_progress SET revision = revision + 1, payload = ? WHERE user_id = ? AND revision = ?')
      .bind(payload, account.user_id, data.revision).run();
  if (!change.meta.changes) return quizResponse({ error: 'conflict' }, 409);
  return quizResponse({ revision: data.revision + 1 });
}
