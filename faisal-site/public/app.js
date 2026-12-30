// Redirect legacy ?tampilan=blok URLs to clean paths while keeping V4.3 as the main hub.
if (location.pathname === '/ruang-belajar/' && new URLSearchParams(location.search).get('tampilan') === 'blok') {
  location.replace(location.hash ? `/ruang-belajar/materi/${location.hash}` : '/ruang-belajar/');
} else if (location.pathname === '/ruang-belajar/' && !location.hash && (!location.search || /^\?calendar=(connected|denied)$/.test(location.search)) && window.self === window.top) {
  import('/study-v3.js').then(module => module.startStudy()).catch(() => {
    location.replace('/ruang-belajar/materi/');
  });
} else {
const theme = document.querySelector('#theme');
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  theme.setAttribute('aria-pressed', String(dark));
}
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function syncTheme() {
  let saved;
  try { saved = localStorage.getItem('theme') || localStorage.getItem('osce_sl4_theme'); } catch {}
  setTheme(saved === 'dark' || (saved !== 'light' && systemTheme.matches));
}
syncTheme();
systemTheme.addEventListener('change', syncTheme);
window.addEventListener('storage', event => {
  if (!event.key || event.key === 'theme') syncTheme();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) syncTheme();
});
theme.addEventListener('click', () => {
  const dark = !document.documentElement.classList.contains('dark');
  setTheme(dark);
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
});
const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');
const capsule = nav.querySelector('.site-nav-capsule');

function positionNavCapsule() {
  const active = nav.querySelector('[aria-current="page"]');
  const visible = active?.getClientRects().length && capsule.getClientRects().length;
  nav.toggleAttribute('data-capsule-positioned', Boolean(visible));
  if (!visible) return;
  const rail = nav.getBoundingClientRect();
  const target = active.getBoundingClientRect();
  capsule.style.insetInlineStart = `${target.left - rail.left - nav.clientLeft}px`;
  capsule.style.insetBlockStart = `${target.top - rail.top - nav.clientTop}px`;
  capsule.style.inlineSize = `${target.width}px`;
  capsule.style.blockSize = `${target.height}px`;
}

positionNavCapsule();
const navResize = new ResizeObserver(positionNavCapsule);
navResize.observe(nav);
for (const link of nav.querySelectorAll('a')) navResize.observe(link);

const prescriptions = document.querySelector('[data-study-resep]');
if (prescriptions) {
  const header = document.querySelector('body > header');
  new ResizeObserver(() => {
    prescriptions.style.setProperty('--reading-top', header.offsetHeight + 'px');
  }).observe(header);
}

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
  positionNavCapsule();
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    if (nav.contains(document.activeElement) && menu.getClientRects().length) menu.focus();
    setMenu(false);
  }
});

const backToTop = document.querySelector('#back-to-top');

backToTop.addEventListener('click', () => {
  setMenu(false);
  document.querySelector('.header-inner .brand').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
});

function studySearchWords(value) {
  return value.toLocaleLowerCase('id').normalize('NFD')
    .replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
}

function oneStudyTypo(query, word) {
  if (query.length < 3 || Math.max(query.length, word.length) < 4
      || Math.abs(query.length - word.length) > 1
      || /\d/.test(query + word)) return false;

  const shorter = query.length <= word.length ? query : word;
  const longer = query.length <= word.length ? word : query;
  let index = 0;
  while (index < shorter.length && shorter[index] === longer[index]) index++;
  if (shorter.length !== longer.length) {
    return shorter.slice(index) === longer.slice(index + 1);
  }
  return shorter.slice(index + 1) === longer.slice(index + 1)
    || (shorter[index] === longer[index + 1] && shorter[index + 1] === longer[index]
        && shorter.slice(index + 2) === longer.slice(index + 2));
}

function studyMatchScore(terms, words, context = []) {
  let score = 0;
  for (const term of terms) {
    if (words.includes(term)) continue;
    if (words.some(word => word.startsWith(term))) score += 1;
    else if (words.some(word => word.includes(term)) || context.includes(term)) score += 2;
    else if (context.some(word => word.includes(term)) || words.some(word => oneStudyTypo(term, word))) score += 3;
    else if (context.some(word => oneStudyTypo(term, word))) score += 4;
    else return Infinity;
  }
  return score;
}

const studyWita = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Makassar', calendar: 'gregory', numberingSystem: 'latn',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function studyWitaParts(now = new Date()) {
  return Object.fromEntries(studyWita.formatToParts(now).map(({ type, value }) => [type, value]));
}

function initializeFullSchedule(schedule, signal) {
  const jump = schedule.querySelector('[data-schedule-jump]');
  const slots = [...schedule.querySelectorAll('.study-slot')];
  const updateJump = () => {
    const { year, month, day, hour, minute } = studyWitaParts();
    const today = `${year}-${month}-${day}`;
    const time = `${hour}:${minute}`;
    const next = slots.find(({ dataset }) => dataset.day > today ||
      (dataset.day === today && (!dataset.end || dataset.end > time)));
    jump.hidden = !next;
    if (next) jump.href = '#jadwal-' + next.dataset.day;
    else jump.removeAttribute('href');
  };
  updateJump();
  window.addEventListener('pageshow', updateJump, { signal });
  jump.addEventListener('focus', updateJump, { signal });
}

