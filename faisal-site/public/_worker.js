import { notePreview, readBlockNote, noteBodyText } from './workroom-note-format.js';

import { elevenSession, elevenPreview } from '../eleven-live.mjs';
import { geminiLiveToken } from '../gemini-live.mjs';
import { cbtAdmin, cbtPublic, serveCbt } from '../cbt-store.mjs';

const WORKROOM = '/workroom/';
const workroomOverviewUrl = WORKROOM + '?view=overview';
const workroomKinds = {
  task: { title: 'Tugas', statuses: { active: 'Belum mulai', doing: 'Dikerjakan', done: 'Selesai' } },
  project: { title: 'Proyek', statuses: { active: 'Aktif', done: 'Selesai' } },
  note: { title: 'Catatan', statuses: { active: 'Tersimpan' } },
  goal: { title: 'Goals', statuses: { active: 'Sedang berjalan', done: 'Tercapai' } },
};
const workroomPages = {
  home: { path: WORKROOM, title: 'Ringkasan', icon: 'home' },
  today: { path: WORKROOM + 'today/', title: 'Hari Ini', icon: 'calendar-day' },
  task: { path: WORKROOM + 'tasks/', title: 'Tugas', icon: 'checklist' },
  privateNotes: { path: WORKROOM + 'private-notes/', title: 'Catatan Rahasia', icon: 'lock' },
  note: { path: WORKROOM + 'notes/', title: 'Catatan', icon: 'file-text' },
  project: { path: WORKROOM + 'projects/', title: 'Proyek', icon: 'folder' },
  goal: { path: WORKROOM + 'goals/', title: 'Goals', icon: 'target' },
  review: { path: WORKROOM + 'review/', title: 'Review', icon: 'book-open' },
  drive: { path: WORKROOM + 'drive/', title: 'Pintasan Link', icon: 'link' },
  settings: { path: WORKROOM + 'settings/', title: 'Pengaturan', icon: 'settings' },
};
const privateHeaders = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; font-src 'self'; img-src 'self' https:; frame-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function escapeWorkroom(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

const tablerIcons = new Set([
  'home', 'checklist', 'lock', 'file-text', 'folder', 'target', 'book-open', 'link', 'settings',
  'plus', 'more-horizontal', 'external-link', 'pencil', 'trash', 'check', 'chevron-right',
  'calendar-day', 'sidebar-toggle', 'x',
]);

function workroomIcon(name, classes = 'ui-icon') {
  const sprite = tablerIcons.has(name) ? '/workroom-tabler.svg' : '/gentleface-icons.svg';
  return `<svg class="${classes}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="${sprite}#${name}"/></svg>`;
}

function workroomDriveLink(item, content) {
  const title = escapeWorkroom(item.title);
  return `<a href="${escapeWorkroom(item.href)}" target="_blank" rel="noopener noreferrer" aria-label="${title} (dibuka di tab baru)">${content}</a>`;
}

function workroomPulse() {
  const shape = 'M1 13h13l4-4 4 4h5l5-11 6 20 5-9h20';
  return `<svg class="workroom-ekg" viewBox="0 0 64 24" aria-hidden="true" focusable="false">
    <path d="${shape}"/><path class="workroom-ekg-trace" pathLength="100" d="${shape}"/>
  </svg>`;
}

function workroomDocument(content, page) {
  const brandIcon = '<img src="/workroom-favicon.svg" alt="" width="32" height="32">';
  const wordmark = `<a class="workroom-wordmark" href="/" aria-label="AbanggFaisal · Website utama">${brandIcon}</a>`;
  const currentPage = page;
  const secondaryPages = ['goal', 'review', 'drive', 'settings'];
  const morePages = [...secondaryPages, 'project', 'privateNotes'];
  const sidebarLink = ([key, { path, title, icon }], extra = false) => {
    const secondary = secondaryPages.includes(key);
    return `<a href="${key === 'home' ? workroomOverviewUrl : path}" aria-label="${title}"${currentPage === key ? ' aria-current="page"' : ''}${!extra && secondary ? ' class="workroom-nav-secondary"' : ''}>
      ${workroomIcon(icon)}
      <span aria-hidden="true">${!extra && key === 'home' ? '<span class="workroom-nav-full">Ringkasan</span><span class="workroom-nav-short">Ringkas</span>' : title}</span>
    </a>`;
  };
  const sidebar = page ? `<nav id="workroom-sidebar" class="workroom-nav" aria-label="Navigasi Workroom">
    <div class="workroom-nav-brand">
    <a class="workroom-wordmark" href="/" aria-label="AbanggFaisal · Website utama">${brandIcon}<strong>AbanggFaisal</strong></a>
    <button class="workroom-nav-collapse" type="button" aria-label="Tutup sidebar" aria-expanded="true" aria-controls="workroom-sidebar" hidden>
      ${brandIcon}
      ${workroomIcon('sidebar-toggle')}
    </button>
    </div>
    ${Object.entries(workroomPages).filter(([key]) => !['today', 'privateNotes', 'project'].includes(key)).map(entry =>
      (entry[0] === 'note' ? `<a class="workroom-nav-create" href="${workroomPages.note.path}?new=1" aria-label="Catatan baru" title="Catatan baru" data-nav-action>${workroomIcon('plus')}</a>` : '') + sidebarLink(entry)).join('')}
    <details class="workroom-nav-more"${morePages.includes(currentPage) ? ' data-active' : ''}>
      <summary aria-label="Lainnya">
        ${workroomIcon('more-horizontal')}
        <span>Lainnya</span>
      </summary>
      <dialog class="workroom-nav-menu" aria-label="Navigasi lainnya">
        <div class="workroom-nav-menu-heading">
          <h2>Lainnya</h2>
          <form method="dialog"><button aria-label="Tutup menu"><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></form>
        </div>
        ${morePages.map(key => sidebarLink([key, workroomPages[key]], true)).join('')}
      </dialog>
      <noscript><div class="workroom-nav-menu-fallback">
        ${morePages.map(key => sidebarLink([key, workroomPages[key]], true)).join('')}
      </div></noscript>
    </details>
  </nav><script src="/workroom-nav.js" defer></script>` : '';
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <script src="/workroom-theme.js"></script><title>${page && page !== 'home' ? workroomPages[page].title + ' · ' : ''}Workroom · Faysaruworks.</title><link rel="icon" type="image/svg+xml" href="/workroom-favicon.svg"><link rel="stylesheet" href="/workroom.css"></head>
    <body${page ? ' class="workroom-layout"' : ''}><a class="workroom-skip" href="#workroom-main">Lewati ke konten</a>${sidebar}
    ${page ? `<div class="workroom-route-status workroom-status-signal" hidden>
      ${workroomPulse()}<span role="status"></span><button type="button" hidden>Coba lagi</button>
    </div>` : ''}
    ${['home', 'today', 'task'].includes(page) ? '<script type="application/workroom-module" data-src="/workroom-agenda-check.js"></script>' : ''}
    <header class="workroom-header">
      ${wordmark}
      <nav aria-label="Navigasi situs"><a href="/">Menu Utama</a><a href="/ruang-belajar/">Ruang Belajar</a></nav>
    </header>
    <main id="workroom-main" tabindex="-1"${page ? ` data-workroom-panel="${page}"` : ''}>${content}</main>
    ${page === 'task' || page === 'note' ? '<script type="application/workroom-module" data-src="/workroom-link-options.js"></script>' : ''}
    ${page === 'task' || page === 'note' ? '<script type="application/workroom-module" data-src="/workroom-image-upload.js"></script>' : ''}
    ${page ? `<footer class="workroom-footer" aria-label="Footer Workroom">
      <a class="workroom-footer-support" href="/ruang-belajar/#dukungan">terbantu? traktir kopi :D</a>
      <span role="img" class="workroom-logo googlecalendar" aria-label="Terintegrasi dengan Google Calendar" title="Terintegrasi dengan Google Calendar"><svg aria-hidden="true" fill="currentColor" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>Google Calendar</title><path d="M18.316 5.684H24v12.632h-5.684V5.684zM5.684 24h12.632v-5.684H5.684V24zM18.316 5.684V0H1.895A1.894 1.894 0 0 0 0 1.895v16.421h5.684V5.684h12.632zm-7.207 6.25v-.065c.272-.144.5-.349.687-.617s.279-.595.279-.982c0-.379-.099-.72-.3-1.025a2.05 2.05 0 0 0-.832-.714 2.703 2.703 0 0 0-1.197-.257c-.6 0-1.094.156-1.481.467-.386.311-.65.671-.793 1.078l1.085.452c.086-.249.224-.461.413-.633.189-.172.445-.257.767-.257.33 0 .602.088.816.264a.86.86 0 0 1 .322.703c0 .33-.12.589-.36.778-.24.19-.535.284-.886.284h-.567v1.085h.633c.407 0 .748.109 1.02.327.272.218.407.499.407.843 0 .336-.129.614-.387.832s-.565.327-.924.327c-.351 0-.651-.103-.897-.311-.248-.208-.422-.502-.521-.881l-1.096.452c.178.616.505 1.082.977 1.401.472.319.984.478 1.538.477a2.84 2.84 0 0 0 1.293-.291c.382-.193.684-.458.902-.794.218-.336.327-.72.327-1.149 0-.429-.115-.797-.344-1.105a2.067 2.067 0 0 0-.881-.689zm2.093-1.931l.602.913L15 10.045v5.744h1.187V8.446h-.827l-2.158 1.557zM22.105 0h-3.289v5.184H24V1.895A1.894 1.894 0 0 0 22.105 0zm-3.289 23.5l4.684-4.684h-4.684V23.5zM0 22.105C0 23.152.848 24 1.895 24h3.289v-5.184H0v3.289z"/></svg></span>
      <span role="img" class="workroom-logo github" aria-label="Kode dikelola di GitHub" title="Kode dikelola di GitHub"><svg aria-hidden="true" fill="currentColor" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>GitHub</title><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg></span>
      <span role="img" class="workroom-logo cloudflare" aria-label="Dihosting di Cloudflare" title="Dihosting di Cloudflare"><svg aria-hidden="true" fill="currentColor" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>Cloudflare</title><path d="M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727"/></svg></span>
    </footer>` : ''}</body></html>`;
}

function workroomPage(content, status = 200, page = null) {
  return new Response(workroomDocument(content, page), { status, headers: privateHeaders });
}

function streamWorkroomPage(page, render) {
  const marker = '<!--workroom-content-->';
  const [before, after] = workroomDocument(marker, page).split(marker);
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode(before + `<div class="dashboard-content workroom-loading" role="status">
        <p class="workroom-status-signal" data-state="loading">${workroomPulse()} Memuat ${workroomPages[page].title}…</p>
      </div>`));
      let content;
      try {
        content = await render();
      } catch {
        content = `<div class="dashboard-content"><p class="workroom-status-signal" data-state="error" role="alert">
          ${workroomPulse()} <span>Halaman sedang tidak tersedia. <a href="">Muat ulang</a></span>
        </p></div>`;
      }
      controller.enqueue(encoder.encode(`<div class="workroom-loaded">${content}</div>` + after));
      controller.close();
    },
  });
  return new Response(body, { headers: privateHeaders });
}

function decodeAccessPart(part) {
  return Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), letter => letter.charCodeAt(0));
}

async function isWorkroomOwner(request, env) {
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!assertion || assertion.length > 8192) return false;
  try {
    const [header, payload, signature, extra] = assertion.split('.');
    if (!signature || extra !== undefined) return false;
    const decode = part => JSON.parse(new TextDecoder().decode(decodeAccessPart(part)));
    const { alg, kid } = decode(header);
    const claims = decode(payload);
    const now = Date.now() / 1000;
    if (alg !== 'RS256' || !kid || claims.iss !== env.WORKROOM_ACCESS_ISSUER ||
        !Array.isArray(claims.aud) || !claims.aud.includes(env.WORKROOM_ACCESS_AUD) ||
        !Number.isFinite(claims.exp) || claims.exp <= now ||
        (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now)) ||
        typeof claims.email !== 'string' || claims.email.toLowerCase() !== env.WORKROOM_OWNER_EMAIL.trim().toLowerCase()) return false;

    const response = await fetch(env.WORKROOM_ACCESS_ISSUER + '/cdn-cgi/access/certs');
    if (!response.ok) return false;
    const { keys } = await response.json();
    const jwk = keys.find(key => key.kid === kid && key.kty === 'RSA');
    if (!jwk) return false;
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
    return await crypto.subtle.verify(algorithm, key, decodeAccessPart(signature),
      new TextEncoder().encode(header + '.' + payload));
  } catch {
    return false;
  }
}

function workroomForm(kind, entry, projects, standalone = false, defaultDue = '', defaultArea = '') {
  const e = escapeWorkroom;
  const fields = workroomKinds[kind];
  const statuses = Object.entries(fields.statuses).map(([key, label]) =>
    `<option value="${key}"${entry?.status === key ? ' selected' : ''}>${label}</option>`).join('');
  const projectOptions = projects.map(project =>
    `<option value="${project.id}"${entry?.project_id === project.id ? ' selected' : ''}>${e(project.title)}</option>`).join('');
  const blockBody = kind === 'note' && readBlockNote(entry?.body);
  const taskEditor = kind === 'task' && standalone && entry;
  const richTask = kind === 'task' && readBlockNote(entry?.body);
  return `<form method="post" action="${workroomPages[kind].path}"${taskEditor ? ' id="task-editor-form"' : ''}>
    <input type="hidden" name="kind" value="${kind}">
    <input type="hidden" name="id" value="${entry?.id ?? ''}">
    <label>Judul<input name="title" required maxlength="160" value="${e(entry?.title)}"></label>
    ${taskEditor ? '<div class="task-editor-actions"><a href="#task-proof" data-task-proof-link hidden>Bukti tugas <small data-task-proof-count hidden></small></a><p data-task-save-status role="status"></p></div>' : ''}
    ${taskEditor ? '<details class="task-detail-disclosure" open><summary>Detail</summary>' : ''}
    <label${kind === 'task' ? ' data-task-detail-source' : ''}${richTask ? ' hidden' : ''}>${kind === 'note' ? 'Isi catatan (Markdown)' : 'Detail'}<textarea name="body" rows="${standalone && !taskEditor ? 12 : 3}" maxlength="${richTask ? 100000 : 10000}"${blockBody ? ' disabled' : ''}>${e(blockBody ? noteBodyText(entry.body) : entry?.body)}</textarea></label>
    ${blockBody ? `<p><a href="${workroomPages.note.path}?edit=${entry.id}">Edit isi di editor blok</a></p>` : ''}
    ${richTask ? `<noscript><p>Detail</p><p>${e(noteBodyText(entry.body))}</p></noscript>` : ''}
    ${kind === 'task' ? `<div class="task-detail-tools" hidden>
      ${taskEditor ? '' : '<span>Detail</span>'}
      <div class="note-sheet task-block-editor">
        <div class="note-toolbar" role="group" aria-label="Format detail tugas"></div>
        <div class="note-rendered" data-task-detail-input></div>
      </div>
      <p class="task-detail-status" role="status"></p>
    </div>` : ''}
    ${taskEditor ? '</details>' : ''}
    <div class="fields">
    ${kind !== 'note' ? `<label>Status<select name="status">${statuses}</select></label>
      <label>Tenggat<input type="date" name="due" value="${e(entry?.due ?? defaultDue)}"></label>` : ''}
    ${kind === 'task' ? `<label>Prioritas<select name="priority">${[['normal', 'Normal'], ['high', 'Tinggi']].map(([value, label]) =>
      `<option value="${value}"${entry?.priority === value ? ' selected' : ''}>${label}</option>`).join('')}</select></label>` : ''}
    ${kind === 'task' ? `<label>Area<input name="task_area" list="task-areas" maxlength="60" value="${e(entry?.task_area ?? defaultArea)}" placeholder="Contoh: Akademik"></label>` : ''}
    ${kind !== 'project' ? `<label>Proyek<select name="project_id"><option value="">Tanpa proyek</option>${projectOptions}</select></label>` : ''}
    </div>
    <button name="action" value="save">${entry ? 'Simpan perubahan' : 'Tambah'}</button>
    ${entry && !taskEditor ? '<details><summary>Hapus entri</summary><button name="action" value="delete" formnovalidate>Konfirmasi hapus</button></details>' : ''}
  </form>`;
}

const googleScope = 'https://www.googleapis.com/auth/calendar.events.readonly';
const googleStateCookie = '__Host-workroom-google-state';
const workroomTimeZone = 'Asia/Makassar';
const workroomDay = new Intl.DateTimeFormat('en-CA', { timeZone: workroomTimeZone });
const workroomTime = new Intl.DateTimeFormat('id-ID', { timeZone: workroomTimeZone, hour: '2-digit', minute: '2-digit' });
const googleConfigured = env => Boolean(env.WORKROOM_GOOGLE_CLIENT_ID && env.WORKROOM_GOOGLE_CLIENT_SECRET);

function googleRedirect(url, target, cookie, cookieName = googleStateCookie) {
  const headers = new Headers(privateHeaders);
  headers.set('Location', new URL(target, url).href);
  if (cookie) headers.set('Set-Cookie', cookieName + '=' + cookie + '; Path=/; Secure; HttpOnly; SameSite=Lax');
  return new Response(null, { status: 303, headers });
}

async function googleToken(env, fields) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.WORKROOM_GOOGLE_CLIENT_ID,
      client_secret: env.WORKROOM_GOOGLE_CLIENT_SECRET,
      ...fields,
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Google authentication failed');
  return response.json();
}

async function googleCalendarConnection(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS workroom_google_calendar (id INTEGER PRIMARY KEY CHECK (id = 1), refresh_token TEXT NOT NULL)').run();
  return db.prepare('SELECT refresh_token FROM workroom_google_calendar WHERE id = 1').first();
}

async function connectWorkroomGoogle(request, env, url, drive = false) {
  if (!googleConfigured(env)) return googleRedirect(url, WORKROOM);
  const redirectUri = url.origin + WORKROOM + (drive ? 'google-drive/' : 'google-calendar/');
  const scope = drive ? googleDriveScope : googleScope;
  const stateCookie = drive ? '__Host-workroom-drive-state' : googleStateCookie;
  if (url.searchParams.get(drive ? 'drive-auth' : 'google') === 'connect') {
    const state = crypto.randomUUID();
    const authorize = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authorize.search = new URLSearchParams({
      client_id: env.WORKROOM_GOOGLE_CLIENT_ID, redirect_uri: redirectUri,
      response_type: 'code', scope, access_type: 'offline',
      prompt: 'consent select_account', state,
    });
    return googleRedirect(url, authorize.href, state + '; Max-Age=600', stateCookie);
  }

  const state = request.headers.get('Cookie')?.split(';').map(value => value.trim())
    .find(value => value.startsWith(stateCookie + '='))?.slice(stateCookie.length + 1);
  const code = url.searchParams.get('code');
  const result = status => googleRedirect(url, drive ? driveBrowserLink({ 'drive-auth': status }) : WORKROOM + '?google=' + status + '#agenda', '; Max-Age=0', stateCookie);
  if (!state || state !== url.searchParams.get('state')) return result('error');
  if (!code) return result('error');

  try {
    const token = await googleToken(env, { grant_type: 'authorization_code', code, redirect_uri: redirectUri });
    if (!token.refresh_token || !token.scope?.split(' ').includes(scope)) return result('error');
    await (drive ? googleDriveConnection : googleCalendarConnection)(env.WORKROOM_DB);
    const table = drive ? 'workroom_google_drive' : 'workroom_google_calendar';
    await env.WORKROOM_DB.prepare(`INSERT INTO ${table} (id, refresh_token) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET refresh_token = excluded.refresh_token`).bind(token.refresh_token).run();
    return result('connected');
  } catch {
    return result('error');
  }
}

const googleDriveScope = 'https://www.googleapis.com/auth/drive.readonly';
const drivePath = WORKROOM + 'drive/';
const driveFolderType = 'application/vnd.google-apps.folder';

async function googleDriveConnection(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS workroom_google_drive (id INTEGER PRIMARY KEY CHECK (id = 1), refresh_token TEXT NOT NULL)').run();
  return db.prepare('SELECT refresh_token FROM workroom_google_drive WHERE id = 1').first();
}

async function callGoogleDrive(token, path, params) {
  const url = new URL('https://www.googleapis.com/drive/v3/' + path);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Drive request failed');
  return response;
}

function driveBrowserLink(params = {}) {
  return drivePath + '?' + new URLSearchParams({ browser: '1', ...params });
}

async function workroomGoogleDrive(request, url, env) {
  const e = escapeWorkroom;
  const db = env.WORKROOM_DB;
  const params = url.searchParams;
  const disconnect = request.method === 'POST' && params.get('browser') === 'disconnect';
  const fileRequest = params.has('file');
  if (request.method !== 'GET' && !disconnect) return workroomPage('<h1>Metode tidak didukung</h1>', 405);
  const section = html => workroomPage(`<div class="dashboard-content">
    <h1>Drive Saya</h1><p><a href="${drivePath}">Kembali ke Pintasan</a></p>
    <section class="collection drive-browser">${html}</section></div>`, 200, 'drive');
  if (!googleConfigured(env)) return section('<p>Koneksi Google belum dikonfigurasi.</p>');
  const connection = await googleDriveConnection(db);
  if (disconnect) {
    await db.prepare('DELETE FROM workroom_google_drive WHERE id = 1').run();
    return workroomRedirect(url, driveBrowserLink(), 303);
  }
  if (!connection) return fileRequest ? new Response(null, { status: 403, headers: privateHeaders }) :
    section(`${params.get('drive-auth') === 'error' ? '<p role="alert">Drive belum tersambung.</p>' : ''}
      <p>Buka folder, cari file, dan unduh dari akun Google kamu.</p>
      <a class="overview-text-action" href="${drivePath}?drive-auth=connect">Hubungkan Google Drive</a>`);

  const idPattern = /^[A-Za-z0-9_-]{1,200}$/;
  const folder = params.get('folder') || 'root';
  const file = params.get('file');
  const search = (params.get('q') || '').trim().slice(0, 160);
  if (!idPattern.test(folder) || (fileRequest && !idPattern.test(file || ''))) {
    return workroomPage('<h1>File atau folder tidak valid</h1>', 400, 'drive');
  }
  try {
    const { access_token: token } = await googleToken(env, {
      grant_type: 'refresh_token', refresh_token: connection.refresh_token,
    });
    if (fileRequest) {
      const metadata = await (await callGoogleDrive(token, 'files/' + file, {
        fields: 'id,name,mimeType,capabilities(canDownload)',
      })).json();
      if (!metadata.capabilities?.canDownload) return new Response(null, { status: 403, headers: privateHeaders });
      const preview = params.has('preview');
      if (preview && !/^image\/(?:jpe?g|png|gif|webp|avif)$/i.test(metadata.mimeType)) {
        return new Response(null, { status: 415, headers: privateHeaders });
      }
      const googleTypes = {
        'application/vnd.google-apps.document': ['application/pdf', '.pdf'],
        'application/vnd.google-apps.spreadsheet': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx'],
        'application/vnd.google-apps.presentation': ['application/vnd.openxmlformats-officedocument.presentationml.presentation', '.pptx'],
      };
      const format = googleTypes[metadata.mimeType];
      if (!format && metadata.mimeType.startsWith('application/vnd.google-apps.')) {
        return new Response(null, { status: 415, headers: privateHeaders });
      }
      const content = format
        ? await callGoogleDrive(token, 'files/' + file + '/export', { mimeType: format[0] })
        : await callGoogleDrive(token, 'files/' + file, { alt: 'media' });
      const safeName = encodeURIComponent(metadata.name + (format?.[1] ?? '')).replace(/'/g, '%27');
      return new Response(content.body, { headers: {
        ...privateHeaders,
        'Content-Type': preview ? metadata.mimeType : format?.[0] ?? 'application/octet-stream',
        'Content-Disposition': (preview ? 'inline' : 'attachment') + "; filename*=UTF-8''" + safeName,
      } });
    }
    const quote = value => value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const query = ['trashed = false'];
    if (search) query.push("name contains '" + quote(search) + "'");
    else if (params.has('shared')) query.push('sharedWithMe = true');
    else query.push("'" + folder + "' in parents");
    const next = params.get('next');
    const [listing, parent] = await Promise.all([
      callGoogleDrive(token, 'files', {
        q: query.join(' and '), pageSize: '40', orderBy: 'folder,name_natural',
        fields: 'nextPageToken,files(id,name,mimeType,capabilities(canDownload))',
        ...(next ? { pageToken: next } : {}),
      }).then(response => response.json()),
      folder === 'root' ? null : callGoogleDrive(token, 'files/' + folder, { fields: 'name,parents' }).then(response => response.json()),
    ]);
    const files = (listing.files || []).filter(item => idPattern.test(item.id));
    return section(`
      <nav class="review-controls" aria-label="Lokasi Drive">
        <a href="${driveBrowserLink()}">Drive Saya</a>
        <a href="${e(driveBrowserLink({ shared: '1' }))}">Dibagikan kepada saya</a>
        ${parent ? `<a href="${e(driveBrowserLink({ folder: parent.parents?.[0] || 'root' }))}">Folder induk</a>` : ''}
      </nav>
      <form method="get" action="${drivePath}" class="planner-form">
        <input type="hidden" name="browser" value="1">
        <label>Cari nama file di Drive<input type="search" name="q" maxlength="160" value="${e(search)}"></label>
        <button>Cari</button>
      </form>
      <h2>${search ? 'Hasil pencarian' : parent ? e(parent.name) : params.has('shared') ? 'Dibagikan kepada saya' : 'File dan folder'}</h2>
      ${files.length ? `<ul class="planner-block-list">${files.map(item => {
        const folder = item.mimeType === driveFolderType;
        const download = driveBrowserLink({ file: item.id });
        const preview = /^image\/(?:jpe?g|png|gif|webp|avif)$/i.test(item.mimeType);
        return `<li><div>${folder ? `<a href="${e(driveBrowserLink({ folder: item.id }))}">${e(item.name)}</a>` : `<strong>${e(item.name)}</strong>`}</div>
          ${!folder && item.capabilities?.canDownload ? `<div>${preview ? `<a href="${e(driveBrowserLink({ file: item.id, preview: '1' }))}" target="_blank" rel="noopener">Lihat foto</a>` : ''}
          <a href="${e(download)}" download aria-label="Unduh ${e(item.name)}">Unduh</a></div>` : ''}</li>`;
      }).join('')}</ul>` : '<p>Belum ada file di tampilan ini.</p>'}
      ${listing.nextPageToken ? `<a class="overview-text-action" href="${e(driveBrowserLink({
        folder, ...(search ? { q: search } : {}), ...(params.has('shared') ? { shared: '1' } : {}), next: listing.nextPageToken,
      }))}">Halaman berikutnya</a>` : ''}
      <details><summary>Koneksi Google Drive</summary>
        <form method="post" action="${drivePath}?browser=disconnect"><button>Putuskan koneksi</button></form>
      </details>`);
  } catch {
    return fileRequest ? new Response('File belum bisa dimuat.', { status: 502, headers: { ...privateHeaders, 'Content-Type': 'text/plain; charset=utf-8' } }) :
      section(`<p role="alert">Drive belum bisa dimuat.</p><a href="${drivePath}?drive-auth=connect">Hubungkan ulang Google Drive</a>`);
  }
}


async function googleCalendarEvents(id, accessToken, query, signal) {
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(id)}/events`);
  url.search = query;
  const events = [];
  do {
    const response = await fetch(url, { headers: { Authorization: 'Bearer ' + accessToken }, signal });
    if (!response.ok) throw new Error('Google Calendar request failed');
    const page = await response.json();
    events.push(...(page.items ?? []));
    if (!page.nextPageToken) return events;
    url.searchParams.set('pageToken', page.nextPageToken);
  } while (true);
}

