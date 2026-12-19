const studyAccessPath = '/api/study-account/access';
const studyAccessHome = '/ruang-belajar/';
const studyProtectedPrefixes = [
  '/ruang-belajar', '/modul', '/dokumen', '/quiz-images', '/study-schedule',
  '/api/study-cbt', '/api/study-comments', '/api/study-account/packages',
];

function studyProtectedPath(path) {
  // Pages can resolve encoded asset paths and pretty URLs.
  let decoded;
  try { decoded = decodeURIComponent(path); } catch { return true; }
  const normalized = new URL('https://study.invalid' + decoded.replace(/\\/g, '/')).pathname
    .replace(/\/{2,}/g, '/').toLowerCase();
  return studyProtectedPrefixes.some(prefix => normalized === prefix || normalized.startsWith(prefix + '/')) ||
    /^\/(?:generated\/study-agenda-|study-schedule[./]|skdi-|metpen-quiz[.]|[^/]+-questions[.])/.test(normalized);
}

function studyAccessReturn(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') ||
      value.includes('\\') || value.length > 1500) return studyAccessHome;
  const target = new URL(value, 'https://study.invalid');
  return target.origin === 'https://study.invalid' && studyProtectedPath(target.pathname) &&
      !target.pathname.startsWith('/api/') ? target.pathname + target.search + target.hash : studyAccessHome;
}

function studyNoStore(response) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.delete('Age');
  headers.delete('CDN-Cache-Control');
  headers.delete('Cloudflare-CDN-Cache-Control');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function studyAccessReady(env, url) {
  return env.STUDY_ACCOUNTS_ENABLED === '1' && env.STUDY_GOOGLE_ORIGIN === url.origin &&
    url.protocol === 'https:' && env.STUDY_ACCOUNTS_DB && env.STUDY_GOOGLE_CLIENT_ID && env.STUDY_GOOGLE_CLIENT_SECRET;
}

async function studyIdentity(request, db) {
  const token = quizCookie(request, quizSessionCookie);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return db.prepare(`SELECT m.user_id, m.status
    FROM quiz_login s JOIN study_membership m ON m.user_id = s.user_id
    WHERE s.token_hash = ? AND s.expires > ? AND s.study_access = 1`)
    .bind(await quizHash(token), Date.now()).first();
}