function initializeStudyAgenda(agenda, schedule, signal) {
  const studyHome = p => p === '/ruang-belajar/' || p === '/ruang-belajar/materi/';
  if (studyHome(location.pathname)) {
    for (const link of schedule.querySelectorAll('.study-slot-title a')) {
      const target = new URL(link.getAttribute('href'), location.href);
      if (target.hash && studyHome(target.pathname)) link.setAttribute('href', target.hash);
    }
  }
  const dateLabel = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'UTC' });
  const clock = agenda.querySelector('[data-agenda-clock]');
  const clockTime = clock.querySelector('time');
  const grid = agenda.querySelector('[data-agenda-days]');
  const panels = [...grid.children];
  const dayFilter = agenda.querySelector('[data-day-filter]');
  if (dayFilter) {
    dayFilter.hidden = false;
    dayFilter.onchange = () => {
      panels.forEach((panel, index) => {
        panel.hidden = dayFilter.value !== '' && Number(dayFilter.value) !== index;
      });
    };
  }
  const pastClasses = agenda.querySelector('#arsip-kelas');
  const remaining = agenda.querySelector('[data-remaining-details]');
  const nextClass = document.querySelector('[data-study-next]');
  const slots = new Map();
  for (const slot of schedule.querySelectorAll('.study-slot')) {
    const day = slot.dataset.day;
    if (!slots.has(day)) slots.set(day, []);
    slots.get(day).push(slot);
  }

  let shownSlot;
  let shownStatus;
  function showNextClass(today, time) {
    const todaysSlots = slots.get(today) ?? [];
    const current = todaysSlots.find(({ dataset }) => dataset.start && dataset.start <= time && time < dataset.end);
    const upcoming = todaysSlots.find(({ dataset }) => dataset.start > time);
    const untimed = todaysSlots.find(({ dataset }) => !dataset.start);
    const nextDay = [...slots.keys()].find(day => day > today);
    const slot = current ?? upcoming ?? untimed ?? slots.get(nextDay)?.[0];
    const status = current ? 'Sedang berlangsung' : upcoming ? 'Kelas berikutnya hari ini'
      : untimed ? 'Terjadwal hari ini' : slot ? 'Jadwal terdekat' : 'Belum ada jadwal berikutnya.';
    if (slot === shownSlot && status === shownStatus) return;
    shownSlot = slot;
    shownStatus = status;

    const compactUpcoming = nextClass.closest('.study-editorial-hero') && slot && slot.dataset.day !== today;
    nextClass.querySelector('h2').textContent = !slot ? 'Jadwal Kuliah'
      : slot.dataset.day === today ? 'Hari Ini' : compactUpcoming ? 'Jadwal terdekat' : 'Hari yang Akan Datang';
    const statusLabel = nextClass.querySelector('[data-next-status]');
    statusLabel.textContent = compactUpcoming ? '' : status;
    statusLabel.hidden = Boolean(compactUpcoming);
    const title = nextClass.querySelector('[data-next-title]');
    const details = nextClass.querySelector('[data-next-details]');
    const material = nextClass.querySelector('[data-next-material]');
    title.hidden = details.hidden = !slot;
    material.hidden = true;
    const confirmation = slot?.querySelector('[data-schedule-confirmation]');
    const confirmationHost = nextClass.querySelector('[data-next-confirmation]');
    confirmationHost?.replaceChildren(...(confirmation ? [confirmation.cloneNode(true)] : []));
    if (confirmationHost) confirmationHost.hidden = !confirmation;
    if (slot) {
      const { day, start, hours, location: room, people: teachers } = slot.dataset;
      const session = slot.querySelector('.study-slot-title a');
      title.textContent = session.textContent;
      const date = details.querySelector('[data-next-date]');
      date.dateTime = day;
      date.textContent = dateLabel.format(new Date(day));
      details.querySelector('[data-next-hours]').textContent = start ? hours + ' WITA' : hours;
      details.classList.toggle('is-online', /zoom|online|daring|meet/i.test(room));
      details.querySelector('[data-next-room]').textContent = room || 'Lokasi belum tercantum';
      details.querySelector('[data-next-people]').textContent = teachers || 'Dosen belum tercantum';
      const url = new URL(session.getAttribute('href'), location.href);
      const otherPage = url.pathname !== location.pathname && !(studyHome(url.pathname) && studyHome(location.pathname));
      material.href = otherPage ? url.href : url.hash;
      const lecture = document.getElementById(url.hash.slice(1));
      material.textContent = otherPage ? 'Lihat sesi' : 'Buka materi';
      material.hidden = !otherPage && !lecture?.querySelector('.study-material');
    }
  }

  function cloneSlot(slot, level = 'h4') {
    const copy = slot.cloneNode(true);
    const title = copy.querySelector('.study-slot-title');
    const heading = document.createElement(level);
    heading.className = title.className;
    heading.append(...title.childNodes);
    title.replaceWith(heading);
    return copy;
  }

  function showDay(panel, day) {
    const key = day.toISOString().slice(0, 10);
    const date = panel.querySelector('[data-agenda-date]');
    const sessions = slots.get(key) ?? [];
    date.textContent = dateLabel.format(day);
    date.dateTime = key;
    panel.querySelector('[data-agenda-count]').textContent = `${sessions.length} kuliah`;
    const empty = panel.querySelector('[data-agenda-empty]');
    empty.hidden = sessions.length > 0;
    empty.textContent = panel === panels[0] ? 'Hari ini tidak ada sesi. Selamat beristirahat!'
      : 'Besok tidak ada sesi. Kamu bisa belajar mandiri.';
    if (!sessions.length) {
      const next = [...slots.keys()].find(date => date > key);
      const slot = slots.get(next)?.[0];
      if (!slot) empty.textContent = 'Belum ada sesi terverifikasi untuk tanggal ini. Periksa lagi nanti.';
      if (slot && (panel === panels[0] || !panels[0].querySelector('.study-following'))) {
        const { hours, location, calendar } = slot.dataset;
        const days = (Date.parse(next) - day.getTime()) / 86400000 + Number(panel === panels[1]);
        const card = document.createElement('span');
        card.className = 'study-following';
        const title = document.createElement('strong');
        title.textContent = 'Sesi berikutnya · ' + slot.querySelector('.study-slot-title').textContent;
        card.append(title, (days === 1 ? 'Besok' : days + ' hari lagi') + ' · ' +
          dateLabel.format(new Date(next)) + ' · ' + hours + (slot.dataset.start ? ' WITA · ' : ' · ') + (location || 'Lokasi belum tercantum'),
          slot.querySelector('.study-confirmation').cloneNode(true));
        if (calendar) {
          const link = document.createElement('a');
          link.href = calendar;
          link.download = '';
          link.textContent = 'Tambah ke kalender';
          card.append(link);
        }
        empty.append(card);
      }
    }
    panel.querySelector('[data-agenda-list]').replaceChildren(...sessions.map(slot => cloneSlot(slot)));
  }

  let shownRemainingCount = -1;
  function showRemainingClasses(today, time) {
    const groups = [];
    let count = 0;
    for (const [day, sessions] of slots) {
      if (day < today) continue;
      const upcoming = sessions.filter(slot => slot.hasAttribute('data-remaining-class') &&
        (day > today || !slot.dataset.start || slot.dataset.start > time));
      if (upcoming.length) {
        groups.push([day, upcoming]);
        count += upcoming.length;
      }
    }
    remaining.querySelector('[data-remaining-count]').textContent = `${count} kelas`;
    remaining.hidden = false;
    if (!remaining.open || count === shownRemainingCount) return;
    remaining.querySelector('[data-remaining-list]').replaceChildren(...groups.map(([day, upcoming]) => {
      const group = document.createElement('div');
      const heading = document.createElement('h4');
      const date = document.createElement('time');
      date.dateTime = day;
      date.textContent = dateLabel.format(new Date(day));
      heading.append(panels[0].querySelector('.study-agenda-day-head svg').cloneNode(true), date);
      const list = document.createElement('ul');
      list.className = 'study-agenda-list';
      list.append(...upcoming.map(slot => cloneSlot(slot, 'h5')));
      group.append(heading, list);
      return group;
    }));
    remaining.querySelector('[data-remaining-empty]').hidden = count > 0;
    shownRemainingCount = count;
  }

  const pastCount = pastClasses?.querySelector('[data-past-count]');
  const pastEmpty = pastClasses?.querySelector('[data-past-empty]');
  const pastList = pastClasses?.querySelector('[data-past-list]');
  const pastMore = pastClasses?.querySelector('[data-past-more]');
  const pastBatchSize = 12;
  let pastDays = [];
  let cachedPastCount = -1;
  let shownPastCount = -1;
  let renderedPastDays = 0;

  function appendPastClasses(moveFocus = false) {
    const groups = [];
    let classes = 0;
    while (renderedPastDays < pastDays.length && (moveFocus ? classes < pastBatchSize : !groups.length)) {
      const [day, finished] = pastDays[renderedPastDays++];
      classes += finished.length;
      const group = document.createElement('div');
      const heading = document.createElement('h3');
      const date = document.createElement('time');
      date.dateTime = day;
      date.textContent = dateLabel.format(new Date(day));
      heading.append(panels[0].querySelector('.study-agenda-day-head svg').cloneNode(true), date);
      const list = document.createElement('ul');
      list.className = 'study-agenda-list';
      list.append(...finished.map(slot => cloneSlot(slot)));
      group.append(heading, list);
      groups.push(group);
    }
    pastList.append(...groups);
    if (moveFocus && groups.length) {
      const heading = groups[0].firstElementChild;
      heading.tabIndex = -1;
      heading.focus();
    }
    pastMore.hidden = renderedPastDays === pastDays.length;
  }

  pastMore?.addEventListener('click', () => appendPastClasses(true), { signal });

  function showPastClasses(today, time) {
    const days = [];
    let count = 0;
    // The build emits date groups in chronological order.
    for (const [day, sessions] of slots) {
      if (day > today) break;
      const finished = day < today ? sessions : sessions.filter(slot => slot.dataset.end && slot.dataset.end <= time);
      if (!finished.length) continue;
      days.push([day, finished]);
      count += finished.length;
    }
    if (count !== cachedPastCount) {
      cachedPastCount = count;
      pastDays = days.reverse();
      pastCount.textContent = `${count} kelas`;
    }
    pastClasses.hidden = false;
    renderPastClasses();
  }

  function renderPastClasses() {
    if (!pastClasses.open || cachedPastCount === shownPastCount) return;
    renderedPastDays = 0;
    pastList.replaceChildren();
    appendPastClasses();
    pastEmpty.hidden = cachedPastCount > 0;
    shownPastCount = cachedPastCount;
  }

  pastClasses?.addEventListener('toggle', renderPastClasses, { signal });
  remaining?.addEventListener('toggle', () => { if (remaining.open) refreshAgenda(); }, { signal });

  let shownDay;
  function refreshAgenda(now = new Date()) {
    const { year, month, day, hour, minute } = studyWitaParts(now);
    const key = `${year}-${month}-${day}`;
    const localTime = `${hour}:${minute}`;
    clockTime.dateTime = `${key}T${localTime}:00+08:00`;
    clockTime.textContent = localTime;

    if (nextClass) showNextClass(key, localTime);

    if (key !== shownDay) {
      // UTC here represents calendar dates after converting the timestamp to WITA.
      const today = new Date(Date.UTC(+year, +month - 1, +day));
      const tomorrow = new Date(today);
      tomorrow.setUTCDate(today.getUTCDate() + 1);
      showDay(panels[0], today);
      showDay(panels[1], tomorrow);
      shownDay = key;
    }

    if (pastClasses) showPastClasses(key, localTime);
    if (remaining) showRemainingClasses(key, localTime);

    for (const slot of panels[0].querySelectorAll('.study-slot[data-start]:not([data-start=""])')) {
      const status = slot.querySelector('[data-session-state]');
      const { start, end } = slot.dataset;
      if (localTime < start) {
        status.textContent = 'Akan mulai';
        status.dataset.sessionState = 'upcoming';
      } else if (localTime < end) {
        status.textContent = 'Sesi terjadwal';
        status.dataset.sessionState = 'current';
      } else {
        status.textContent = 'Jam berlalu';
        status.dataset.sessionState = 'past';
      }
      status.hidden = false;
    }
  }

  let agendaTimer;
  function tickAgenda() {
    clearTimeout(agendaTimer);
    refreshAgenda();
    agendaTimer = setTimeout(tickAgenda, 60_000 - Date.now() % 60_000 + 50);
  }
  tickAgenda();
  grid.hidden = false;
  clock.hidden = false;
  signal.addEventListener('abort', () => clearTimeout(agendaTimer), { once: true });
  window.addEventListener('pageshow', tickAgenda, { signal });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tickAgenda();
  }, { signal });
}

let studyChallengeScript;
function loadStudyChallenge() {
  if (!studyChallengeScript) {
    studyChallengeScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('Verification unavailable'));
      script.onerror = () => { script.remove(); reject(new Error('Verification unavailable')); };
      document.head.append(script);
    }).catch(error => {
      studyChallengeScript = undefined;
      throw error;
    });
  }
  return studyChallengeScript;
}