function googleMonth(env, day) {
  const first = day.slice(0, 7) + '-01';
  const next = new Date(first + 'T12:00:00Z');
  next.setUTCMonth(next.getUTCMonth() + 1);
  return googleCalendarRange(env, first, next.toISOString().slice(0, 10));
}

async function googleCalendarRange(env, first, endDate) {
  const entries = new Map();
  if (!googleConfigured(env)) return { entries, status: 'disabled' };
  try {
    const connection = await googleCalendarConnection(env.WORKROOM_DB);
    if (!connection) return { entries, status: 'disconnected' };
    const token = await googleToken(env, { grant_type: 'refresh_token', refresh_token: connection.refresh_token });
    const from = new Date(first + 'T00:00:00+08:00');
    const end = new Date(endDate + 'T00:00:00+08:00');
    const query = new URLSearchParams({
      timeMin: from.toISOString(), timeMax: end.toISOString(), timeZone: workroomTimeZone,
      singleEvents: 'true', orderBy: 'startTime', maxResults: '2500',
      fields: 'nextPageToken,items(summary,start,end)',
    });
    const signal = AbortSignal.timeout(5000);
    const extraIds = (env.WORKROOM_GOOGLE_CALENDAR_IDS ?? '').split(',').map(id => id.trim()).filter(Boolean);
    const ids = [...new Set(['primary', ...extraIds])];
    const calendars = await Promise.allSettled(ids.map(id =>
      googleCalendarEvents(id, token.access_token, query, signal)));
    if (calendars.every(calendar => calendar.status === 'rejected')) throw new Error('No Google Calendar could be loaded');
    for (const calendar of calendars) {
      if (calendar.status !== 'fulfilled') continue;
      for (const event of calendar.value) {
        const allDay = Boolean(event.start?.date);
        const start = new Date(allDay ? event.start.date + 'T00:00:00+08:00' : event.start?.dateTime);
        const finish = new Date(allDay ? event.end?.date + 'T00:00:00+08:00' : event.end?.dateTime);
        if (!Number.isFinite(+start) || !Number.isFinite(+finish)) continue;
        const startDay = workroomDay.format(start);
        for (let date = +from; date < +end; date += 86400000) {
          if (+start >= date + 86400000 || +finish <= date) continue;
          const key = workroomDay.format(new Date(date));
          const list = entries.get(key) ?? [];
          list.push({
            start: +start, end: +finish,
            title: event.summary || 'Acara tanpa judul',
            time: allDay ? 'Seharian' : key === startDay ? workroomTime.format(start) + ' WITA' : 'Berlangsung',
          });
          entries.set(key, list);
        }
      }
    }
    for (const list of entries.values()) list.sort((a, b) => a.start - b.start);
    return { entries, status: calendars.some(calendar => calendar.status === 'rejected') ? 'partial' : 'connected' };
  } catch {
    return { entries: new Map(), status: 'error' };
  }
}

async function workroomUpcomingExams(env, today) {
  const end = new Date(today + 'T12:00:00Z');
  end.setUTCDate(end.getUTCDate() + 30);
  const calendar = await googleCalendarRange(env, today, end.toISOString().slice(0, 10));
  const e = escapeWorkroom;
  const unique = new Map();
  const now = Date.now();
  for (const [day, events] of calendar.entries) {
    for (const event of events) {
      if (event.end <= now || !/\b(?:ujian|osce|ub|cbt)\b/i.test(event.title)) continue;
      const key = JSON.stringify([event.title, event.start, event.end]);
      if (!unique.has(key)) unique.set(key, { ...event, day });
    }
  }
  const exams = [...unique.values()].sort((a, b) => a.start - b.start).slice(0, 3);
  const dateLabel = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const messages = {
    disabled: 'Integrasi Google Calendar belum disiapkan.',
    disconnected: '<a href="/workroom/?google=connect">Hubungkan Google Calendar</a>',
    error: 'Jadwal ujian belum bisa dimuat. Coba muat ulang.',
    partial: 'Sebagian kalender belum bisa dimuat.',
    connected: exams.length ? '' : 'Tidak ada jadwal ujian yang cocok dalam 30 hari ke depan.',
  };
  return `${messages[calendar.status] ? '<p>' + messages[calendar.status] + '</p>' : ''}
    ${exams.length ? '<ul class="workroom-study-sessions">' + exams.map(exam => `<li>
      <strong>${e(exam.title)}</strong>
      <small><time datetime="${e(exam.day)}">${e(dateLabel.format(new Date(exam.day + 'T12:00:00Z')))}</time> · ${e(exam.time)}</small>
    </li>`).join('') + '</ul>' : ''}`;
}

function googleAgenda(calendar, day) {
  if (calendar.status === 'disabled') return '';
  const events = calendar.entries.get(day) ?? [];
  const connect = '<a href="/workroom/?google=connect">Hubungkan Google Calendar</a>';
  return `<div class="google-agenda"><h3>Google Calendar</h3>
    ${calendar.status === 'error' ? '<p>Jadwal Google belum bisa dimuat. Coba muat ulang atau hubungkan kembali.</p>' + connect : ''}
    ${calendar.status === 'disconnected' ? connect : ''}
    ${calendar.status === 'partial' ? '<p>Sebagian kalender belum bisa dimuat. Periksa ID kalender dan izin aksesnya.</p>' : ''}
    ${['connected', 'partial'].includes(calendar.status) ? events.length ? '<ul>' + events.map(event =>
      `<li><small>${escapeWorkroom(event.time)}</small><strong>${escapeWorkroom(event.title)}</strong></li>`).join('') + '</ul>'
      : calendar.status === 'connected' ? '<p>Tidak ada acara pada tanggal ini.</p>' : '' : ''}
  </div>`;
}