function studyAccessPage(status, returnTo, httpStatus = 403) {
  const e = value => String(value).replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const back = e(encodeURIComponent(returnTo));
  const login = quizAccountPath + '/login?return=' + back;
  const content = {
    guest: `<p>Masuk dengan akun Google untuk meminta akses.</p><p><a href="${login}">Masuk dengan Google</a></p>`,
    eligible: `<p>Kirim permintaan akses untuk ditinjau pemilik.</p><form method="post" action="${studyAccessPath}?return=${back}"><button>Minta akses</button></form>`,
    pending: '<p>Menunggu persetujuan. Buka kembali halaman ini untuk memeriksa status.</p>',
    rejected: '<p>Permintaan akses ditolak.</p>',
    blocked: '<p>Akses akun diblokir.</p>',
    failed: `<p>Login Google gagal. Silakan coba lagi.</p><p><a href="${login}">Masuk dengan Google</a></p>`,
    unavailable: '<p>Akses Ruang Belajar belum tersedia di alamat ini.</p>',
  };
  return new Response(`<!doctype html><html lang="id"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Akses Ruang Belajar</title>
    <link rel="stylesheet" href="/design-tokens.css"><link rel="stylesheet" href="/admin/access/access.css">
    <script src="/study-access-return.js" defer></script></head>
    <body class="admin-login"><main><h1>Akses Ruang Belajar</h1>${content[status] ?? content.guest}
    <p><a href="/">Kembali ke beranda</a></p></main></body></html>`, {
    status: httpStatus, headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}

async function serveStudyAccess(request, env, url, next) {
  const active = env.STUDY_PRIVATE_ENABLED === '1';
  const alternate = url.hostname === 'pages.dev' || url.hostname.endsWith('.pages.dev');
  if (url.pathname === studyAccessPath) {
    if (!active || !studyAccessReady(env, url)) return quizResponse({ error: 'unavailable' }, 503);
    const account = await studyIdentity(request, env.STUDY_ACCOUNTS_DB);
    const returnTo = studyAccessReturn(url.searchParams.get('return'));
    if (request.method === 'GET' && url.searchParams.has('login')) {
      return studyAccessPage(url.searchParams.get('login') === 'blocked' ? 'blocked' : 'failed', returnTo, 401);
    }
    if (request.method !== 'POST') return quizResponse({ error: 'method' }, 405);
    if (request.headers.get('Origin') !== url.origin) return quizResponse({ error: 'origin' }, 403);
    if (!account) return quizResponse({ error: 'sign_in_required' }, 401);
    await env.STUDY_ACCOUNTS_DB.prepare(`UPDATE study_membership SET status = 'pending', requested_at = ?
      WHERE user_id = ? AND status = 'eligible'`).bind(new Date().toISOString(), account.user_id).run();
    return quizRedirect(returnTo);
  }
  if ((!active && !alternate) || !studyProtectedPath(url.pathname)) return next();
  if (!active || !studyAccessReady(env, url)) return studyAccessPage('unavailable', studyAccessHome, 503);
  const account = await studyIdentity(request, env.STUDY_ACCOUNTS_DB);
  if (account?.status === 'approved') return studyNoStore(await next());
  if ((request.method === 'GET' || request.method === 'HEAD') &&
      request.headers.get('Accept')?.includes('text/html') && !url.pathname.startsWith('/api/')) {
    return studyAccessPage(account?.status ?? 'guest', studyAccessReturn(url.pathname + url.search));
  }
  return quizResponse({ error: 'study_access_required' }, 403);
}

async function studyMemberAdmin(request, env, url, settings, path) {
  const user = await collectionUser(request, settings, url, path);
  if (user instanceof Response) return user;
  if (!user.owner) return quizResponse({ error: 'forbidden' }, 403);
  if (env.STUDY_PRIVATE_ENABLED !== '1' || !studyAccessReady(env, url)) {
    return quizResponse({ error: 'unavailable' }, 503);
  }
  const db = env.STUDY_ACCOUNTS_DB;
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({ error: 'origin' }, 403);
    const data = await request.json().catch(() => null);
    if (!data || !/^[a-f0-9]{64}$/.test(data.userId ?? '')) return quizResponse({ error: 'input' }, 400);
    const transitions = {
      approve: ['approved', 'pending'], reject: ['rejected', 'pending'],
      block: ['blocked', 'eligible', 'pending', 'approved', 'rejected'], unblock: ['eligible', 'blocked'],
    };
    const change = Object.hasOwn(transitions, data.action) && transitions[data.action];
    if (!change) return quizResponse({ error: 'input' }, 400);
    const [status, ...previous] = change;
    const result = await db.prepare(`UPDATE study_membership SET status = ?, decided_by = ?, decided_at = ?
      WHERE user_id = ? AND status IN (${previous.map(() => '?').join(',')}) RETURNING user_id`)
      .bind(status, user.identity, new Date().toISOString(), data.userId, ...previous).first();
    if (!result) return quizResponse({ error: 'state_changed' }, 409);
  } else if (request.method !== 'GET') return quizResponse({ error: 'method' }, 405);
  const [members, decisions] = await db.batch([
    db.prepare(`SELECT user_id, email, status, requested_at, last_login_at, last_login_result, decided_at
      FROM study_membership ORDER BY status != 'pending', requested_at DESC, last_login_at DESC`),
    db.prepare(`SELECT user_id, previous_status, status, actor, decided_at
      FROM study_membership_decision ORDER BY id DESC LIMIT 100`),
  ]);
  return quizResponse({ members: members.results, decisions: decisions.results });
}