async function initializeSkdiTracker(signal) {
  const root = document.querySelector('[data-skdi-tracker]');
  if (!root) return;
  const get = name => root.querySelector('[data-skdi-' + name + ']');
  const query = get('query'), system = get('system'), status = get('status');
  const list = get('list'), count = get('count'), pager = get('pager');
  const edition = get('edition');
  const levels = [...root.querySelectorAll('[data-skdi-level]')];
  const filterToggle = get('filter-toggle');
  const states = {new:'Belum dipelajari',learning:'Sedang dipelajari',done:'Sudah dikuasai'};
  const datasets = new Map(), savedProgress = new Map();
  let progress, storageKey, search = [], page = 1, data, loadVersion = 0, level = '';
  function setLevel(value) {
    level = value;
    for (const button of levels) button.setAttribute('aria-pressed', String(button.dataset.skdiLevel === level));
  }
  function storageWarning() {
    get('storage').hidden = false;
    get('storage').textContent = 'Penyimpanan browser tidak tersedia; progres hanya berlaku pada sesi ini.';
  }
  const make = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('id').trim();
  function readProgress(key, rows, fallback = Object.create(null)) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      const latest = Object.create(null);
      for (const {id} of rows) {
        if (saved?.[id] === 'learning' || saved?.[id] === 'done') latest[id] = saved[id];
      }
      return latest;
    } catch {
      storageWarning();
      return fallback;
    }
  }
  window.addEventListener('storage', event => {
    if (!data || event.key !== storageKey) return;
    progress = readProgress(storageKey, data, progress);
    savedProgress.set(edition.value, progress);
    if (status.value) render();
    else {
      for (const select of list.querySelectorAll('[data-progress-id]')) {
        select.value = progress[select.dataset.progressId] || 'new';
      }
      updateSummary();
    }
  }, { signal });
  async function loadEdition() {
    const year = edition.value;
    const version = ++loadVersion;
    data = null;
    page = 1;
    list.replaceChildren();
    pager.hidden = true;
    count.textContent = 'Memuat SKDI ' + year + '…';
    for (const name of ['total', 'done', 'percent']) get(name).textContent = '—';
    get('progress').value = 0;
    setLevel('');
    system.replaceChildren(new Option('Semua sistem', ''));
    for (const element of root.querySelectorAll('[data-skdi-edition-only]')) {
      element.hidden = element.dataset.skdiEditionOnly !== year;
    }
    const topLevel = get('top-level');
    topLevel.textContent = year === '2012' ? '4A' : '4';
    topLevel.closest('article').dataset.level = topLevel.textContent;
    try {
      let rows = datasets.get(year);
      if (!rows) {
        const response = await fetch('/skdi-' + year + '.json', {signal});
        if (!response.ok) throw new Error('Database tidak tersedia');
        rows = await response.json();
        if (!Array.isArray(rows)) throw new Error('Format database tidak valid');
        datasets.set(year, rows);
      }
      if (signal.aborted || version !== loadVersion) return;
      storageKey = 'af-skdi-' + year + '-study-v1';
      progress = readProgress(storageKey, rows, savedProgress.get(year));
      savedProgress.set(year, progress);
      data = rows;
      search = rows.map(row => ({...row, search: normalize(row.name + ' ' + row.system)}));
      for (const name of [...new Set(rows.map(row => row.system))].sort((a,b)=>a.localeCompare(b,'id'))) {
        system.append(new Option(name, name));
      }
      render();
    } catch {
      if (!signal.aborted && version === loadVersion) count.textContent = 'Database gagal dimuat. Muat ulang halaman untuk mencoba kembali.';
    }
  }
  let visibleRows = new Map();
  const stateOf = row => progress[row.id] || 'new';
  const pageSize = 30;
  function updateSummary() {
    const done = data.filter(row => stateOf(row) === 'done').length;
    const percent = data.length ? done/data.length*100 : 0;
    get('total').textContent = data.length.toLocaleString('id');
    get('done').textContent = done.toLocaleString('id');
    get('percent').textContent = percent.toLocaleString('id',{maximumFractionDigits:1}) + '%';
    get('progress').value = percent;
  }
  function render() {
    if (!data) return;
    const terms = normalize(query.value).split(/\s+/).filter(Boolean);
    const matches = search.filter(row => (!level || row.level === level) &&
      (!system.value || row.system === system.value) && (!status.value || stateOf(row) === status.value) &&
      terms.every(term => row.search.includes(term)));
    const pages = Math.max(1, Math.ceil(matches.length/pageSize));
    page = Math.min(Math.max(1,page), pages);
    const resultCount = matches.length.toLocaleString('id') + ' entri ditemukan';
    const resultStatus = pages > 1 ? resultCount + ' · Halaman ' + page + ' dari ' + pages : resultCount;
    if (count.textContent !== resultStatus) count.textContent = resultStatus;
    const nextRows = new Map();
    for (const row of matches.slice((page-1)*pageSize,page*pageSize)) {
      if (visibleRows.has(row)) {
        const article = visibleRows.get(row);
        article.querySelector('select').value = stateOf(row);
        nextRows.set(row, article);
        continue;
      }
      const article = make('article',undefined,'skdi-row');
      const info = make('div',undefined,'skdi-row-info');
      info.append(make('strong',row.name),make('small',row.system+' · Hlm. '+row.page+' · No. '+row.number));
      const badge = make('span',row.level,'skdi-level'); badge.setAttribute('aria-label','Kompetensi '+row.level);
      badge.dataset.level = row.level;
      const select = make('select'); select.setAttribute('aria-label','Status belajar '+row.name);
      for (const [key,label] of Object.entries(states)) {
        const option = make('option',label); option.value = key; select.append(option);
      }
      select.dataset.progressId = row.id;
      select.value = stateOf(row);
      select.addEventListener('change',()=>{
        progress = readProgress(storageKey, data, progress);
        savedProgress.set(edition.value, progress);
        if (select.value === 'new') delete progress[row.id]; else progress[row.id] = select.value;
        try {localStorage.setItem(storageKey,JSON.stringify(progress));} catch {storageWarning();}
        updateSummary();
        if (status.value) {
          // The edited row leaves the filtered results. Keep keyboard navigation in context.
          const index = Array.from(list.children).indexOf(article);
          render();
          const remaining = list.querySelectorAll('select');
          (remaining[index] || remaining[remaining.length - 1] || status).focus();
        }
      });
      article.append(info,badge,select);
      nextRows.set(row, article);
    }
    visibleRows = nextRows;
    const rows = Array.from(visibleRows.values());
    if (!matches.length) list.replaceChildren(make('p','Tidak ada entri yang cocok. Ubah kata kunci atau filter.','notice'));
    else if (rows.length !== list.children.length || rows.some((row, i) => list.children[i] !== row)) list.replaceChildren(...rows);
    pager.hidden = pages <= 1;
    get('page').textContent = page+' / '+pages;
    get('prev').disabled = page <= 1;
    get('next').disabled = page >= pages;
    updateSummary();
  }
  for (const el of [query,system,status]) el.addEventListener(el===query?'input':'change',()=>{page=1;render();},{signal});
  for (const button of levels) button.addEventListener('click', () => {
    setLevel(button.dataset.skdiLevel);
    page = 1;
    render();
  }, {signal});
  filterToggle.addEventListener('click', () => {
    filterToggle.setAttribute('aria-expanded', String(filterToggle.getAttribute('aria-expanded') === 'false'));
  }, {signal});
  const resultsHeading = get('results-heading');
  function changePage(delta) {
    page += delta;
    render();
    resultsHeading.focus({ preventScroll: true });
    resultsHeading.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  get('prev').addEventListener('click', () => changePage(-1), { signal });
  get('next').addEventListener('click', () => changePage(1), { signal });
  edition.addEventListener('change', loadEdition, {signal});
  await loadEdition();
}

function initializeHomeMusic(signal) {
  const player = new Audio();
  player.preload = 'none';
  player.loop = true;
  player.volume = 0.2;
  player.src = '/gentle-groove.mp3';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'home-music';
  toggle.setAttribute('aria-label', 'Musik latar');
  toggle.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-3v13M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/><path class="music-off" d="M2 2l20 20"/></svg>';
  document.body.append(toggle);

  function syncMusic() {
    toggle.setAttribute('aria-pressed', String(!player.paused));
    toggle.title = player.paused ? 'Putar musik' : 'Matikan musik';
  }
  function playMusic() {
    player.play().catch(syncMusic);
  }
  player.addEventListener('playing', syncMusic, { signal });
  player.addEventListener('pause', syncMusic, { signal });
  toggle.addEventListener('click', () => {
    const start = player.paused;
    if (start) playMusic();
    else player.pause();
    syncMusic();
    try { localStorage.setItem('home-music', start ? 'on' : 'off'); } catch {}
  });
  signal.addEventListener('abort', () => {
    player.pause();
    toggle.remove();
  }, { once: true });
  window.addEventListener('pagehide', () => player.pause(), { signal });
  syncMusic();
  let enabled = true;
  try { enabled = localStorage.getItem('home-music') !== 'off'; } catch {}
  if (enabled) playMusic();
}

const dismissedStudyUpdates = new Set();