async function workroomCalendarData(env, day) {
  const calendar = await googleMonth(env, day);
  return Response.json({
    status: calendar.status,
    fallback: googleAgenda(calendar, ''),
    days: Object.fromEntries([...calendar.entries.keys()].map(date => [date, googleAgenda(calendar, date)])),
  }, { headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' } });
}

function validWorkroomDay(value) {
  if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

function workroomTaskToggle(task, context) {
  const done = task.status === 'done';
  const title = escapeWorkroom(task.title);
  return `<form method="post" action="${workroomPages.task.path}" data-task-toggle>
    ${Object.entries({ kind: 'task', id: task.id, expected: task.status, status: done ? 'reopen' : 'done', ...context })
      .map(([name, value]) => `<input type="hidden" name="${name}" value="${escapeWorkroom(value)}">`).join('')}
    <button name="action" value="status" class="task-checkbox" role="checkbox" aria-checked="${done}" data-title="${title}" aria-label="${done ? 'Buka kembali' : 'Tandai selesai'}: ${title}"><span class="task-pixel-checkbox" aria-hidden="true">${workroomIcon('check', 'task-pixel-checkmark')}</span></button>
  </form>`;
}

function workroomTaskBadges(task, project = task.project_title) {
  const badges = [
    task.priority === 'high' ? '<small class="task-badge task-badge-priority">Prioritas tinggi</small>' : '',
    `<small class="task-badge" data-task-doing${task.status === 'doing' ? '' : ' hidden'}>Dikerjakan</small>`,
    task.task_area ? `<small class="task-badge">Kategori: ${escapeWorkroom(task.task_area)}</small>` : '',
    project ? `<small class="task-badge">${escapeWorkroom(project)}</small>` : '',
  ];
  return `<div class="daily-task-meta">${badges.join('')}</div>`;
}

function workroomDueTask(entry, today, context) {
  const title = escapeWorkroom(entry.title);
  const done = entry.status === 'done';
  return `<li data-agenda-task data-task-today="${today}" data-status="${escapeWorkroom(entry.status)}" data-due="${escapeWorkroom(entry.due)}"
    ${entry.completed_today ? 'data-completed-today' : ''}${done ? ' data-agenda-completed class="is-done"' : ''}>
    ${workroomTaskToggle(entry, context)}
    <div><a class="daily-task-title" href="${workroomEntryLink(entry)}#workspace">${title}</a>
      ${workroomTaskBadges(entry)}<small data-task-overdue${entry.due < today && !done ? '' : ' hidden'}>Lewat tenggat</small>
      <small><time datetime="${escapeWorkroom(entry.due)}">${escapeWorkroom(validWorkroomDay(entry.due) ? reviewDateLabel(entry.due) : entry.due)}</time></small><small data-task-feedback role="status"></small></div>
  </li>`;
}

function workroomCalendar(day, tasks, today, google, fullCalendar) {
  const date = new Date(day + 'T12:00:00Z');
  const year = date.getUTCFullYear(), month = date.getUTCMonth();
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const iso = value => value.toISOString().slice(0, 10);
  const href = value => `${WORKROOM}?day=${value}${fullCalendar ? '&amp;calendar=full' : ''}#agenda`;
  const monthLink = (offset, label, symbol) => {
    const value = iso(new Date(Date.UTC(year, month + offset, 1)));
    return `<a data-calendar-date="${value}" aria-label="${label}" href="${href(value)}">${symbol}</a>`;
  };
  const todayLabel = new Date(today + 'T12:00:00Z').toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  const dated = new Set(tasks.map(task => task.due));
  const cells = Array.from({length: days}, (_, i) => {
    const value = day.slice(0, 8) + String(i + 1).padStart(2, '0');
    return `<a data-calendar-date="${value}" href="${href(value)}" class="${value === day ? 'selected ' : ''}${dated.has(value) || google.has(value) ? 'marked' : ''}" aria-label="${value}${dated.has(value) ? ', ada tugas' : ''}${google.has(value) ? ', ada acara Google Calendar' : ''}"${value === today ? ' aria-current="date"' : ''}>${i + 1}</a>`;
  });
  const weekStart = new Date(date);
  weekStart.setUTCDate(date.getUTCDate() - date.getUTCDay());
  const weekday = new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' });
  const dayLabel = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
  const week = fullCalendar ? '' : Array.from({length: 7}, (_, i) => {
    const weekdayDate = new Date(weekStart);
    weekdayDate.setUTCDate(weekStart.getUTCDate() + i);
    const value = iso(weekdayDate);
    const selected = value === day;
    const hasTask = dated.has(value);
    const label = dayLabel.format(weekdayDate) + (selected ? ', dipilih' : '') + (hasTask ? ', ada tugas' : '');
    return `<a data-calendar-date="${value}" href="${href(value)}" class="${selected ? 'selected ' : ''}${hasTask ? 'marked' : ''}" aria-label="${label}"${value === today ? ' aria-current="date"' : ''}><small>${weekday.format(weekdayDate)}</small><strong>${weekdayDate.getUTCDate()}</strong></a>`;
  }).join('');
  return `${fullCalendar ? '' : `<div class="calendar-week" role="group" aria-label="Kalender mingguan">${week}</div>`}
  <section class="calendar" id="overview-month" aria-label="Kalender bulanan"><div class="calendar-heading">
    ${monthLink(-1, 'Bulan sebelumnya', workroomIcon('arrow-left'))}
    <h2>${date.toLocaleDateString('id-ID', {month:'long', year:'numeric', timeZone:'UTC'})}</h2>
    ${monthLink(1, 'Bulan berikutnya', workroomIcon('arrow-right'))}
  </div>
  <a data-calendar-date="${today}" class="reset-day" href="${href(today)}">Hari ini · ${todayLabel}</a>
  <div class="days">${['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(d => `<small>${d}</small>`).join('')}${'<span></span>'.repeat(first.getUTCDay())}${cells.join('')}</div></section>`;
}

function workroomTaskView(value) {
  return value === 'table' || value === 'board' ? value : 'daily';
}

function workroomDailyTasks(tasks, projects, filter, area) {
  const path = workroomPages.task.path;
  const e = escapeWorkroom;
  const today = workroomDay.format(new Date());
  const byDate = new Map([[today, []]]);
  const projectTitles = new Map(projects.map(project => [project.id, project.title]));
  const dateLabel = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
  for (const task of tasks) {
    const date = validWorkroomDay(task.due) ? task.due : '';
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push(task);
  }
  const dates = [...byDate.keys()].sort((a, b) => (a || '9999').localeCompare(b || '9999'));
  return `<p data-task-feedback class="quick-check-feedback" role="status"></p><div class="daily-task-grid">${dates.map(date => {
    const items = byDate.get(date);
    const visible = items.filter(task => !filter || task.status === filter);
    const completed = items.filter(task => task.status === 'done').length;
    const title = date ? dateLabel.format(new Date(date + 'T12:00:00Z')) : 'Tanpa tenggat';
    const add = new URLSearchParams({ add: 'task', view: 'daily' });
    if (date) add.set('due', date);
    if (area) add.set('area', area);
    if (Object.hasOwn(workroomKinds.task.statuses, filter)) add.set('status', filter);
    const collapsed = date && date < today && items.every(task => task.status === 'done');
    return `<article class="daily-task-card" id="tasks-${date || 'undated'}"${!visible.length && date !== today ? ' hidden' : ''}>
      <details${collapsed ? '' : ' open'}>
        <summary>${workroomIcon('chevron-right', 'ui-icon daily-task-chevron')}<span class="daily-task-date"><strong>${e(title)}</strong>${date === today ? '<span class="daily-task-today">Hari ini</span>' : ''}</span>
          <small class="daily-task-progress" data-completed="${completed}" data-total="${items.length}" aria-label="${completed} dari ${items.length} selesai">${completed}/${items.length}</small></summary>
        ${items.length ? `<ul>${items.map(task => {
          const done = task.status === 'done';
          const project = projectTitles.get(task.project_id);
          return `<li data-task-status="${e(task.status)}"${filter && task.status !== filter ? ' hidden' : ''}${done ? ' class="is-done"' : ''}>
            ${workroomTaskToggle(task, { view: 'daily', filter, area })}
            <div><a class="daily-task-title" href="${workroomPages.task.path}?${e(new URLSearchParams({ edit: task.id, view: 'daily', ...(filter ? { status: filter } : {}), ...(area ? { area } : {}) }))}#workspace">${e(task.title)}</a>
              ${workroomTaskBadges(task, project)}
            </div>
          </li>`;
        }).join('')}</ul>` : ''}
        <p data-daily-empty${visible.length ? ' hidden' : ''}>${filter ? 'Tidak ada tugas dengan status ini.' : 'Belum ada tugas untuk hari ini.'}</p>
      </details>
      <a class="daily-task-add" href="${path}?${e(add)}#add-task" aria-label="Tambah tugas: ${e(title)}" title="Tambah tugas">${workroomIcon('plus')}</a>
    </article>`;
  }).join('')}</div>`;
}

function workroomWorkspace(entries, params, areas) {
  const e = escapeWorkroom;
  const path = workroomPages.task.path;
  const view = workroomTaskView(params.get('view'));
  const requestedStatus = params.get('status');
  const filter = Object.hasOwn(workroomKinds.task.statuses, requestedStatus) ? requestedStatus : '';
  const area = params.get('area') || '';
  const editLink = entry => {
    const query = new URLSearchParams({ edit: entry.id, view });
    if (Object.hasOwn(workroomKinds.task.statuses, filter)) query.set('status', filter);
    if (area) query.set('area', area);
    return `<a href="${path}?${e(query)}#workspace">${e(entry.title)}</a>${entry.priority === 'high' ? ' <small class="task-badge task-badge-priority">Prioritas tinggi</small>' : ''}`;
  };
  const selected = entries.find(entry => entry.kind === 'task' && String(entry.id) === params.get('edit'));
  const tasks = entries.filter(entry => entry.kind === 'task' && (!area || entry.task_area.toLowerCase() === area.toLowerCase()));
  const statuses = Object.entries(workroomKinds.task.statuses);
  const statusForm = entry => `<form class="task-status" method="post" action="${path}">
    <input type="hidden" name="kind" value="task"><input type="hidden" name="id" value="${entry.id}">
    <input type="hidden" name="view" value="${view}"><input type="hidden" name="area" value="${e(area)}">
    <input type="hidden" name="filter" value="${Object.hasOwn(workroomKinds.task.statuses, filter) ? filter : ''}">
    <select name="status" aria-label="Status ${e(entry.title)}">${statuses.map(([value, label]) =>
      `<option value="${value}"${entry.status === value ? ' selected' : ''}>${label}</option>`).join('')}</select>
    <button name="action" value="status">Ubah</button></form>`;
  const table = view === 'table' ? `<div class="task-table"><table><thead><tr><th>Judul</th><th>Tenggat</th><th>Status</th></tr></thead>
    <tbody>${tasks.map(entry => `<tr data-task-status="${e(entry.status)}"${filter && entry.status !== filter ? ' hidden' : ''}><td>${editLink(entry)}${entry.task_area ? ` <small class="task-badge">Kategori: ${e(entry.task_area)}</small>` : ''}</td><td>${e(entry.due || '—')}</td><td>${statusForm(entry)}</td></tr>`).join('')}</tbody></table></div>` : '';
  const board = view === 'board' ? `<div class="task-board">${statuses.map(([status, label]) => `<section data-status-column="${status}"${filter && filter !== status ? ' hidden' : ''}><h3>${label}</h3>
    ${tasks.filter(entry => entry.status === status).map(entry => `<article data-task-status="${e(entry.status)}">${editLink(entry)}${entry.task_area ? ` <small class="task-badge">Kategori: ${e(entry.task_area)}</small>` : ''}${statusForm(entry)}</article>`).join('') || '<p>Belum ada tugas.</p>'}</section>`).join('')}</div>` : '';
  const views = Object.entries({daily: 'Per tanggal', table: 'Tabel', board: 'Papan'}).map(([key, label]) => {
    const query = new URLSearchParams({view: key});
    if (Object.hasOwn(workroomKinds.task.statuses, filter)) query.set('status', filter);
    if (area) query.set('area', area);
    return `<a href="${path}?${e(query)}#workspace"${view === key ? ' aria-current="true"' : ''}>${label}</a>`;
  }).join('');
  const returnQuery = new URLSearchParams({ view });
  if (filter) returnQuery.set('status', filter);
  if (area) returnQuery.set('area', area);
  const returnAnchor = view === 'daily' && selected && (!filter || filter === selected.status)
    ? 'tasks-' + (validWorkroomDay(selected.due) ? selected.due : 'undated') : 'workspace';
  const editor = selected ? `<section class="collection workspace-editor"><h2 class="note-sr-only">${e(selected.title)}</h2>
    <a class="task-list-back" data-task-list-back href="${path}?${e(returnQuery)}#${returnAnchor}">${workroomIcon('arrow-left')} Kembali ke Tugas</a>
    ${workroomForm(selected.kind, selected, entries.filter(entry => entry.kind === 'project'), true)}
    <section id="task-proof" tabindex="-1" class="task-pdf" data-task-attachment="${e(selected.id)}" hidden></section>
    <details class="task-delete">
      <summary aria-label="Hapus tugas" title="Hapus tugas">${workroomIcon('trash')}</summary>
      <button form="task-editor-form" name="action" value="delete" formnovalidate>Konfirmasi hapus tugas</button>
    </details>
  </section>` : '';
  return `<div class="workspace"${selected ? ' data-task-editing' : ''} id="workspace">${editor}<section class="collection">
    <h2>Daftar tugas</h2><div class="workspace-tools">${views}
    <form method="get" action="${path}#workspace" data-task-filter><input type="hidden" name="area" value="${e(area)}"><input type="hidden" name="view" value="${view}">
    <select name="status" aria-label="Filter status"><option value="">Semua status</option>
    ${statuses.map(([value, label]) => `<option value="${value}"${filter === value ? ' selected' : ''}>${label}</option>`).join('')}</select>
    <noscript><button>Filter</button></noscript></form>
    <form method="get" action="${path}#workspace"><input type="hidden" name="view" value="${view}"><input type="hidden" name="status" value="${filter}">
      <select name="area" aria-label="Filter area"><option value="">Semua area</option>${areas.map(name => `<option${name.toLowerCase() === area.toLowerCase() ? ' selected' : ''}>${e(name)}</option>`).join('')}</select>
      <button>Filter area</button></form></div>
    ${view === 'daily' ? workroomDailyTasks(tasks, entries.filter(entry => entry.kind === 'project'), filter, area) : view === 'board' ? board : table}
    ${view === 'table' ? `<p data-table-empty${tasks.some(task => !filter || task.status === filter) ? ' hidden' : ''}>Belum ada tugas untuk filter ini.</p>` : ''}</section></div>`;
}

function workroomEntryLink(entry) {
  const path = workroomPages[entry.kind].path;
  return path + '?edit=' + entry.id;
}

async function ensureWorkroomActivity(db) {
  const record = action => `INSERT INTO workroom_activity (entry_id, kind, title, action, occurred)
    VALUES (NEW.id, NEW.kind, NEW.title, '${action}', unixepoch());`;
  await db.prepare(`CREATE TABLE IF NOT EXISTS workroom_activity (
    id INTEGER PRIMARY KEY, entry_id INTEGER NOT NULL, kind TEXT NOT NULL,
    title TEXT NOT NULL, action TEXT NOT NULL, occurred INTEGER NOT NULL
  )`).run();
  const keepDailyStatus = action => `DELETE FROM workroom_activity
    WHERE kind = 'task' AND entry_id = NEW.id AND action = '${action}'
    AND occurred >= unixepoch('now', '+8 hours', 'start of day', '-8 hours'); ${record(action)}`;
  await db.batch([
    db.prepare('CREATE INDEX IF NOT EXISTS workroom_activity_period ON workroom_activity (occurred)'),
    db.prepare('CREATE INDEX IF NOT EXISTS workroom_activity_task_status ON workroom_activity (entry_id, kind, action, occurred)'),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS workroom_activity_created AFTER INSERT ON workroom_entries
      BEGIN ${record('created')} END`),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS workroom_activity_completed_on_create AFTER INSERT ON workroom_entries
      WHEN NEW.kind = 'task' AND NEW.status = 'done' BEGIN ${record('completed')} END`),
    db.prepare('DROP TRIGGER IF EXISTS workroom_activity_completed'),
    db.prepare('DROP TRIGGER IF EXISTS workroom_activity_reopened'),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS workroom_activity_daily_completed AFTER UPDATE OF status ON workroom_entries
      WHEN NEW.kind = 'task' AND OLD.status <> 'done' AND NEW.status = 'done' BEGIN ${keepDailyStatus('completed')} END`),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS workroom_activity_daily_reopened AFTER UPDATE OF status ON workroom_entries
      WHEN NEW.kind = 'task' AND OLD.status = 'done' AND NEW.status <> 'done' BEGIN ${keepDailyStatus('reopened')} END`),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS workroom_activity_note_edited AFTER UPDATE OF body, title ON workroom_entries
      WHEN NEW.kind = 'note' AND (OLD.body <> NEW.body OR OLD.title <> NEW.title) BEGIN ${record('edited')} END`),
  ]);
}

function reviewPeriod(params, today) {
  const monthly = params.get('period') === 'month';
  const requested = params.get('day') || '';
  const anchor = /^20\d{2}-\d{2}-\d{2}$/.test(requested) && Number.isFinite(Date.parse(requested)) &&
    new Date(requested).toISOString().slice(0, 10) === requested ? requested : today;
  const start = new Date(anchor + 'T12:00:00Z');
  if (monthly) start.setUTCDate(1);
  else start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  const shift = offset => {
    const date = new Date(start);
    if (monthly) date.setUTCMonth(date.getUTCMonth() + offset);
    else date.setUTCDate(date.getUTCDate() + 7 * offset);
    return date.toISOString().slice(0, 10);
  };
  return { monthly, anchor, start: shift(0), end: shift(1), previous: shift(-1) };
}

function reviewDateLabel(date) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(date + 'T12:00:00Z'));
}

function reviewTimeline(activity, google, source) {
  const e = escapeWorkroom;
  const timeline = new Map(source === 'workroom' ? [] : google.entries);
  const actionLabels = { created: 'Dibuat', completed: 'Diselesaikan', reopened: 'Dibuka lagi', edited: 'Diedit' };
  const dailyStatus = new Set();
  for (const item of source === 'google' ? [] : activity) {
    const time = new Date(item.occurred * 1000);
    const date = workroomDay.format(time);
    if (item.kind === 'task' && (item.action === 'completed' || item.action === 'reopened')) {
      const key = date + ':' + item.entry_id;
      if (dailyStatus.has(key)) continue;
      dailyStatus.add(key);
    }
    const entries = timeline.get(date) ?? [];
    entries.push({
      start: +time, title: item.title, time: workroomTime.format(time) + ' WITA',
      source: 'Workroom · ' + workroomKinds[item.kind].title + ' · ' + actionLabels[item.action],
    });
    timeline.set(date, entries);
  }
  const googleStatus = source !== 'workroom' && {
    disabled: 'Google Calendar belum dikonfigurasi.',
    disconnected: 'Google Calendar belum dihubungkan.',
    partial: 'Sebagian kalender Google belum bisa dimuat.',
    error: 'Google Calendar belum bisa dimuat. Muat ulang untuk mencoba lagi.',
  }[google.status];
  return `${googleStatus ? `<p class="review-hint">${googleStatus}</p>` : ''}
      ${timeline.size ? [...timeline].sort(([a], [b]) => b.localeCompare(a)).map(([date, entries], index) => `
        <details${index === 0 ? ' open' : ''}><summary>${reviewDateLabel(date)}</summary><ul class="review-list">
          ${entries.sort((a, b) => a.start - b.start).map(item => `<li>
            <small>${e(item.time)}</small><div><strong>${e(item.title)}</strong><small>${e(item.source || 'Google Calendar')}</small></div>
          </li>`).join('')}
        </ul></details>`).join('') : '<p>Tidak ada kegiatan atau jadwal yang tercatat di periode ini.</p>'}`;
}

function reviewActivity(db, start, end) {
  const fromSeconds = Date.parse(start + 'T00:00:00+08:00') / 1000;
  const toSeconds = Date.parse(end + 'T00:00:00+08:00') / 1000;
  return db.prepare('SELECT entry_id, kind, title, action, occurred FROM workroom_activity WHERE occurred >= ? AND occurred < ? ORDER BY occurred DESC, id DESC')
    .bind(fromSeconds, toSeconds).all();
}

const focusSlots = [1, 2, 3];

function ensureDailyFocus(db) {
  return db.prepare(`CREATE TABLE IF NOT EXISTS workroom_daily_focus (
    day TEXT PRIMARY KEY, items TEXT NOT NULL
  )`).run();
}

function dailyFocusItems(json) {
  const items = JSON.parse(json ?? '[]');
  return focusSlots.map((_, index) => {
    const entry = items[index];
    return typeof entry === 'string' ? { text: entry, task: null } : entry ?? { text: '', task: null };
  });
}

function plannerId(value) {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value ?? '') && Number.isSafeInteger(id) ? id : null;
}

async function plannerEntries(db, kind, ids) {
  const { results } = await db.prepare(`SELECT id, kind, title, status FROM workroom_entries
    WHERE kind = ? AND status <> 'trashed' AND (status <> 'done' OR id IN (SELECT value FROM json_each(?)))
    ORDER BY status = 'done', title COLLATE NOCASE, id`).bind(kind, JSON.stringify(ids)).all();
  return results;
}

async function saveDailyFocus(db, data, today) {
  const items = focusSlots.map(slot => ({
    text: String(data.get('focus-' + slot) ?? '').trim(),
    task: plannerId(data.get('focus-task-' + slot)),
  }));
  const ids = items.flatMap(item => item.task ? [item.task] : []);
  if (data.get('day') !== today || items.some(item => item.text.length > 160) ||
      focusSlots.some(slot => data.get('focus-task-' + slot) && !items[slot - 1].task) ||
      new Set(ids).size !== ids.length) return false;
  const { count } = await db.prepare(`SELECT count(*) AS count FROM workroom_entries
    WHERE kind = 'task' AND status <> 'trashed' AND id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(ids)).first();
  if (count !== ids.length) return false;
  await db.prepare('INSERT INTO workroom_daily_focus (day, items) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET items = excluded.items')
    .bind(today, JSON.stringify(items)).run();
  return true;
}

function plannerOptions(entries, selected, placeholder) {
  const e = escapeWorkroom;
  return `<option value="">${placeholder}</option>` + entries.map(entry =>
    `<option value="${entry.id}"${selected === entry.id ? ' selected' : ''}>${e(entry.title)}${entry.status === 'done' ? ' · Selesai' : ''}</option>`).join('');
}

function plannerWeekLink(day, section = 'hasil-mingguan') {
  return workroomPages.review.path + '?' + new URLSearchParams({ day }) + '#' + section;
}

function plannerWeek(value) {
  return validWorkroomDay(value) && new Date(value + 'T12:00:00Z').getUTCDay() === 1;
}

function shiftPlannerDay(day, offset) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function ensurePlannerReflections(db) {
  return db.prepare(`CREATE TABLE IF NOT EXISTS workroom_weekly_reflections (
    week TEXT PRIMARY KEY, wins TEXT NOT NULL, blockers TEXT NOT NULL, changes TEXT NOT NULL
  )`).run();
}

function ensurePlannerMeasures(db) {
  return db.prepare(`CREATE TABLE IF NOT EXISTS workroom_goal_measures (
    goal_id INTEGER PRIMARY KEY REFERENCES workroom_entries(id) ON DELETE CASCADE,
    unit TEXT NOT NULL, target REAL NOT NULL, progress REAL NOT NULL
  )`).run();
}

function ensurePlannerQuarters(db) {
  return db.prepare(`CREATE TABLE IF NOT EXISTS workroom_quarter_goals (
    quarter TEXT PRIMARY KEY, goal_ids TEXT NOT NULL
  )`).run();
}

function ensurePlannerBlocks(db) {
  return db.prepare(`CREATE TABLE IF NOT EXISTS workroom_planner_blocks (
    id INTEGER PRIMARY KEY, day TEXT NOT NULL, weekday INTEGER,
    starts TEXT NOT NULL, ends TEXT NOT NULL, title TEXT NOT NULL,
    task_id INTEGER REFERENCES workroom_entries(id) ON DELETE CASCADE
  )`).run();
}

function plannerQuarter(day, offset = 0) {
  const date = new Date(day + 'T12:00:00Z');
  const month = Math.floor(date.getUTCMonth() / 3) * 3;
  date.setUTCMonth(month + 3 * offset, 1);
  return date.toISOString().slice(0, 10);
}

const plannerWeekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const plannerReflection = [
  ['wins', 'Apa yang berhasil?'],
  ['blockers', 'Apa yang menghambat?'],
  ['changes', 'Apa yang mau diubah minggu depan?'],
];

function plannerSaved(params, key) {
  if (params.get('planner') === key + '-saved') return '<p role="status">Perubahan tersimpan.</p>';
  if (params.get('planner') === key + '-error') return '<p role="alert">Perubahan belum tersimpan. Periksa isian atau muat ulang halaman.</p>';
  return '';
}

function plannerRedirect(url, path, params, section, key, saved) {
  const query = new URLSearchParams({ ...params, planner: key + (saved ? '-saved' : '-error') });
  return workroomRedirect(url, path + '?' + query + '#' + section, 303);
}

async function savePlannerReview(db, data, url) {
  const week = data.get('week');
  const reviewDay = data.get('day');
  if (!plannerWeek(week) || !validWorkroomDay(reviewDay) ||
      reviewPeriod(new URLSearchParams({ day: reviewDay }), week).start !== week) {
    return workroomPage('<h1>Periode tidak valid</h1><a href="/workroom/review/">Kembali ke Review</a>', 400, 'review');
  }
  const action = data.get('action');
  const done = (section, key, saved) => plannerRedirect(url, workroomPages.review.path, { day: reviewDay }, section, key, saved);
  if (action === 'planner-reflection') {
    const values = plannerReflection.map(([key]) => String(data.get(key) ?? '').trim());
    if (values.some(value => value.length > 2000)) return done('refleksi-mingguan', 'reflection', false);
    await ensurePlannerReflections(db);
    await db.prepare(`INSERT INTO workroom_weekly_reflections (week, wins, blockers, changes) VALUES (?, ?, ?, ?)
      ON CONFLICT(week) DO UPDATE SET wins = excluded.wins, blockers = excluded.blockers, changes = excluded.changes`)
      .bind(week, ...values).run();
    return done('refleksi-mingguan', 'reflection', true);
  }
  if (action === 'planner-quarter') {
    const raw = focusSlots.map(slot => data.get('goal-' + slot));
    const selected = raw.filter(Boolean).map(plannerId);
    const ids = [...new Set(selected)];
    if (ids.includes(null) || ids.length !== selected.length) return done('rencana-kuartal', 'quarter', false);
    await ensurePlannerQuarters(db);
    const json = JSON.stringify(ids);
    const result = await db.prepare(`INSERT INTO workroom_quarter_goals (quarter, goal_ids)
      SELECT ?, ? WHERE ? = (SELECT count(*) FROM workroom_entries
        WHERE kind = 'goal' AND status <> 'trashed' AND id IN (SELECT value FROM json_each(?)))
      ON CONFLICT(quarter) DO UPDATE SET goal_ids = excluded.goal_ids RETURNING quarter`)
      .bind(plannerQuarter(reviewDay), json, ids.length, json).first();
    return done('rencana-kuartal', 'quarter', Boolean(result));
  }
  if (action === 'planner-add-routine' || action === 'planner-remove-routine') {
    const saved = await savePlannerBlock(db, data, true);
    return done('minggu-ideal', 'routine', saved);
  }
  return done('hasil-mingguan', 'carry', false);
}

async function savePlannerTaskFollowup(db, data, week, slot) {
  const id = plannerId(data.get('task-id'));
  const action = data.get('action');
  if (!id) return false;
  const source = `FROM workroom_weekly_focus AS source
    JOIN workroom_entries AS task ON task.id = ? AND task.kind = 'task' AND task.status IN ('active', 'doing')
    WHERE source.week = ? AND source.slot = ? AND task.id IN (SELECT value FROM json_each(source.task_ids))`;
  if (action === 'planner-carry') {
    const target = plannerId(data.get('target-slot'));
    if (!focusSlots.includes(target)) return false;
    return Boolean(await db.prepare(`INSERT INTO workroom_weekly_focus (week, slot, title, achieved, goal_id, task_ids)
      SELECT ?, ?, source.title, 0, source.goal_id, json_array(task.id) ${source}
      ON CONFLICT(week, slot) DO UPDATE SET task_ids = CASE
        WHEN ? IN (SELECT value FROM json_each(task_ids)) THEN task_ids ELSE json_insert(task_ids, '$[#]', ?) END
      RETURNING slot`).bind(shiftPlannerDay(week, 7), target, id, week, slot, id, id).first());
  }
  if (action === 'planner-reschedule') {
    const due = data.get('new-due');
    if (!validWorkroomDay(due)) return false;
    return Boolean(await db.prepare(`UPDATE workroom_entries SET due = ? WHERE id = (SELECT task.id ${source}) RETURNING id`)
      .bind(due, id, week, slot).first());
  }
  if (action !== 'planner-unlink') return false;
  return Boolean(await db.prepare(`UPDATE workroom_weekly_focus SET task_ids = (
    SELECT json_group_array(value) FROM json_each(task_ids) WHERE value <> ?
  ) WHERE week = ? AND slot = ? AND EXISTS (SELECT 1 ${source}) RETURNING slot`)
    .bind(id, week, slot, id, week, slot).first());
}

async function savePlannerMeasure(db, data, url) {
  const id = plannerId(data.get('goal-id'));
  const unit = String(data.get('unit') ?? '').trim();
  const target = String(data.get('target') ?? '');
  const progress = String(data.get('progress') ?? '');
  const validAmount = value => /^\d{1,9}(?:\.\d{1,3})?$/.test(value);
  let result;
  if (id && unit && unit.length <= 60 && validAmount(target) && Number(target) > 0 && validAmount(progress)) {
    await ensurePlannerMeasures(db);
    result = await db.prepare(`INSERT INTO workroom_goal_measures (goal_id, unit, target, progress)
      SELECT id, ?, ?, ? FROM workroom_entries WHERE id = ? AND kind = 'goal' AND status <> 'trashed'
      ON CONFLICT(goal_id) DO UPDATE SET unit = excluded.unit, target = excluded.target, progress = excluded.progress
      RETURNING goal_id`).bind(unit, Number(target), Number(progress), id).first();
  }
  return plannerRedirect(url, workroomPages.goal.path, id ? { edit: id } : {}, id ? 'ukuran-' + id : 'goal', 'measure', Boolean(result));
}

async function savePlannerBlock(db, data, routine) {
  await ensurePlannerBlocks(db);
  const action = data.get('action');
  if (action === 'planner-remove-routine' || action === 'planner-remove-session') {
    const id = plannerId(data.get('block-id'));
    const day = data.get('day');
    if (!id || (!routine && !validWorkroomDay(day))) return false;
    const statement = routine
      ? db.prepare('DELETE FROM workroom_planner_blocks WHERE id = ? AND weekday IS NOT NULL RETURNING id').bind(id)
      : db.prepare('DELETE FROM workroom_planner_blocks WHERE id = ? AND day = ? AND weekday IS NULL RETURNING id').bind(id, day);
    return Boolean(await statement.first());
  }
  const starts = data.get('starts');
  const ends = data.get('ends');
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!time.test(starts) || !time.test(ends) || starts >= ends) return false;
  if (routine) {
    const title = String(data.get('title') ?? '').trim();
    const weekday = data.get('weekday');
    if (!title || title.length > 160 || !/^[0-6]$/.test(weekday)) return false;
    await db.prepare("INSERT INTO workroom_planner_blocks (day, weekday, starts, ends, title) VALUES ('', ?, ?, ?, ?)")
      .bind(Number(weekday), starts, ends, title).run();
    return true;
  }
  if (action !== 'planner-add-session') return false;
  const day = data.get('day');
  const task = plannerId(data.get('task-id'));
  if (!validWorkroomDay(day) || !task) return false;
  return Boolean(await db.prepare(`INSERT INTO workroom_planner_blocks (day, starts, ends, title, task_id)
    SELECT ?, ?, ?, '', id FROM workroom_entries WHERE id = ? AND kind = 'task' AND status IN ('active', 'doing') RETURNING id`)
    .bind(day, starts, ends, task).first());
}

function renderPlannerMeasure(goal, measure, params) {
  const e = escapeWorkroom;
  const formatted = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 });
  return `<details class="planner-measure" id="ukuran-${goal.id}"${params.has('planner') ? ' open' : ''}>
    <summary>Ukuran keberhasilan</summary>
    ${plannerSaved(params, 'measure')}
    ${measure ? `<p>${formatted.format(measure.progress)} dari ${formatted.format(measure.target)} ${e(measure.unit)}</p>
      <progress aria-label="Progres ${e(goal.title)}" max="${measure.target}" value="${Math.min(measure.progress, measure.target)}"></progress>` : ''}
    <form class="planner-form" method="post" action="${workroomPages.goal.path}?planner=measure">
      <input type="hidden" name="goal-id" value="${goal.id}">
      <label>Satuan<input name="unit" required maxlength="60" placeholder="Misalnya simulasi" value="${e(measure?.unit ?? '')}"></label>
      <div class="planner-fields">
        <label>Target<input name="target" type="number" required min="0.001" max="999999999" step="0.001" value="${measure?.target ?? ''}"></label>
        <label>Tercapai<input name="progress" type="number" required min="0" max="999999999" step="0.001" value="${measure?.progress ?? 0}"></label>
      </div><button>Simpan ukuran</button>
    </form>
  </details>`;
}

function plannerTaskFollowup(task, week, slot) {
  if (task.status === 'done') return '';
  return `<details class="planner-task-followup"><summary>Tindak lanjuti</summary>
    <form method="post" action="${workroomPages.review.path}" class="planner-form">
      <input type="hidden" name="week" value="${week}">
      <input type="hidden" name="slot" value="${slot}">
      <input type="hidden" name="task-id" value="${task.id}">
      <label>Hasil di minggu berikutnya<select name="target-slot">${focusSlots.map(number =>
        `<option value="${number}"${number === slot ? ' selected' : ''}>Hasil ${number}</option>`).join('')}</select></label>
      <button name="action" value="planner-carry">Bawa ke minggu depan</button>
      <label>Tenggat baru<input name="new-due" type="date"></label>
      <button name="action" value="planner-reschedule">Ubah tenggat tugas</button>
      <button name="action" value="planner-unlink">Lepas dari hasil ini</button>
    </form></details>`;
}

function plannerTimeFields(starts = '', ends = '') {
  return `<div class="planner-fields"><label>Mulai<input name="starts" type="time" value="${starts}" required></label>
    <label>Selesai<input name="ends" type="time" value="${ends}" required></label></div>`;
}

function plannerBlockRows(blocks, { linkTasks = false, action, day = '', fields = '' } = {}) {
  const e = escapeWorkroom;
  return blocks.length ? `<ul class="planner-block-list">${blocks.map(block => `<li>
    <div><small>${block.starts}–${block.ends} WITA${block.weekday === null ? '' : ' · Rutin'}</small>
    ${linkTasks && block.task_id ? `<a href="${workroomEntryLink({ id: block.task_id, kind: 'task' })}">${e(block.task_title)}</a>` : `<strong>${e(block.title)}</strong>`}</div>
    ${action && (block.weekday === null || !linkTasks) ? `<form method="post" action="${action}">
      <input type="hidden" name="block-id" value="${block.id}">${fields || `<input type="hidden" name="day" value="${day}">`}
      <button name="action" value="${linkTasks ? 'planner-remove-session' : 'planner-remove-routine'}"
        aria-label="Hapus ${e(block.task_title || block.title)} pada ${block.starts}">Hapus</button></form>` : ''}
  </li>`).join('')}</ul>` : '<p>Belum ada blok waktu.</p>';
}

