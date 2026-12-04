export function mount(panel, signal) {
  const root = panel.querySelector('.calendar-agenda[data-day]');
  if (!root || root.hasAttribute('data-calendar-full')) return;

  const { today, google } = root.dataset;
  const configured = google === 'true';
  const grid = root.querySelector('.days');
  const week = root.querySelector('.calendar-week');
  const toggleMonth = root.querySelector('[data-toggle-month]');
  const mobileTasks = root.querySelector('.overview-mobile-tasks');
  root.classList.add('calendar-switchable');
  week.hidden = toggleMonth.hidden = mobileTasks.hidden = false;
  toggleMonth.addEventListener('click', () => {
    const expanded = root.classList.toggle('calendar-show-month');
    toggleMonth.setAttribute('aria-expanded', String(expanded));
    toggleMonth.textContent = expanded ? 'Lihat minggu' : 'Lihat bulan';
  }, { signal });
  const [previous, next] = root.querySelectorAll('.calendar-heading a');
  const monthHeading = root.querySelector('.calendar-heading h2');
  const taskDate = root.querySelector('[data-overview-task-date]');
  const dayHeading = root.querySelector('.agenda-heading h2');
  const googleAgenda = root.querySelector('#calendar-google');
  const dueList = root.querySelector('.due-list');
  const empty = root.querySelector('.agenda-empty');
  const template = root.querySelector('#calendar-tasks');
  const tasks = [...dueList.children, ...template.content.children]
    .sort((a, b) => a.dataset.due.localeCompare(b.dataset.due));

  const dateLabel = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const weekday = new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' });
  const months = new Map();
  const pending = new Map();
  const calendarPath = location.pathname;
  const dayLink = day => calendarPath + '?day=' + day + '#agenda';
  const toDate = day => new Date(day + 'T12:00:00Z');
  const iso = date => date.toISOString().slice(0, 10);
  const initialDay = root.dataset.day;
  const initialUrl = location.href;
  let selected = initialDay;
  let visibleMonth = selected.slice(0, 7);
  let revision = 0;

  const planner = root.querySelector('#sesi-fokus');
  let plannerDay = initialDay;
  let plannerRequest;

  async function showPlannerDay(day) {
    if (!planner || day === plannerDay) return;
    plannerDay = day;
    plannerRequest?.abort();
    const controller = new AbortController();
    plannerRequest = controller;
    const requestSignal = AbortSignal.any([signal, controller.signal]);
    const content = planner.querySelector('[data-planner-agenda-content]');
    content.textContent = 'Memuat blok waktu…';
    content.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(calendarPath + '?planner-day=' + encodeURIComponent(day), { signal: requestSignal });
      if (!response.ok) throw new Error('Planner request failed');
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      const nextContent = template.content.firstElementChild;
      if (!nextContent?.matches('[data-planner-agenda-content]')) throw new Error('Missing planner content');
      if (!requestSignal.aborted) content.replaceWith(nextContent);
    } catch {
      if (requestSignal.aborted) return;
      plannerDay = null;
      content.removeAttribute('aria-busy');
      const retry = document.createElement('a');
      retry.href = calendarPath + '?day=' + encodeURIComponent(day) + '#sesi-fokus';
      retry.textContent = 'Muat ulang blok waktu';
      content.replaceChildren(retry);
    }
  }

  function setLink(link, day) {
    link.dataset.calendarDate = day;
    link.href = dayLink(day);
  }

  function showMonth(day) {
    const month = day.slice(0, 7);
    if (month === visibleMonth) return;
    visibleMonth = month;
    const date = toDate(day);
    const year = date.getUTCFullYear();
    const index = date.getUTCMonth();
    const monthStart = offset => new Date(Date.UTC(year, index + offset, 1));
    monthHeading.textContent = monthLabel.format(date);
    setLink(previous, iso(monthStart(-1)));
    setLink(next, iso(monthStart(1)));
    const cells = document.createDocumentFragment();
    for (let i = 0; i < monthStart(0).getUTCDay(); i++) cells.append(document.createElement('span'));
    const count = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
    for (let i = 1; i <= count; i++) {
      const link = document.createElement('a');
      const value = month + '-' + String(i).padStart(2, '0');
      setLink(link, value);
      link.textContent = i;
      if (value === today) link.setAttribute('aria-current', 'date');
      cells.append(link);
    }
    grid.querySelectorAll(':scope > :not(small)').forEach(cell => cell.remove());
    grid.append(cells);
  }

  function showWeek(day) {
    if ([...week.children].some(link => link.dataset.calendarDate === day)) return;
    const start = toDate(day);
    start.setUTCDate(start.getUTCDate() - start.getUTCDay());
    const links = Array.from({ length: 7 }, (_, offset) => {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + offset);
      const link = document.createElement('a');
      setLink(link, iso(date));
      const label = document.createElement('small');
      label.textContent = weekday.format(date);
      const number = document.createElement('strong');
      number.textContent = date.getUTCDate();
      link.append(label, number);
      if (iso(date) === today) link.setAttribute('aria-current', 'date');
      return link;
    });
    week.replaceChildren(...links);
  }

  function updateDays(calendar) {
    const openCount = dueList.querySelectorAll('[data-agenda-task]:not([data-agenda-completed])').length;
    mobileTasks.querySelector('[data-mobile-due-count]').textContent =
      openCount ? openCount + ' tugas terbuka' : 'Tidak ada tugas terbuka';
    const taskDates = new Set(tasks.filter(task => !task.hasAttribute('data-agenda-completed')).map(task => task.dataset.due));
    for (const link of root.querySelectorAll('.days a, .calendar-week a')) {
      const day = link.dataset.calendarDate;
      const hasTask = taskDates.has(day);
      const hasEvent = calendar && Object.hasOwn(calendar.days, day);
      link.classList.toggle('selected', day === selected);
      link.classList.toggle('marked', hasTask || hasEvent);
      link.setAttribute('aria-label', dateLabel.format(toDate(day)) + (day === selected ? ', dipilih' : '') + (hasTask ? ', ada tugas' : '') + (hasEvent ? ', ada acara Google Calendar' : ''));
    }
  }

  function loadMonth(month) {
    if (!pending.has(month)) {
      const request = fetch(calendarPath + '?calendar-data=' + month + '-01', { cache: 'no-store', signal })
        .then(response => {
          if (!response.ok) throw new Error('Calendar request failed');
          return response.json();
        })
        .then(calendar => {
          if (calendar.status === 'connected' || calendar.status === 'disconnected') {
            months.set(month, { calendar, expires: Date.now() + 120000 });
            if (months.size > 6) months.delete(months.keys().next().value);
          }
          return calendar;
        })
        .finally(() => pending.delete(month));
      pending.set(month, request);
    }
    return pending.get(month);
  }

  function showGoogle(calendar) {
    googleAgenda.innerHTML = calendar.days[selected] ?? calendar.fallback;
    updateDays(calendar);
  }

  async function showDay(day) {
    const requestRevision = ++revision;
    selected = day;
    void showPlannerDay(day);
    const month = day.slice(0, 7);
    showMonth(day);
    showWeek(day);
    dayHeading.textContent = dateLabel.format(toDate(day));
    if (taskDate) taskDate.textContent = day === today ? 'Hari ini dan lewat tenggat' : dayHeading.textContent;
    for (const task of tasks) task.querySelector('input[name="day"]').value = day;
    const due = tasks.filter(task => day === today
      ? task.dataset.due <= today && (task.dataset.status !== 'done' || task.dataset.due === today || task.hasAttribute('data-completed-today'))
      : task.dataset.due === day);
    dueList.replaceChildren(...due);
    dueList.hidden = !due.length;
    empty.hidden = Boolean(due.length);

    const cached = months.get(month);
    if (cached?.expires > Date.now()) {
      showGoogle(cached.calendar);
      return;
    }
    months.delete(month);
    updateDays();
    if (!configured) return;
    googleAgenda.textContent = 'Memuat Google Calendar…';
    try {
      const calendar = await loadMonth(month);
      if (requestRevision === revision) showGoogle(calendar);
    } catch {
      if (requestRevision !== revision) return;
      const fallback = document.createElement('a');
      fallback.href = calendarPath + '?day=' + day + '&calendar=full#agenda';
      fallback.textContent = 'Coba muat ulang agenda Google';
      googleAgenda.replaceChildren(fallback);
    }
  }

  root.addEventListener('click', event => {
    const link = event.target.closest('a[data-calendar-date]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    const day = link.dataset.calendarDate;
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(day)) return;
    if (day !== selected) history.pushState(null, '', link.href);
    event.preventDefault();
    showDay(day);
  });

  window.addEventListener('popstate', () => {
    const day = location.href === initialUrl ? initialDay : new URLSearchParams(location.search).get('day') ?? today;
    if (location.pathname === calendarPath) showDay(day);
  }, { signal });

  panel.addEventListener('agenda-task-change', () => updateDays(months.get(selected.slice(0, 7))?.calendar), { signal });
  showDay(selected);
}