function initializePage(signal) {
  if (document.querySelector('main .public-home')) initializeHomeMusic(signal);
  if (!/^\/(workroom|admin)(\/|$)/.test(location.pathname)) {
    import('/public-wheel.js').then(({ initWheel }) => initWheel(signal))
      .catch(() => {}); // Native scrolling remains available offline.
  }

  const archive = document.querySelector('[data-about-archive]');
  if (archive) {
    import('/about-archive.js').then(({ initArchive }) => {
      if (!signal.aborted) initArchive(archive, signal);
    }).catch(() => {
      // Archive captions and story links remain available without JavaScript.
    });
  }
  if (document.querySelector('.celestial-hero')) {
    const header = document.querySelector('body > header');
    header.classList.toggle('over-wave', window.scrollY < 2);
    if ('IntersectionObserver' in window) {
      const marker = document.createElement('div');
      marker.className = 'site-scroll-start';
      marker.setAttribute('aria-hidden', 'true');
      document.body.prepend(marker);
      const observer = new IntersectionObserver(([entry]) => {
        if (!signal.aborted) header.classList.toggle('over-wave', entry.intersectionRatio > 0);
      }, { threshold: Number.EPSILON });
      observer.observe(marker);
      signal.addEventListener('abort', () => {
        observer.disconnect();
        marker.remove();
      }, { once: true });
    } else {
      window.addEventListener('scroll', () => {
        header.classList.toggle('over-wave', window.scrollY < 2);
      }, { passive: true, signal });
    }
    signal.addEventListener('abort', () => header.classList.remove('over-wave'), { once: true });
  }
  const studyUpdate = document.querySelector('[data-study-update]');
  const studyUpdateTrigger = document.querySelector('[data-open-study-update]');
  if (studyUpdate?.showModal && studyUpdateTrigger) {
    const release = studyUpdate.dataset.studyUpdate;
    const dismissKey = 'study-update-dismissed:' + release;
    studyUpdate.addEventListener('close', () => {
      studyUpdateTrigger.focus({ preventScroll: true });
    }, { signal });
    studyUpdateTrigger.addEventListener('click', () => studyUpdate.showModal(), { signal });
    studyUpdate.querySelector('[data-dismiss-study-update]')?.addEventListener('click', () => {
      dismissedStudyUpdates.add(release);
      try { localStorage.setItem(dismissKey, 'true'); } catch {}
      studyUpdate.close();
    }, { signal });
    try { if (localStorage.getItem(dismissKey) === 'true') dismissedStudyUpdates.add(release); } catch {}
    if (window.self === window.top && !dismissedStudyUpdates.has(release)) studyUpdate.showModal();
  }

  const support = document.querySelector('[data-study-support]');
  if (support) {
    const dialog = support.querySelector('dialog');
    const poster = support.querySelector('[data-qris-poster]');
    let opener;
    for (const link of support.querySelectorAll('[data-qris-open]')) {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        if (!poster.hasAttribute('src')) poster.src = link.href;
        dialog.showModal();
      }, { signal });
    }
    dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }), { signal });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Tab') {
        event.preventDefault();
        dialog.querySelector('button').focus();
      }
    }, { signal });
    async function shareStudy(event) {
      const url = new URL('/ruang-belajar/', location.origin).href;
      const status = support.querySelector('[data-study-share-status]');
      const field = support.querySelector('[data-study-share-url]');
      status.hidden = field.hidden = true;
      if (event.currentTarget.hasAttribute('data-study-share') && navigator.share) {
        try {
          await navigator.share({ title: 'Ruang Belajar', url });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = 'Tautan Ruang Belajar disalin.';
      } catch {
        field.value = url;
        field.hidden = false;
        field.focus();
        field.select();
        status.textContent = 'Salin tautan Ruang Belajar dari kolom berikut.';
      }
      status.hidden = false;
    }
    for (const button of support.querySelectorAll('[data-study-share], [data-study-copy]')) {
      button.addEventListener('click', shareStudy, { signal });
    }
  }
  const osce = document.querySelector('[data-study-osce]');
  if (osce) {
    const dropdown = osce.querySelector('[data-osce-semester-picker]');
    const activeLabel = osce.querySelector('[data-osce-active-label]');
    const activeModule = osce.querySelector('[data-osce-active-module] strong');
    const semesters = osce.querySelectorAll('.osce-semester-buttons button');
    function selectSemester(id) {
      let chosen = null;
      for (const button of semesters) {
        const panelId = button.getAttribute('aria-controls');
        const active = panelId === id;
        button.setAttribute('aria-pressed', String(active));
        document.getElementById(panelId).hidden = !active;
        if (active) chosen = button;
      }
      if (chosen && activeLabel) {
        activeLabel.textContent = chosen.dataset.semesterLabel || chosen.textContent.trim();
      }
      const num = Number(id.replace('osce-semester-', ''));
      if (activeModule && Number.isFinite(num) && num > 1) {
        activeModule.textContent = `Skill Lab ${num - 1}`;
      }
      if (dropdown?.open) dropdown.open = false;
    }
    const query = new URLSearchParams(location.search);
    const legacyBlock = [...osce.querySelectorAll('[data-osce-block]')]
      .find(block => block.dataset.osceBlock === query.get('blok'));
    const legacyModule = legacyBlock?.querySelector('a');
    if (legacyModule) {
      location.replace(legacyModule.href);
    } else {
      const requested = 'osce-semester-' + query.get('semester');
      const panel = legacyBlock?.closest('[data-osce-semester]') ?? document.getElementById(requested);
      const trigger = panel && osce.querySelector(`.osce-semester-buttons [aria-controls="${panel.id}"]`);
      if (trigger && !trigger.disabled) selectSemester(panel.id);
    }
    for (const button of semesters) {
      button.addEventListener('click', () => selectSemester(button.getAttribute('aria-controls')), { signal });
    }
    if (dropdown) {
      dropdown.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !dropdown.open) return;
        event.preventDefault();
        dropdown.open = false;
        dropdown.querySelector('summary')?.focus();
      }, { signal });
      document.addEventListener('click', event => {
        if (dropdown.open && !dropdown.contains(event.target)) dropdown.open = false;
      }, { signal });
    }
  }
  const shortcuts = document.querySelector('.study-shortcuts-more');
  shortcuts?.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !shortcuts.open) return;
    event.preventDefault();
    shortcuts.open = false;
    shortcuts.querySelector('summary').focus();
  }, { signal });
  const picker = document.querySelector('.study-block-picker');
  if (picker) {
    const trigger = picker.querySelector('summary');
    const panel = picker.querySelector('.study-picker-panel');
    const close = picker.querySelector('[data-close-block-picker]');
    const bottomSheet = matchMedia('(max-width: 700px)');
    function updateDialog() {
      if (bottomSheet.matches) {
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-labelledby', 'study-picker-title');
      } else {
        panel.removeAttribute('role');
        panel.removeAttribute('aria-modal');
        panel.removeAttribute('aria-labelledby');
      }
    }
    updateDialog();
    bottomSheet.addEventListener('change', updateDialog, { signal });
    function dismiss() {
      picker.open = false;
      trigger.focus({ preventScroll: true });
    }
    picker.addEventListener('toggle', () => {
      if (picker.open) close.focus({ preventScroll: true });
    }, { signal });
    close.addEventListener('click', dismiss, { signal });
    document.addEventListener('click', event => {
      if (picker.open && (!picker.contains(event.target) || event.target.matches('.study-picker-backdrop'))) {
        dismiss();
      }
    }, { signal });
    document.addEventListener('keydown', event => {
      if (!picker.open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        dismiss();
      } else if (event.key === 'Tab' && bottomSheet.matches) {
        const items = [...panel.querySelectorAll('button, a[href]')];
        const edge = event.shiftKey ? items[0] : items.at(-1);
        if (!panel.contains(document.activeElement) || document.activeElement === edge) {
          event.preventDefault();
          (event.shiftKey ? items.at(-1) : items[0]).focus();
        }
      }
    }, { signal });
  }
  initializeSkdiTracker(signal);
  for (const voucher of document.querySelectorAll('[data-voucher]')) {
    const button = voucher.querySelector('[data-copy-voucher]');
    const code = voucher.querySelector('code');
    const status = voucher.querySelector('[data-voucher-status]');
    button.hidden = false;
    button.addEventListener('click', async () => {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(code.textContent);
          if (!signal.aborted) status.textContent = 'Kode disalin.';
          return;
        } catch {
          // Clipboard access can be denied even when the API is available.
        }
      }
      if (signal.aborted) return;
      const selection = window.getSelection();
      if (selection) {
        code.focus({ preventScroll: true });
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = selection?.toString() === code.textContent
        ? 'Kode sudah dipilih. Gunakan menu Salin atau Ctrl+C (⌘C di Mac).'
        : 'Kode belum tersalin. Tekan lama atau blok kode untuk menyalinnya.';
    }, { signal });
  }

  const openCollapsible = () => {
    const id = location.hash.slice(1);
    const target = id ? document.getElementById(decodeURIComponent(id)) : null;
    if (target?.matches('details.study-collapsible')) target.open = true;
  };
  openCollapsible();
  window.addEventListener('hashchange', openCollapsible, { signal });
  const materials = document.querySelector('.study-material-disclosures');
  const exam = materials?.querySelector('#prioritas-ujian');
  const lectures = materials?.querySelector('#kuliah');
  if (exam && lectures) {
    for (const section of [exam, lectures]) {
      const panel = section.querySelector(':scope > details');
      const summary = panel.querySelector('summary');
      panel.addEventListener('toggle', () => {
        if (panel.open) {
          const other = section === exam ? lectures : exam;
          other.querySelector(':scope > details').open = false;
        }
        if (panel.open && summary === document.activeElement) {
          const box = summary.getBoundingClientRect();
          if (box.top < 125 || box.bottom > innerHeight) summary.scrollIntoView({ block: 'center' });
        }
      }, { signal });
    }
  }
  const indexNav = document.querySelector('.study-index');
  if (indexNav && 'IntersectionObserver' in window) {
    const links = [...indexNav.children];
    const sections = links.map(link => document.querySelector(link.hash));
    const header = document.querySelector('body > header');
    const stickyHeader = () => getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
    const highlight = () => {
      const top = stickyHeader() + indexNav.offsetHeight + 48;
      const bottom = innerHeight * .55;
      const visible = sections.filter(section => {
        const box = section.getBoundingClientRect();
        // Sisa section yang hanya mengintip di bawah tab bar tidak dihitung sebagai posisi aktif.
        return box.bottom > top && box.top < bottom;
      });
      const current = visible.find(section => '#' + section.id === location.hash) || visible[0];
      if (!current) return;
      const active = links[sections.indexOf(current)];
      if (active.hasAttribute('aria-current')) return;
      const offset = active.offsetLeft - (indexNav.clientWidth - active.offsetWidth) / 2;
      links.forEach(link => link.removeAttribute('aria-current'));
      active.setAttribute('aria-current', 'location');
      indexNav.scrollLeft = offset;
    };
    let observer;
    function observeSections() {
      observer?.disconnect();
      const headerHeight = stickyHeader();
      const top = headerHeight + indexNav.offsetHeight;
      indexNav.style.top = headerHeight + 'px';
      observer = new IntersectionObserver(highlight, {
        rootMargin: '-' + top + 'px 0px -' + Math.round(innerHeight * .45) + 'px 0px'
      });
      sections.forEach(section => observer.observe(section));
    }
    observeSections();
    window.addEventListener('resize', observeSections, { signal });
    window.addEventListener('hashchange', highlight, { signal });
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }
  const feedback = document.querySelector('[data-study-feedback]');
  const feedbackToggle = document.querySelector('[data-feedback-toggle]');
  feedbackToggle?.addEventListener('click', () => {
    const open = feedback.hidden;
    feedback.hidden = !open;
    feedbackToggle.setAttribute('aria-expanded', String(open));
    feedbackToggle.textContent = open ? 'Tutup form' : 'Tulis masukan';
  }, { signal });
  if (feedback && location.hash === '#beri-masukan') {
    try {
      // Latihan Soal membuka formulir di tab baru (sesi dan timer tetap berjalan), jadi pesan dititipkan di localStorage.
      const report = localStorage.getItem('study-quiz-report') || sessionStorage.getItem('study-quiz-report');
      if (report && !feedback.elements.message.value) {
        feedback.elements.category.value = 'Materi belajar';
        feedback.elements.message.value = report.slice(0, 1200);
        document.querySelector('#beri-masukan').open = true;
        if (feedback.hidden) feedbackToggle.click();
        const length = feedback.querySelector('#feedback-length');
        length.textContent = feedback.elements.message.value.length + ' / 1200 karakter';
        // Laporan soal tidak wajib menyebut nama.
        feedback.elements.name.required = false;
        const nameHint = feedback.querySelector('label[for="study-feedback-name"] span');
        if (nameHint) nameHint.textContent = '(opsional)';
        const notice = document.createElement('p');
        notice.className = 'study-feedback-prefill';
        notice.setAttribute('role', 'status');
        notice.textContent = 'Laporan soal sudah disiapkan. Periksa pesannya, lalu kirim.';
        feedback.prepend(notice);
        const reveal = () => {
          feedback.scrollIntoView({ block: 'start', behavior: 'instant' });
          feedback.elements.message.focus({ preventScroll: true });
        };
        requestAnimationFrame(reveal);
        // Katalog dan gambar di atas formulir dirender belakangan dan menggeser tata letak:
        // ikuti perubahan tinggi halaman sampai pengguna menggulir sendiri atau 3 detik berlalu.
        if ('ResizeObserver' in window) {
          const follow = new ResizeObserver(reveal);
          follow.observe(document.body);
          const stop = () => follow.disconnect();
          setTimeout(stop, 3000);
          for (const type of ['wheel', 'touchstart', 'keydown']) window.addEventListener(type, stop, { once: true, passive: true, signal });
          signal.addEventListener('abort', stop, { once: true });
        }
        localStorage.removeItem('study-quiz-report');
        sessionStorage.removeItem('study-quiz-report');
      }
    } catch {}
  }
  const commentsEndpoint = '/api/study-comments';
  const comments = document.querySelector('[data-study-comments]');
  const commentList = comments?.querySelector('[data-comment-list]');
  function showComment(comment) {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    const message = document.createElement('p');
    name.textContent = comment.name;
    message.textContent = comment.message;
    item.append(name, message);
    commentList.prepend(item);
    commentList.hidden = false;
    comments.querySelector('[data-no-comments]')?.remove();
  }
  let challengeApi;
  let challengeWidget;
  let challengeSiteKey;
  const consent = feedback?.querySelector('[name="public_comment"]');
  const challengeHost = feedback?.querySelector('[data-comment-challenge]');
  async function updateCommentChallenge() {
    if (!challengeSiteKey) return;
    challengeHost.hidden = !consent.checked;
    if (!consent.checked || challengeWidget !== undefined) return;
    try {
      challengeApi = await loadStudyChallenge();
      if (signal.aborted || !consent.checked || challengeWidget !== undefined) return;
      challengeHost.textContent = '';
      challengeWidget = challengeApi.render(challengeHost, { sitekey: challengeSiteKey, action: 'study_comment', size: 'compact' });
    } catch {
      if (!signal.aborted) challengeHost.textContent = 'Verifikasi belum bisa dimuat. Coba lagi atau kirim masukan secara privat.';
    }
  }
  consent?.addEventListener('change', updateCommentChallenge, { signal });
  signal.addEventListener('abort', () => {
    if (challengeWidget !== undefined) challengeApi.remove(challengeWidget);
  }, { once: true });
  if (feedback && commentList) {
    fetch(commentsEndpoint, { signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!Array.isArray(data?.comments) || signal.aborted) return;
        challengeSiteKey = data.siteKey;
        for (const comment of data.comments.slice().reverse()) showComment(comment);
        feedback.querySelector('[data-public-comment-option]').hidden = false;
      })
      .catch(() => {});
  }
  const messageField = feedback?.elements.message;
  function updateLength() {
    feedback.querySelector('#feedback-length').textContent = messageField.value.length + ' / 1200 karakter';
  }
  if (feedback) {
    messageField.addEventListener('input', updateLength, { signal });
    for (const field of feedback.querySelectorAll('.study-feedback-field :is(input,select,textarea)')) {
      const error = document.createElement('small');
      error.id = field.id + '-error';
      error.className = 'study-field-error';
      error.hidden = true;
      field.after(error);
      field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'), error.id].filter(Boolean).join(' '));
      const validate = () => {
        const problem = field.validity.valueMissing ? 'Lengkapi kolom ini.'
          : field.validity.typeMismatch ? 'Masukkan alamat email yang valid.' : field.validationMessage;
        field.setAttribute('aria-invalid', String(Boolean(problem)));
        error.hidden = !problem;
        error.textContent = problem ? '⚠ ' + problem : '';
      };
      field.addEventListener('invalid', validate, { signal });
      field.addEventListener('input', () => {
        if (!error.hidden) validate();
      }, { signal });
    }
  }
  feedback?.addEventListener('submit', async event => {
    event.preventDefault();
    const button = feedback.querySelector('button[type="submit"]');
    if (button.disabled) return;
    const status = feedback.querySelector('[data-feedback-status]');
    const failure = feedback.querySelector('[data-feedback-error]');
    const fields = new FormData(feedback);
    const publish = fields.get('public_comment') === 'yes';
    if (publish && challengeSiteKey && !fields.get('cf-turnstile-response')) {
      failure.textContent = 'Selesaikan verifikasi sebelum mengirim komentar.';
      void updateCommentChallenge();
      return;
    }
    button.disabled = true;
    button.textContent = 'Mengirim…';
    failure.textContent = '';
    status.dataset.state = 'pending';
    status.textContent = 'Mengirim masukan…';
    try {
      const response = await fetch(publish ? commentsEndpoint : feedback.action, {
        method: 'POST',
        body: fields,
        headers: { Accept: 'application/json' },
      });
      if (response.status === 429 && publish) {
        status.textContent = '';
        failure.textContent = 'Terlalu banyak kiriman. Coba lagi dalam beberapa menit.';
        return;
      }
      if (!response.ok) throw new Error('Feedback submission failed');
      const result = publish ? await response.json() : null;
      feedback.reset();
      updateLength();
      if (challengeHost) challengeHost.hidden = true;
      status.dataset.state = 'success';
      status.textContent = result?.pending ? 'Masukan terkirim. Komentar menunggu persetujuan.'
        : result?.published === false ? 'Masukan terkirim, tetapi komentar belum masuk antrean.'
        : 'Masukan berhasil dikirim. Terima kasih!';
    } catch {
      status.textContent = '';
      failure.textContent = 'Masukan belum bisa dikirim. Coba lagi atau gunakan tautan Lewat email.';
    } finally {
      if (publish && !signal.aborted && challengeWidget !== undefined) challengeApi.reset(challengeWidget);
      button.disabled = false;
      button.textContent = 'Kirim masukan';
    }
  }, { signal });

  const search=document.querySelector('#search'),category=document.querySelector('#category');if (search) {
    const results = document.querySelector('#results');
    const cards = [...results.querySelectorAll('.card')];
    const sort = document.querySelector('#study-sort');
    const catalogue = document.querySelector('#study-catalogue');
    const more = document.querySelector('#study-more');
    const journalCategories = document.querySelector('#journal-categories');
    const studyWords = sort || more
      ? new Map(cards.map(card => [card, studySearchWords(card.dataset.search + ' ' + card.dataset.category)]))
      : null;
    const step = Number(results.dataset.pageSize) || cards.length || 1;
    let limit = step;
    let linkedTarget;
    const hasMaterial = document.querySelector('#has-material');
    const chips = document.querySelector('[data-filter-chips]');
    const clear = document.querySelector('[data-filter-reset]');
    const withMaterial = new Set(hasMaterial ? cards.filter(card => card.querySelector('[data-available="1"]')) : []);
    const controls = { cari: search, departemen: category, urut: sort, materi: hasMaterial };
    function syncFilters() {
      const url = new URL(location.href);
      chips.replaceChildren();
      for (const [key, field] of Object.entries(controls)) {
        const value = field === hasMaterial ? (field.checked ? '1' : '') : field.value.trim();
        if (!value || (field === sort && value === 'module')) {
          url.searchParams.delete(key);
          continue;
        }
        url.searchParams.set(key, value);
        const chip = document.createElement('button');
        chip.type = 'button';
        const label = field === hasMaterial ? 'Ada materi' : field.selectedOptions?.[0]?.textContent || value;
        chip.textContent = label + ' ×';
        chip.setAttribute('aria-label', 'Hapus filter ' + label);
        chip.onclick = () => {
          if (field === hasMaterial) field.checked = false;
          else field.value = field === sort ? 'module' : '';
          sort.dispatchEvent(new Event('change'));
          field.focus();
        };
        chips.append(chip);
      }
      clear.hidden = !chips.childElementCount;
      if (url.href !== location.href) history.replaceState(history.state, '', url);
    }
    function filter() {
      const query = search.value.trim().toLocaleLowerCase('id');
      const terms = studyWords ? studySearchWords(query) : [];
      const selectedCategory = journalCategories?.querySelector(':checked')?.value ?? category?.value;
      let count = 0;
      let visibleCount = 0;
      for (const card of sort ? results.children : cards) {
        const matches = (!hasMaterial?.checked || withMaterial.has(card)) && (!selectedCategory || card.dataset.category === selectedCategory)
          && (studyWords
            ? Number.isFinite(studyMatchScore(terms, studyWords.get(card)))
            : (card.dataset.search + ' ' + card.dataset.category).toLocaleLowerCase('id').includes(query));
        card.hidden = !matches || (++count > limit && card !== linkedTarget);
        if (!card.hidden) visibleCount++;
      }
      document.querySelector('#empty').hidden = count > 0;
      document.querySelector('#count').textContent = count > limit
        ? limit + ' dari ' + count + ' hasil' : count + (journalCategories ? ' tulisan' : ' hasil');
      if (hasMaterial) {
        document.querySelector('#count').textContent = 'Menampilkan ' + visibleCount + ' dari ' + count + ' hasil · ' + cards.length + ' kuliah';
        syncFilters();
      }
      if (more) more.hidden = count <= limit;
    }
    function reset() {
      limit = step;
      linkedTarget = undefined;
      filter();
    }
    function revealLinkedCard() {
      if (location.hash === '#prioritas-ujian') {
        const examPanel = document.querySelector('.study-exam-panel');
        if (examPanel) examPanel.open = true;
      }
      const target = cards.find(card => card.id && '#' + card.id === location.hash);
      if (catalogue && (target || location.hash === '#kuliah')) catalogue.open = true;
      if (!target) {
        if (linkedTarget) {
          linkedTarget = undefined;
          filter();
        }
        const section = location.hash === '#kuliah' ? lectures : location.hash === '#prioritas-ujian' ? exam : null;
        if (section) {
          section.querySelector('summary').focus({ preventScroll: true });
          section.scrollIntoView({ block: 'start' });
        }
        return;
      }
      if (catalogue) {
        linkedTarget = target;
        filter();
        if (target.hidden) {
          search.value = '';
          category.value = '';
          hasMaterial.checked = false;
          filter();
        }
      } else if (target.hidden) {
        search.value = '';
        category.value = '';
        limit = Math.max(limit, cards.indexOf(target) + 1);
        filter();
      }
      const title = target.querySelector('h3');
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    }
    let timer;
    search.addEventListener('input', () => {
      clearTimeout(timer);
      if (hasMaterial) timer = setTimeout(reset, 200);
      else reset();
    }, { signal });
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    (journalCategories ?? category).addEventListener('change', reset);
    if (sort) {
      const params = new URLSearchParams(location.search);
      search.value = params.get('cari') || '';
      category.value = params.get('departemen') || '';
      if (!category.value) category.value = '';
      sort.value = params.get('urut') || 'module';
      if (!sort.value) sort.value = 'module';
      hasMaterial.checked = params.get('materi') === '1';
      if (search.value || category.value || hasMaterial.checked || sort.value !== 'module') catalogue.open = true;
      hasMaterial.addEventListener('change', reset, { signal });
      clear.addEventListener('click', () => {
        search.value = category.value = '';
        hasMaterial.checked = false;
        sort.value = 'module';
        reorder();
        search.focus();
      }, { signal });
      function reorder() {
        const ordered = sort.value === 'date'
          ? [...cards].sort((left, right) => (left.dataset.sortDate || '9999').localeCompare(right.dataset.sortDate || '9999'))
          : sort.value === 'material' ? [...cards].sort((a, b) => withMaterial.has(b) - withMaterial.has(a)) : cards;
        results.append(...ordered);
        reset();
      }
      sort.addEventListener('change', reorder, { signal });
      reorder();
      document.addEventListener('click', event => {
        const anchor = event.target.closest('a[href]');
        if (!anchor || anchor.pathname !== location.pathname || anchor.origin !== location.origin || !anchor.hash
            || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const linkedCard = cards.find(card => '#' + card.id === anchor.hash);
        if (anchor.hasAttribute('data-next-material')) {
          const material = linkedCard?.querySelector('.study-material');
          if (material) material.open = true;
        }
        if (linkedCard) {
          event.preventDefault();
          // A manually opened exam panel has no fragment for Back to restore.
          if (exam?.contains(anchor) && location.hash !== '#prioritas-ujian') {
            history.replaceState(history.state, '', '#prioritas-ujian');
          }
          if (anchor.hash !== location.hash) history.pushState(history.state, '', anchor.hash);
          revealLinkedCard();
        } else if (anchor.hash === location.hash) {
          revealLinkedCard();
        }
      }, { signal });
    }
    if (more) {
      more.addEventListener('click', () => {
        const previous = new Set([...results.children].filter(card => !card.hidden));
        limit += step;
        filter();
        const next = [...results.children].find(card => !card.hidden && !previous.has(card));
        if (next) {
          next.tabIndex = -1;
          next.focus();
        }
      });
    }
    if (!sort) filter();
    if (more || sort) {
      window.addEventListener('hashchange', revealLinkedCard, { signal });
      revealLinkedCard();
      if (location.hash && document.readyState !== 'complete') {
        window.addEventListener('pageshow', revealLinkedCard, { once: true, signal });
      }
    }
  }
  const fullSchedule = document.querySelector('[data-full-schedule]');
  if (fullSchedule) initializeFullSchedule(fullSchedule, signal);
  const agenda = document.querySelector('#jadwal-kuliah');
  const scheduleSource = agenda?.querySelector('[data-schedule-source]');
  if (scheduleSource && agenda.querySelector('[data-agenda-clock]')) {
    const agendaHash = location.hash;
    const agendaAnchor = agendaHash === '#jadwal-kuliah' ? agenda
      : agendaHash === '#sisa-kelas' || agendaHash === '#arsip-kelas' ? agenda.querySelector(agendaHash) : null;
    const navigation = performance.getEntriesByType('navigation')[0];
    let alignAgenda = Boolean(agendaAnchor) && navigation?.type !== 'back_forward';
    const anchorListeners = new AbortController();
    function cancelAlignment() {
      alignAgenda = false;
      anchorListeners.abort();
    }
    if (alignAgenda) {
      const options = { passive: true, signal: anchorListeners.signal };
      for (const event of ['wheel', 'touchmove', 'pointerdown', 'hashchange']) {
        window.addEventListener(event, cancelAlignment, options);
      }
      window.addEventListener('keydown', event => {
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab'].includes(event.key)) {
          cancelAlignment();
        }
      }, options);
      signal.addEventListener('abort', cancelAlignment, { once: true });
    }
    function finishAlignment() {
      // The schedule and next-class card can grow after the browser's native anchor jump.
      if (alignAgenda && location.hash === agendaHash && !agendaAnchor.hidden) {
        agendaAnchor.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      cancelAlignment();
      signal.removeEventListener('abort', cancelAlignment);
    }
    const errorPanel = agenda.querySelector('[data-schedule-error]');
    const summary = document.querySelector('[data-study-next]');
    const summaryStatus = summary?.querySelector('[data-next-status]');
    async function loadAgenda() {
      errorPanel.hidden = true;
      if (summaryStatus) summaryStatus.textContent = 'Memuat jadwal…';
      summary?.setAttribute('aria-busy', 'true');
      try {
        const response = await fetch(scheduleSource.dataset.scheduleSource, { signal });
        if (!response.ok) throw new Error('Schedule unavailable');
        const { markup } = await response.json();
        if (signal.aborted) return;
        if (typeof markup !== 'string') throw new Error('Schedule unavailable');
        initializeStudyAgenda(agenda, new DOMParser().parseFromString(markup, 'text/html'), signal);
      } catch {
        if (!signal.aborted) {
          errorPanel.hidden = false;
          if (summaryStatus) summaryStatus.textContent = 'Jadwal belum bisa dimuat. Coba lagi di bagian Jadwal Kuliah.';
        }
      } finally {
        summary?.removeAttribute('aria-busy');
        finishAlignment();
      }
    }
    errorPanel.querySelector('button').addEventListener('click', loadAgenda, { signal });
    void loadAgenda();
  }
  const recipeFilter = document.querySelector('[data-recipe-filter]');
  if (recipeFilter) {
    const input = recipeFilter.querySelector('input');
    const status = recipeFilter.querySelector('[role="status"]');
    const chips = recipeFilter.querySelector('.resep-chips');
    const expand = recipeFilter.querySelector('[data-recipe-expand]');
    const groups = [...document.querySelectorAll('.resep-results > section')].map(section => ({
      section,
      label: section.querySelector('h2').textContent,
      rows: [...section.querySelectorAll('[data-recipe-search-row]')].map(row => ({
        row,
        details: row.querySelector('details'),
        words: studySearchWords(row.textContent),
      })),
    }));
    const allRows = groups.flatMap(group => group.rows);
    let selected = null;
    let expanded = false;
    function filterRecipes() {
      const terms = studySearchWords(input.value);
      let count = 0;
      for (const group of groups) {
        let matches = 0;
        for (const { row, words, details } of group.rows) {
          row.hidden = (selected !== null && selected !== group) ||
            !terms.every(term => words.some(word => word.includes(term)));
          if (row.hidden) details.open = false;
          else matches++;
        }
        group.section.hidden = matches === 0;
        count += matches;
      }
      expand.disabled = count === 0;
      status.textContent = count ? 'Menampilkan ' + count + ' dari ' + allRows.length + ' penyakit.'
        : 'Tidak ada penyakit atau obat yang cocok.';
      for (const [i, chip] of [...chips.children].entries()) {
        chip.setAttribute('aria-pressed', String((groups[i - 1] ?? null) === selected));
      }
    }
    function expandRecipes(open) {
      expanded = open;
      for (const { row, details } of allRows) {
        if (open) details.removeAttribute('name');
        details.open = open && !row.hidden;
        if (!open) details.setAttribute('name', 'resep-penyakit');
      }
      expand.textContent = open ? 'Tutup semua' : 'Buka semua';
    }
    if (allRows.length) {
      for (const group of [null, ...groups]) {
        const chip = document.createElement('button');
        chip.type = 'button';
        const count = document.createElement('small');
        count.textContent = group?.rows.length ?? allRows.length;
        chip.append((group?.label || 'Semua') + ' ', count);
        chip.addEventListener('click', () => {
          selected = group;
          if (expanded) expandRecipes(false);
          filterRecipes();
        }, { signal });
        chips.append(chip);
      }
      recipeFilter.hidden = false;
      expandRecipes(false);
      filterRecipes();
      expand.addEventListener('click', () => expandRecipes(!expanded), { signal });
      input.addEventListener('input', () => {
        if (expanded) expandRecipes(false);
        filterRecipes();
      }, { signal });
      recipeFilter.querySelector('[data-recipe-reset]').addEventListener('click', () => {
        input.value = '';
        selected = null;
        expandRecipes(false);
        filterRecipes();
        input.focus();
      }, { signal });
    }
  }
  for (const button of document.querySelectorAll('[data-copy-rx]')) {
    button.hidden = false;
    let feedback;
    button.addEventListener('click', async () => {
      const text = [...button.closest('.resep-rx').querySelectorAll('code')]
        .map(line => line.textContent.trim()).join('\n');
      clearTimeout(feedback);
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'Resep disalin';
      } catch {
        button.textContent = 'Gagal menyalin';
      }
      feedback = setTimeout(() => { button.textContent = 'Salin resep'; }, 1800);
    }, { signal });
    signal.addEventListener('abort', () => clearTimeout(feedback), { once: true });
  }
  const unifiedSearch = document.querySelector('#study-search');
  if (unifiedSearch) {
    const panel = unifiedSearch.closest('[role="search"]');
    const results = panel.querySelector('#study-search-results');
    const status = panel.querySelector('[role="status"]');
    let groups;
    function indexSearchGroups() {
      return [...results.querySelectorAll('[data-search-group]')].map(section => ({
        section,
        entries: [...section.querySelector('template').content.children].map(item => ({
          item,
          words: studySearchWords(item.querySelector('strong').textContent),
          context: studySearchWords(item.dataset.terms),
        })),
      }));
    }

    function updateSearch() {
      const terms = studySearchWords(unifiedSearch.value);
      if (terms.length) groups ??= indexSearchGroups();
      let count = 0;
      for (const { section, entries } of groups ?? []) {
        const matches = terms.length ? entries
          .map(({ item, words, context }) => ({ item, score: studyMatchScore(terms, words, context) }))
          .filter(result => Number.isFinite(result.score))
          .sort((a, b) => a.score - b.score)
          .map(({ item }) => item.cloneNode(true)) : [];
        const more = section.querySelector('details');
        section.querySelector(':scope > ul').replaceChildren(...matches.slice(0, 5));
        more.querySelector('ul').replaceChildren(...matches.slice(5));
        more.querySelector('summary').textContent = `Tampilkan ${matches.length - 5} hasil lainnya`;
        more.open = false;
        more.hidden = matches.length <= 5;
        section.hidden = matches.length === 0;
        count += matches.length;
      }
      results.hidden = count === 0;
      status.textContent = count ? `${count} hasil`
        : unifiedSearch.value.trim() ? 'Tidak ada hasil. Coba nama atau kata kunci lain.' : '';
    }

    unifiedSearch.addEventListener('input', updateSearch);
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape' && unifiedSearch.value) {
        event.preventDefault();
        unifiedSearch.value = '';
        unifiedSearch.focus();
        updateSearch();
      }
    });
    panel.hidden = false;
    updateSearch();
  }

  const studyQuote = document.querySelector('.study-quote');
  if (studyQuote && 'IntersectionObserver' in window) {
    const quoteObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        studyQuote.classList.add('study-quote--near');
        quoteObserver.disconnect();
      }
    }, { rootMargin: '300px' });
    quoteObserver.observe(studyQuote);
    signal.addEventListener('abort', () => quoteObserver.disconnect(), { once: true });
  }


}