async function renderPlannerAgenda(db, day, params) {
  await ensurePlannerBlocks(db);
  const weekday = (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const [{ results: blocks }, tasks] = await Promise.all([
    db.prepare(`SELECT block.*, task.title AS task_title FROM workroom_planner_blocks AS block
      LEFT JOIN workroom_entries AS task ON task.id = block.task_id AND task.kind = 'task'
      WHERE (block.weekday = ? OR block.day = ?) AND (block.task_id IS NULL OR task.id IS NOT NULL)
      ORDER BY starts, ends, block.id`).bind(weekday, day).all(),
    plannerEntries(db, 'task', []),
  ]);
  const action = WORKROOM + '?planner=session';
  return `<div data-planner-agenda-content>
    <p>${reviewDateLabel(day)} · WITA</p>
    ${plannerSaved(params, 'session')}
    ${plannerBlockRows(blocks, { linkTasks: true, action, day })}
    <details><summary>Jadwalkan sesi fokus</summary>
      <form method="post" action="${action}" class="planner-form">
        <input type="hidden" name="day" value="${day}">
        <label>Tugas<select name="task-id" required>${plannerOptions(tasks, null, 'Pilih tugas')}</select></label>
        ${plannerTimeFields()}
        <button name="action" value="planner-add-session">Simpan sesi</button>
      </form>
    </details>
  </div>`;
}

async function renderPlannerReviewExtras(db, week, day, params) {
  await Promise.all([ensurePlannerReflections(db), ensurePlannerQuarters(db), ensurePlannerBlocks(db)]);
  const quarter = plannerQuarter(day);
  const quarterNumber = Math.ceil(Number(quarter.slice(5, 7)) / 3);
  const [notes, plan, { results: blocks }] = await Promise.all([
    db.prepare('SELECT wins, blockers, changes FROM workroom_weekly_reflections WHERE week = ?').bind(week).first(),
    db.prepare('SELECT goal_ids FROM workroom_quarter_goals WHERE quarter = ?').bind(quarter).first(),
    db.prepare('SELECT * FROM workroom_planner_blocks WHERE weekday IS NOT NULL ORDER BY weekday, starts, ends, id').all(),
  ]);
  const ids = JSON.parse(plan?.goal_ids ?? '[]');
  const goals = await plannerEntries(db, 'goal', ids);
  const e = escapeWorkroom;
  const base = `<input type="hidden" name="week" value="${week}"><input type="hidden" name="day" value="${day}">`;
  const action = escapeWorkroom(workroomPages.review.path + '?planner=review');
  const detailOpen = key => params.get('planner')?.startsWith(key + '-') ? ' open' : '';
  return `<section class="collection planner-extra" id="refleksi-mingguan">
    <h2>Refleksi mingguan</h2>${plannerSaved(params, 'reflection')}
    ${notes ? `<dl class="planner-reflections">${plannerReflection.filter(([key]) => notes[key]).map(([key, label]) =>
      `<dt>${label}</dt><dd>${e(notes[key])}</dd>`).join('')}</dl>` : ''}
    <details${detailOpen('reflection')}><summary>${notes ? 'Ubah refleksi' : 'Tulis refleksi'}</summary>
      <form method="post" action="${action}" class="planner-form">${base}
        ${plannerReflection.map(([key, label]) => `<label>${label}<textarea name="${key}" rows="3" maxlength="2000">${e(notes?.[key] ?? '')}</textarea></label>`).join('')}
        <button name="action" value="planner-reflection">Simpan refleksi</button>
      </form>
    </details>
  </section>
  <section class="collection planner-extra" id="rencana-kuartal">
    <h2>Rencana kuartal</h2><p>Kuartal ${quarterNumber} · ${quarter.slice(0, 4)}</p>
    <nav class="review-controls" aria-label="Pilih kuartal">
      <a href="${plannerWeekLink(plannerQuarter(day, -1), 'rencana-kuartal')}">Kuartal sebelumnya</a>
      <a href="${plannerWeekLink(plannerQuarter(day, 1), 'rencana-kuartal')}">Kuartal berikutnya</a>
    </nav>${plannerSaved(params, 'quarter')}
    ${ids.length ? `<ol>${ids.map(id => {
      const goal = goals.find(item => item.id === id);
      return goal ? `<li><a href="${workroomEntryLink(goal)}">${e(goal.title)}</a></li>` : '<li>Goal sudah dihapus.</li>';
    }).join('')}</ol>` : ''}
    <details${detailOpen('quarter')}><summary>Pilih hingga tiga Goal</summary>
      <form method="post" action="${action}" class="planner-form">${base}
        ${focusSlots.map(slot => `<label>Prioritas ${slot}<select name="goal-${slot}">${plannerOptions(goals, ids[slot - 1], 'Pilih goal (opsional)')}</select></label>`).join('')}
        <button name="action" value="planner-quarter">Simpan rencana kuartal</button>
      </form>
    </details>
  </section>
  <section class="collection planner-extra" id="minggu-ideal">
    <h2>Minggu ideal</h2><p>Blok rutin muncul di Agenda pada hari yang sama setiap minggu.</p>${plannerSaved(params, 'routine')}
    ${plannerWeekdays.map((name, weekday) => {
      const daily = blocks.filter(block => block.weekday === weekday);
      return daily.length ? `<section><h3>${name}</h3>
        ${plannerBlockRows(daily, { action, fields: base })}
      </section>` : '';
    }).join('')}
    <details${detailOpen('routine')}><summary>Tambah blok rutin</summary>
      <form method="post" action="${action}" class="planner-form">${base}
        <label>Kegiatan<input name="title" required maxlength="160"></label>
        <label>Hari<select name="weekday">${plannerWeekdays.map((name, index) => `<option value="${index}">${name}</option>`).join('')}</select></label>
        ${plannerTimeFields()}
        <button name="action" value="planner-add-routine">Simpan blok rutin</button>
      </form>
    </details>
  </section>`;
}

function ensureWeeklyFocus(db) {
  return db.prepare(`CREATE TABLE IF NOT EXISTS workroom_weekly_focus (
    week TEXT NOT NULL,
    slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3),
    title TEXT NOT NULL,
    achieved INTEGER NOT NULL CHECK (achieved IN (0, 1)),
    goal_id INTEGER,
    task_ids TEXT NOT NULL,
    PRIMARY KEY (week, slot)
  )`).run();
}

async function saveWeeklyFocus(db, request, url) {
  const data = await request.formData();
  const week = data.get('week');
  const slot = plannerId(data.get('slot'));
  const title = String(data.get('title') ?? '').trim();
  const goal = plannerId(data.get('goal'));
  const ids = [...new Set(data.getAll('task').map(plannerId))];
  if (!validWorkroomDay(week) || new Date(week + 'T12:00:00Z').getUTCDay() !== 1 ||
      !focusSlots.includes(slot) || title.length > 160 || (data.get('goal') && !goal) || ids.includes(null)) {
    return workroomPage('<h1>Hasil mingguan belum tersimpan</h1><a href="/workroom/review/#hasil-mingguan">Kembali ke Review</a>', 400, 'review');
  }
  await ensureWeeklyFocus(db);
  const destination = saved => workroomPages.review.path + '?' + new URLSearchParams({
    day: week, [saved ? 'focus-saved' : 'focus-error']: '',
  }) + '#hasil-mingguan';
  if (['planner-carry', 'planner-reschedule', 'planner-unlink'].includes(data.get('action'))) {
    const saved = await savePlannerTaskFollowup(db, data, week, slot);
    if (saved && data.get('action') === 'planner-carry') {
      return workroomRedirect(url, plannerWeekLink(shiftPlannerDay(week, 7)), 303);
    }
    return plannerRedirect(url, workroomPages.review.path, { day: week }, 'hasil-mingguan', 'carry', saved);
  }
  if (data.get('action') === 'remove-weekly-focus') {
    await db.prepare('DELETE FROM workroom_weekly_focus WHERE week = ? AND slot = ?').bind(week, slot).run();
    return workroomRedirect(url, destination(true), 303);
  }
  if (data.get('action') !== 'weekly-focus' || !title) return workroomRedirect(url, destination(false), 303);
  const tasks = JSON.stringify(ids);
  const result = await db.prepare(`INSERT INTO workroom_weekly_focus (week, slot, title, achieved, goal_id, task_ids)
    SELECT ?, ?, ?, ?, ?, ?
    WHERE (? IS NULL OR EXISTS (SELECT 1 FROM workroom_entries WHERE id = ? AND kind = 'goal' AND status <> 'trashed'))
      AND ? = (SELECT count(*) FROM workroom_entries WHERE kind = 'task' AND status <> 'trashed' AND id IN (SELECT value FROM json_each(?)))
    ON CONFLICT(week, slot) DO UPDATE SET title = excluded.title, achieved = excluded.achieved,
      goal_id = excluded.goal_id, task_ids = excluded.task_ids RETURNING slot`)
    .bind(week, slot, title, Number(data.get('achieved') === '1'), goal, tasks, goal, goal, ids.length, tasks).first();
  return workroomRedirect(url, destination(Boolean(result)), 303);
}

async function renderWeeklyFocus(db, week, params, current) {
  await ensureWeeklyFocus(db);
  const { results } = await db.prepare('SELECT slot, title, achieved, goal_id, task_ids FROM workroom_weekly_focus WHERE week = ?').bind(week).all();
  const rows = results.map(row => ({ ...row, ids: JSON.parse(row.task_ids) }));
  const [tasks, goals] = await Promise.all([
    plannerEntries(db, 'task', rows.flatMap(row => row.ids)),
    plannerEntries(db, 'goal', rows.flatMap(row => row.goal_id ? [row.goal_id] : [])),
  ]);
  const e = escapeWorkroom;
  const byId = new Map(tasks.map(task => [task.id, task]));
  return `<section class="collection planner-weekly" id="hasil-mingguan" aria-labelledby="planner-weekly-title">
    <h2 id="planner-weekly-title">${current ? '3 Hasil Minggu Ini' : '3 Hasil Mingguan'}</h2>
    <p>Tentukan hasil yang ingin dicapai, lalu kaitkan tugas yang membantu mencapainya.</p>
    ${params.has('focus-saved') ? '<p role="status">Rencana mingguan tersimpan.</p>' : ''}
    ${params.has('focus-error') ? '<p role="alert">Hasil belum tersimpan. Periksa judul dan tugas yang dipilih.</p>' : ''}
    ${plannerSaved(params, 'carry')}
    <div class="planner-outcomes">
      ${focusSlots.map(slot => {
        const row = rows.find(item => item.slot === slot);
        const ids = row?.ids ?? [];
        const linked = ids.map(id => byId.get(id));
        const goal = goals.find(item => item.id === row?.goal_id);
        return `<section class="planner-outcome" aria-labelledby="planner-outcome-${slot}">
          <h3 id="planner-outcome-${slot}">${slot}. ${e(row?.title ?? 'Hasil belum ditentukan')}</h3>
          ${row ? `<p>${row.achieved ? 'Tercapai' : 'Belum tercapai'}${goal ? ' · ' + e(goal.title) : ''}</p>` : ''}
          ${linked.length ? `<ul class="review-list">${linked.map(task => task ?
            `<li><a href="${workroomEntryLink(task)}">${e(task.title)}</a><small>${e(workroomKinds.task.statuses[task.status])}</small>${plannerTaskFollowup(task, week, slot)}</li>` :
            '<li>Tugas sudah dihapus.</li>').join('')}</ul>` : ''}
          <details>
            <summary>${row ? 'Ubah hasil' : 'Tentukan hasil'} ${slot}</summary>
            <form method="post" action="${workroomPages.review.path}" class="planner-form">
              <input type="hidden" name="week" value="${week}"><input type="hidden" name="slot" value="${slot}">
              <label>Hasil yang ingin dicapai<input name="title" required maxlength="160" value="${e(row?.title ?? '')}"></label>
              <label>Goal<select name="goal">${plannerOptions(goals, row?.goal_id, 'Tanpa goal')}</select></label>
              <fieldset><legend>Tugas pendukung</legend>
                <div class="planner-task-picker">${tasks.filter(task => task.status !== 'done' || ids.includes(task.id)).map(task =>
                  `<label class="planner-check"><input type="checkbox" name="task" value="${task.id}"${ids.includes(task.id) ? ' checked' : ''}>${e(task.title)}</label>`).join('') || '<p>Belum ada tugas yang bisa dipilih.</p>'}</div>
              </fieldset>
              <label class="planner-check"><input type="checkbox" name="achieved" value="1"${row?.achieved ? ' checked' : ''}>Hasil tercapai</label>
              <div class="planner-actions"><button name="action" value="weekly-focus">Simpan hasil</button>
                ${row ? '<button name="action" value="remove-weekly-focus" formnovalidate>Hapus hasil</button>' : ''}</div>
            </form>
          </details>
        </section>`;
      }).join('')}
    </div>
  </section>`;
}

async function renderWorkroomReview(db, url, env, renderPage = workroomPage) {
  const e = escapeWorkroom;
  const today = workroomDay.format(new Date());
  const period = reviewPeriod(url.searchParams, today);
  const { monthly, anchor, start, end, previous } = period;
  const mode = url.searchParams.get('timeline');
  const requestedSource = url.searchParams.get('source');
  const source = ['workroom', 'google'].includes(requestedSource) ? requestedSource : 'all';
  const activityRequest = reviewActivity(db, start, end);
  const googleRequest = source !== 'workroom' && (mode === 'full' || mode === 'data')
    ? googleCalendarRange(env, start, end)
    : Promise.resolve({ entries: new Map(), status: source !== 'workroom' && googleConfigured(env) ? 'loading' : 'disabled' });
  if (mode === 'data') {
    const [{ results: activity }, google] = await Promise.all([activityRequest, googleRequest]);
    return Response.json({ html: reviewTimeline(activity, google, source) }, {
      headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  const fromSeconds = Date.parse(start + 'T00:00:00+08:00') / 1000;
  const toSeconds = Date.parse(end + 'T00:00:00+08:00') / 1000;
  const [{ results: activity }, [{ results: tasks }, { results: completed }], google] = await Promise.all([
    activityRequest,
    db.batch([
      db.prepare("SELECT id, kind, title, due FROM workroom_entries WHERE kind = 'task' AND status <> 'done' AND (due = '' OR (due >= ? AND due < ?)) ORDER BY due = '', due, id DESC")
        .bind(start, end),
      db.prepare(`SELECT task.title, event.occurred
        FROM workroom_entries AS task
        JOIN workroom_activity AS event ON event.id = (
          SELECT id FROM workroom_activity
          WHERE entry_id = task.id AND kind = 'task' AND action IN ('completed', 'reopened')
          ORDER BY occurred DESC, id DESC LIMIT 1
        )
        WHERE task.kind = 'task' AND task.status = 'done'
          AND event.action = 'completed' AND event.occurred >= ? AND event.occurred < ?
        ORDER BY event.occurred DESC, event.id DESC`).bind(fromSeconds, toSeconds),
    ]),
    googleRequest,
  ]);
  const awaitGoogle = google.status === 'loading';
  const timelineLink = timeline => {
    const params = new URLSearchParams({ period: monthly ? 'month' : 'week', day: anchor, timeline, source });
    return workroomPages.review.path + '?' + params;
  };
  const timelineUrl = timelineLink('data');
  const fullUrl = timelineLink('full');
  const label = reviewDateLabel;
  const current = today >= start && today < end;
  const created = new Set(activity.filter(item => item.kind === 'task' && item.action === 'created').map(item => item.entry_id));
  const open = tasks.filter(task => task.due || current || created.has(task.id));

  const last = new Date(Date.parse(end + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
  const href = (length, date, filter = source) => workroomPages.review.path + '?' + e(new URLSearchParams({period: length, day: date, source: filter}));
  const length = monthly ? 'month' : 'week';
  const periodLabel = monthly ? 'Bulan' : 'Minggu';
  return renderPage(`<div class="dashboard-content workroom-review">
    <div class="review-heading">
      <div><h1>Review ${monthly ? 'bulanan' : 'mingguan'}</h1><p>${label(start)} – ${label(last)} · WITA</p></div>
      <nav class="review-controls" aria-label="Jenis periode">
        <a href="${href('week', anchor)}"${monthly ? '' : ' aria-current="page"'}>Mingguan</a>
        <a href="${href('month', anchor)}"${monthly ? ' aria-current="page"' : ''}>Bulanan</a>
      </nav>
    </div>
    <nav class="review-controls" aria-label="Pilih periode">
      <a href="${href(length, previous)}" aria-label="${periodLabel} sebelumnya">${workroomIcon('arrow-left')}</a>
      <a href="${href(length, today)}">${periodLabel} ini</a>
      <a href="${href(length, end)}" aria-label="${periodLabel} berikutnya">${workroomIcon('arrow-right')}</a>
    </nav>
    ${monthly ? '' : await renderWeeklyFocus(db, start, url.searchParams, current)}
    <div class="review-task-grid">
      <section class="collection">
        <h2>Tugas selesai <span>${completed.length}</span></h2>
        ${completed.length ? '<ul class="review-list">' + completed.map(item =>
          `<li><strong>${e(item.title)}</strong><small>${label(workroomDay.format(new Date(item.occurred * 1000)))}</small></li>`).join('') + '</ul>'
          : '<p>Belum ada penyelesaian yang tercatat di periode ini.</p>'}
        <p class="review-hint">Menampilkan tugas yang masih berstatus selesai dan terakhir diselesaikan dalam periode ini. Tugas tanpa tanggal penyelesaian tercatat tidak muncul di sini.</p>
      </section>
      <section class="collection">
        <h2>Tugas belum selesai <span>${open.length}</span></h2>
        <p class="review-hint">Status saat ini, berdasarkan tenggat dalam periode dan tugas tanpa tenggat yang relevan.</p>
        ${open.length ? '<ul class="review-list">' + open.map(task =>
          `<li><a href="${workroomEntryLink(task)}">${e(task.title)}</a><small>${task.due ? label(task.due) : 'Tanpa tenggat'}</small></li>`).join('') + '</ul>'
          : '<p>Tidak ada tugas terbuka di periode ini.</p>'}
      </section>
    </div>
    <section class="collection review-timeline" id="review-timeline">
      <h2>Kegiatan dan jadwal</h2>
      <nav class="review-controls" aria-label="Sumber kegiatan">
        ${[['all', 'Semua'], ['workroom', 'Workroom'], ['google', 'Google Calendar']].map(([key, title]) =>
          `<a href="${href(length, anchor, key)}#review-timeline"${source === key ? ' aria-current="true"' : ''}>${title}</a>`).join('')}
      </nav>
      <div id="review-timeline-content" data-url="${awaitGoogle ? e(timelineUrl) : ''}">${reviewTimeline(activity, google, source)}</div>
      ${awaitGoogle ? `<p id="review-calendar-status" role="status" hidden>Memuat Google Calendar…</p>
        <noscript><p><a href="${e(fullUrl)}">Muat Google Calendar</a></p></noscript>
        <script type="application/workroom-module" data-src="/workroom-review.js"></script>` : ''}
    </section>
    ${monthly ? '' : await renderPlannerReviewExtras(db, start, anchor, url.searchParams)}
  </div>`, 200, 'review');
}

async function workroomInbox(db, data) {
  const action = data.get('action');
  if (action === 'capture') {
    const text = String(data.get('text') ?? '').trim();
    if (!text || text.length > 10000) return false;
    await db.prepare('INSERT INTO workroom_inbox (id, text) VALUES (?, ?)').bind(crypto.randomUUID(), text).run();
    return true;
  }
  const destination = data.get('destination');
  const id = data.get('id');
  if (action !== 'triage' || !['task', 'note', 'reference'].includes(destination) ||
      typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) return false;
  const remove = db.prepare('DELETE FROM workroom_inbox WHERE id = ?').bind(id);
  await ensureWorkroomActivity(db);
  await ensureWorkroomNotes(db);
  await db.batch([
    db.prepare(`INSERT INTO workroom_entries (kind, title, body, status, due, priority, note_category, note_updated)
        SELECT ?, substr(text, 1, 160), text, 'active', '', 'normal',
        (SELECT ? WHERE NOT EXISTS (SELECT 1 FROM workroom_archived_categories WHERE id = 'referensi')), ?
        FROM workroom_inbox WHERE id = ?`)
        .bind(destination === 'task' ? 'task' : 'note', destination === 'reference' ? 'referensi' : null, Date.now(), id),
    remove,
  ]);
  return true;
}

async function workroomStudySchedule(env, url, today) {
  const e = escapeWorkroom;
  const nextDay = new Date(today + 'T12:00:00Z');
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const tomorrow = nextDay.toISOString().slice(0, 10);
  const dateLabel = new Intl.DateTimeFormat('id-ID', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'});
  const source = '<a href="/ruang-belajar/#ringkasan-jadwal">Lihat di Ruang Belajar</a>';
  let content;
  try {
    const months = new Set([today.slice(0, 7), tomorrow.slice(0, 7)]);
    const files = await Promise.all([...months].map(async month => {
      const response = await env.ASSETS.fetch(new Request(new URL('/study-schedule/' + month + '.json', url)));
      if (response.status === 404) return {};
      if (!response.ok) throw new Error('Jadwal tidak tersedia');
      return response.json();
    }));
    const schedule = Object.assign({}, ...files);
    content = '<div class="today-workspace-grid workroom-study-days">' +
      [[today, 'Hari ini'], [tomorrow, 'Besok']].map(([day, label]) => {
        const sessions = schedule[day] ?? [];
        return `<section><h3>${label} <time datetime="${day}">${e(dateLabel.format(new Date(day + 'T12:00:00Z')))}</time></h3>
          ${sessions.length ? `<ul class="workroom-study-sessions">${sessions.map(item => `<li>
            <a href="${e(item.url)}">${e(item.title)}</a>
            <small>${e(item.start && item.end ? item.start + '–' + item.end : item.start || 'Jam belum tercatat')}${item.location ? ' · ' + e(item.location) : ''} · ${e(item.block)}</small>
          </li>`).join('')}</ul>` : '<p>Tidak ada sesi terjadwal.</p>'}</section>`;
      }).join('') + '</div>';
  } catch {
    content = '<p>Jadwal belum bisa dimuat.</p>';
  }
  return `<section class="collection workroom-study-schedule" aria-labelledby="workroom-study-title">
    <div class="workroom-study-heading"><h2 id="workroom-study-title">Jadwal kuliah <small>WITA</small></h2>${source}</div>
    ${content}
  </section>`;
}

async function workroomToday(request, url, env, renderPage) {
  const db = env.WORKROOM_DB;
  const today = workroomDay.format(new Date());
  const path = workroomPages.today.path;
  const mode = url.searchParams.get('agenda');
  const nextDate = new Date(today + 'T12:00:00Z');
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const tomorrow = nextDate.toISOString().slice(0, 10);
  const renderAgenda = async () => {
    const calendar = await googleCalendarRange(env, today, tomorrow);
    const events = calendar.entries.get(today) ?? [];
    const next = events.find(event => event.start <= Date.now() && event.end > Date.now() && event.time !== 'Seharian') ??
      events.find(event => event.start > Date.now());
    return (next ? `<p class="today-next"><strong>${next.start <= Date.now() ? 'Sedang berlangsung:' : 'Berikutnya:'}</strong> ${escapeWorkroom(next.time)} · ${escapeWorkroom(next.title)}</p>` : '') +
      (events.length ? `<details><summary>Semua agenda hari ini</summary>${googleAgenda(calendar, today)}</details>` : googleAgenda(calendar, today));
  };
  if (request.method === 'GET' && mode === 'data') {
    return Response.json({ html: await renderAgenda() }, {
      headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  await ensureDailyFocus(db);
  await db.prepare('CREATE TABLE IF NOT EXISTS workroom_inbox (id TEXT PRIMARY KEY, text TEXT NOT NULL)').run();
  if (request.method === 'POST') {
    const data = await request.formData();
    if (['capture', 'triage'].includes(data.get('action'))) {
      if (!await workroomInbox(db, data)) return renderPage('<h1>Entri Inbox tidak valid</h1><a href="/workroom/today/#inbox">Kembali ke Inbox</a>', 400, 'today');
      return workroomRedirect(url, path + '?captured#inbox', 303);
    }
    if (data.get('action') === 'focus') {
      const saved = await saveDailyFocus(db, data, today);
      return workroomRedirect(url, workroomOverviewUrl + (saved ? '&saved' : '&status-conflict'), 303);
    } else if (data.get('action') === 'complete' && /^[1-9]\d*$/.test(String(data.get('id')))) {
      await ensureWorkroomActivity(db);
      await db.prepare("UPDATE workroom_entries SET status = 'done' WHERE id = ? AND kind = 'task'").bind(data.get('id')).run();
    } else {
      return renderPage('<h1>Permintaan tidak valid</h1><a href="/workroom/today/">Kembali ke Hari Ini</a>', 400, 'today');
    }
    return workroomRedirect(url, path + '?saved', 303);
  }

  nextDate.setUTCDate(nextDate.getUTCDate() + 6);
  const through = nextDate.toISOString().slice(0, 10);
  const [[focus, tasks, inbox], agenda, studySchedule] = await Promise.all([
    db.batch([
      db.prepare('SELECT items FROM workroom_daily_focus WHERE day = ?').bind(today),
      db.prepare(`${datedTaskFields} WHERE task.kind = 'task' AND task.due <> '' AND task.due <= ?
        AND (task.status <> 'done' OR task.due = ? OR ${taskCompletedToday}) ORDER BY task.due, task.id DESC`).bind(through, today),
      db.prepare('SELECT id, text FROM workroom_inbox ORDER BY rowid DESC'),
    ]),
    mode === 'full' ? renderAgenda() : '',
    workroomStudySchedule(env, url, today),
  ]);
  const items = dailyFocusItems(focus.results[0]?.items).map(item => item.text);
  const e = escapeWorkroom;
  const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'UTC' })
    .format(new Date(today + 'T12:00:00Z'));
  const due = tasks.results.filter(task => task.due <= today);
  const upcoming = tasks.results.filter(task => task.due > today);
  const list = (entries, empty) => `<ul class="due-list"${entries.length ? '' : ' hidden'}>${entries.map(task => workroomDueTask(task, today, { return_to: 'today' })).join('')}</ul>
    <p data-due-empty${entries.length ? ' hidden' : ''}>${empty}</p>`;
  const deferred = googleConfigured(env) && mode !== 'full';
  return renderPage(`<div class="dashboard-content workroom-today">
    <div><h1>Hari Ini</h1><p>${e(date)} · WITA</p></div>
    ${(url.searchParams.has('saved') || url.searchParams.has('captured')) ? '<p class="save-notice" role="status">Perubahan tersimpan.</p>' : ''}
    ${url.searchParams.has('status-conflict') ? '<p class="save-notice" role="status">Status tugas sudah berubah. Periksa status terbaru.</p>' : ''}
    ${studySchedule}
    <div class="today-workspace-grid">
      <section class="collection today-focus"><h2>Fokus hari ini</h2>
        <details><summary class="today-icon" aria-label="Edit fokus" title="Edit fokus">${workroomIcon('pencil')}</summary>
        <form method="post" action="${path}">
          <input type="hidden" name="action" value="focus"><input type="hidden" name="day" value="${today}">
          ${[1, 2, 3].map(number => `<label>Fokus ${number}<input name="focus-${number}" maxlength="160" value="${e(items[number - 1])}"></label>`).join('')}
          <button>Simpan fokus</button>
        </form></details>
        ${items.some(Boolean) ? `<ol>${items.filter(Boolean).map(item => `<li>${e(item)}</li>`).join('')}</ol>` : '<p>Belum ada fokus.</p>'}
      </section>
      <section class="collection"><h2>Agenda hari ini</h2>
        <div data-workroom-deferred data-url="${deferred ? path + '?agenda=data' : ''}" data-retry="${path}?agenda=full">
          <div data-deferred-content>${agenda || (!deferred ? '<p>Google Calendar belum dikonfigurasi.</p>' : '')}</div>
          ${deferred ? `<p data-deferred-status role="status">Memuat Google Calendar…</p>
            <noscript><a href="${path}?agenda=full">Muat Google Calendar</a></noscript>` : ''}
        </div>
      </section>
      <section class="collection"><h2>Hari ini dan lewat tenggat</h2>
        ${list(due, 'Tidak ada tugas yang jatuh tempo.')}
        <a class="today-add-task" href="${workroomPages.task.path}?add=task&amp;due=${today}#add-task">${workroomIcon('plus')} Tambah tugas hari ini</a>
      </section>
      <details class="collection today-upcoming"><summary>7 hari ke depan</summary>
        ${list(upcoming, 'Tidak ada tenggat dalam 7 hari ke depan.')}
        <a href="${workroomPages.task.path}">Semua tugas</a>
      </details>
    </div>
    <section class="collection today-inbox" id="inbox"><h2>Inbox Cepat</h2>
      <details${url.searchParams.has('captured') ? ' open' : ''}>
        <summary class="today-icon" aria-label="Tambah ke Inbox" title="Tambah ke Inbox">${workroomIcon('plus')}</summary>
        <form method="post" action="${path}">
          <label>Teks atau tautan<textarea name="text" maxlength="10000" required rows="2"></textarea></label>
          <button name="action" value="capture">Simpan ke Inbox</button>
        </form>
      </details>
      ${inbox.results.length ? `<ul class="inbox-items">${inbox.results.map(item => `<li><p>${e(item.text)}</p>
        <form method="post" action="${path}">
          <input type="hidden" name="id" value="${e(item.id)}"><input type="hidden" name="action" value="triage">
          <label>Pindahkan ke<select name="destination"><option value="task">Tugas</option><option value="note">Catatan</option><option value="reference">Referensi</option></select></label>
          <button>Pindahkan</button>
        </form></li>`).join('')}</ul>` : '<p>Inbox kosong.</p>'}
    </section>
    ${deferred ? '<script type="application/workroom-module" data-src="/workroom-review.js"></script>' : ''}
  </div>`, 200, 'today');
}

const taskCompletedToday = "task.task_completed_at >= unixepoch('now', '+8 hours', 'start of day', '-8 hours')";
const datedTaskFields = `SELECT task.id, task.kind, task.title, task.status, task.due, task.priority, task.task_area,
  project.title AS project_title, (${taskCompletedToday}) AS completed_today
  FROM workroom_entries AS task LEFT JOIN workroom_entries AS project ON project.id = task.project_id AND project.kind = 'project'`;

async function ensureTaskCompletion(db) {
  for (const [name, type] of [['task_reopen_status', "TEXT NOT NULL DEFAULT 'active'"], ['task_completed_at', 'INTEGER']]) {
    const hasColumn = async () => (await db.prepare('PRAGMA table_info(workroom_entries)').all())
      .results.some(column => column.name === name);
    if (!await hasColumn()) {
      try { await db.prepare(`ALTER TABLE workroom_entries ADD COLUMN ${name} ${type}`).run(); }
      catch (error) { if (!await hasColumn()) throw error; }
    }
  }
  await db.prepare(`CREATE TRIGGER IF NOT EXISTS workroom_task_completion_on_create AFTER INSERT ON workroom_entries
    WHEN NEW.kind = 'task' AND NEW.status = 'done'
    BEGIN UPDATE workroom_entries SET task_completed_at = unixepoch() WHERE id = NEW.id; END`).run();
  await db.prepare(`CREATE TRIGGER IF NOT EXISTS workroom_task_completion_state AFTER UPDATE OF status ON workroom_entries
    WHEN NEW.kind = 'task' AND OLD.status <> NEW.status
    BEGIN
      UPDATE workroom_entries SET task_reopen_status = CASE WHEN NEW.status = 'done' THEN
        CASE WHEN OLD.status = 'doing' THEN 'doing' ELSE 'active' END ELSE task_reopen_status END,
        task_completed_at = CASE WHEN NEW.status = 'done' THEN unixepoch() ELSE NULL END
      WHERE id = NEW.id;
    END`).run();
}

async function ensureTaskArea(db) {
  const hasArea = async () => (await db.prepare("PRAGMA table_info(workroom_entries)").all()).results
    .some(column => column.name === 'task_area');
  if (await hasArea()) return;
  try {
    await db.prepare("ALTER TABLE workroom_entries ADD COLUMN task_area TEXT NOT NULL DEFAULT ''").run();
  } catch (error) {
    if (!await hasArea()) throw error;
  }
}

const projectDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' });

function projectDueDate(date) {
  return validWorkroomDay(date)
    ? `<time datetime="${date}">${projectDate.format(new Date(date + 'T12:00:00Z'))}</time>`
    : 'Tanpa tenggat';
}

function workroomProjectCard(project, tasks, edit) {
  const e = escapeWorkroom;
  const open = tasks.filter(task => task.status !== 'done');
  const upcoming = open.filter(task => validWorkroomDay(task.due)).sort((a, b) => a.due.localeCompare(b.due));
  const next = upcoming[0] ?? open[0];
  const completed = tasks.length - open.length;
  return `<article class="project-card">
    <div class="project-card-heading">
      <h2>${e(project.title)}</h2>
      <span class="project-status">${workroomKinds.project.statuses[project.status]}</span>
    </div>
    <p class="project-due">Target proyek · ${projectDueDate(project.due)}</p>
    <div class="project-metrics">
      <div><span>Progres</span><strong>${completed} dari ${tasks.length} tugas selesai</strong>
        ${tasks.length ? `<progress aria-label="Progres ${e(project.title)}" value="${completed}" max="${tasks.length}"></progress>` : ''}</div>
      <div><span>Tenggat tugas terdekat</span><strong>${projectDueDate(upcoming[0]?.due)}</strong></div>
    </div>
    <div class="project-next">${next ? `<span>Tugas berikutnya</span>
      <a href="${workroomEntryLink(next)}#workspace">${e(next.title)}</a>` :
      `<p>${tasks.length ? 'Semua tugas sudah selesai.' : 'Belum ada tugas di proyek ini.'}</p>`}</div>
    <details id="entry-${project.id}"${edit === String(project.id) ? ' open' : ''}>
      <summary aria-label="Edit proyek ${e(project.title)}">Edit proyek</summary>
      ${workroomForm('project', project, [])}
    </details>
  </article>`;
}

const workroomDriveCategories = {
  proyek: 'Proyek', akademik: 'Akademik', 'tbm-cs': 'TBM-Cs', 'tugas-akhir': 'Tugas Akhir', lainnya: 'Lainnya',
};

async function ensureWorkroomDriveShortcuts(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS workroom_drive_shortcuts (
    id INTEGER PRIMARY KEY, title TEXT NOT NULL, href TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'lainnya'
  )`).run();
  const hasCategory = async () => (await db.prepare('PRAGMA table_info(workroom_drive_shortcuts)').all())
    .results.some(column => column.name === 'category');
  if (!await hasCategory()) {
    try {
      await db.prepare("ALTER TABLE workroom_drive_shortcuts ADD COLUMN category TEXT NOT NULL DEFAULT 'lainnya'").run();
    } catch (error) {
      if (!await hasCategory()) throw error;
    }
  }
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS workroom_shortcut_categories (
      id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE, active INTEGER NOT NULL DEFAULT 1
    )`),
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS workroom_shortcut_category_name ON workroom_shortcut_categories(name) WHERE active = 1'),
    ...Object.entries(workroomDriveCategories).map(([id, name]) =>
      db.prepare('INSERT OR IGNORE INTO workroom_shortcut_categories (id, name) VALUES (?, ?)').bind(id, name)),
  ]);
}

async function readWorkroomDriveShortcuts(db) {
  await ensureWorkroomDriveShortcuts(db);
  const [links, groups] = await db.batch([
    db.prepare('SELECT id, title, href, category FROM workroom_drive_shortcuts ORDER BY id'),
    db.prepare('SELECT id, name FROM workroom_shortcut_categories WHERE active = 1 ORDER BY rowid'),
  ]);
  return { items: links.results, categories: groups.results };
}

async function saveWorkroomDriveShortcut(db, request, url, page) {
  await ensureWorkroomDriveShortcuts(db);
  const data = await request.formData();
  const get = key => String(data.get(key) ?? '').trim();
  const action = url.searchParams.get('drive');
  const id = get('id');
  const category = get('category') || 'lainnya';
  const destination = page === 'drive' ? workroomPages.drive.path + '?' : workroomOverviewUrl + '&';
  const redirect = status => workroomRedirect(url, destination + 'drive=' + status + '#pintasan-drive', 303);
  const validId = /^[1-9][0-9]{0,14}$/.test(id);
  if (action === 'delete') {
    if (!validId) return redirect('invalid');
    const result = await db.prepare('DELETE FROM workroom_drive_shortcuts WHERE id = ?').bind(Number(id)).run();
    return redirect(result.meta.changes ? 'deleted' : 'invalid');
  }
  if (action === 'category-add' || action === 'category-rename') {
    const name = get('name');
    if (!name || name.length > 60 || (action === 'category-rename' && !get('category'))) return redirect('invalid');
    const result = action === 'category-add'
      ? await db.prepare('INSERT OR IGNORE INTO workroom_shortcut_categories (id, name) VALUES (?, ?)').bind('custom-' + crypto.randomUUID(), name).run()
      : await db.prepare('UPDATE OR IGNORE workroom_shortcut_categories SET name = ? WHERE id = ? AND active = 1').bind(name, category).run();
    return redirect(result.meta.changes ? 'category-saved' : 'category-invalid');
  }
  if (action === 'category-delete') {
    if (!get('category') || category === 'lainnya') return redirect('invalid');
    const active = await db.prepare('SELECT id FROM workroom_shortcut_categories WHERE id = ? AND active = 1').bind(category).first();
    if (!active) return redirect('invalid');
    await db.batch([
      db.prepare('UPDATE workroom_drive_shortcuts SET category = ? WHERE category = ?').bind('lainnya', category),
      db.prepare('UPDATE workroom_shortcut_categories SET active = 0 WHERE id = ?').bind(category),
    ]);
    return redirect('category-deleted');
  }
  const title = get('title');
  const href = get('href');
  const link = URL.canParse(href) ? new URL(href) : null;
  if (action !== 'save' || !title || title.length > 100 || !href || href.length > 2048 ||
      !link || !['http:', 'https:'].includes(link.protocol) || link.username || link.password || (id && !validId)) {
    return redirect('invalid');
  }
  const activeCategory = 'EXISTS (SELECT 1 FROM workroom_shortcut_categories WHERE id = ? AND active = 1)';
  const result = id
    ? await db.prepare(`UPDATE workroom_drive_shortcuts SET title = ?, href = ?, category = ? WHERE id = ? AND ${activeCategory}`)
      .bind(title, link.href, category, Number(id), category).run()
    : await db.prepare(`INSERT INTO workroom_drive_shortcuts (title, href, category) SELECT ?, ?, ? WHERE ${activeCategory}`)
      .bind(title, link.href, category, category).run();
  return redirect(result.meta.changes ? 'saved' : 'invalid');
}

function renderWorkroomDriveShortcuts({ items: results, categories: groups }, url, fullPage = false) {
  const e = escapeWorkroom;
  const path = fullPage ? workroomPages.drive.path : WORKROOM;
  const form = (item = {}) => `<form method="post" action="${path}?drive=save">
    <input type="hidden" name="id" value="${e(item.id)}">
    <label>Nama pintasan<input name="title" required maxlength="100" value="${e(item.title)}"></label>
    <label>URL tautan<input name="href" type="url" required maxlength="2048" value="${e(item.href)}"></label>
    <label>Kategori<select name="category">${groups.map(({id: key, name: label}) =>
      `<option value="${e(key)}"${key === (item.category ?? 'lainnya') ? ' selected' : ''}>${e(label)}</option>`).join('')}</select></label>
    <button>Simpan pintasan</button>
  </form>`;
  const remove = item => `<form class="shortcut-delete" method="post" action="${path}?drive=delete">
    <input type="hidden" name="id" value="${e(item.id)}">
    <button type="submit" aria-label="Hapus pintasan ${e(item.title)}">${workroomIcon('trash')} Hapus pintasan</button>
  </form>`;
  const categoryEdit = ({ key, label }) => `<details class="shortcut-category-edit">
    <summary aria-label="Kelola kategori ${e(label)}">${workroomIcon('pencil')} Kelola kategori</summary>
    <form method="post" action="${path}?drive=category-rename">
      <input type="hidden" name="category" value="${e(key)}">
      <label>Nama kategori<input name="name" maxlength="60" required value="${e(label)}"></label>
      <button>Simpan kategori</button>
    </form>
    ${key === 'lainnya' ? '' : `<form class="shortcut-delete" method="post" action="${path}?drive=category-delete">
      <input type="hidden" name="category" value="${e(key)}">
      <p>Pintasan di kategori ini akan dipindahkan ke ${e(groups.find(group => group.id === 'lainnya')?.name ?? 'Lainnya')}.</p>
      <button>Hapus kategori</button>
    </form>`}
  </details>`;
  const list = items => items.length ? '<ul class="shortcut-list">' + items.map(item => {
    const domain = URL.canParse(item.href) ? new URL(item.href).hostname : '';
    return `<li>
      ${workroomDriveLink(item, `${workroomIcon('link')}<span class="shortcut-label"><strong>${e(item.title)}</strong>${domain ? `<small>${e(domain)}</small>` : ''}</span>${workroomIcon('external-link')}`)}
      <details class="shortcut-edit">
        <summary aria-label="Edit pintasan ${e(item.title)}" title="Edit pintasan">${workroomIcon('pencil')}</summary>
        ${form(item)}${remove(item)}
      </details>
    </li>`;
  }).join('') + '</ul>' : '<p>Belum ada pintasan.</p>';
  const status = url.searchParams.get('drive');
  const feedback = `${status === 'saved' ? '<p role="status">Pintasan tersimpan.</p>' : ''}
    ${status === 'invalid' ? '<p role="alert">Periksa nama, kategori, dan URL HTTP atau HTTPS.</p>' : ''}
    ${status === 'deleted' ? '<p role="status">Pintasan dihapus.</p>' : ''}
    ${status === 'category-saved' ? '<p role="status">Kategori tersimpan.</p>' : ''}
    ${status === 'category-deleted' ? '<p role="status">Kategori dihapus. Pintasan dipindahkan.</p>' : ''}
    ${status === 'category-invalid' ? '<p role="alert">Nama kategori sudah digunakan atau kategori tidak tersedia.</p>' : ''}`;
  const add = `<details><summary>Tambah pintasan</summary>${form()}</details>`;
  if (fullPage) {
    const categories = groups.map(({id: key, name: label}) =>
      ({ key, label, items: results.filter(item => item.category === key) }));
    return `<div class="dashboard-content workroom-drive" id="pintasan-drive">
      <div class="workroom-drive-toolbar">
        <div class="workroom-drive-title">
          <span>${workroomIcon('link')}</span>
          <h1>Pintasan Link</h1>
        </div>
        <details class="workroom-drive-add">
          <summary>${workroomIcon('plus')} Tambah pintasan</summary>
          ${form()}
        </details>
        <details class="workroom-drive-add"><summary>${workroomIcon('plus')} Tambah kategori</summary>
          <form method="post" action="${path}?drive=category-add">
            <label>Nama kategori<input name="name" maxlength="60" required></label><button>Tambah kategori</button>
          </form>
        </details>
        ${feedback}
      </div>
      <div><a class="overview-text-action" href="${driveBrowserLink()}">Buka Drive Saya</a></div>
      <div class="workroom-drive-browser">
        <nav class="workroom-drive-index" aria-label="Kategori pintasan">
          ${categories.map(({ key, label, items }) => `<a href="#drive-${key}">
            <span>${e(label)}</span><small aria-label="${items.length} pintasan">${items.length}</small>
          </a>`).join('')}
        </nav>
        <div class="workroom-drive-groups">
          ${categories.map(({ key, label, items }) =>
            `<section class="workroom-drive-group" id="drive-${key}" aria-labelledby="drive-label-${key}">
              <div class="shortcut-category-heading"><h2 id="drive-label-${key}">${e(label)}</h2>${categoryEdit({ key, label })}</div>
              ${list(items)}
            </section>`).join('')}
        </div>
      </div>
    </div>`;
  }
  return `<section class="collection recent-notes" id="pintasan-drive">
    <h2>Pintasan Link</h2>
    ${feedback}
    ${list(results)}
    ${add}
    <a href="${workroomPages.drive.path}">Lihat kategori pintasan</a>
  </section>`;
}

async function renderWorkroom(db, page, url, env, renderPage, driveShortcuts = []) {
  const e = escapeWorkroom;
  const params = url.searchParams;
  const edit = params.get('edit');
  if (page === 'home' && edit) {
    const selected = await db.prepare("SELECT id, kind FROM workroom_entries WHERE id = ? AND status <> 'trashed'").bind(edit).first();
    if (selected && String(selected.id) === edit) return workroomRedirect(url, workroomEntryLink(selected));
  }
  if (page === 'home' && params.get('add') === 'task') {
    return workroomRedirect(url, workroomPages.task.path + '?add=task#add-task');
  }
  let entries, counts;
  if (page === 'home') {
    await ensureWorkroomNotes(db);
    const [tasks, notes, totals] = await db.batch([
      db.prepare(`${datedTaskFields} WHERE task.kind = 'task' AND task.due <> '' ORDER BY task.id DESC`),
      db.prepare("SELECT id, kind, title, body FROM workroom_entries WHERE kind = 'note' AND status <> 'trashed' ORDER BY note_updated DESC, id DESC LIMIT 3"),
      db.prepare(`SELECT
        COUNT(CASE WHEN kind = 'task' AND status <> 'done' THEN 1 END) AS tasks,
        COUNT(CASE WHEN kind = 'project' AND status = 'active' THEN 1 END) AS projects,
        COUNT(CASE WHEN kind = 'goal' AND status = 'active' THEN 1 END) AS goals,
        COUNT(CASE WHEN kind = 'note' AND status <> 'trashed' THEN 1 END) AS notes
        FROM workroom_entries`),
    ]);
    entries = [...tasks.results, ...notes.results];
    counts = totals.results[0];
  } else if (page === 'task') {
    await ensureTaskArea(db);
    ({ results: entries } = await db.prepare(`SELECT id, kind, title, status, due, priority, project_id, task_area,
      CASE WHEN kind = 'task' AND CAST(id AS TEXT) = ? THEN body END AS body
      FROM workroom_entries WHERE kind IN ('task', 'project') ORDER BY id DESC`).bind(edit).all());
  } else {
    ({ results: entries } = await db.prepare(`SELECT id, kind, title, status, due, priority, project_id,
      CASE WHEN kind = ? THEN body END AS body
      FROM workroom_entries WHERE kind IN (?, 'project') AND status <> 'trashed' ORDER BY id DESC`).bind(page, page).all());
  }
  const projectTasks = page === 'project'
    ? (await db.prepare("SELECT id, kind, title, status, due, project_id FROM workroom_entries WHERE kind = 'task' AND project_id IS NOT NULL ORDER BY id").all()).results
    : [];
  const areas = [...new Map(['Akademik', 'TBM-Cs', 'Website', ...entries.map(entry => entry.task_area).filter(Boolean)]
    .map(name => [name.toLowerCase(), name])).values()].sort((a, b) => a.localeCompare(b, 'id'));
  const notice = params.has('status-conflict') ? '<p class="save-notice" role="status">Status tugas sudah berubah. Periksa status terbaru.</p>'
    : params.has('saved') ? '<p class="save-notice" role="status">Perubahan tersimpan.</p>' : '';
  const projects = entries.filter(entry => entry.kind === 'project');
  const measures = new Map();
  if (page === 'goal') {
    await ensurePlannerMeasures(db);
    const { results } = await db.prepare('SELECT goal_id, unit, target, progress FROM workroom_goal_measures').all();
    for (const measure of results) measures.set(measure.goal_id, measure);
  }
  const collection = kind => {
    if (kind === 'project') {
      return `<section class="project-list" id="project" aria-label="Daftar proyek">
        <details class="collection project-add add-entry" id="add-project"${params.get('add') === 'project' ? ' open' : ''}>
          <summary>${workroomIcon('plus')} Tambah proyek</summary>
          ${workroomForm('project', null, [])}
        </details>
        ${projects.length ? `<div class="project-grid">${projects.map(project =>
          workroomProjectCard(project, projectTasks.filter(task => task.project_id === project.id), edit)).join('')}</div>`
          : '<p>Belum ada proyek.</p>'}
      </section>`;
    }
    const { title, statuses } = workroomKinds[kind];
    return `<section class="collection" id="${kind}">
      <details class="add-entry" id="add-${kind}"${params.get('add') === kind ? ' open' : ''}>
        <summary>Tambah ${title.toLowerCase()}</summary>${workroomForm(kind, null, projects, false, kind === 'task' && validWorkroomDay(params.get('due')) ? params.get('due') : '', areas.find(name => name === params.get('area')) || '')}
      </details>
      ${kind === 'task' ? '' : entries.filter(entry => entry.kind === kind).map(entry =>
        `<details id="entry-${entry.id}"${params.get('edit') === String(entry.id) ? ' open' : ''}>
          <summary>${e(entry.title)} <small>${statuses[entry.status]}${entry.due ? ' · ' + e(entry.due) : ''}</small></summary>
          ${workroomForm(kind, entry, projects)}
          ${kind === 'goal' ? renderPlannerMeasure(entry, measures.get(entry.id), params.get('edit') === String(entry.id) ? params : new URLSearchParams()) : ''}
        </details>`).join('')}
    </section>`;
  };
  if (page !== 'home') {
    return renderPage(`<div class="dashboard-content">${page === 'note' ? `<div class="notes-head"><h1>Catatan</h1>
      <a class="notes-private-link" href="${workroomPages.privateNotes.path}" aria-label="Catatan Rahasia">${workroomIcon('lock')}<span>Catatan Rahasia</span></a></div>` : `<h1>${workroomPages[page].title}</h1>`}
      ${['task', 'project'].includes(page) ? `<nav class="workspace-tools" aria-label="Kelola tugas">
        <a href="${workroomPages.task.path}"${page === 'task' ? ' aria-current="true"' : ''}>Daftar tugas</a>
        <a href="${workroomPages.project.path}"${page === 'project' ? ' aria-current="true"' : ''}>Proyek</a></nav>` : ''}
      ${page === 'task' ? `<datalist id="task-areas">${areas.map(name => `<option value="${e(name)}"></option>`).join('')}</datalist>` : ''}
      ${notice}${collection(page)}${page === 'task' ? workroomWorkspace(entries, params, areas) + '<script type="application/workroom-module" data-src="/workroom-task-detail.js"></script><script type="application/workroom-module" data-src="/workroom-quick-check.js"></script>' : ''}</div>`, 200, page);
  }

  const selectedDay = params.get('day');
  const today = workroomDay.format(new Date());
  const day = validWorkroomDay(selectedDay) ? selectedDay : today;
  const showGoogle = googleConfigured(env);
  const fullCalendar = params.get('calendar') === 'full';
  const fullExams = params.get('exams') === 'full';
  const [google, studySchedule, exams, plannerAgenda] = await Promise.all([
    fullCalendar ? googleMonth(env, day) : { entries: new Map(), status: 'disabled' },
    workroomStudySchedule(env, url, today),
    fullExams || !showGoogle ? workroomUpcomingExams(env, today) : null,
    renderPlannerAgenda(db, day, params),
  ]);
  const tasks = entries.filter(entry => entry.kind === 'task' && entry.due)
    .sort((a, b) => a.due.localeCompare(b.due));
  const isDue = entry => day === today ? entry.due <= today : entry.due === day;
  const due = tasks.filter(entry => isDue(entry) && (day !== today || entry.status !== 'done' || entry.due === today || entry.completed_today));
  const openDue = due.filter(entry => entry.status !== 'done').length;
  const dueIds = new Set(due.map(task => task.id));
  const taskContext = { return_to: 'home', day, calendar: fullCalendar ? 'full' : '' };
  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: workroomTimeZone }).format(now);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: workroomTimeZone, hour: '2-digit', hourCycle: 'h23' }).format(now));
  const greetings = { morning: 'Good morning, Faisal!', afternoon: 'Good afternoon, Faisal!', night: 'Good night, Faisal!' };
  const period = hour < 6 || hour >= 18 ? 'night' : hour < 12 ? 'morning' : 'afternoon';
  return renderPage(`<div class="dashboard-content overview-shell">
      ${notice}
      <header class="overview-header">
        <div class="overview-title">
          <h1>Ringkasan</h1>
          <a class="overview-text-action" href="#agenda">Lihat agenda</a>
        </div>
        <form class="capture" method="post" action="${WORKROOM}" aria-label="Catat cepat">
          <input type="hidden" name="action" value="save"><input type="hidden" name="priority" value="normal">
          <select aria-label="Jenis entri" name="kind"><option value="task">Tugas</option><option value="note">Catatan</option></select>
          <input name="title" aria-label="Judul entri baru" placeholder="Apa yang ingin kamu catat?" required maxlength="160">
          <button type="submit">Catat</button>
        </form>
      </header>
      <section class="overview-greeting" aria-labelledby="overview-greeting-title">
        <svg class="today-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3 5.3 18.7"/></svg>
        <time datetime="${today}">${e(dateLabel)} · WITA</time>
        <h2 id="overview-greeting-title" data-workroom-greeting data-morning="${greetings.morning}" data-afternoon="${greetings.afternoon}" data-night="${greetings.night}">${greetings[period]}</h2>
      </section>
      <script type="application/workroom-module" data-src="/workroom-greeting.js"></script>
      <div class="overview calendar-agenda${fullCalendar ? '' : ' calendar-switchable'}" id="agenda" data-day="${day}" data-today="${today}" data-google="${showGoogle}"${fullCalendar ? ' data-calendar-full' : ''}>
        <section class="collection overview-calendar" aria-labelledby="overview-calendar-title">
          <div class="overview-card-heading"><h2 id="overview-calendar-title">Kalender</h2>
            ${fullCalendar ? '' : `<form class="calendar-month-switch" method="get" action="${WORKROOM}#agenda">
              <input type="hidden" name="day" value="${day}"><input type="hidden" name="calendar" value="full">
              <button type="submit" data-toggle-month aria-expanded="false" aria-controls="overview-month">Lihat bulan</button>
            </form>`}</div>
          ${workroomCalendar(day, tasks.filter(task => task.status !== 'done'), today, google.entries, fullCalendar)}
          <template id="calendar-tasks">${tasks.filter(entry => !dueIds.has(entry.id)).map(entry => workroomDueTask(entry, today, taskContext)).join('')}</template>
          <script type="application/workroom-module" data-src="/workroom-calendar.js"></script>
          <section class="agenda" aria-label="Agenda tanggal terpilih">
            <div class="agenda-heading"><h2>${e(reviewDateLabel(day))}</h2></div>
            ${params.get('google') === 'error' ? '<p role="status">Izin Google Calendar belum tersimpan.</p>' : ''}
            <div id="calendar-google" aria-live="polite">${fullCalendar ? googleAgenda(google, day) : ''}</div>
            ${showGoogle && !fullCalendar ? `<noscript><p><a href="${WORKROOM}?day=${day}&amp;calendar=full#agenda">Muat Google Calendar</a></p></noscript>` : ''}
          </section>
        </section>
        ${fullCalendar ? '' : `<a class="overview-text-action overview-mobile-tasks" href="#overview-tasks"><span data-mobile-due-count>${openDue ? openDue + ' tugas terbuka' : 'Tidak ada tugas terbuka'}</span> ${workroomIcon('chevron-right')}</a>`}
        <div class="overview-agenda-list">
          ${studySchedule}
          <section class="collection overview-exams" id="ujian-terdekat" aria-labelledby="workroom-exams-title"
            ${exams === null ? 'data-workroom-deferred data-lazy data-url="/workroom/?exams=data" data-retry="/workroom/?view=overview&amp;exams=full#ujian-terdekat"' : ''}>
            <div class="workroom-study-heading"><h2 id="workroom-exams-title">Ujian terdekat</h2><small>Google Calendar · 30 hari</small></div>
            <div data-deferred-content>${exams ?? ''}</div>
            ${exams === null ? `<p data-deferred-status role="status">Memuat jadwal ujian…</p>
            <noscript><p><a href="${workroomOverviewUrl}&amp;exams=full#ujian-terdekat">Muat jadwal ujian</a></p></noscript>
            <script type="application/workroom-module" data-src="/workroom-review.js"></script>` : ''}
          </section>
          <section id="overview-tasks" tabindex="-1" class="collection overview-tasks agenda-tasks" aria-labelledby="overview-task-heading">
            <div class="overview-card-heading">
              <div><h2 id="overview-task-heading">Tugas</h2><p data-overview-task-date>${day === today ? 'Hari ini dan lewat tenggat' : e(reviewDateLabel(day))}</p></div>
              <a class="overview-icon-link" href="${workroomPages.task.path}?add=task#add-task" aria-label="Tambah tugas" title="Tambah tugas">${workroomIcon('plus')}</a>
            </div>
            <ul class="due-list"${due.length ? '' : ' hidden'}>${due.map(entry => workroomDueTask(entry, today, taskContext)).join('')}</ul>
            <div class="agenda-empty"${due.length ? ' hidden' : ''}>
              <p role="status">Tidak ada tugas jatuh tempo.</p>
              <a class="overview-text-action" href="${workroomPages.task.path}">Lihat semua tugas</a>
            </div>
          </section>
          <section class="collection planner-extra" id="sesi-fokus" aria-labelledby="planner-agenda-title">
            <h2 id="planner-agenda-title">Blok waktu di Agenda</h2>
            ${plannerAgenda}
          </section>
        </div>
        <div class="dashboard-stats">
          <a href="${workroomPages.task.path}"><span>${workroomIcon('checklist')} Tugas terbuka</span><strong data-overview-open-count>${counts.tasks}</strong></a>
          <a href="${workroomPages.project.path}"><span>${workroomIcon('folder')} Proyek aktif</span><strong>${counts.projects}</strong></a>
          <a href="${workroomPages.note.path}"><span>${workroomIcon('file-text')} Catatan</span><strong>${counts.notes}</strong></a>
          <a href="${workroomPages.goal.path}"><span>${workroomIcon('target')} Goals aktif</span><strong>${counts.goals}</strong></a>
        </div>
        <section class="collection recent-notes"><h2>Catatan terbaru</h2>
          ${entries.some(entry => entry.kind === 'note') ? '<ul>' + entries.filter(entry => entry.kind === 'note').slice(0,3).map(note => {
            const preview = notePreview(note.body);
            return `<li><a href="${workroomEntryLink(note)}"><strong>${e(note.title)}</strong>${preview ? '<small>' + e(preview) + '</small>' : ''}</a></li>`;
          }).join('') + '</ul>' : '<p>Catatan pertama bisa kamu tulis lewat kolom di atas.</p>'}
          <a href="${workroomPages.note.path}">Semua catatan</a>
        </section>
        ${renderWorkroomDriveShortcuts(driveShortcuts, url)}
      </div>
    </div>`, 200, page);
}