// Compatibility for old bookmarks, with a strict allowlist.
const old = location.hash.slice(1);
if (['home', 'journal', 'about'].includes(old)) location.replace(old === 'home' ? '/' : '/' + old + '/');
else if (/^article\/[a-z0-9-]+$/.test(old)) location.replace('/journal/' + old.split('/')[1] + '/');

let pageLifecycle = new AbortController();
initializePage(pageLifecycle.signal);

const primaryRoutes = new Set(['/', '/journal/', '/about/']);
const loadedPages = new Map();
const navigationCacheLifetime = 5 * 60 * 1000;
const scrollPositions = new Map();
const headSelectors = [
  'meta[name="description"]', 'meta[property="og:title"]',
  'meta[property="og:description"]', 'meta[property="og:url"]',
  'meta[property="og:image"]', 'link[rel="canonical"]',
];
let renderedPath = location.pathname;
let navigationVersion = 0;
let pageTransition;

function isPrimaryRoute(url) {
  return url.origin === location.origin && primaryRoutes.has(url.pathname) && !url.search && !url.hash;
}

function navigationDestination(event) {
  const link = event.target.closest('a[href]');
  if (!link || link.hasAttribute('download') || (link.target && link.target.toLowerCase() !== '_self')) return null;

  const destination = new URL(link.href);
  return isPrimaryRoute(destination) && destination.pathname !== renderedPath ? destination : null;
}