const builtInNoteCategories = { belajar: 'Belajar', ide: 'Ide', pribadi: 'Pribadi', referensi: 'Referensi' };

async function ensureWorkroomNotes(db) {
  const columns = async () => (await db.prepare('PRAGMA table_info(workroom_entries)').all()).results;
  const current = await columns();
  for (const [name, type] of [['note_category', 'TEXT'], ['note_updated', 'INTEGER'], ['note_pinned', 'INTEGER NOT NULL DEFAULT 0'], ['note_create_key', 'TEXT']]) {
    if (current.some(column => column.name === name)) continue;
    try {
      await db.prepare(`ALTER TABLE workroom_entries ADD COLUMN ${name} ${type}`).run();
    } catch (error) {
      if (!(await columns()).some(column => column.name === name)) throw error;
    }
  }
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS workroom_note_categories (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE)'),
    db.prepare('CREATE TABLE IF NOT EXISTS workroom_archived_categories (id TEXT PRIMARY KEY)'),
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS workroom_note_create_key ON workroom_entries (note_create_key)'),
  ]);
}

const workroomNoteFields = `id, kind, title, body,
  CASE WHEN note_category IN (SELECT id FROM workroom_archived_categories) THEN NULL ELSE note_category END AS category,
  note_updated AS updated, note_pinned AS pinned`;

function workroomNoteSelection(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function readWorkroomNotes(db, selectedId) {
  const [notes, trash, customCategories, archived] = await db.batch([
    db.prepare(`SELECT ${workroomNoteFields} FROM workroom_entries WHERE kind = 'note' AND status <> 'trashed' ORDER BY id DESC`),
    db.prepare("SELECT id, title FROM workroom_entries WHERE kind = 'note' AND status = 'trashed' ORDER BY id DESC"),
    db.prepare('SELECT id, name FROM workroom_note_categories ORDER BY name'),
    db.prepare('SELECT id FROM workroom_archived_categories'),
  ]);
  const hidden = new Set(archived.results.map(row => row.id));
  const categories = [...Object.entries(builtInNoteCategories).map(([id, name]) => ({ id, name })), ...customCategories.results];
  const selected = notes.results.find(note => note.id === selectedId) ?? notes.results[0];
  return {
    notes: notes.results.map(({ body, ...note }) => ({
      ...note, preview: notePreview(body), ...(note.id === selected?.id ? { body } : {}),
    })), trash: trash.results,
    categories: categories.filter(category => !hidden.has(category.id)),
    archivedCategories: categories.filter(category => hidden.has(category.id)),
  };
}

async function workroomNotesData(request, db, url) {
  const reply = (value, status = 200) => Response.json(value, {status, headers: {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  }});
  await ensureWorkroomNotes(db);
  if (request.method === 'GET') {
    if (url.searchParams.has('body')) {
      const id = workroomNoteSelection(url.searchParams.get('body'));
      const note = id && await db.prepare("SELECT body FROM workroom_entries WHERE id = ? AND kind = 'note' AND status <> 'trashed'").bind(id).first();
      return note ? reply(note) : reply({error:'Catatan tidak ditemukan.'}, 404);
    }
    if (url.searchParams.has('q')) {
      const query = url.searchParams.get('q').trim().toLocaleLowerCase('id');
      if (!query || query.length > 512) return reply({ ids: [] });
      const { results } = await db.prepare("SELECT id, body FROM workroom_entries WHERE kind = 'note' AND status <> 'trashed'").all();
      return reply({ ids: results.filter(({ body }) =>
        body.toLocaleLowerCase('id').includes(query) || notePreview(body, Infinity).toLocaleLowerCase('id').includes(query)
      ).map(note => note.id) });
    }
    return reply(await readWorkroomNotes(db, workroomNoteSelection(url.searchParams.get('edit'))));
  }
  let data;
  try { data = await request.json(); } catch { return reply({error:'Permintaan tidak valid.'}, 400); }
  if (!data || typeof data !== 'object') return reply({error:'Permintaan tidak valid.'}, 400);
  if (['pin', 'delete', 'restore'].includes(data.action)) {
    if (!Number.isSafeInteger(data.id) || data.id < 1 ||
        (data.action === 'pin' && typeof data.pinned !== 'boolean')) {
      return reply({error:'Permintaan catatan tidak valid.'}, 400);
    }
    let note;
    if (data.action === 'pin') {
      note = await db.prepare("UPDATE workroom_entries SET note_pinned = ? WHERE id = ? AND kind = 'note' AND status <> 'trashed' RETURNING id, note_pinned AS pinned")
        .bind(Number(data.pinned), data.id).first();
    } else if (data.action === 'delete') {
      note = await db.prepare("UPDATE workroom_entries SET status = 'trashed' WHERE id = ? AND kind = 'note' RETURNING id, title")
        .bind(data.id).first();
    } else {
      note = await db.prepare(`UPDATE workroom_entries SET status = 'active' WHERE id = ? AND kind = 'note' AND status = 'trashed' RETURNING ${workroomNoteFields}`)
        .bind(data.id).first();
    }
    return note ? reply(note) : reply({error:'Catatan tidak ditemukan atau sudah dipulihkan.'}, 404);
  }
  if (data.action === 'delete-category' || data.action === 'restore-category') {
    const id = data.id;
    if (typeof id !== 'string' || (!Object.hasOwn(builtInNoteCategories, id) && !/^custom-[a-f0-9-]{36}$/.test(id))) {
      return reply({error:'Kategori tidak valid.'}, 400);
    }
    const name = builtInNoteCategories[id] ?? (await db.prepare('SELECT name FROM workroom_note_categories WHERE id = ?').bind(id).first())?.name;
    if (!name) return reply({error:'Kategori tidak ditemukan.'}, 404);
    if (data.action === 'delete-category') {
      await db.prepare('INSERT OR IGNORE INTO workroom_archived_categories (id) VALUES (?)').bind(id).run();
      return reply({ id, name });
    }
    const [, notes] = await db.batch([
      db.prepare('DELETE FROM workroom_archived_categories WHERE id = ?').bind(id),
      db.prepare("SELECT id FROM workroom_entries WHERE kind = 'note' AND status <> 'trashed' AND note_category = ?").bind(id),
    ]);
    return reply({ id, name, notes: notes.results.map(note => note.id) });
  }
  if (data.action === 'category') {
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    if (!name || name.length > 40) return reply({error:'Nama kategori tidak valid.'}, 400);
    if (['Semua', 'Tanpa kategori', ...Object.values(builtInNoteCategories)].some(label => label.toLowerCase() === name.toLowerCase())) {
      return reply({error:'Nama kategori sudah dipakai. Jika dihapus, pulihkan dari Sampah.'}, 409);
    }
    const id = 'custom-' + crypto.randomUUID();
    const result = await db.prepare('INSERT OR IGNORE INTO workroom_note_categories (id, name) VALUES (?, ?)').bind(id, name).run();
    return result.meta.changes ? reply({id, name}, 201) : reply({error:'Kategori sudah ada. Jika dihapus, pulihkan dari Sampah.'}, 409);
  }
  const {id, title, body, category, baseUpdated} = data;
  if (data.action !== 'save' || (id !== null && (!Number.isSafeInteger(id) || id < 1)) ||
      (id !== null && baseUpdated !== null && (!Number.isSafeInteger(baseUpdated) || baseUpdated < 0)) ||
      typeof title !== 'string' || !title.trim() || title.length > 160 || typeof body !== 'string' || body.length > (readBlockNote(body) ? 100000 : 10000) ||
      typeof category !== 'string' || category.length > 50) return reply({error:'Periksa judul, isi, dan kategori.'}, 400);
  const custom = category !== 'none' && !Object.hasOwn(builtInNoteCategories, category);
  const categoryCheck = '(NOT ? OR EXISTS (SELECT 1 FROM workroom_note_categories WHERE id = ?)) AND NOT EXISTS (SELECT 1 FROM workroom_archived_categories WHERE id = ?)';

  const updated = Date.now();
  const values = [title.trim(), body, category, updated];
  if (id === null && data.createKey !== undefined) {
    if (typeof data.createKey !== 'string' || !/^[a-f0-9-]{36}$/.test(data.createKey)) {
      return reply({error:'Identitas draf tidak valid.'}, 400);
    }
    const saved = await db.prepare(`INSERT INTO workroom_entries
      (title, body, note_category, note_updated, note_create_key, kind, status, due, priority)
      SELECT ?, ?, ?, ?, ?, 'note', 'active', '', 'normal' WHERE ${categoryCheck}
      ON CONFLICT(note_create_key) DO UPDATE SET title = excluded.title, body = excluded.body,
        note_category = excluded.note_category, note_updated = excluded.note_updated
      WHERE workroom_entries.status <> 'trashed'
      RETURNING id`).bind(...values, data.createKey, Number(custom), category, category).first();
    if (!saved) return reply({error:'Catatan atau kategori sudah berubah. Muat ulang halaman.'}, 409);
    return reply({id:saved.id, kind:'note', title:title.trim(), body, category, updated});
  }
  if (id === null) {
    const result = await db.prepare(`INSERT INTO workroom_entries (title, body, note_category, note_updated, kind, status, due, priority)
      SELECT ?, ?, ?, ?, 'note', 'active', '', 'normal' WHERE ${categoryCheck}`).bind(...values, Number(custom), category, category).run();
    if (!result.meta.changes) return reply({error:'Kategori sudah berubah. Muat ulang halaman.'}, 409);
    return reply({id:result.meta.last_row_id, kind:'note', title:title.trim(), body, category, updated});
  }

  const saved = await db.prepare(`UPDATE workroom_entries SET title = ?, body = ?, note_category = CASE
        WHEN ? = 'none' AND note_category IN (SELECT id FROM workroom_archived_categories) THEN note_category ELSE ? END,
        note_updated = max(?, COALESCE(note_updated, 0) + 1)
      WHERE id = ? AND kind = 'note' AND status <> 'trashed' AND note_updated IS ? AND (${categoryCheck})
      RETURNING note_updated AS updated`)
    .bind(title.trim(), body, category, category, updated, id, baseUpdated, Number(custom), category, category).first();
  if (!saved) return reply({error:'Catatan atau kategori sudah berubah di sesi lain. Salin draf sebelum memuat ulang.'}, 409);
  return reply({id, kind:'note', title:title.trim(), body, category, updated:saved.updated});
}

function workroomRedirect(url, target, status = 302) {
  return new Response(null, { status, headers: { ...privateHeaders, Location: new URL(target, url).href } });
}

const workroomImageLimit = 1024 * 1024;

async function workroomImage(request, url, db) {
  const id = url.pathname.slice((WORKROOM + 'images/').length);
  const headers = { ...privateHeaders, 'Content-Type': 'image/webp', 'Cross-Origin-Resource-Policy': 'same-origin' };
  if (request.method === 'GET' && /^[a-f0-9]{64}$/.test(id)) {
    const image = await db.prepare('SELECT bytes FROM workroom_images WHERE id = ?').bind(id).first()
      .catch(error => {
        if (!String(error).includes('no such table: workroom_images')) throw error;
        return null;
      });
    return new Response(image ? new Uint8Array(image.bytes) : null, { status: image ? 200 : 404, headers });
  }
  const reply = (value, status) => Response.json(value, {
    status, headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  });
  if (request.method !== 'POST' || id || request.headers.get('Origin') !== url.origin ||
      request.headers.get('Content-Type') !== 'image/webp') {
    return reply({ error: 'Permintaan gambar tidak valid.' }, 400);
  }
  if (Number(request.headers.get('Content-Length')) > workroomImageLimit) {
    return reply({ error: 'Gambar terlalu besar.' }, 413);
  }
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: 'Gambar kosong.' }, 400);
  const buffer = new Uint8Array(workroomImageLimit);
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > buffer.length) {
      await reader.cancel();
      return reply({ error: 'Gambar terlalu besar.' }, 413);
    }
    buffer.set(value, size);
    size += value.length;
  }
  const bytes = buffer.slice(0, size);
  const header = new DataView(bytes.buffer);
  if (size < 20 || header.getUint32(0) !== 0x52494646 || header.getUint32(8) !== 0x57454250 ||
      header.getUint32(4, true) !== size - 8) {
    return reply({ error: 'Format gambar tidak valid.' }, 400);
  }
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const key = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
  await db.prepare('CREATE TABLE IF NOT EXISTS workroom_images (id TEXT PRIMARY KEY, bytes BLOB NOT NULL)').run();
  await db.prepare(`INSERT OR IGNORE INTO workroom_images (id, bytes)
    SELECT ?, ? WHERE (SELECT COALESCE(SUM(length(bytes)), 0) FROM workroom_images) + ? <= 104857600`)
    .bind(key, bytes.buffer, size).run();
  const stored = await db.prepare('SELECT id FROM workroom_images WHERE id = ?').bind(key).first();
  if (!stored) return reply({ error: 'Penyimpanan gambar Workroom penuh.' }, 507);
  return reply({ url: WORKROOM + 'images/' + key }, 201);
}

const attachmentLimit = 10000000;
const attachmentChunkSize = 1000000;

const attachmentPreviewTypes = {
  pdf: 'application/pdf', jpeg: 'image/jpeg', jpg: 'image/jpeg',
  png: 'image/png', gif: 'image/gif', webp: 'image/webp',
};
const attachmentDownloadTypes = new Set('doc docx odt rtf txt md csv tsv xls xlsx ods ppt pptx odp zip mp3 m4a wav mp4 mov heic'.split(' '));

function validAttachmentPreview(type, bytes) {
  const header = new TextDecoder().decode(bytes.subarray(0, 12));
  if (type === 'application/pdf') return /^%PDF-\d\.\d/.test(header);
  if (type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value);
  if (type === 'image/gif') return /^GIF8[79]a/.test(header);
  if (type === 'image/webp') return header.startsWith('RIFF') && header.slice(8) === 'WEBP';
  return true;
}