function requestPage(url) {
  const cached = loadedPages.get(url.href);
  if (cached && Date.now() < cached.expires) return cached.request;
  const request = fetch(url, { headers: { Accept: 'text/html' } })
    .then(async response => {
      if (!response.ok || response.url !== url.href) throw new Error('Unexpected navigation response');

      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      const main = page.querySelector('main#main');
      if (!main || page.querySelector('link[rel="stylesheet"]')?.getAttribute('href') !==
          document.querySelector('link[rel="stylesheet"]')?.getAttribute('href')) throw new Error('Incompatible page');
      return { page, main };
    })
    .catch(error => {
      if (loadedPages.get(url.href)?.request === request) loadedPages.delete(url.href);
      throw error;
    });

  loadedPages.set(url.href, { request, expires: Date.now() + navigationCacheLifetime });
  return request;
}

function replacePage(destination, page, main, restoring) {
  if (!restoring) {
    scrollPositions.set(renderedPath, window.scrollY);
    history.pushState(null, '', destination);
  }
  renderedPath = destination.pathname;
  pageLifecycle.abort();
  pageLifecycle = new AbortController();
  const nextMain = document.importNode(main, true);
  document.querySelector('main#main').replaceWith(nextMain);
  document.title = page.title;
  for (const selector of headSelectors) {
    const element = document.head.querySelector(selector);
    const next = page.head.querySelector(selector);
    if (element && next) element.replaceWith(document.importNode(next, true));
  }

  for (const selector of ['.header-inner .brand', '.site-footer-brand .brand', '.site-footer-bottom > small']) {
    const current = document.querySelector(selector);
    const next = page.querySelector(selector);
    if (current && next && !current.isEqualNode(next)) current.replaceWith(document.importNode(next, true));
  }

  for (const link of document.querySelectorAll('header nav a')) {
    if (link.pathname === renderedPath) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  setMenu(false);
  initializePage(pageLifecycle.signal);
  const heading = nextMain.querySelector('h1') ?? nextMain;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  document.querySelector('#site-route-status').textContent = 'Halaman ' + (heading.textContent.trim() || document.title);
  window.scrollTo({ top: restoring ? scrollPositions.get(renderedPath) ?? 0 : 0, behavior: 'instant' });
}

async function visitPage(destination, restoring = false) {
  const version = ++navigationVersion;
  pageTransition?.skipTransition();
  try {
    const { page, main } = await requestPage(destination);
    if (version !== navigationVersion) return;

    const update = () => {
      if (version === navigationVersion) replacePage(destination, page, main, restoring);
    };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pageTransition = document.startViewTransition(update);
      await pageTransition.updateCallbackDone;
    } else {
      update();
    }
  } catch {
    if (version !== navigationVersion) return;
    if (restoring) location.reload();
    else location.assign(destination);
  }
}

if (primaryRoutes.has(renderedPath) && !location.search) {
  function warmPage(event) {
    if (navigator.connection?.saveData) return;
    const destination = navigationDestination(event);
    if (destination) requestPage(destination).catch(() => {});
  }

  // Warm the most likely destinations one at a time, after the current page loads.
  function prefetchPrimaryPages() {
    const connection = navigator.connection;
    if (connection?.saveData || (connection?.effectiveType && connection.effectiveType !== '4g')) return;
    const queue = ['/journal/'].filter(path => path !== renderedPath).slice(0, 2);
    const whenIdle = callback => window.requestIdleCallback
      ? window.requestIdleCallback(callback, { timeout: 1500 })
      : window.setTimeout(callback, 750);
    function warmNext() {
      const path = queue.shift();
      if (!path) return;
      if (path === renderedPath || document.visibilityState !== 'visible') {
        whenIdle(warmNext);
        return;
      }
      requestPage(new URL(path, location.origin)).catch(() => {}).finally(() => whenIdle(warmNext));
    }
    whenIdle(warmNext);
  }
  if (document.readyState === 'complete') prefetchPrimaryPages();
  else window.addEventListener('load', prefetchPrimaryPages, { once: true });

  document.addEventListener('pointerover', warmPage);
  document.addEventListener('pointerdown', warmPage, { passive: true });
  document.addEventListener('focusin', warmPage);
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const destination = navigationDestination(event);
    if (!destination) return;
    event.preventDefault();
    visitPage(destination);
  });
  window.addEventListener('popstate', () => {
    ++navigationVersion;
    pageTransition?.skipTransition();
    const destination = new URL(location.href);
    if (destination.pathname === renderedPath && (!destination.search || document.querySelector('#has-material'))) return;
    if (isPrimaryRoute(destination)) visitPage(destination, true);
    else location.reload();
  });
}