async function workroomAttachment(request, url, db, kind) {
  const match = /^\d+$/.exec(url.searchParams.get('attachment') ?? url.searchParams.get('pdf'));
  const reply = (value, status = 200) => Response.json(value, {
    status, headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  });
  if (!match) return reply({ error: 'Entri tidak ditemukan.' }, 404);
  const id = Number(match[0]);
  if (!Number.isSafeInteger(id)) return reply({ error: 'Entri tidak ditemukan.' }, 404);
  const upload = request.method === 'POST';
  const removing = request.method === 'DELETE';
  if (!upload && !removing && request.method !== 'GET') return reply({ error: 'Metode tidak didukung.' }, 405);
  if ((upload || removing) && request.headers.get('Origin') !== url.origin) return reply({ error: 'Permintaan ditolak.' }, 403);
  const fileId = url.searchParams.get('file');
  if (fileId !== null && !/^(legacy|[a-f0-9-]{36})$/.test(fileId)) return reply({ error: 'Lampiran tidak ditemukan.' }, 404);
  await db.prepare(`CREATE TABLE IF NOT EXISTS workroom_task_pdfs (
    task_id INTEGER PRIMARY KEY REFERENCES workroom_entries(id) ON DELETE CASCADE,
    name TEXT NOT NULL, bytes BLOB NOT NULL
  )`).run();
  // Keep existing PDF rows and their URLs compatible with the attachment store.
  const { results: columns } = await db.prepare('PRAGMA table_info(workroom_task_pdfs)').all();
  if (!columns.some(column => column.name === 'media_type')) {
    try {
      await db.prepare("ALTER TABLE workroom_task_pdfs ADD COLUMN media_type TEXT NOT NULL DEFAULT 'application/pdf'").run();
    } catch (error) {
      if (!/duplicate column name: media_type/i.test(String(error))) throw error;
    }
  }
  await db.prepare(`CREATE TABLE IF NOT EXISTS workroom_task_pdf_chunks (
    task_id INTEGER NOT NULL REFERENCES workroom_task_pdfs(task_id) ON DELETE CASCADE,
    part INTEGER NOT NULL, bytes BLOB NOT NULL, uploaded_at TEXT NOT NULL,
    PRIMARY KEY (task_id, part)
  )`).run();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS workroom_attachments (
      id TEXT PRIMARY KEY, entry_id INTEGER NOT NULL REFERENCES workroom_entries(id) ON DELETE CASCADE,
      name TEXT NOT NULL, media_type TEXT NOT NULL, uploaded_at TEXT NOT NULL
    )`),
    db.prepare('CREATE INDEX IF NOT EXISTS workroom_attachments_entry ON workroom_attachments (entry_id)'),
    db.prepare(`CREATE TABLE IF NOT EXISTS workroom_attachment_chunks (
      file_id TEXT NOT NULL REFERENCES workroom_attachments(id) ON DELETE CASCADE,
      part INTEGER NOT NULL, bytes BLOB NOT NULL, PRIMARY KEY (file_id, part)
    )`),
  ]);
  const visibleEntry = await db.prepare("SELECT id FROM workroom_entries WHERE id = ? AND kind = ? AND status <> 'trashed'").bind(id, kind).first();
  if (!visibleEntry) return reply({ error: 'Entri tidak ditemukan.' }, 404);
  if (removing) {
    if (!fileId) return reply({ error: 'Lampiran tidak ditemukan.' }, 404);
    const deletion = fileId === 'legacy'
      ? db.prepare(`DELETE FROM workroom_task_pdfs WHERE task_id = ? AND EXISTS (
          SELECT 1 FROM workroom_entries WHERE id = ? AND kind = ? AND status <> 'trashed')`).bind(id, id, kind)
      : db.prepare(`DELETE FROM workroom_attachments WHERE id = ? AND entry_id = ? AND EXISTS (
          SELECT 1 FROM workroom_entries WHERE id = ? AND kind = ? AND status <> 'trashed')`).bind(fileId, id, id, kind);
    const result = await deletion.run();
    return result.meta.changes ? reply({ removed: true }) : reply({ error: 'Lampiran tidak ditemukan.' }, 404);
  }
  if (!upload) {
    if (!url.searchParams.has('preview') && !url.searchParams.has('download')) {
      const { results: files } = await db.prepare(`SELECT 'legacy' AS id, p.name, p.media_type, c.uploaded_at,
          COALESCE((SELECT SUM(length(bytes)) FROM workroom_task_pdf_chunks WHERE task_id = p.task_id), length(p.bytes)) AS size
        FROM workroom_task_pdfs p LEFT JOIN workroom_task_pdf_chunks c ON c.task_id = p.task_id AND c.part = 0
        JOIN workroom_entries t ON t.id = p.task_id WHERE t.id = ? AND t.kind = ? AND t.status <> 'trashed'
        UNION ALL
        SELECT a.id, a.name, a.media_type, a.uploaded_at,
          (SELECT SUM(length(bytes)) FROM workroom_attachment_chunks WHERE file_id = a.id) AS size
        FROM workroom_attachments a
        JOIN workroom_entries t ON t.id = a.entry_id WHERE t.id = ? AND t.kind = ? AND t.status <> 'trashed'
        ORDER BY uploaded_at, id`).bind(id, kind, id, kind).all();
      return reply({ files });
    }
    const query = !fileId || fileId === 'legacy'
      ? db.prepare(`SELECT p.name, p.media_type, COALESCE(c.bytes, p.bytes) AS bytes
          FROM workroom_task_pdfs p JOIN workroom_entries t ON t.id = p.task_id
          LEFT JOIN workroom_task_pdf_chunks c ON c.task_id = p.task_id
          WHERE p.task_id = ? AND t.kind = ? AND t.status <> 'trashed' ORDER BY c.part`).bind(id, kind)
      : db.prepare(`SELECT a.name, a.media_type, c.bytes FROM workroom_attachments a
          JOIN workroom_entries t ON t.id = a.entry_id JOIN workroom_attachment_chunks c ON c.file_id = a.id
          WHERE a.id = ? AND t.id = ? AND t.kind = ? AND t.status <> 'trashed' ORDER BY c.part`).bind(fileId, id, kind);
    const { results } = await query.all();
    if (!results.length) return reply({ error: 'Lampiran tidak ditemukan.' }, 404);
    const { name, media_type: mediaType } = results[0];
    const inline = !url.searchParams.has('download') && Object.values(attachmentPreviewTypes).includes(mediaType);
    const filename = encodeURIComponent(name.toWellFormed()).replace(/['()*]/g,
      character => '%' + character.charCodeAt(0).toString(16).toUpperCase());
    return new Response(new Blob(results.map(row => new Uint8Array(row.bytes))), { headers: {
      ...privateHeaders,
      'Content-Type': inline ? mediaType : 'application/octet-stream',
      'Content-Disposition': (inline ? 'inline' : 'attachment') + "; filename*=UTF-8''" + filename,
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'; base-uri 'none'",
    } });
  }

  const name = (url.searchParams.get('name') || '').replace(/[\x00-\x1f\x7f/\\]/g, '_').trim();
  if (!name || name.length > 255) return reply({ error: 'Nama file tidak valid atau terlalu panjang.' }, 400);
  const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase();
  const mediaType = Object.hasOwn(attachmentPreviewTypes, extension) ? attachmentPreviewTypes[extension] : null;
  if (!mediaType && !attachmentDownloadTypes.has(extension)) return reply({ error: 'Format file belum didukung.' }, 415);
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: 'File kosong.' }, 400);
  const buffer = new Uint8Array(attachmentLimit);
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > buffer.length) {
      await reader.cancel();
      return reply({ error: 'Ukuran file maksimal 10 MB.' }, 413);
    }
    buffer.set(value, size);
    size += value.length;
  }
  const bytes = buffer.slice(0, size);
  if (!size) return reply({ error: 'File kosong.' }, 400);
  if (mediaType && !validAttachmentPreview(mediaType, bytes)) {
    return reply({ error: 'Isi file tidak cocok dengan formatnya.' }, 415);
  }
  const uploadedAt = new Date().toISOString();
  const newId = crypto.randomUUID();
  const storedType = mediaType ?? 'application/octet-stream';
  const statements = [
    db.prepare(`INSERT INTO workroom_attachments (id, entry_id, name, media_type, uploaded_at)
      SELECT ?, id, ?, ?, ? FROM workroom_entries WHERE id = ? AND kind = ? AND status <> 'trashed'
      AND (SELECT COUNT(*) FROM workroom_attachments WHERE entry_id = workroom_entries.id)
        + (SELECT COUNT(*) FROM workroom_task_pdfs WHERE task_id = workroom_entries.id) < 3
      RETURNING id`).bind(newId, name, storedType, uploadedAt, id, kind),
  ];
  for (let offset = 0; offset < size; offset += attachmentChunkSize) {
    statements.push(db.prepare(`INSERT INTO workroom_attachment_chunks (file_id, part, bytes)
      SELECT id, ?, ? FROM workroom_attachments WHERE id = ?`)
      .bind(offset / attachmentChunkSize, bytes.slice(offset, offset + attachmentChunkSize).buffer, newId));
  }
  const [stored] = await db.batch(statements);
  return stored.results[0] ? reply({ id: newId, name, media_type: storedType, uploaded_at: uploadedAt, size }, 201)
    : reply({ error: 'Lampiran penuh atau entri sudah tidak tersedia. Maksimal 3 file.' }, 409);
}

const privateNotesCookie = '__Secure-workroom-private-notes';
const privateNotesLifetime = 300;
const privateNotesEncoder = new TextEncoder();

function privateNotesReply(renderPage, content, status = 200) {
  return renderPage(`<div class="dashboard-content"><a class="private-notes-back" href="${workroomPages.note.path}">${workroomIcon('arrow-left')} Catatan</a><h1>Catatan Rahasia</h1>${content}</div>`, status, 'privateNotes');
}

function privateNotesHex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function privateNotesKey(secret, purpose, algorithm, usages) {
  const key = await crypto.subtle.importKey('raw', privateNotesEncoder.encode(secret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({
    name: 'HKDF', hash: 'SHA-256', salt: privateNotesEncoder.encode('workroom-private-notes-v1'),
    info: privateNotesEncoder.encode(purpose),
  }, key, algorithm, false, usages);
}

async function workroomPrivateNotes(request, url, env, renderPage) {
  const { WORKROOM_PRIVATE_NOTES_PASSWORD: password, WORKROOM_PRIVATE_NOTES_KEY: secret, WORKROOM_DB: db } = env;
  const path = workroomPages.privateNotes.path;
  if (typeof password !== 'string' || password.length < 8 ||
      typeof secret !== 'string' || !/^[a-f0-9]{64}$/i.test(secret)) {
    return privateNotesReply(renderPage, '<p>Catatan Rahasia terkunci sampai sandi dan kunci penyimpanan dikonfigurasi.</p>', 503);
  }
  const e = escapeWorkroom;
  const now = Math.floor(Date.now() / 1000);
  const form = request.method === 'POST' ? await request.formData() : null;
  const action = form?.get('action');
  const cookie = request.headers.get('Cookie')?.match(/(?:^|; *)__Secure-workroom-private-notes=([a-f0-9]{64})(?:;|$)/)?.[1];
  const hashToken = async token => privateNotesHex(await crypto.subtle.digest('SHA-256', privateNotesEncoder.encode(token)));
  const tokenHash = cookie ? await hashToken(cookie) : '';
  const redirect = (token = '', seconds = 0) => {
    const headers = new Headers(privateHeaders);
    headers.set('Location', new URL(path, url).href);
    headers.set('Set-Cookie',
      `${privateNotesCookie}=${token}; Path=${path}; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`);
    return new Response(null, { status: 303, headers });
  };
  const locked = (message = '', status = 200) => privateNotesReply(renderPage, `<section class="collection private-notes-panel">
    ${message ? `<p role="alert">${e(message)}</p>` : ''}
    <form method="post" action="${path}">
      <input type="hidden" name="action" value="unlock">
      <label>Sandi Catatan Rahasia<input type="password" name="password" required maxlength="200" autocomplete="off"></label>
      <button>Buka Catatan Rahasia</button>
    </form></section>`, status);

  if (!tokenHash && action !== 'unlock') {
    return locked(form ? 'Sesi terkunci. Buka kembali halaman sebelum menyimpan.' : '', form ? 401 : 200);
  }

  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS workroom_private_notes (id TEXT PRIMARY KEY, payload BLOB NOT NULL, iv BLOB NOT NULL, updated INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS workroom_private_sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL, access_hash TEXT NOT NULL, config_hash TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS workroom_private_attempts (window INTEGER PRIMARY KEY, attempts INTEGER NOT NULL)'),
  ]);
  const accessHash = await hashToken(request.headers.get('Cf-Access-Jwt-Assertion'));
  const authKey = await privateNotesKey(secret, 'authentication', { name: 'HMAC', hash: 'SHA-256' }, ['sign', 'verify']);
  const signature = await crypto.subtle.sign('HMAC', authKey, privateNotesEncoder.encode(password));
  const configHash = privateNotesHex(signature);

  if (action === 'lock') {
    if (tokenHash) await db.prepare('DELETE FROM workroom_private_sessions WHERE token = ?').bind(tokenHash).run();
    return redirect();
  }
  if (action === 'unlock') {
    const attempt = form.get('password');
    if (typeof attempt !== 'string' || !attempt || attempt.length > 200) return locked('Masukkan sandi yang valid.', 400);
    const window = Math.floor(now / 300);
    const [,, rate] = await db.batch([
      db.prepare('DELETE FROM workroom_private_sessions WHERE expires <= ?').bind(now),
      db.prepare('DELETE FROM workroom_private_attempts WHERE window < ?').bind(window),
      db.prepare(`INSERT INTO workroom_private_attempts (window, attempts) VALUES (?, 1)
        ON CONFLICT(window) DO UPDATE SET attempts = attempts + 1 RETURNING attempts`).bind(window),
    ]);
    if ((rate.results[0]?.attempts ?? Infinity) > 5) return locked('Terlalu banyak percobaan. Coba lagi dalam beberapa menit.', 429);
    if (!await crypto.subtle.verify('HMAC', authKey, signature, privateNotesEncoder.encode(attempt))) {
      return locked('Sandi salah.', 401);
    }
    const token = privateNotesHex(crypto.getRandomValues(new Uint8Array(32)));
    await db.prepare('INSERT INTO workroom_private_sessions (token, expires, access_hash, config_hash) VALUES (?, ?, ?, ?)')
      .bind(await hashToken(token), now + privateNotesLifetime, accessHash, configHash).run();
    return redirect(token, privateNotesLifetime);
  }

  const session = tokenHash && await db.prepare(`SELECT expires FROM workroom_private_sessions
    WHERE token = ? AND expires > ? AND access_hash = ? AND config_hash = ?`)
    .bind(tokenHash, now, accessHash, configHash).first();
  if (!session) return locked(form ? 'Sesi terkunci. Buka kembali halaman sebelum menyimpan.' : '', form ? 401 : 200);

  const cipher = await privateNotesKey(secret, 'encryption', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']);
  const aes = (id, iv) => ({ name: 'AES-GCM', iv, additionalData: privateNotesEncoder.encode(id) });
  const validId = value => typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value);
  if (form) {
    const id = form.get('id') || crypto.randomUUID();
    const title = form.get('title');
    const body = form.get('body');
    if (action !== 'save' || !validId(id) || typeof title !== 'string' || !title.trim() || title.length > 160 ||
        typeof body !== 'string' || body.length > 10000) return privateNotesReply(renderPage, '<p>Periksa judul dan panjang isi catatan.</p>', 400);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const payload = await crypto.subtle.encrypt(aes(id, iv), cipher, privateNotesEncoder.encode(JSON.stringify({ title: title.trim(), body })));
    await db.prepare(`INSERT INTO workroom_private_notes (id, payload, iv, updated) VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, iv = excluded.iv, updated = excluded.updated`)
      .bind(id, payload, iv.buffer, now).run();
    return new Response(null, { status: 303, headers: { ...privateHeaders, Location: path + '?edit=' + id } });
  }
  const { results } = await db.prepare('SELECT id, payload, iv FROM workroom_private_notes ORDER BY updated DESC, id').all();
  const notes = await Promise.all(results.map(async row => {
    const plain = await crypto.subtle.decrypt(aes(row.id, new Uint8Array(row.iv)), cipher, new Uint8Array(row.payload));
    return { ...JSON.parse(new TextDecoder().decode(plain)), id: row.id };
  }));
  const selected = notes.find(note => note.id === url.searchParams.get('edit'));
  return privateNotesReply(renderPage, `<div data-private-notes-expires="${session.expires}">
    <form method="post" action="${path}"><button name="action" value="lock">Kunci sekarang</button></form>
    <div class="today-workspace-grid">
      <section class="collection"><h2>Daftar catatan</h2><a href="${path}">${workroomIcon('plus')} Catatan baru</a>
        ${notes.length ? '<ul>' + notes.map(note => `<li><a href="${path}?edit=${e(note.id)}">${e(note.title)}</a></li>`).join('') + '</ul>' : '<p>Belum ada catatan rahasia.</p>'}
      </section>
      <section class="collection"><h2>${selected ? 'Edit catatan' : 'Catatan baru'}</h2>
        <form method="post" action="${path}" autocomplete="off">
          <input type="hidden" name="action" value="save"><input type="hidden" name="id" value="${e(selected?.id)}">
          <label>Judul<input name="title" required maxlength="160" value="${e(selected?.title)}"></label>
          <label>Isi catatan<textarea name="body" rows="12" maxlength="10000">${e(selected?.body)}</textarea></label>
          <button>Simpan</button>
        </form>
      </section>
    </div>
  </div><script type="application/workroom-module" data-src="/workroom-private-notes.js"></script>`);
}

async function handleWorkroom(request, env, url) {
  if (!env.WORKROOM_ACCESS_AUD || !env.WORKROOM_OWNER_EMAIL ||
      !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.WORKROOM_ACCESS_ISSUER || '') || !env.WORKROOM_DB) {
    return workroomPage('<h1>Workroom</h1><p>Workroom sedang disiapkan.</p>', 503);
  }
  if (!await isWorkroomOwner(request, env)) {
    return workroomPage('<h1>Workroom privat</h1><p>Akses hanya tersedia untuk akun pemilik.</p>', 403);
  }
  if (url.pathname.startsWith(WORKROOM + 'images/')) return workroomImage(request, url, env.WORKROOM_DB);
  if (request.method === 'GET' && (url.pathname === WORKROOM + 'google-calendar/' ||
      (url.pathname === WORKROOM && url.searchParams.get('google') === 'connect'))) {
    return connectWorkroomGoogle(request, env, url);
  }
  if (request.method === 'GET' && (url.pathname === WORKROOM + 'google-drive/' ||
      (url.pathname === drivePath && url.searchParams.get('drive-auth') === 'connect'))) {
    return connectWorkroomGoogle(request, env, url, true);
  }
  const path = url.pathname.endsWith('/') ? url.pathname : url.pathname + '/';
  const page = Object.keys(workroomPages).find(key => workroomPages[key].path === path);
  if (!page) return workroomPage('<h1>Halaman tidak ditemukan</h1>', 404);
  if (url.pathname !== path) return workroomRedirect(url, path + url.search, 308);
  if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) {
    return workroomPage('<h1>Permintaan ditolak</h1>', 403);
  }
  const attachmentRoute = (['task', 'note'].includes(page) && url.searchParams.has('attachment')) ||
    (page === 'task' && url.searchParams.has('pdf'));
  if (request.method !== 'GET' && request.method !== 'POST' && !(attachmentRoute && request.method === 'DELETE')) {
    return workroomPage('<h1>Metode tidak didukung</h1>', 405);
  }

  const db = env.WORKROOM_DB;
  const renderPage = workroomPage;
  if ((page === 'home' || page === 'drive') && request.method === 'POST' && ['save', 'delete', 'category-add', 'category-rename', 'category-delete'].includes(url.searchParams.get('drive'))) {
    return saveWorkroomDriveShortcut(db, request, url, page);
  }
  if (page === 'drive') {
    if (url.searchParams.has('browser')) return workroomGoogleDrive(request, url, env);
    if (request.method !== 'GET') return workroomPage('<h1>Metode tidak didukung</h1>', 405);
    return workroomPage(renderWorkroomDriveShortcuts(await readWorkroomDriveShortcuts(db), url, true), 200, page);
  }

  if (page === 'privateNotes') return workroomPrivateNotes(request, url, env, renderPage);

  if (page === 'settings') {
    if (request.method === 'POST' && url.searchParams.get('comments') === 'moderate') {
      return moderateStudyComment(request, env.COMMENTS_DB);
    }
    if (request.method !== 'GET') return workroomPage('<h1>Metode tidak didukung</h1>', 405);
    const moderation = env.COMMENTS_DB ? await renderStudyModeration(env.COMMENTS_DB, url.searchParams.get('comment')) : '';
    return renderPage(`<div class="dashboard-content">
      <h1>Pengaturan</h1>
      <fieldset class="collection workroom-themes">
        <legend>Tema aplikasi</legend>
        <div class="workroom-theme-grid">
          ${[['graphite', 'Grafit'], ['midnight', 'Midnight'], ['blue', 'Biru'], ['light', 'Terang']].map(([theme, title]) => `
            <label class="workroom-theme-option" data-preview="${theme}">
              <input type="radio" name="workroom-theme" value="${theme}"${theme === 'graphite' ? ' checked' : ''}>
              <span class="workroom-theme-swatch" aria-hidden="true"></span>
              <span>${title}</span>
            </label>`).join('')}
        </div>
      </fieldset>
      <fieldset class="collection workroom-themes">
        <legend>Font Workroom</legend>
        <div class="workroom-theme-grid">
          ${[['inter', 'Inter'], ['mona', 'Mona Sans'], ['jakarta', 'Plus Jakarta Sans']].map(([font, title]) => `
            <label class="workroom-theme-option">
              <input type="radio" name="workroom-font" value="${font}"${font === 'inter' ? ' checked' : ''}>
              <span>${title}</span>
            </label>`).join('')}
        </div>
      </fieldset>
      ${moderation}
    </div>`, 200, page);
  }

  if (page === 'home' && request.method === 'GET' && url.searchParams.get('exams') === 'data') {
    return Response.json({ html: await workroomUpcomingExams(env, workroomDay.format(new Date())) }, {
      headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  if (page === 'home' && request.method === 'GET' && url.searchParams.has('calendar-data')) {
    const day = url.searchParams.get('calendar-data');
    if (!validWorkroomDay(day)) {
      return Response.json({ error: 'Tanggal tidak valid.' }, {
        status: 400, headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    return workroomCalendarData(env, day);
  }

  const ensureEntries = async () => {
    await db.prepare(`CREATE TABLE IF NOT EXISTS workroom_entries (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL,
    due TEXT NOT NULL,
    priority TEXT NOT NULL,
    project_id INTEGER REFERENCES workroom_entries(id) ON DELETE SET NULL,
    note_category TEXT,
    note_updated INTEGER,
    note_pinned INTEGER NOT NULL DEFAULT 0
  )`).run();
    if (['home', 'today', 'task'].includes(page)) {
      await ensureTaskArea(db);
      await ensureTaskCompletion(db);
    }
  };
  if (attachmentRoute) {
    await ensureEntries();
    return workroomAttachment(request, url, db, page);
  }
  const renderNotes = async () => {
    await ensureWorkroomNotes(db);
    const notes = escapeWorkroom(JSON.stringify(await readWorkroomNotes(db, workroomNoteSelection(url.searchParams.get('edit')))));
    return `<div id="view" aria-busy="true">Memuat catatan…</div><p id="note-status" role="status"></p><div hidden id="workroom-notes-data">${notes}</div><noscript>Aktifkan JavaScript untuk membuka editor. <a href="?basic">Buka daftar catatan dasar</a></noscript><script type="application/workroom-module" data-src="/workroom-notes.js"></script>`;
  };
  if (request.method === 'GET' && !url.search && ['task', 'note', 'review'].includes(page)) {
    return streamWorkroomPage(page, async () => {
      await ensureEntries();
      if (page === 'note') return renderNotes();
      if (page === 'review') {
        await ensureWorkroomActivity(db);
        return renderWorkroomReview(db, url, env, content => content);
      }
      return renderWorkroom(db, page, url, env, content => content);
    });
  }
  await ensureEntries();
  if (page === 'home' && request.method === 'GET' && !url.search) {
    return workroomRedirect(url, workroomOverviewUrl);
  }
  if (page === 'today') {
    if (request.method === 'GET') return workroomRedirect(url, workroomOverviewUrl);
    return workroomToday(request, url, env, renderPage);
  }
  if (page === 'review' && request.method === 'POST') {
    return url.searchParams.get('planner') === 'review'
      ? savePlannerReview(db, await request.formData(), url) : saveWeeklyFocus(db, request, url);
  }
  if (page === 'goal' && request.method === 'POST' && url.searchParams.get('planner') === 'measure') {
    return savePlannerMeasure(db, await request.formData(), url);
  }
  if (page === 'home' && request.method === 'POST' && url.searchParams.get('planner') === 'session') {
    const data = await request.formData();
    const saved = await savePlannerBlock(db, data, false);
    const day = data.get('day');
    return plannerRedirect(url, WORKROOM, validWorkroomDay(day) ? { day } : {}, 'sesi-fokus', 'session', saved);
  }
  if (page === 'home' && request.method === 'GET' && url.searchParams.has('planner-day')) {
    const day = url.searchParams.get('planner-day');
    if (!validWorkroomDay(day)) return new Response(null, { status: 400, headers: privateHeaders });
    return new Response(await renderPlannerAgenda(db, day, url.searchParams), { headers: privateHeaders });
  }
  if (request.method === 'POST' || page === 'review') await ensureWorkroomActivity(db);
  if (page === 'review') return renderWorkroomReview(db, url, env, renderPage);
  if ((page === 'home' || page === 'note') && url.searchParams.has('notes-data')) {
    return workroomNotesData(request, db, url);
  }
  if (request.method === 'GET') {
    if (page === 'home' && url.searchParams.has('notes')) {
      url.searchParams.delete('notes');
      return workroomRedirect(url, workroomPages.note.path + url.search);
    }
    if (page === 'note' && !url.searchParams.has('basic')) {
      return renderPage(await renderNotes(), 200, page);
    }
    return renderWorkroom(db, page, url, env, renderPage, page === 'home' ? await readWorkroomDriveShortcuts(db) : []);
  }

  const data = await request.formData();
  const get = key => String(data.get(key) ?? '').trim();
  const id = get('id') ? Number(get('id')) : null;
  const kind = get('kind');
  const invalid = () => workroomPage('<h1>Data belum valid</h1><p>Kembali ke formulir untuk memeriksa isian.</p>', 400);
  if (!Object.hasOwn(workroomKinds, kind) || (page !== 'home' && page !== kind) || (id !== null && (!Number.isSafeInteger(id) || id < 1))) return invalid();

  if (get('action') === 'status' && kind === 'task' && id) {
    const status = get('status');
    const expected = get('expected');
    const reopening = status === 'reopen';
    if ((!reopening && !Object.hasOwn(workroomKinds.task.statuses, status)) ||
        (reopening && expected !== 'done') ||
        (expected && !Object.hasOwn(workroomKinds.task.statuses, expected))) return invalid();
    const task = await db.prepare(`UPDATE workroom_entries SET status = CASE WHEN ? = 'reopen' THEN task_reopen_status ELSE ? END
      WHERE id = ? AND kind = 'task' AND (? = '' OR status = ?) RETURNING due, status`)
      .bind(status, status, id, expected, expected).first();
    if (request.headers.get('Accept') === 'application/json') {
      return Response.json(task ? { status: task.status } : { error: expected ? 'Status tugas telah berubah. Muat ulang halaman.' : 'Tugas tidak ditemukan.' }, {
        status: task ? 200 : expected ? 409 : 404,
        headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    if (get('return_to') === 'today') return workroomRedirect(url, workroomOverviewUrl + (task ? '&saved' : '&status-conflict'), 303);
    if (get('return_to') === 'home') {
      const day = get('day');
      const query = new URLSearchParams({ view: 'overview', [task ? 'saved' : 'status-conflict']: '' });
      if (validWorkroomDay(day)) query.set('day', day);
      if (get('calendar') === 'full') query.set('calendar', 'full');
      return workroomRedirect(url, WORKROOM + '?' + query + '#agenda', 303);
    }
    const query = new URLSearchParams({[task ? 'saved' : 'status-conflict']: '', view: workroomTaskView(get('view') || 'table')});
    if (Object.hasOwn(workroomKinds.task.statuses, get('filter'))) query.set('status', get('filter'));
    if (get('area')) query.set('area', get('area'));
    let anchor = 'workspace';
    if (query.get('view') === 'daily') {
      if (task) anchor = 'tasks-' + (validWorkroomDay(task.due) ? task.due : 'undated');
    }
    return new Response(null, { status: 303, headers: { ...privateHeaders, Location: workroomPages.task.path + '?' + query + '#' + anchor } });
  } else if (get('action') === 'complete' && kind === 'task' && id) {
    await db.prepare("UPDATE workroom_entries SET status = 'done' WHERE id = ? AND kind = 'task'").bind(id).run();
  } else if (get('action') === 'delete' && id) {
    if (kind === 'note') {
      await db.prepare("UPDATE workroom_entries SET status = 'trashed' WHERE id = ? AND kind = 'note'").bind(id).run();
    } else {
      await db.prepare('DELETE FROM workroom_entries WHERE id = ? AND kind = ?').bind(id, kind).run();
    }
  } else if (get('action') === 'save') {
    const title = get('title');
    let body = get('body');
    if (kind === 'note' && id) {
      const existing = await db.prepare("SELECT body FROM workroom_entries WHERE id = ? AND kind = 'note'").bind(id).first();
      if (readBlockNote(existing?.body)) body = existing.body;
    }
    const status = get('status') || 'active';
    const due = kind === 'note' ? '' : get('due');
    const priority = kind === 'task' ? get('priority') : 'normal';
    const project = kind !== 'project' && get('project_id') ? Number(get('project_id')) : null;
    if (!title || title.length > 160 || body.length > (['note', 'task'].includes(kind) && readBlockNote(body) ? 100000 : 10000) || !Object.hasOwn(workroomKinds[kind].statuses, status) ||
        !['normal', 'high'].includes(priority) ||
        (due && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !Number.isFinite(Date.parse(due)) ||
          new Date(due).toISOString().slice(0, 10) !== due))) return invalid();
    if (project !== null && (!Number.isSafeInteger(project) || project < 1 ||
        !await db.prepare("SELECT id FROM workroom_entries WHERE id = ? AND kind = 'project'").bind(project).first())) return invalid();

    const area = kind === 'task' && data.has('task_area') ? get('task_area').replace(/\s+/g, ' ') : null;
    if (area && area.length > 60) return invalid();
    await ensureTaskArea(db);
    await ensureWorkroomNotes(db);
    const noteUpdated = kind === 'note' ? Date.now() : null;
    const values = [title, body, status, due, priority, project, area, noteUpdated];
    if (id) {
      const autosave = kind === 'task' && get('autosave') === '1';
      const preserveStatus = autosave && get('preserve_status') === '1';
      const result = await db.prepare(`UPDATE workroom_entries SET title = ?, body = ?,
        status = CASE WHEN ? = 1 THEN status ELSE ? END, due = ?, priority = ?, project_id = ?,
        task_area = COALESCE(?, task_area),
        note_updated = CASE WHEN kind = 'note' THEN max(?, COALESCE(note_updated, 0) + 1) ELSE note_updated END WHERE id = ? AND kind = ? AND status <> 'trashed' RETURNING status`)
        .bind(title, body, Number(preserveStatus), status, due, priority, project, area, noteUpdated, id, kind).first();
      if (autosave) {
        return Response.json({ saved: Boolean(result), status: result?.status }, {
          status: result ? 200 : 404,
          headers: { ...privateHeaders, 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
    } else {
      await db.prepare("INSERT INTO workroom_entries (title, body, status, due, priority, project_id, task_area, note_updated, kind) VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, ''), ?, ?)")
        .bind(...values, kind).run();
    }
  } else return invalid();

  if (page === 'home') return workroomRedirect(url, workroomOverviewUrl + '&saved', 303);
  const query = new URLSearchParams({saved: ''});
  if (page === 'note') query.set('basic', '');
  if (id && get('action') === 'save') query.set('edit', id);
  return workroomRedirect(url, path + '?' + query, 303);
}

const COMMENTS_PATH = '/api/study-comments';
const FORMSPREE_URL = 'https://formspree.io/f/xrpqaorq';

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

const commentSchema = /* BUILD_COMMENT_SCHEMA */ [];

async function withStudyCommentSchema(db, perform) {
  try {
    return await perform();
  } catch (error) {
    if (!/no such table: study_comment/.test(String(error))) throw error;
    await db.batch(commentSchema.map(sql => db.prepare(sql)));
    return perform();
  }
}

const commentWindowSeconds = 600;
const commentAttemptsPerWindow = 5;

async function reserveStudyCommentAttempt(db, request) {
  const window = Math.floor(Date.now() / 1000 / commentWindowSeconds);
  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(window + ':' + address));
  const visitor = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  const [, result] = await db.batch([
    db.prepare('DELETE FROM study_comment_attempts WHERE window < ?').bind(window),
    db.prepare(`INSERT INTO study_comment_attempts (window, visitor, attempts) VALUES (?, ?, 1)
      ON CONFLICT(window, visitor) DO UPDATE SET attempts = attempts + 1 WHERE attempts < ?
      RETURNING attempts`).bind(window, visitor, commentAttemptsPerWindow),
  ]);
  return result.results.length > 0;
}

async function renderStudyModeration(db, result) {
  let comments;
  try {
    ({ results: comments } = await withStudyCommentSchema(db, () => db.prepare(`SELECT id, name, message FROM study_comments_pending
      ORDER BY submitted_at, id LIMIT 30`).all()));
  } catch {
    return '<section class="collection" id="moderasi-komentar"><h2>Moderasi komentar</h2><p>Antrean belum bisa dimuat.</p></section>';
  }
  const status = { approved: 'Komentar diterbitkan.', rejected: 'Komentar ditolak.', missing: 'Komentar sudah diproses.' };
  return `<section class="collection" id="moderasi-komentar" aria-labelledby="moderasi-komentar-title">
    <h2 id="moderasi-komentar-title">Moderasi komentar Ruang Belajar</h2>
    ${Object.hasOwn(status, result) ? `<p role="status">${status[result]}</p>` : ''}
    ${comments.length ? '<ul class="study-moderation-list">' + comments.map(comment => `<li>
      <strong>${escapeWorkroom(comment.name)}</strong><p>${escapeWorkroom(comment.message)}</p>
      <form method="post" action="/workroom/settings/?comments=moderate">
        <input type="hidden" name="id" value="${escapeWorkroom(comment.id)}">
        <button name="action" value="approve">Terbitkan</button>
        <button name="action" value="reject">Tolak</button>
      </form></li>`).join('') + '</ul>' : '<p>Belum ada komentar yang menunggu.</p>'}
  </section>`;
}

async function moderateStudyComment(request, db) {
  if (!db) return workroomPage('<h1>Moderasi belum tersedia</h1>', 503);
  const fields = await request.formData();
  const id = fields.get('id');
  const action = fields.get('action');
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id) || !['approve', 'reject'].includes(action)) {
    return workroomPage('<h1>Permintaan tidak valid</h1>', 400);
  }
  const remove = db.prepare('DELETE FROM study_comments_pending WHERE id = ? RETURNING id').bind(id);
  const operations = action === 'approve'
    ? [db.prepare(`INSERT INTO study_comments (name, message)
        SELECT name, message FROM study_comments_pending WHERE id = ?`).bind(id), remove]
    : [remove];
  const results = await withStudyCommentSchema(db, () => db.batch(operations));
  const result = results.at(-1).results.length ? (action === 'approve' ? 'approved' : 'rejected') : 'missing';
  return new Response(null, { status: 303, headers: {
    ...privateHeaders, Location: '/workroom/settings/?comment=' + result + '#moderasi-komentar',
  } });
}

async function verifyStudyChallenge(request, fields, secret) {
  const token = fields.get('cf-turnstile-response');
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', body: new URLSearchParams({ secret, response: token }),
  });
  if (!response.ok) return false;
  const verification = await response.json();
  return verification.success === true && verification.action === 'study_comment' &&
    verification.hostname === new URL(request.url).hostname;
}

async function comments(request, env) {
  const { COMMENTS_DB: db, STUDY_TURNSTILE_SITE_KEY: siteKey, STUDY_TURNSTILE_SECRET: secret } = env;
  if (Boolean(siteKey) !== Boolean(secret)) return json({ error: 'Verifikasi komentar belum tersedia.' }, 503);
  if (!db) return json({ error: 'Database binding COMMENTS_DB is missing' }, 503);
  if (request.method === 'GET') {
    const { results } = await withStudyCommentSchema(db, () => db.prepare(
      'SELECT name, message FROM study_comments ORDER BY id DESC LIMIT 50'
    ).all());
    return json({ comments: results, ...(siteKey ? { siteKey } : {}) });
  }

  if (Number(request.headers.get('Content-Length')) > 32768) return json({ error: 'Feedback too large' }, 413);
  const fields = await request.formData();
  if (fields.get('company_website')) return json({ published: false, pending: true }, 202);
  const name = String(fields.get('name') || '').trim();
  const message = String(fields.get('message') || '').trim();
  const email = String(fields.get('email') || '').trim();
  const category = String(fields.get('category') || '').trim();
  if (fields.get('public_comment') !== 'yes' || !name || !message || !category ||
      name.length > 100 || message.length > 1200 || email.length > 254 || category.length > 60) {
    return json({ error: 'Invalid feedback' }, 400);
  }

  if (!await withStudyCommentSchema(db, () => reserveStudyCommentAttempt(db, request))) {
    return Response.json({ error: 'Terlalu banyak kiriman. Coba lagi dalam beberapa menit.' }, {
      status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(commentWindowSeconds) },
    });
  }

  if (secret && !await verifyStudyChallenge(request, fields, secret)) {
    return json({ error: 'Selesaikan verifikasi sebelum mengirim komentar.' }, 400);
  }

  const submission = new URLSearchParams({
    name, message, category, public_comment: 'yes', subject: 'Masukan Ruang Belajar',
  });
  if (email) submission.set('email', email);
  const sent = await fetch(FORMSPREE_URL, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: submission,
  });
  if (!sent.ok) return json({ error: 'Feedback could not be sent' }, 502);

  try {
    await withStudyCommentSchema(db, () => db.prepare(
      'INSERT INTO study_comments_pending (id, name, message) VALUES (?, ?, ?)'
    ).bind(crypto.randomUUID(), name, message).run());
  } catch {
    return json({ published: false });
  }
  return json({ published: false, pending: true }, 202);
}

const journalSlugs = new Set(/* BUILD_JOURNAL_SLUGS */ []);
const journalEngagementPath = '/api/journal-engagement';

async function journalEngagement(request, db, url) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (request.headers.get('Origin') !== url.origin) return json({ error: 'Invalid origin' }, 403);
  if (!db) return json({ error: 'Database unavailable' }, 503);

  const payload = await request.json().catch(() => null);
  const { slug, reader, reaction, enabled } = payload || {};
  if (!journalSlugs.has(slug) || typeof reader !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(reader) ||
      (reaction !== undefined && (!['liked', 'upvoted'].includes(reaction) || typeof enabled !== 'boolean'))) {
    return json({ error: 'Invalid interaction' }, 400);
  }

  const statements = [
    db.prepare('INSERT OR IGNORE INTO journal_engagement (slug, reader) VALUES (?, ?)').bind(slug, reader),
  ];
  if (reaction) {
    const update = reaction === 'liked'
      ? 'UPDATE journal_engagement SET liked = ? WHERE slug = ? AND reader = ?'
      : 'UPDATE journal_engagement SET upvoted = ? WHERE slug = ? AND reader = ?';
    statements.push(db.prepare(update).bind(Number(enabled), slug, reader));
  }
  statements.push(db.prepare(`SELECT COUNT(*) AS views, SUM(liked) AS likes, SUM(upvoted) AS upvotes,
    MAX(CASE WHEN reader = ? THEN liked ELSE 0 END) AS liked,
    MAX(CASE WHEN reader = ? THEN upvoted ELSE 0 END) AS upvoted
    FROM journal_engagement WHERE slug = ?`).bind(reader, reader, slug));

  let results;
  try {
    results = await db.batch(statements);
  } catch (error) {
    if (!String(error).includes('no such table: journal_engagement')) throw error;
    await db.prepare(`CREATE TABLE IF NOT EXISTS journal_engagement (
      slug TEXT NOT NULL,
      reader TEXT NOT NULL,
      liked INTEGER NOT NULL DEFAULT 0,
      upvoted INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (slug, reader)
    ) WITHOUT ROWID`).run();
    results = await db.batch(statements);
  }
  return json(results.at(-1).results[0]);
}

const visitorPath = '/api/site-visitors';
const visitorDayLength = 86_400_000;

async function siteVisitors(request, db, url, ctx) {
  const { method } = request;
  if (method !== 'GET' && method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
  }
  if (!db) return json({ error: 'Visitor statistics unavailable' }, 503);

  const now = Date.now();
  const day = Math.floor((now + 8 * 3_600_000) / visitorDayLength);
  const oldest = day - 29;
  const visitor = request.headers.get('X-Site-Visitor');
  if (method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return json({ error: 'Invalid origin' }, 403);
    if (request.headers.get('Sec-GPC') === '1') return new Response(null, { status: 204 });
    if (!visitor || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(visitor)) {
      return json({ error: 'Invalid visitor identifier' }, 400);
    }
  }

  // Cache only the aggregate, with a fresh key for each minute and WITA day.
  const cache = method === 'GET' && ctx ? globalThis.caches?.default : undefined;
  const cacheKey = new Request(url.origin + visitorPath + '?minute=' + Math.floor(now / 60_000));
  const cached = await cache?.match(cacheKey).catch(() => undefined);
  if (cached) return cached;

  const run = async () => {
    if (method === 'POST') {
      await db.batch([
        db.prepare('INSERT OR IGNORE INTO site_visitor_days (day, visitor) VALUES (?, ?)').bind(day, visitor),
        db.prepare('DELETE FROM site_visitor_days WHERE day < ?').bind(oldest),
      ]);
      return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    }
    const counts = await db.prepare(`SELECT
      COUNT(DISTINCT CASE WHEN day = ? THEN visitor END) AS daily,
      COUNT(DISTINCT CASE WHEN day >= ? THEN visitor END) AS weekly,
      COUNT(DISTINCT visitor) AS monthly
      FROM site_visitor_days WHERE day BETWEEN ? AND ?`).bind(day, day - 6, oldest, day).first();
    const response = Response.json(counts, {
      headers: { 'Cache-Control': cache ? 'public, max-age=60' : 'no-store' },
    });
    if (cache) ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
    return response;
  };

  try {
    return await run();
  } catch (error) {
    if (!String(error).includes('no such table: site_visitor_days')) throw error;
    await db.prepare(`CREATE TABLE IF NOT EXISTS site_visitor_days (
      day INTEGER NOT NULL,
      visitor TEXT NOT NULL,
      PRIMARY KEY (day, visitor)
    ) WITHOUT ROWID`).run();
    return run();
  }
}

/* BUILD_QUIZ_ACCOUNT_WORKER */
const osceFeedbackPath = '/ruang-belajar/belajar-osce/feedback/';

async function osceFeedback(request, env) {
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'same-origin',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  };
  const gate = (status, message = '') => {
    const page = /* BUILD_OSCE_FEEDBACK_GATE */ "";
    return new Response(page.replace('<!-- FEEDBACK_ERROR -->', message), {status, headers});
  };

  if (request.method === 'GET' || request.method === 'HEAD') return gate(200);
  if (request.method !== 'POST') return new Response(null, {status:405, headers});
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin ||
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded') {
    return gate(403, 'Silakan buka kembali dari Belajar OSCE.');
  }
  const unavailable = () => gate(503, 'Feedback belum tersedia. Coba lagi nanti.');
  if (!env.OSCE_FEEDBACK_PASSWORD?.trim() || !env.OSCE_FEEDBACK) return unavailable();
  try {
    const ip = request.headers.get('CF-Connecting-IP');
    const cooldown = new Request(url.origin + '/_feedback-limit/' + encodeURIComponent(ip));
    if (ip && await caches.default.match(cooldown)) return gate(429, 'Tunggu 5 detik sebelum mencoba lagi.');
    const phrase = (await request.formData()).get('phrase');
    const digest = value => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    if (!phrase || !crypto.subtle.timingSafeEqual(await digest(phrase), await digest(env.OSCE_FEEDBACK_PASSWORD))) {
      if (ip) await caches.default.put(cooldown, new Response('wait', {headers:{'Cache-Control':'max-age=5'}}));
      return gate(403, 'Kalimat sandi salah. Coba lagi dalam 5 detik.');
    }
    const file = await env.OSCE_FEEDBACK.get('skill-lab-4-2023.html');
    return file ? new Response(file.body, {headers}) : unavailable();
  } catch {
    return unavailable();
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Skip stale Pages assets while the shop is archived.
    if (url.pathname === '/shop' || url.pathname.startsWith('/shop/')) {
      return new Response(null, {status: 302, headers: {Location: '/', 'Cache-Control': 'no-store'}});
    }
    if (url.pathname === '/api/gemini-live-token' || url.pathname === '/api/eleven-live-session') {
      const scenarios = /* BUILD_OSCE_LIVE */ {};
      if (url.pathname === '/api/eleven-live-session') return elevenSession(request, env, scenarios);
      return geminiLiveToken(request, env, scenarios, async () => {
        const content = adminContentEnv(env, url);
        if (!content) return false;
        const settings = adminOAuthSettings(content, url, quizAccountPath + '/admin-preview');
        return (await adminAccess(request, settings, url, true)).ok;
      });
    }
    if (url.pathname === '/ruang-belajar/osce-live/') {
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
      headers.delete('Content-Security-Policy-Report-Only');
      headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' wss://generativelanguage.googleapis.com" + (url.origin === elevenPreview ? " wss://api.elevenlabs.io" : "") + "; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
      return new Response(asset.body, {status: asset.status, headers});
    }
    if (url.pathname === osceFeedbackPath) return osceFeedback(request, env);
    if (url.pathname === cbtPublic || url.pathname.startsWith(cbtPublic + '/') || url.pathname.startsWith(cbtAdmin)) {
      try {
        return await serveCbt(request, env, url, isWorkroomOwner);
      } catch {
        return json({error: 'Penyimpanan CBT sedang tidak tersedia.'}, 503);
      }
    }
    if (url.pathname === '/workroom' || url.pathname.startsWith(WORKROOM)) {
      try {
        return await handleWorkroom(request, env, url);
      } catch {
        return workroomPage('<h1>Workroom</h1><p>Workroom sedang tidak tersedia.</p>', 503);
      }
    }
    /* BUILD_QUIZ_ACCOUNT_DISPATCH */
    if (url.pathname === journalEngagementPath) {
      try {
        return await journalEngagement(request, env.COMMENTS_DB, url);
      } catch {
        return json({ error: 'Could not access article engagement' }, 503);
      }
    }
    if (url.pathname === visitorPath) {
      try {
        return await siteVisitors(request, env.COMMENTS_DB, url, ctx);
      } catch {
        return json({ error: 'Visitor statistics unavailable' }, 503);
      }
    }
    if (url.pathname !== COMMENTS_PATH) return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405);
    }
    if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) {
      return json({ error: 'Invalid origin' }, 403);
    }
    try {
      return await comments(request, env);
    } catch {
      return json({ error: 'Could not access the comments database' }, 503);
    }
  },
};