const journalStory = document.querySelector('[data-journal-story]');
if (journalStory) {
  journalStory.hidden = false;
  journalStory.addEventListener('click', async () => {
    const status = journalStory.closest('[data-journal-engagement]').querySelector('.journal-story-status');
    journalStory.disabled = true;
    status.textContent = 'Menyiapkan gambar Story…';
    try {
      const { openJournalStory } = await import(journalStory.dataset.journalStory);
      await openJournalStory(journalStory);
      status.textContent = '';
    } catch {
      status.textContent = 'Gambar Story gagal dibuat. Coba lagi.';
    } finally {
      journalStory.disabled = false;
    }
  });
}

}
const siteVisitors = document.querySelector('.site-visitors');
if (siteVisitors) {
  const endpoint = '/api/site-visitors';
  const counters = [...siteVisitors.querySelectorAll('[data-visit-count]')];
  const number = new Intl.NumberFormat('id-ID');
  let request;
  let lastRefresh = 0;
  const quiz = document.querySelector('[data-metpen]');

  async function registerVisit(signal) {
    if (navigator.globalPrivacyControl === true) return;
    try {
      const day = String(Math.floor((Date.now() + 8 * 3_600_000) / 86_400_000));
      if (localStorage.getItem('site-visitor-day') === day) return;
      const visitor = localStorage.getItem('site-visitor') || crypto.randomUUID();
      localStorage.setItem('site-visitor', visitor);
      const result = await fetch(endpoint, {
        method: 'POST', headers: { 'X-Site-Visitor': visitor }, signal,
      });
      if (result.ok) localStorage.setItem('site-visitor-day', day);
    } catch {
      // Statistics can still be read when storage or visit registration is unavailable.
    }
  }

  async function refresh() {
    if (document.hidden || request || quiz?.dataset.screen === 'quiz') return;
    request = new AbortController();
    const requestSignal = () => AbortSignal.any([request.signal, AbortSignal.timeout(8000)]);
    try {
      await registerVisit(requestSignal());
      if (request.signal.aborted) return;
      const response = await fetch(endpoint, { cache: 'no-store', signal: requestSignal() });
      if (!response.ok) throw new Error('Visitor statistics unavailable');
      const counts = await response.json();
      if (!counters.every(el => Number.isSafeInteger(counts[el.dataset.visitCount]) && counts[el.dataset.visitCount] >= 0)) {
        throw new Error('Invalid visitor counts');
      }
      for (const el of counters) el.textContent = number.format(counts[el.dataset.visitCount]);
      siteVisitors.hidden = Boolean(request.signal.aborted);
    } catch {
      siteVisitors.hidden = true;
    } finally {
      request = undefined;
      lastRefresh = Date.now();
    }
  }
  quiz?.addEventListener('quiz-screen-change', () => {
    if (quiz.dataset.screen === 'quiz') {
      request?.abort();
      siteVisitors.hidden = true;
    } else void refresh();
  });
  void refresh();
  setInterval(refresh, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (Date.now() - lastRefresh >= 60_000) void refresh();
  });
}

const manuscriptInitial = document.querySelector('[data-initial-art]');
if (manuscriptInitial) {
  const image = new Image();
  image.src = manuscriptInitial.dataset.initialArt;
  image.decode().then(() => {
    manuscriptInitial.style.setProperty('--initial-art', `url("${image.src}")`);
    manuscriptInitial.classList.add('initial-art-loaded');
  }, () => {
    // Keep the text initial visible when the decorative image fails.
  });
}

const journalMode = document.querySelector('.journal-mode-group');
if (journalMode) {
  const root = document.documentElement;
  const buttons = journalMode.querySelectorAll('[data-journal-mode]');
  const syncMode = () => {
    const current = root.dataset.journalReading || 'standard';
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.journalMode === current));
  };
  syncMode();
  journalMode.hidden = false;
  journalMode.addEventListener('click', event => {
    const mode = event.target.closest('[data-journal-mode]')?.dataset.journalMode;
    if (!mode) return;
    if (mode === 'manuscript') root.dataset.journalReading = mode;
    else delete root.dataset.journalReading;
    syncMode();
    try { localStorage.setItem('journal-reading-mode', mode); } catch {}
  });
}

const engagement = document.querySelector('[data-journal-engagement]');
if (engagement) {
  const status = engagement.querySelector(".journal-engagement-status");
  const retry = engagement.querySelector('[data-engagement-retry]');
  const reactions = [...engagement.querySelectorAll('[data-reaction]')];
  const counts = [...engagement.querySelectorAll('[data-count]')];
  const format = new Intl.NumberFormat('id-ID');
  const readerKey = 'journal-reader';
  let reader = globalThis.crypto.randomUUID();
  try {
    reader = localStorage.getItem(readerKey) || reader;
    localStorage.setItem(readerKey, reader);
  } catch {}
  let pending = false;
  let lastChange = {};

  async function updateEngagement(change = {}) {
    if (pending) return;
    pending = true;
    lastChange = change;
    retry.setAttribute('aria-disabled', 'true');
    status.textContent = '';
    try {
      const response = await fetch('/api/journal-engagement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: engagement.dataset.journalEngagement, reader, ...change }),
      });
      if (!response.ok) throw new Error('Engagement unavailable');
      const data = await response.json();
      for (const count of counts) count.textContent = format.format(data[count.dataset.count]);
      for (const button of reactions) {
        button.setAttribute('aria-pressed', String(Boolean(data[button.dataset.reaction])));
        button.disabled = false;
      }
      if (!retry.hidden) {
        status.textContent = change.reaction ? 'Reaksi tersimpan.' : 'Jumlah interaksi sudah dimuat.';
        if (document.activeElement === retry) {
          const target = reactions.find(button => button.dataset.reaction === change.reaction) ?? reactions[0];
          target.focus();
        }
      }
      retry.hidden = true;
    } catch {
      status.textContent = change.reaction ? 'Reaksi gagal disimpan.' : 'Jumlah interaksi belum bisa dimuat.';
      retry.hidden = false;
    } finally {
      pending = false;
      retry.removeAttribute('aria-disabled');
    }
  }

  for (const button of reactions) {
    button.addEventListener('click', () => updateEngagement({
      reaction: button.dataset.reaction,
      enabled: button.getAttribute('aria-pressed') !== 'true',
    }));
  }
  retry.addEventListener('click', () => updateEngagement(lastChange));
  engagement.hidden = false;
  if (document.visibilityState === 'visible') updateEngagement();
  else document.addEventListener('visibilitychange', () => updateEngagement(), { once: true });
}

const journalSpotify = document.querySelector('[data-journal-spotify]');
if (journalSpotify) {
  const host = journalSpotify.querySelector('[data-spotify-player]');
  const player = journalSpotify.querySelector('template');
  const syncPlayer = () => {
    if (!journalSpotify.open) host.replaceChildren();
    else if (!host.firstElementChild) host.append(player.content.cloneNode(true));
  };
  journalSpotify.addEventListener('toggle', syncPlayer);
  syncPlayer();
}
