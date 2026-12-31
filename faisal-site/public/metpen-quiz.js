(() => {
  const root = document.querySelector('[data-metpen]');
  if (!root) return;

  const el = name => root.querySelector('#metpen-' + name);
  const letters = 'ABCDE';
  const params = new URLSearchParams(location.search);
  const previewId = params.get('pratinjau');
  const cbtApi = '/api/study-cbt';
  let previewBank;
  const packageLabels = {
    blueprint: 'Simulasi Blueprint', new: 'Materi Baru 2026',
    '2023': 'Hypothalamus 2023 (arsip)', '2022': 'Amygdala 2022 (arsip)', all: 'Semua Bank Soal',
  };
  const packagePreference = 'study-quiz-package';
  const shortcutPreference = 'study-quiz-shortcuts';
  const shortcutsEnabled = () => {
    try { return localStorage.getItem(shortcutPreference) !== 'off'; } catch { return true; }
  };
  const packages = [...el('package').options];
  let key, version, bank, quota, state;
  let questionsById;
  let storageFailed = false;
  let timerInterval;
  const minute = 60_000;
  const wideQuiz = matchMedia('(min-width: 960px)');
  const desktopShortcuts = matchMedia('(hover: hover) and (pointer: fine)');

  function item(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  const sentenceSegmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('id', { granularity: 'sentence' }) : null;

  function ksiExplanation(text) {
    const body = item('div', '');
    body.className = 'ksi-explanation';
    const heading = /(?:Definisi opsi|Pengertian masing-masing pilihan|Kontribusi masing-masing spesies)[^:\n]*:/i.exec(text);
    const main = heading ? text.slice(0, heading.index) : text;
    for (const paragraph of main.split(/\n+/)) {
      if (paragraph.trim()) body.append(item('p', paragraph.trim()));
    }
    if (!heading) return body;

    body.append(item('strong', heading[0]));
    const definitions = text.slice(heading.index + heading[0].length);
    for (const definition of definitions.trim().split(/(?<=;)\s+/)) {
      const row = item('p', '');
      const term = definition.match(/^(.+?)(?=\s+=\s)/) || definition.match(/^[A-E][–-][A-E]\./);
      if (term) {
        row.append(item('mark', term[0]), definition.slice(term[0].length));
      } else {
        row.textContent = definition;
      }
      body.append(row);
    }
    return body;
  }

  function explanationPoints(text) {
    if (key.startsWith('ksi-')) return ksiExplanation(text);
    const list = item('ul', '');
    list.className = 'metpen-explanation-points';
    for (const line of text.split(/\r?\n+|(?<=;)\s+/)) {
      const sentences = sentenceSegmenter
        ? Array.from(sentenceSegmenter.segment(line), part => part.segment)
        : [line];
      let point = '';
      for (const sentence of sentences) {
        point += sentence;
        if (!point.trim() || /\b(?:dr|prof|no|hlm|hal|mis|dsb|dkk|tn|ny)\.$/i.test(point.trimEnd())) continue;
        list.append(item('li', point.trim()));
        point = '';
      }
      if (point.trim()) list.append(item('li', point.trim()));
    }
    return list;
  }

  function questionFigure(question, showCaption) {
    const figure = item('figure', '');
    figure.className = 'metpen-question-figure';
    const image = item('img', '');
    image.src = question.image;
    image.alt = 'Ilustrasi soal';
    image.loading = showCaption ? 'lazy' : 'eager';
    image.decoding = 'async';
    // Dimensi bawaan mencegah opsi jawaban bergeser saat gambar selesai dimuat.
    if (question.imageWidth && question.imageHeight) {
      image.width = question.imageWidth;
      image.height = question.imageHeight;
    }
    image.addEventListener('error', () => {
      const failure = item('p', 'Gambar gagal dimuat. Periksa koneksi, lalu ');
      failure.className = 'metpen-image-error';
      failure.setAttribute('role', 'status');
      const retry = item('button', 'coba lagi');
      retry.type = 'button';
      retry.className = 'metpen-text-action';
      retry.addEventListener('click', () => {
        image.hidden = false;
        failure.remove();
        image.src = question.image + (question.image.includes('?') ? '&' : '?') + 'retry=' + Date.now();
      });
      failure.append(retry, '.');
      image.hidden = true;
      image.after(failure);
    });
    figure.append(image);
    if (showCaption && question.imageCaption) figure.append(item('figcaption', question.imageCaption));
    return figure;
  }

  function answerBadge(text, correct) {
    const badge = item('span', '');
    badge.className = 'metpen-answer-badge';
    const icon = item('span', correct ? '✓' : '×');
    icon.setAttribute('aria-hidden', 'true');
    badge.append(icon, ' ' + text);
    return badge;
  }

  function shuffle(rows) {
    const shuffled = [...rows];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function packageQuestions(deck) {
    if (deck === 'all') return bank;
    if (deck === 'new') return bank.filter(q => q.isNew);
    if (deck === '2023') return bank.filter(q => /2023|Hypo/.test(q.source));
    if (deck === '2022') return bank.filter(q => /2022|Amygdala/.test(q.source));
    return Object.entries(quota).flatMap(([topic, count]) => {
      const pool = bank.filter(q => (q.topic||q.quotaTopic) === topic);
      const recent = pool.filter(q => q.isNew).slice(0, count);
      return recent.concat(shuffle(pool.filter(q => !q.isNew)).slice(0, count - recent.length));
    });
  }

  // Each package keeps its contribution alongside its checked flags, including the original pilot.
  const contributions = new Map();
  function readXP(saved) {
    return Number.isSafeInteger(saved?.totalXP) && saved.totalXP >= 0 ? saved.totalXP : 0;
  }
  for (const option of packages) {
    try { contributions.set(option.value, readXP(JSON.parse(localStorage.getItem(option.value)))); } catch {}
  }
  function combinedXP() {
    return [...contributions.values()].reduce((sum, xp) => sum + xp, 0);
  }

  let audio;
  let sound = true;
  try { sound = localStorage.getItem('study-quiz-sound') !== 'off'; } catch {}
  function renderSound() {
    el('sound').textContent = sound ? 'Suara on' : 'Suara off';
    el('sound').setAttribute('aria-pressed', String(sound));
  }
  el('sound').addEventListener('click', () => {
    sound = !sound;
    renderSound();
    try { localStorage.setItem('study-quiz-sound', sound ? 'on' : 'off'); } catch {}
  });

  async function playAnswer(correct) {
    if (!sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') await audio.resume();
      const start = audio.currentTime;
      const notes = correct
        ? [[523.25, 0, .13], [659.25, .11, .14], [783.99, .23, .32]]
        : [[330, 0, .12], [220, .19, .24]];
      for (const [frequency, offset, duration] of notes) {
        const tone = audio.createOscillator();
        const filter = audio.createBiquadFilter();
        const volume = audio.createGain();
        const at = start + offset;
        const end = at + duration;
        tone.type = correct ? 'sawtooth' : 'square';
        tone.frequency.value = frequency;
        filter.frequency.value = correct ? 2500 : 1650;
        volume.gain.setValueAtTime(.001, at);
        volume.gain.linearRampToValueAtTime(.31, at + .012);
        volume.gain.setValueAtTime(.24, end - .055);
        volume.gain.exponentialRampToValueAtTime(.001, end);
        tone.connect(filter).connect(volume).connect(audio.destination);
        tone.start(at);
        tone.stop(end);
      }
    } catch { /* Audio is optional. */ }
  }

  const powers = { eliminate: 'Eliminasi', boost: 'XP Booster' };

  function choosePower() {
    const stats = practiceStats();
    if (!stats?.charges || !updateTimer()) return;
    el('reward-title').textContent = stats.combo && stats.combo % 5 === 0
      ? 'Streak ' + stats.combo + '! Pilih superpower' : 'Pilih superpower';
    el('reward').showModal();
  }
  el('claim').addEventListener('click', choosePower);
  el('later').addEventListener('click', () => el('reward').close());
  for (const [type, name] of Object.entries(powers)) {
    el('store-' + type).addEventListener('click', () => {
      const stats = practiceStats();
      if (!el('reward').open || !stats?.charges || !updateTimer()) return;
      stats.charges--;
      stats[type] = (stats[type] || 0) + 1;
      save();
      el('reward').close();
      renderAthena();
      el('power-status').textContent = name + ' tersimpan';
    });
    el(type).addEventListener('click', () => {
      const message = type === 'boost' ? 'Jawaban benar bernilai 50 XP. Booster tetap terpakai jika salah.'
        : 'Dua opsi salah akan disembunyikan. Pilihanmu akan dikosongkan jika ikut tersembunyi.';
      ask(el(type), 'Gunakan ' + name + ' di soal ' + (state.position + 1) + '?',
        message, () => usePower(type), 'Gunakan');
    });
  }

  function usePower(type) {
    const boost = type === 'boost';
    if (!state || state.finished || state.mode !== 'practice' || !updateTimer()) return;
    const stats = practiceStats();
    const i = state.position;
    if (!stats[type] || stats.used?.[i] || state.checked[i]) return;
    const q = questionsById.get(state.ids[i]);
    if (q.discussion) return;
    const wrong = q.options.map((_, n) => n).filter(n => n !== q.correct);
    if (!boost && wrong.length < 3) return;
    stats.used ??= {};
    stats.used[i] = boost ? { boost: true } : { removed: shuffle(wrong).slice(0, 2) };
    if (stats.used[i].removed?.includes(state.answers[i])) state.answers[i] = null;
    stats[type]--;
    save();
    renderQuestion();
    el('options').querySelector('input:enabled')?.focus({ preventScroll: true });
  }
  const levels = [
    [0, 'Novice'], [100, 'Explorer'], [300, 'Learner'], [750, 'Scholar'],
    [1500, 'Achiever'], [3000, 'Pathfinder'], [5000, 'Luminary'], [10000, 'Celestial'],
  ];
  let totalXP = combinedXP();

  function level() {
    return levels.findLastIndex(([threshold]) => totalXP >= threshold);
  }

  function practiceStats() {
    if (state.mode !== 'practice') return null;
    return state.athena ??= { xp: 0, combo: 0, best: 0 };
  }

  function awardAnswer() {
    const stats = practiceStats();
    if (!stats) return;
    const i = state.position;
    if (state.answers[i] !== questionsById.get(state.ids[i]).correct) {
      stats.combo = 0;
      return;
    }
    const previous = level();
    stats.combo++;
    stats.best = Math.max(stats.best, stats.combo);
    const bonus = stats.combo % 5 === 0;
    if (bonus) stats.charges = (stats.charges || 0) + 1;
    const gain = stats.used?.[i]?.boost ? 50 : stats.combo >= 10 ? 30 : stats.combo >= 3 ? 20 : 10;
    contributions.set(key, (contributions.get(key) || 0) + gain);
    stats.xp += gain;
    totalXP += gain;
    return { gain, bonus, promoted: level() !== previous };
  }

  function renderRank(panel, prefix = '') {
    const index = level();
    const [floor, name] = levels[index];
    const next = levels[index + 1];
    panel.dataset.level = name;
    el(prefix + 'level').textContent = name;
    el(prefix + 'xp').textContent = next && !prefix ? totalXP + ' / ' + next[0] + ' XP' : totalXP + ' XP';
    const bar = el(prefix + 'level-progress');
    bar.max = next ? next[0] - floor : 1;
    bar.value = next ? totalXP - floor : 1;
    bar.setAttribute('aria-label', next ? 'Menuju ' + next[1] : 'Level tertinggi');
    if (prefix) el('profile-next').textContent = next ? (next[0] - totalXP) + ' XP ke ' + next[1] : 'Level tertinggi';
    return name;
  }

  function renderAthena(reward) {
    const stats = practiceStats();
    const panel = el('athena');
    panel.hidden = !stats;
    const active = stats?.used?.[state.position];
    el('power').hidden = questionsById.get(state.ids[state.position]).discussion || !stats || !(active || stats.charges || stats.boost || stats.eliminate);
    if (!el('power').hidden) {
      el('claim').hidden = !stats.charges;
      el('claim').textContent = 'Pilih hadiah (' + (stats.charges || 0) + ')';
      for (const [type, name] of Object.entries(powers)) {
        const button = el(type);
        button.hidden = !stats[type];
        button.querySelector('span').textContent = stats[type] || 0;
        button.title = name + ' · ' + (stats[type] || 0) + ' tersedia';
        button.setAttribute('aria-label', button.title);
        button.disabled = !!active || state.checked[state.position] ||
          (type === 'eliminate' && questionsById.get(state.ids[state.position]).options.length < 4);
      }
      el('power-status').textContent = active
        ? (active.boost ? 'Booster · 50 XP jika benar' : 'Eliminasi digunakan') : '';
    }
    renderSound();
    if (!stats) return;
    const name = renderRank(panel);
    el('combo').textContent = 'Streak ' + stats.combo;
    const flame = panel.querySelector('.athena-flame');
    flame.toggleAttribute('hidden', stats.combo < 5);
    flame.classList.toggle('athena-flame-hot', stats.combo >= 10);
    if (!reward) return;
    const parts = ['+' + reward.gain + ' XP'];
    if (reward.bonus) parts.push('Streak ' + stats.combo + ' · +1 kekuatan');
    if (reward.promoted) parts.push('Naik level ke ' + name);
    const receipt = item('span', parts.join(' · '));
    receipt.className = 'athena-gain';
    el('explanation').querySelector('strong').after(receipt);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const node of [receipt, el('xp'), reward.bonus && el('combo'), reward.promoted && el('level')]) {
      if (node) node.animate([
        { transform: 'translateY(3px) scale(.96)' },
        { transform: 'translateY(-1px) scale(1.04)', offset: .55 },
        { transform: 'none' },
      ], { duration: 360, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }
  }

  const accountPath = '/api/study-account';
  let accountMode = 'loading';
  let accountProgress;
  let pendingSave = false;
  let saveRequest;
  let saveConflict = false;

  async function loadAccount() {
    try {
      const response = await fetch(accountPath, { cache: 'no-store', signal: AbortSignal.timeout(7000) });
      if (response.status === 404 && ['localhost', '127.0.0.1'].includes(location.hostname)) {
        accountMode = 'local';
        return;
      }
      if (!response.ok) throw new Error();
      const info = await response.json();
      if (!['local', 'guest', 'account'].includes(info.mode)) throw new Error();
      accountMode = info.mode;
      if (accountMode === 'account') {
        accountProgress = {
          ...info,
          sessions: info.sessions && typeof info.sessions === 'object' ? info.sessions : {},
          history: Array.isArray(info.history) ? info.history : [],
        };
        contributions.clear();
        for (const option of packages) contributions.set(option.value, readXP(accountProgress.sessions[option.value]));
        totalXP = combinedXP();
      }
    } catch {
      accountMode = 'unavailable';
    }
  }

  function accountReturn() {
    const url = new URL(location.href);
    url.searchParams.delete('login');
    url.searchParams.delete('masuk');
    return encodeURIComponent(url.pathname + url.search);
  }

  function promptQuizSignIn() {
    el('account-choice').showModal();
  }

  function queueAccountSave() {
    pendingSave = true;
    if (saveConflict) return;
    el('save').textContent = 'Menyimpan progres ke akun…';
    queueMicrotask(() => void flushAccountSave());
  }

  async function flushAccountSave() {
    if (saveRequest) return saveRequest;
    if (!pendingSave || saveConflict) return !pendingSave;
    saveRequest = (async () => {
      try {
        while (pendingSave) {
          pendingSave = false;
          const { accountRef, revision, sessions, history } = accountProgress;
          const response = await fetch(accountPath, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accountRef, revision, sessions, history }),
            signal: AbortSignal.timeout(8000),
          });
          if (response.status === 409) {
            saveConflict = true;
            throw new Error('Progres akun berubah di tab atau perangkat lain. Muat ulang untuk mengambil versi terbaru.');
          }
          if (response.status === 401) {
            saveConflict = true;
            throw new Error('Sesi Google berakhir. Muat ulang lalu masuk kembali.');
          }
          if (!response.ok) throw new Error();
          accountProgress.revision = (await response.json()).revision;
        }
        el('save').textContent = 'Progres tersimpan di akun.';
        el('sync-retry').hidden = true;
        return true;
      } catch (error) {
        pendingSave = true;
        el('save').textContent = saveConflict ? error.message : 'Coba simpan lagi sebelum menutup halaman. Progres belum tersinkron.';
        el('sync-retry').hidden = saveConflict;
        return false;
      } finally {
        saveRequest = null;
      }
    })();
    return saveRequest;
  }

  function save() {
    if (previewId) return;
    if (accountMode === 'account') {
      accountProgress.sessions[key] = {
        version, state: structuredClone(state), totalXP: contributions.get(key) || 0, updated: Date.now(),
      };
      queueAccountSave();
      return;
    }
    if (!storageFailed) {
      try {
        localStorage.setItem(key, JSON.stringify({ version, state, totalXP: contributions.get(key) || undefined }));
      } catch {
        storageFailed = true;
      }
    }
    if (storageFailed) el('save').textContent = 'Penyimpanan browser nonaktif. Progres tersedia selama halaman ini terbuka.';
  }

  function discardSession() {
    state = null;
    save();
  }

  function restore() {
    if (previewId) return null;
    let saved;
    try {
      saved = accountMode === 'account' ? accountProgress.sessions[key] : JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
    if (!storageFailed || accountMode === 'account') {
      contributions.set(key, readXP(saved));
      totalXP = combinedXP();
    }
    const attempt = saved?.state;
    if (attempt && saved.version !== version) {
      el('bank-update').hidden = false;
      return null;
    }
    if (!attempt || !['practice', 'exam'].includes(attempt.mode)
      || !Object.hasOwn(packageLabels, attempt.deck) || !Array.isArray(attempt.ids)
      || !attempt.ids.length || new Set(attempt.ids).size !== attempt.ids.length
      || !attempt.ids.every(id => questionsById.has(id))
      || !Number.isInteger(attempt.position) || attempt.position < 0 || attempt.position >= attempt.ids.length
      || !Array.isArray(attempt.answers) || attempt.answers.length !== attempt.ids.length
      || !attempt.answers.every(a => a === null || Number.isInteger(a) && a >= 0 && a < letters.length)
      || ![attempt.flags, attempt.checked].every(rows => Array.isArray(rows)
        && rows.length === attempt.ids.length && rows.every(value => typeof value === 'boolean'))
      || typeof attempt.finished !== 'boolean') return null;
    if (attempt.mode !== 'practice' || attempt.endTimestamp !== null) {
      attempt.endTimestamp = Number.isFinite(attempt.endTimestamp) ? attempt.endTimestamp
        : Number.isFinite(attempt.deadline) ? attempt.deadline : Date.now() + attempt.ids.length * minute;
    }
    attempt.startedAt ??= (attempt.endTimestamp ?? Date.now()) - attempt.ids.length * minute;
    return attempt;
  }

  function screen(name) {
    if (name !== 'quiz') stopAutoNext();
    const changed = root.dataset.screen !== name;
    root.dataset.screen = name;
    if (name !== 'result') el('page-title').textContent = previewId ? 'Pratinjau CBT' : 'Latihan Soal & CBT';
    if (changed) root.dispatchEvent(new Event('quiz-screen-change'));
    for (const view of ['setup', 'quiz', 'result']) el(view).hidden = view !== name;
    el('history').hidden = name === 'quiz';
  }

  function focus(name) {
    el(name).focus();
    el(name).scrollIntoView({ block: 'nearest' });
  }

  function ask(opener, title, description, action, accept, cancel = 'Batal') {
    const dialog = el('confirm');
    if (dialog.open) return;
    stopAutoNext();
    el('confirm-title').textContent = title;
    el('confirm-description').textContent = description;
    el('confirm-cancel').textContent = cancel;
    el('confirm-cancel').hidden = !cancel;
    el('confirm-accept').textContent = accept;
    dialog.returnValue = '';
    dialog.addEventListener('close', () => {
      if (dialog.returnValue === 'accept') action();
      else if (!el('timeout').open) opener?.focus();
    }, { once: true });
    dialog.showModal();
    (cancel ? el('confirm-cancel') : el('confirm-accept')).focus();
  }

  function countSummary() {
    return `${answered()} terjawab, ${scoredCount() - answered()} kosong, ${state.flags.filter(Boolean).length} ragu`;
  }

  async function playFanfare() {
    if (!sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') await audio.resume();
      const start = audio.currentTime + .025;
      const limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.connect(audio.destination);
      const fanfare = [
        [0, .17, [392]], [.18, .17, [392]], [.36, .23, [523.25, 659.25]],
        [.64, .24, [659.25, 783.99]], [.93, .21, [587.33, 783.99]],
        [1.2, .85, [523.25, 659.25, 783.99, 1046.5]],
      ];
      for (const [offset, duration, notes] of fanfare) {
        const at = start + offset;
        const end = at + duration;
        for (const [index, frequency] of notes.entries()) {
          const tone = audio.createOscillator();
          const filter = audio.createBiquadFilter();
          const envelope = audio.createGain();
          const peak = index === 0 ? .29 : .14;
          tone.type = 'sawtooth';
          tone.frequency.value = frequency;
          filter.frequency.value = 2300;
          envelope.gain.setValueAtTime(.001, at);
          envelope.gain.linearRampToValueAtTime(peak, at + .026);
          envelope.gain.exponentialRampToValueAtTime(peak * .55, end - .08);
          envelope.gain.exponentialRampToValueAtTime(.001, end);
          tone.connect(filter).connect(envelope).connect(limiter);
          tone.start(at);
          tone.stop(end);
        }
      }
      setTimeout(() => limiter.disconnect(), 2300);
    } catch { /* Audio is optional. */ }
  }

  function celebrateFinish() {
    void playFanfare();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const layer = item('div', '');
    layer.className = 'metpen-confetti';
    layer.setAttribute('aria-hidden', 'true');
    const colors = ['#83b8ff', '#c0aeff', '#ffd36d', '#74ddcb', '#f594bc'];
    el('complete').append(layer);
    for (let i = 0; i < 72; i++) {
      const piece = item('span', '');
      const side = i % 3;
      const delay = Math.floor(i / 24) * 210 + Math.random() * 85;
      const x = side === 2 ? innerWidth * (.15 + Math.random() * .7) : side * innerWidth;
      const y = side === 2 ? innerHeight : innerHeight * (.3 + Math.random() * .55);
      const lateralDistance = 50 + Math.random() * Math.min(innerWidth * .65, 490);
      const dx = side === 2 ? (Math.random() - .5) * 200 : (side === 0 ? lateralDistance : -lateralDistance);
      const dy = -60 - Math.random() * Math.min(innerHeight * .5, 350);
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.left = x + 'px';
      piece.style.top = y + 'px';
      layer.append(piece);
      piece.animate([
        { transform: 'translate(0, 0)', opacity: 0 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${180 + i * 17}deg)`, opacity: 1, offset: .45 },
        { transform: `translate(${dx * 1.2}px, ${dy + 240}px) rotate(${450 + i * 17}deg)`, opacity: 0 },
      ], { delay, duration: 1350 + Math.random() * 350, easing: 'ease-out', fill: 'both' });
    }
    setTimeout(() => layer.remove(), 2250);
  }

  function finish(expired = false) {
    if (state.finished) return;
    clearInterval(timerInterval);
    state.finished = true;
    state.expired = expired;
    state.finishedAt = expired ? state.endTimestamp : Date.now();
    save();
    recordHistory();
    if (!expired) {
      renderResults();
      const hasAnswers = answered() > 0;
      el('complete-title').textContent = hasAnswers ? 'Keren, sesi selesai!' : 'Sesi selesai';
      el('complete-package').textContent = hasAnswers ? 'Kamu sudah menyelesaikan sesi ' : 'Kamu mengakhiri sesi ';
      el('complete-name').textContent = el('package').selectedOptions[0].dataset.label;
      el('complete').showModal();
      if (hasAnswers) celebrateFinish();
      return;
    }
    for (const dialog of root.querySelectorAll('dialog[open]')) dialog.close('timeout');
    el('timeout-detail').textContent = countSummary();
    stopAutoNext();
    el('timeout').showModal();
  }

  function formatTime(seconds) {
    return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
  }

  let previousSeconds;

  function updateTimer() {
    if (!state || state.finished) return false;
    el('clock').hidden = state.endTimestamp === null;
    if (el('clock').hidden) return true;
    const remaining = Math.max(0, Math.ceil((state.endTimestamp - Date.now()) / 1000));
    if (!remaining) {
      finish(true);
      return false;
    }
    el('timer').textContent = formatTime(remaining);
    el('clock').classList.toggle('is-low', remaining <= 300);
    el('clock-warning').hidden = remaining > 300;
    const crossed = [60, 300, 600].find(threshold =>
      remaining <= threshold && (previousSeconds === undefined ? remaining === threshold : previousSeconds > threshold));
    if (crossed) el('time-notice').textContent = 'Sisa waktu ' + (remaining === crossed
      ? crossed / 60 + ' menit.' : 'kurang dari ' + crossed / 60 + ' menit.');
    previousSeconds = remaining;
    return true;
  }

  function startTimer() {
    clearInterval(timerInterval);
    if (updateTimer() && state.endTimestamp !== null) timerInterval = setInterval(updateTimer, 250);
  }

  function start(rows, deck, mode, untimed = mode === 'practice' && el('untimed').checked) {
    const startedAt = Date.now();
    state = {
      ids: rows.map(q => q.id), deck, mode, position: 0, finished: false, startedAt,
      endTimestamp: untimed ? null : startedAt + rows.filter(q => !q.discussion).length * minute,
      answers: rows.map(() => null), flags: rows.map(() => false), checked: rows.map(() => false),
    };
    el('jump').open = wideQuiz.matches;
    save();
    resume();
  }

  function updateSavedDetail() {
    if (!state) return;
    const seconds = Math.max(0, Math.ceil((state.endTimestamp - Date.now()) / 1000));
    let time = 'Waktu habis';
    if (state.finished) time = 'Selesai';
    else if (state.endTimestamp === null) time = 'Tanpa batas waktu';
    else if (seconds) time = formatTime(seconds) + ' tersisa';
    const label = el('package').selectedOptions[0].dataset.label;
    el('saved-detail').textContent = `${label} · Soal ${state.position + 1}/${state.ids.length} · ${time}`;
  }

  function showSetup({ focusDeck = true } = {}) {
    clearInterval(timerInterval);
    if (state) el('deck').value = state.deck;
    el('saved-session').hidden = !state;
    updateSavedDetail();
    if (state && !state.finished && state.endTimestamp !== null) timerInterval = setInterval(updateSavedDetail, 1000);
    el('resume').textContent = state?.finished ? 'Lihat hasil sebelumnya' : 'Lanjutkan sesi';
    screen('setup');
    updateSetupSummary();
    if (focusDeck) focus(el('deck').hidden ? 'package' : 'deck');
  }

  function updateSetupSummary() {
    const size = Number(el('deck').selectedOptions[0].dataset.count);
    for (const option of el('limit').options) option.disabled = Number(option.value) > size;
    if (el('limit').selectedOptions[0].disabled) el('limit').value = 'all';
    const count = el('limit').value === 'all' ? size : Number(el('limit').value);
    const exam = el('setup').querySelector('form').elements.mode.value === 'exam';
    el('profile').hidden = exam;
    if (!exam) renderRank(el('profile'), 'profile-');
    let scored = count;
    if (bank.some(q => q.discussion)) {
      const pool = el('shuffle').checked ? shuffle(bank) : bank;
      mixedSession = pool.slice(0, count);
      if (mixedSession.every(q => q.discussion)) mixedSession[0] = bank.find(q => !q.discussion);
      scored = mixedSession.filter(q => !q.discussion).length;
      el('package-help').hidden = false;
      el('package-help').textContent = `${scored} soal dinilai dan ${count - scored} soal diskusi tanpa skor. Durasi mengikuti jumlah soal yang dinilai.`;
    }
    el('session-count').textContent = count + ' soal';
    const untimed = el('untimed');
    if (exam && !untimed.disabled) untimed.dataset.previous = untimed.checked;
    untimed.disabled = exam;
    if (exam) untimed.checked = false;
    else if (untimed.dataset.previous) {
      untimed.checked = untimed.dataset.previous === 'true';
      delete untimed.dataset.previous;
    }
    el('untimed-help').hidden = !exam;
    el('untimed-setting').classList.toggle('metpen-setting-disabled', exam);
    el('session-time').textContent = !exam && el('untimed').checked ? 'Tanpa batas waktu' : scored + ' menit';
    el('session-review').textContent = exam ? 'Setelah sesi' : 'Saat latihan';
    el('start').textContent = exam ? 'Mulai Simulasi CBT' : 'Mulai Latihan';
  }

  function scoredCount() {
    return state.ids.filter(id => !questionsById.get(id).discussion).length;
  }

  function answered() {
    return state.answers.filter(x => x !== null).length;
  }

  function renderProgress() {
    const total = scoredCount();
    const ragu = state.flags.filter(Boolean).length;
    const count = answered();
    el('count').textContent = `${count} dari ${total} terjawab${ragu ? ' · ' + ragu + ' ragu' : ''}`;
    el('list-open').textContent = total === state.ids.length
      ? `Daftar soal (${count}/${total})` : `Daftar soal (${state.ids.length})`;
    el('discussion-legend').hidden = total === state.ids.length;
    el('practice-legend').hidden = state.mode !== 'practice';
    el('exam-legend').hidden = state.mode !== 'exam';
    el('meter').max = total;
    el('meter').value = count;
    el('current-mode').textContent = state.mode === 'practice' ? 'Latihan' : 'Simulasi CBT';
    el('numbers').replaceChildren(...state.ids.map((_, index) => {
      const discussion = questionsById.get(state.ids[index]).discussion;
      const hasAnswer = state.answers[index] !== null;
      const flag = state.flags[index];
      const graded = state.mode === 'practice' && state.checked[index];
      const correct = graded && state.answers[index] === questionsById.get(state.ids[index]).correct;
      const b = item('button', index + 1);
      const answerSymbol = discussion ? 'D' : hasAnswer ? (state.mode === 'exam' ? '✓' : '') : '○';
      const markers = [answerSymbol, flag ? '⚑' : ''].filter(Boolean).join(' ');
      if (markers) {
        const symbol = item('span', markers);
        symbol.setAttribute('aria-hidden', 'true');
        b.append(symbol);
      }
      b.type = 'button';
      b.dataset.index = index;
      if (graded) b.dataset.grade = correct ? 'correct' : 'wrong';
      b.classList.toggle('is-answered', hasAnswer);
      b.classList.toggle('is-flagged', flag);
      b.setAttribute('aria-label', 'Soal ' + (index + 1) + (discussion ? ', diskusi tanpa skor' : hasAnswer ? ', terjawab' : ', kosong') + (flag ? ', ragu' : '') + (graded ? (correct ? ', benar' : ', salah') : ''));
      if (index === state.position) b.setAttribute('aria-current', 'step');
      return b;
    }));
  }

  function renderFlag() {
    const flagged = state.flags[state.position];
    el('flag').setAttribute('aria-pressed', String(flagged));
    el('flag').textContent = flagged ? 'Ragu ⚑' : 'Tandai ragu';
  }

  // This attempt is for recall only. The graded answer stays in the session.
  let reanswer = null;

  function renderQuestion(reward) {
    const index = state.position;
    const q = questionsById.get(state.ids[index]);
    const reanswering = reanswer !== null;
    const chosen = reanswering ? reanswer.answer : state.answers[index];
    const checked = reanswering ? chosen !== null : state.mode === 'practice' && state.checked[index];
    const wrong = checked && chosen !== q.correct;
    screen('quiz');
    el('mode-note').hidden = checked && !reanswering;
    el('mode-note').textContent = state.mode === 'practice'
      ? 'Latihan · Pilihan langsung dinilai.'
      : 'Simulasi CBT · Pembahasan tampil setelah sesi selesai.';
    if (practiceStats() && !checked) {
      el('mode-note').textContent = 'Pilihan langsung dinilai. Benar +10 XP · Streak 3–9 +20 XP · Streak 10+ +30 XP. Setiap kelipatan 5 membuka satu kekuatan untuk sesi ini.';
    }
    if (reanswering) {
      el('mode-note').textContent = 'Latihan ulang · Nilai, XP, dan streak tetap mengikuti jawaban pertama.';
    }
    el('reanswer').hidden = state.mode !== 'practice' || !state.checked[index];
    el('reanswer').textContent = reanswering && !checked ? 'Batal ulang' : 'Ulang soal';
    el('position').textContent = `Soal ${index + 1} / ${state.ids.length}`;
    const topicText = ['ksi-praktikum-pa', 'ksi-pretest-pa', 'ksi-uprak-pa'].includes(key) ? q.aspect : [q.topic,q.source].filter(Boolean).join(' · ');
    el('topic').textContent=topicText||'';
    el('topic').hidden=!topicText;
    el('question').classList.toggle('metpen-discussion-text', !!q.discussion);
    el('question').textContent = q.question;
    const media = el('question-media');
    media.hidden = !q.image;
    media.replaceChildren(...(q.image ? [questionFigure(q, checked)] : []));
    // Muat gambar tiga soal berikutnya agar tetap tampil bila koneksi putus di tengah sesi.
    for (const id of state.ids.slice(index + 1, index + 4)) {
      const next = questionsById.get(id);
      if (next?.image) new Image().src = next.image;
    }
    renderFlag();
    el('options').closest('fieldset').hidden = !!q.discussion;
    el('options').closest('fieldset').disabled = checked;
    el('discussion').hidden = !q.discussion;
    el('discussion').textContent = 'Lihat Pembahasan';
    el('discussion').setAttribute('aria-expanded', 'false');
    if (q.discussion) el('mode-note').textContent = 'Diskusi · Tanpa skor. Baca pembahasan atau lanjut ke soal berikutnya.';
    el('options').replaceChildren(...q.options.map((opt, optionIndex) => {
      const label = item('label', '');
      const radio = item('input', '');
      radio.type = 'radio';
      radio.name = 'metpen-answer';
      radio.value = optionIndex;
      radio.checked = optionIndex === chosen && (state.mode === 'exam' || checked);
      if (!reanswering && !checked && practiceStats()?.used?.[index]?.removed?.includes(optionIndex)) {
        label.hidden = true;
        radio.disabled = true;
      }
      label.className = 'metpen-option';
      const letter = item('span', letters[optionIndex]);
      letter.className = 'metpen-option-letter';
      letter.setAttribute('aria-hidden', 'true');
      label.append(radio, letter, item('span', opt));
      if (checked && optionIndex === q.correct) {
        label.dataset.answer = 'correct';
        label.append(answerBadge('Jawaban benar', true));
      } else if (wrong && optionIndex === chosen) {
        label.dataset.answer = 'wrong';
        label.append(answerBadge('Jawaban kamu salah', false));
      }
      return label;
    }));
    const explanation = el('explanation');
    explanation.hidden = !checked;
    explanation.classList.toggle('metpen-explanation-wrong', wrong);
    explanation.replaceChildren();
    if (wrong) {
      const key = item('p', '');
      key.className = 'metpen-correct-key';
      key.append(answerBadge('Jawaban benar', true), ' ', letters[q.correct] + ' · ' + q.options[q.correct]);
      explanation.append(answerBadge('Jawaban kamu salah', false), explanationPoints(q.explanation), key);
    } else if (checked) {
      explanation.append(item('strong', 'Jawaban benar'),
        item('p', 'Kunci ' + letters[q.correct] + ' · ' + q.options[q.correct]), explanationPoints(q.explanation));
    }
    if (checked && !previewId) explanation.append(reportButton(q));
    renderAthena(reward);
    el('prev').disabled = index === 0;
    el('next').disabled = index + 1 === state.ids.length;
    renderProgress();
  }

  let advanceTimer;
  let questionMotion = [];

  function stopAutoNext() {
    clearTimeout(advanceTimer);
    el('auto-next').hidden = true;
  }

  function scheduleAutoNext() {
    if (el('next').disabled || document.hidden) return;
    const session = state;
    const index = state.position;
    const start = () => {
      if (state !== session || state.position !== index || state.finished || document.hidden ||
          el('quiz').hidden || root.querySelector('dialog[open]')) return;
      el('auto-next').hidden = false;
      advanceTimer = setTimeout(() => {
        stopAutoNext();
        if (state === session && state.position === index && !state.finished &&
            !document.hidden && !el('quiz').hidden && !root.querySelector('dialog[open]')) move(index + 1);
      }, 5000);
    };
    if (el('reward').open) el('reward').addEventListener('close', start, { once: true });
    else start();
  }

  function move(index) {
    if (index < 0 || index >= state.ids.length || !updateTimer()) return;
    stopAutoNext();
    const direction = index >= state.position ? 1 : -1;
    reanswer = null;
    state.position = index;
    if (el('drawer').open) el('drawer').close('jump');
    if (!wideQuiz.matches) el('jump').open = false;
    save();
    renderQuestion();
    focus('question');
    questionMotion.forEach(animation => animation.cancel());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      questionMotion = ['question', 'question-media', 'options'].filter(name => !el(name).hidden).map(name =>
        el(name).animate([
          { opacity: .45, transform: `translateX(${8 * direction}px)` },
          { opacity: 1, transform: 'translateX(0)' },
        ], { duration: 250, easing: 'cubic-bezier(.22, 1, .36, 1)' }));
    }
  }

  function handleQuizShortcut(event) {
    if (!desktopShortcuts.matches || !shortcutsEnabled() || el('quiz').hidden || root.querySelector('dialog[open]') ||
        !(event.target === document.body || event.target.closest('.metpen-question-card')) ||
        event.defaultPrevented || event.repeat || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    const answerRadio = target.matches('input[name="metpen-answer"]');
    if (target.isContentEditable || (!answerRadio && target.closest('input, select, textarea'))) return;

    const key = event.key.toUpperCase();
    const index = /^[1-5]$/.test(key) ? Number(key) - 1 : letters.indexOf(key);
    if (index >= 0 && key.length === 1) {
      const option = el('options').querySelectorAll('input')[index];
      if (!option || option.matches(':disabled')) return;
      event.preventDefault();
      option.focus({ preventScroll: true });
      option.click();
    } else {
      // Preserve native arrow navigation within the radio group.
      if (answerRadio && (key === 'ARROWLEFT' || key === 'ARROWRIGHT')) return;
      const action = { ARROWLEFT: 'prev', ARROWRIGHT: 'next', R: 'flag' }[key];
      if (!action || el(action).disabled) return;
      event.preventDefault();
      el(action).click();
    }
  }

  function discussionText(q) {
    return [q.answer, q.note].filter(Boolean).map(text => item('p', text));
  }

  function review(filter) {
    for (const button of el('filter').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.reviewFilter === filter));
    }
    const wrongOnly = filter === 'wrong';
    const breakdown = state.ids.flatMap((id, index) => {
      const q = questionsById.get(id);
      const answer = state.answers[index];
      const correct = answer === q.correct;
      if ((wrongOnly && (correct || q.discussion)) || (filter === 'flag' && !state.flags[index])) return [];
      const detail = item('details', '');
      if (q.discussion) {
        detail.className = 'metpen-discussion-text';
        detail.append(item('summary', `Soal ${index + 1} · Diskusi tanpa skor`),
          item('p', q.question), ...discussionText(q));
        return [detail];
      }
      const summary = item('summary', `Soal ${index + 1}${q.topic?' · '+q.topic:''} · ${correct ? 'Benar' : answer === null ? 'Kosong' : 'Salah'}`);
      detail.append(summary, item('p', q.question));
      if (q.image) detail.append(questionFigure(q, true));
      detail.append(item('p', answer === null ? 'Belum dijawab' : 'Jawabanmu ' + letters[answer] + ' · ' + q.options[answer]));
      const feedback = item('div', '');
      feedback.className = 'review-feedback';
      feedback.dataset.grade = correct ? 'correct' : 'wrong';
      const label = correct ? 'Jawaban benar' : answer === null ? 'Belum dijawab' : 'Jawaban kamu salah';
      const key = item('p', 'Kunci ' + letters[q.correct] + ' · ' + q.options[q.correct]);
      key.className = 'metpen-correct-key';
      feedback.append(answerBadge(label, correct), explanationPoints(q.explanation), key);
      detail.append(feedback);
      if (!previewId) detail.append(reportButton(q));
      return [detail];
    });
    el('review').replaceChildren(...(breakdown.length ? breakdown : [item('p', filter === 'flag' ? 'Tidak ada soal yang ditandai ragu.' : 'Semua jawaban benar.')]));
  }

  function wrongQuestions() {
    return state.ids.filter((id, i) => !questionsById.get(id).discussion && state.answers[i] !== questionsById.get(id).correct)
      .map(id => questionsById.get(id));
  }

  function computeResults() {
    const total = scoredCount();
    const topics = new Map();
    let correct = 0;
    state.ids.forEach((id, index) => {
      if (questionsById.get(id).discussion) return;
      const { topic, correct: key } = questionsById.get(id);
      const result = topics.get(topic || "Tanpa topik") ?? { total: 0, right: 0 };
      result.total++;
      if (state.answers[index] === key) {
        correct++;
        result.right++;
      }
      topics.set(topic || "Tanpa topik", result);
    });
    const breakdown = [...topics].map(([topic, result]) => ({
      topic, ...result, percent: result.right / result.total * 100,
    })).sort((a, b) => a.percent - b.percent);
    return { correct, total, breakdown, flagged: state.flags.filter(Boolean).length };
  }

  const historyKey = 'study-quiz-history';
  let reportQuestion;
  let reportOpener;

  function reportButton(question) {
    const button = item('button', 'Laporkan soal ini');
    button.type = 'button';
    button.className = 'metpen-text-action';
    button.addEventListener('click', () => {
      reportQuestion = question;
      reportOpener = button;
      el('report-form').reset();
      el('report-error').textContent = '';
      el('report-question').textContent = question.question;
      stopAutoNext();
      el('report').showModal();
    });
    return button;
  }

  function readHistory() {
    if (accountMode === 'account') return accountProgress.history;
    if (accountMode !== 'local') return [];
    try {
      const entries = JSON.parse(localStorage.getItem(historyKey));
      return Array.isArray(entries) ? entries.filter(entry => typeof entry?.packageLabel === 'string' &&
        Number.isFinite(entry.date) && Number.isFinite(entry.score)).slice(0, 10) : [];
    } catch {
      return [];
    }
  }

  function renderHistory() {
    const entries = readHistory();
    el('history-empty').hidden = Boolean(entries.length);
    el('history-clear').hidden = !entries.length;
    const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' });
    el('history-list').replaceChildren(...entries.map(entry => {
      const row = item('li', '');
      const bar = item('meter', '');
      bar.max = 100;
      bar.value = entry.score;
      bar.setAttribute('aria-hidden', 'true');
      row.append(item('strong', entry.packageLabel),
        item('p', `${dateFormat.format(entry.date)} WITA · ${entry.mode} · ${entry.score}%`), bar,
        item('p', 'Topik dengan skor terendah · ' + entry.weakest));
      return row;
    }));
  }

  function recordHistory() {
    if (previewId) return;
    const { correct, total, breakdown } = computeResults();
    const entry = {
      date: state.finishedAt, packageLabel: el('package').selectedOptions[0].dataset.label.slice(0, 150),
      mode: state.mode === 'practice' ? 'Latihan' : 'Simulasi CBT',
      score: Math.round(correct / total * 100), weakest: breakdown[0].topic,
    };
    if (accountMode === 'account') {
      accountProgress.history = [entry, ...accountProgress.history].slice(0, 10);
      queueAccountSave();
      renderHistory();
      return;
    }
    try {
      localStorage.setItem(historyKey, JSON.stringify([entry, ...readHistory()].slice(0, 10)));
    } catch {
      el('history-status').textContent = 'Riwayat belum bisa disimpan di perangkat ini.';
    }
    renderHistory();
  }

  async function copyText(text, status, success) {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = success;
    } catch {
      status.textContent = 'Salin teks berikut secara manual. ' + text;
    }
  }

  function renderResults() {
    const { correct, total, breakdown, flagged } = computeResults();
    const responses = answered();
    const blank = total - responses;
    const elapsed = Math.max(0, Math.round(((state.finishedAt ?? Date.now()) - state.startedAt) / 1000));
    screen('result');
    const stats = practiceStats();
    el('athena-result').hidden = !stats;
    if (stats) {
      el('athena-total').textContent = levels[level()][1] + ' · ' + totalXP + ' XP total';
      el('session-xp').textContent = '+' + stats.xp + ' XP';
      el('accuracy').textContent = responses
        ? 'Akurasi ' + Math.round(correct / responses * 100) + '% dari ' + responses + ' soal yang dijawab' : 'Belum ada soal yang dijawab';
      el('best').textContent = String(stats.best);
    }
    el('page-title').textContent = state.mode === 'exam' ? 'Hasil simulasi' : 'Hasil latihan';
    el('expired').hidden = !state.expired;
    el('score').textContent = `${correct}/${total} · ${Math.round(correct / total * 100)}%`;
    const metrics = [[correct, 'Benar'], [responses - correct, 'Salah'], [blank, 'Kosong'], [flagged, 'Ragu']];
    if (state.finishedAt) metrics.push([formatTime(elapsed), 'Waktu']);
    el('summary').replaceChildren(...metrics.map(([value, label]) => {
      const metric = item('span', '');
      metric.append(item('strong', String(value)), ' ' + label + ' ');
      return metric;
    }));
    el('topics').replaceChildren(...breakdown.map(({ topic, right, total, percent }) => {
      const li = item('li', '');
      const label = item('span', `${topic} · ${right}/${total} benar · ${Math.round(percent)}%`);
      const bar = item('meter', '');
      bar.max = 100;
      bar.value = percent;
      bar.setAttribute('aria-hidden', 'true');
      li.append(label, bar);
      if (percent < 60) li.append(item('small', 'Perlu diulang'));
      return li;
    }));
    el('retry').hidden = correct === total;
    el('retry').textContent = `Ulangi ${total - correct} soal salah dan kosong`;
    for (const [filter, label] of Object.entries({
      wrong: `Salah & kosong (${total - correct})`, flag: `Ragu (${flagged})`, all: `Semua (${state.ids.length})`,
    })) el('filter').querySelector(`[data-review-filter="${filter}"]`).textContent = label;
    el('result-copy-status').textContent = '';
    review(correct === total ? 'all' : 'wrong');
    focus('score');
  }

  function resume() {
    reanswer = null;
    if (state.finished) renderResults();
    else {
      previousSeconds = undefined;
      el('time-notice').textContent = '';
      renderQuestion();
      if (updateTimer()) {
        focus('question');
        startTimer();
      }
    }
  }

  function showPackages(preferred) {
    const selector = el('package');
    const available = packages.filter(option => option.dataset.block === el('block').value);
    const groups = [
      [null, available.filter(option => option.hasAttribute('data-blueprint'))],
      ['Arsip ujian (UB 2021–2023)', available.filter(option => option.value.startsWith('ksi-ub-')).reverse()],
      ['Ujian blok', available.filter(option => option.value.startsWith('knp-ub-'))],
      ['Pretest', available.filter(option => option.value.startsWith('knp-pretest-'))],
      ['Per departemen', available.filter(option => option.value.startsWith('ksi-') && !option.hasAttribute('data-imported') && !option.hasAttribute('data-community') && !option.value.startsWith('ksi-ub-'))],
      ['Paket impor', available.filter(option => option.hasAttribute('data-imported'))],
      ['Paket Komunitas', available.filter(option => option.hasAttribute('data-community'))],
    ];
    selector.replaceChildren(...groups.flatMap(([label, options]) => {
      if (!label || !options.length) return options;
      const group = document.createElement('optgroup');
      group.label = label;
      group.append(...options);
      return [group];
    }));
    selector.value = available.some(option => option.value === preferred) ? preferred : available[0]?.value ?? '';
  }

  let bankRequest;

  const packageHelp = el('package-help').textContent;
  let mixedSession;

  function renderRecall(questions = []) {
    const panel = el('recall');
    panel.open = false;
    panel.hidden = questions.length === 0;
    el('recall-title').textContent = `Soal recall · ${questions.length}`;
    el('recall-list').replaceChildren(...questions.map(q => {
      const row = item('li', '');
      const reference = item('p', q.source);
      reference.className = 'meta';
      const answer = item('details', '');
      answer.append(item('summary', 'Lihat jawaban'), item('p', q.answer));
      if (q.note && q.note !== 'Catatan sumber: ' + q.answer) answer.append(item('p', q.note));
      const prompt = item('p', q.question);
      row.append(reference, prompt, answer);
      return row;
    }));
  }

  async function readBank(url, signal) {
    if (previewId || url.startsWith(cbtApi + '/') || url.startsWith('/api/study-account/packages/') || url.startsWith('/api/study-account/community-cbt/')) {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error('Bank soal gagal dimuat');
      const data = await response.json();
      if (!Array.isArray(data.questions) || !data.questions.length) throw new Error('Bank soal kosong');
      return data;
    }
    const cacheKey = 'study-quiz-bank:' + url;
    const local = accountMode === 'local';
    // Publishing changes the bank without changing its asset URL.
    let response;
    try {
      response = await fetch(url, { signal, cache: 'no-store' });
    } catch (error) {
      if (local && !signal?.aborted && error instanceof TypeError) {
        try {
          const cached = JSON.parse(localStorage.getItem(cacheKey));
          if (Array.isArray(cached?.questions) && cached.questions.length) return cached;
        } catch {}
      }
      throw error;
    }
    if (!response.ok) throw new Error('Bank soal gagal dimuat');
    const data = await response.json();
    if (!Array.isArray(data.questions) || !data.questions.length) throw new Error('Bank soal kosong');
    if (!local) return data;
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const previous = localStorage.key(i);
        if (previous?.startsWith('study-quiz-bank:') &&
            previous.replace(/\.[a-f0-9]{12}\.json$/, '.json') === cacheKey.replace(/\.[a-f0-9]{12}\.json$/, '.json')) {
          localStorage.removeItem(previous);
        }
      }
      localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {}
    return data;
  }

  const setupForm = el('setup').querySelector('form');

  function syncPackageUrl() {
    const selected = el('package').selectedOptions[0];
    const { label, block, community, author, owner } = selected.dataset;
    const srcBadge = el('package-source');
    if (srcBadge) {
      srcBadge.textContent = community ? `Dibuat oleh @${author || 'Medstud'}` : 'Paket Ruang Belajar';
      srcBadge.classList.toggle('is-community', Boolean(community));
    }
    const createBtn = el('create-community');
    if (createBtn) createBtn.hidden = accountMode !== 'account';
    const editBtn = el('edit-community');
    if (editBtn) editBtn.hidden = !(accountMode === 'account' && community && owner === '1');
    const mode = setupForm.elements.mode.value;
    const url = new URL(location.href);
    if (previewId) {
      el('crumb').textContent = label;
      return;
    }
    url.searchParams.set('blok', block);
    url.searchParams.set('paket', selected.value);
    url.searchParams.set('mode', mode);
    history.replaceState(history.state, '', url);
    el('crumb').textContent = label;
    el('share-status').textContent = '';
    if (accountMode === 'guest') {
      el('start').textContent = mode === 'exam' ? 'Masuk dengan Google untuk CBT' : 'Masuk dengan Google';
    }
  }

  async function loadPackage() {
    mixedSession = null;
    el('bank-update').hidden = true;
    el('package-help').hidden = !el('package').value.startsWith('ksi-ub-');
    el('package-help').textContent = packageHelp;
    if (accountMode === 'guest' || accountMode === 'unavailable') {
      syncPackageUrl();
      el('setup').setAttribute('aria-busy', 'false');
      el('load').hidden = true;
      el('start').setAttribute('aria-disabled', String(accountMode !== 'guest'));
      for (const name of ['session-count', 'session-time', 'session-review']) el(name).textContent = '—';
      el('profile').hidden = true;
      el('history').hidden = true;
      return;
    }
    bankRequest?.abort();
    clearInterval(timerInterval);
    const request = new AbortController();
    bankRequest = request;
    const selected = el('package').selectedOptions[0];
    syncPackageUrl();
    const url = selected.dataset.bank;
    const load = el('load');
    state = null;
    el('setup').setAttribute('aria-busy', 'true');
    el('info').hidden = true;
    el('start').setAttribute('aria-disabled', 'true');
    el('deck').disabled = true;
    el('saved-session').hidden = true;
    el('load-error').hidden = true;
    renderRecall();
    load.hidden = false;
    for (const name of ['session-count', 'session-time', 'session-review']) el(name).textContent = '';
    const deadline = setTimeout(() => request.abort(), 10_000);
    try {
      const data = previewBank ?? await readBank(url, request.signal);
      if (request !== bankRequest) return;
      key = selected.value;
      version = data.version ? url + ':' + data.version : url;
      const discussions = key.startsWith('knp-ub-') ? data.recall ?? [] : [];
      bank = data.questions;
      if (discussions.length) {
        bank = bank.concat(discussions.map(q => ({ ...q, discussion: true, options: [] })))
          .sort((a, b) => a.id - b.id);
      }
      quota = data.quota ?? {};
      questionsById = new Map(bank.map(q => [q.id, q]));
      renderRecall(discussions.length ? [] : data.recall);
    } catch {
      if (request !== bankRequest) return;
      el('load-error').hidden = false;
      return;
    } finally {
      clearTimeout(deadline);
      if (request === bankRequest) {
        load.hidden = true;
        el('setup').setAttribute('aria-busy', 'false');
      }
    }

    const blueprint = selected.hasAttribute('data-blueprint');
    const decks = blueprint ? ['blueprint', 'new', '2023', '2022', 'all'] : ['all'];
    el('deck').replaceChildren();
    el('deck').hidden = decks.length < 2;
    el('deck-label').hidden = el('deck').hidden;
    el('info').hidden = !blueprint;
    if (blueprint) {
      const blueprintCount = Object.values(quota).reduce((sum, count) => sum + count, 0);
      el('info-overview').textContent = `${blueprintCount} soal dari bank ${bank.length} soal unik, termasuk ${bank.filter(q => q.isNew).length} soal materi baru.`;
    }
    for (const deck of decks) {
      const label = packageLabels[deck];
      const count = packageQuestions(deck).length;
      if (!count) continue;
      const option = new Option(label + ' · ' + count + ' soal', deck);
      option.dataset.count = count;
      el('deck').append(option);
    }
    el('quota').replaceChildren(...Object.entries(quota).map(([topic, count]) => {
      const row = item('tr', '');
      const heading = item('th', topic);
      heading.scope = 'row';
      row.append(heading, item('td', count));
      return row;
    }));
    state = restore();
    if (state && accountMode === 'local') save();
    if (!previewId && accountMode === 'local') {
      try { localStorage.setItem(packagePreference, key); } catch {}
    }
    load.hidden = true;
    el('start').setAttribute('aria-disabled', 'false');
    el('deck').disabled = false;
    showSetup({ focusDeck: false });
  }

  async function discoverPackages() {
    const idPattern = /^[a-f0-9-]{36}$/;
    if (previewId) {
      if (!idPattern.test(previewId)) throw new Error('Pratinjau tidak tersedia.');
      const url = '/workroom/cbt/packages/' + previewId + '/preview';
      const data = await readBank(url, AbortSignal.timeout(10000));
      previewBank = data;
      const option = new Option(data.title, 'impor-' + previewId);
      Object.assign(option.dataset, {block: data.block, bank: url, label: data.title, imported: ''});
      packages.splice(0, packages.length, option);
      el('block').value = data.block;
      el('block').disabled = true;
      el('package').disabled = true;
      el('share').hidden = true;
      return option;
    }
    try {
      const sources = [cbtApi, '/api/study-account/packages'];
      const catalogs = await Promise.all(sources.map(async source => {
        try {
          const response = await fetch(source, {signal: AbortSignal.timeout(5000)});
          if(!response.ok) return [];
          const data=await response.json();
          if(source!==cbtApi) {
            for(const {code,title} of data.blocks||[]) {
              const option=[...el('block').options].find(o=>o.value===code);
              if(option) option.textContent=title;
              else if(data.packages.some(pkg=>pkg.block===code)) el('block').add(new Option(title,code));
            }
            for(const {id,live,hidden} of data.names||[]) {
              const i=packages.findIndex(o=>o.dataset.bank.startsWith('/'+id+'-questions.'));
              if(i<0) continue;
              if(hidden) packages.splice(i,1);
              else {
                const o=packages[i];
                o.dataset.label=live;
                o.textContent=live+(o.textContent.match(/ · \d+ soal$/)?.[0]||'');
              }
            }

          }
          return data.packages;
        } catch { return []; }
      }));
      for (const [index, catalog] of catalogs.entries()) for (const pkg of catalog) {
        const custom = index === 1;
        if (!(custom ? /^[a-z0-9-]+-paket-[a-f0-9-]{36}$/.test(pkg.id) : idPattern.test(pkg.id)) || ![...el('block').options].some(option => option.value === pkg.block)) continue;
        const option = new Option(`${pkg.title} · ${pkg.count} soal`, custom ? pkg.id : 'impor-' + pkg.id);
        Object.assign(option.dataset, {block: pkg.block, bank: sources[index] + '/' + pkg.id, label: pkg.title, imported: ''});
        packages.push(option);
        try { contributions.set(option.value, readXP(JSON.parse(localStorage.getItem(option.value)))); } catch {}
      }
      totalXP = combinedXP();
    } catch {
      // Static packages remain usable without the runtime catalog.
    }
    await loadCommunityPackages();
  }

  const commApi = '/api/study-account/community-cbt';
  async function loadCommunityPackages() {
    try {
      const r = await fetch(commApi, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (!r.ok) return;
      const data = await r.json();
      for (let i = packages.length - 1; i >= 0; i--) {
        if (packages[i].hasAttribute('data-community')) packages.splice(i, 1);
      }
      for (const pkg of data.packages || []) {
        if (![...el('block').options].some(o => o.value === pkg.block)) continue;
        const opt = new Option(`${pkg.title} · ${pkg.count} soal (@${pkg.author || 'Medstud'})`, pkg.id);
        Object.assign(opt.dataset, {
          block: pkg.block, bank: commApi + '/' + encodeURIComponent(pkg.id),
          label: pkg.title, community: '1', author: pkg.author || 'Medstud',
          owner: pkg.isOwner ? '1' : '', visibility: pkg.visibility || 'public',
        });
        packages.push(opt);
      }
    } catch {}
  }

  let commEditId = '';
  let commDraftQs = [];
  function renderCommQuestions() {
    const list = el('comm-list');
    if (!list) return;
    list.replaceChildren(...commDraftQs.map((q, idx) => {
      const card = item('div', '');
      card.className = 'metpen-comm-q';
      const head = item('div', '');
      head.className = 'metpen-comm-q-head';
      head.append(item('strong', `Soal ${idx + 1}`));
      if (commDraftQs.length > 1) {
        const del = item('button', 'Hapus');
        del.type = 'button';
        del.className = 'metpen-text-action';
        del.addEventListener('click', () => { commDraftQs.splice(idx, 1); renderCommQuestions(); });
        head.append(del);
      }
      const qIn = document.createElement('textarea');
      qIn.rows = 2; qIn.maxLength = 800; qIn.placeholder = 'Tulis pertanyaan soal…'; qIn.value = q.question || '';
      qIn.addEventListener('input', () => { q.question = qIn.value; });
      const optsWrap = item('div', '');
      optsWrap.className = 'metpen-comm-opts';
      while (q.options.length < 4) q.options.push('');
      q.options.forEach((optVal, oi) => {
        const row = item('div', '');
        row.className = 'metpen-comm-opt';
        const radio = document.createElement('input');
        radio.type = 'radio'; radio.name = `comm-cor-${idx}`; radio.checked = q.correct === oi;
        radio.setAttribute('aria-label', `Kunci jawaban ${letters[oi]}`);
        radio.addEventListener('change', () => { q.correct = oi; });
        const inp = document.createElement('input');
        inp.type = 'text'; inp.maxLength = 300; inp.placeholder = `Opsi ${letters[oi]}`; inp.value = optVal;
        inp.addEventListener('input', () => { q.options[oi] = inp.value; });
        row.append(radio, item('span', letters[oi]), inp);
        optsWrap.append(row);
      });
      const expIn = document.createElement('input');
      expIn.type = 'text'; expIn.maxLength = 1200; expIn.placeholder = 'Pembahasan singkat (opsional)…'; expIn.value = q.explanation || '';
      expIn.addEventListener('input', () => { q.explanation = expIn.value; });
      card.append(head, qIn, optsWrap, expIn);
      return card;
    }));
  }

  function wireCommunityEditor() {
    const dlg = el('community-editor');
    const createBtn = el('create-community');
    const editBtn = el('edit-community');
    if (!dlg || !createBtn || !editBtn) return;
    let commDeleteArmed = false;
    const resetDeleteArm = () => {
      commDeleteArmed = false;
      el('comm-delete').textContent = 'Hapus paket';
    };
    const openEditor = async (pkgId = '') => {
      commEditId = pkgId;
      resetDeleteArm();
      el('comm-status').textContent = '';
      el('comm-title').textContent = pkgId ? 'Edit paket soal komunitas' : 'Buat paket soal komunitas';
      el('comm-delete').hidden = !pkgId;
      el('comm-block').value = el('block').value || 'ksi';
      el('comm-vis').value = 'public';
      el('comm-name').value = '';
      commDraftQs = [{ question: '', options: ['', '', '', ''], correct: 0, explanation: '' }];
      if (pkgId) {
        try {
          const r = await fetch(commApi + '/' + encodeURIComponent(pkgId), { cache: 'no-store' });
          if (r.ok) {
            const d = await r.json();
            el('comm-name').value = d.title || '';
            el('comm-block').value = d.block || 'ksi';
            el('comm-vis').value = d.visibility || 'public';
            commDraftQs = (d.questions || []).map(q => ({ question: q.question, options: [...q.options], correct: q.correct, explanation: q.explanation || '' }));
          }
        } catch {}
      }
      renderCommQuestions();
      dlg.showModal();
    };
    createBtn.addEventListener('click', () => openEditor(''));
    editBtn.addEventListener('click', () => openEditor(el('package').value));
    el('comm-close').addEventListener('click', () => dlg.close());
    el('comm-add-q').addEventListener('click', () => {
      if (commDraftQs.length >= 100) return;
      commDraftQs.push({ question: '', options: ['', '', '', ''], correct: 0, explanation: '' });
      renderCommQuestions();
    });
    el('comm-bulk-add').addEventListener('click', () => {
      const lines = (el('comm-bulk-text').value || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      let added = 0, skipped = 0;
      for (const line of lines) {
        const parts = line.split('|').map(s => s.trim());
        if (parts.length < 6) { skipped++; continue; }
        const [question, a, b, c, d, keyRaw, ...rest] = parts;
        const opts = [a, b, c, d].filter(Boolean);
        const keyIdx = Math.max(0, Math.min(opts.length - 1, letters.indexOf((keyRaw || 'A').toUpperCase()[0])));
        if (question && opts.length >= 2) {
          commDraftQs.push({ question, options: opts, correct: keyIdx, explanation: rest.join(' | ') });
          added++;
        } else {
          skipped++;
        }
      }
      if (added) {
        commDraftQs = commDraftQs.filter(q => q.question.trim() || q.options.some(o => o.trim()));
        el('comm-bulk-text').value = '';
        el('comm-status').textContent = skipped
          ? `${added} soal ditambahkan · ${skipped} baris dilewati (format kurang dari 6 kolom).`
          : `${added} soal ditambahkan.`;
        renderCommQuestions();
      } else {
        el('comm-status').textContent = 'Format belum cocok. Gunakan pemisah | minimal 6 kolom.';
      }
    });
    el('comm-delete').addEventListener('click', async () => {
      if (!commEditId) return;
      if (!commDeleteArmed) {
        commDeleteArmed = true;
        el('comm-delete').textContent = 'Klik lagi untuk hapus permanen';
        el('comm-status').textContent = 'Paket yang dihapus tidak bisa dikembalikan. Klik sekali lagi untuk konfirmasi.';
        return;
      }
      el('comm-status').textContent = 'Menghapus paket…';
      try {
        const r = await fetch(commApi + '/' + encodeURIComponent(commEditId), { method: 'DELETE' });
        if (!r.ok) throw new Error();
        resetDeleteArm();
        dlg.close();
        await loadCommunityPackages();
        showPackages();
        await loadPackage();
      } catch {
        resetDeleteArm();
        el('comm-status').textContent = 'Gagal menghapus paket. Periksa koneksi dan coba lagi.';
      }
    });
    el('comm-form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const title = el('comm-name').value.trim();
      const block = el('comm-block').value;
      const visibility = el('comm-vis').value;
      const questions = commDraftQs
        .map(q => ({ question: q.question.trim(), options: q.options.map(o => o.trim()).filter(Boolean), correct: q.correct, explanation: (q.explanation || '').trim() }))
        .filter(q => q.question && q.options.length >= 2 && q.correct >= 0 && q.correct < q.options.length);
      if (!title || !questions.length) {
        el('comm-status').textContent = 'Isi judul paket dan minimal 1 soal lengkap beserta opsi & kunci.';
        return;
      }
      el('comm-status').textContent = 'Menyimpan…';
      try {
        const r = await fetch(commApi, {
          method: commEditId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: commEditId || undefined, title, block, visibility, questions }),
        });
        if (!r.ok) throw new Error();
        const saved = await r.json();
        dlg.close();
        await loadCommunityPackages();
        el('block').value = saved.block;
        showPackages(saved.id);
        await loadPackage();
      } catch {
        el('comm-status').textContent = 'Gagal menyimpan paket soal. Periksa kembali isianmu.';
      }
    });
  }

  async function init() {
    let preview;
    try {
      preview = await discoverPackages();
    } catch {
      el('load').hidden = true;
      el('setup').hidden = true;
      el('load-error').hidden = false;
      el('load-error').querySelector('p').textContent = 'Pratinjau belum tersedia. Buka draf dengan akun pemilik Workroom.';
      el('load-retry').addEventListener('click', () => location.reload());
      return;
    }
    if (previewId) accountMode = 'local';
    else await loadAccount();
    el('account-choice').addEventListener('close', async () => {
      if (el('account-choice').returnValue === 'google') {
        window.top.location.href = accountPath + '/login?return=' + accountReturn();
      } else if (el('account-choice').returnValue === 'guest') {
        accountMode = 'local';
        el('account-note').textContent = 'Mode tamu · Progres tersimpan di browser ini.';
        renderHistory();
        await loadPackage();
        focus('start');
      }
      el('account-choice').returnValue = '';
    });
    if (params.has('masuk')) {
      const current = new URL(location.href);
      current.searchParams.delete('masuk');
      history.replaceState(history.state, '', current);
    }
    el('account-note').hidden = accountMode === 'local';
    el('account-note').textContent = accountMode === 'guest'
      ? (params.get('login') === 'failed' ? 'Login gagal atau dibatalkan. Coba masuk lagi.' :
        'Masuk dengan Google untuk mulai dan menyimpan progres di akunmu.')
      : accountMode === 'account' ? 'Progres tersinkron antarperangkat'
        : 'Login sedang tidak tersedia. Kamu bisa mencoba lagi atau berlatih dengan progres lokal.';
    const recovery = el('account-recovery');
    recovery.hidden = accountMode !== 'unavailable';
    el('account-retry').onclick = () => location.reload();
    el('account-local').onclick = async () => {
      accountMode = 'local';
      recovery.hidden = true;
      el('account-note').textContent = 'Mode tamu · Progres tersimpan di browser ini.';
      renderHistory();
      await loadPackage();
      focus('start');
    };
    el('account-logout').hidden = accountMode !== 'account';
    el('profile-storage').textContent = accountMode === 'account' ? 'Profil akun' : 'Profil lokal';
    if (accountMode === 'account') {
      el('history-note').textContent = 'Hingga 10 sesi terakhir tersimpan di akunmu.';
      el('account-logout').addEventListener('submit', async event => {
        event.preventDefault();
        const form = event.currentTarget;
        if (await flushAccountSave()) {
          form.target = '_top';
          form.action = accountPath + '/logout?return=' + accountReturn();
          form.submit();
        }
      });
      el('sync-retry').addEventListener('click', () => void flushAccountSave());
      window.addEventListener('online', () => void flushAccountSave());
      window.addEventListener('beforeunload', event => {
        if (!pendingSave && !saveRequest) return;
        event.preventDefault();
        event.returnValue = true;
      });
    }
    renderHistory();
    el('history-clear').addEventListener('click', () => {
      ask(el('history-clear'), 'Hapus riwayat?', accountMode === 'account' ? 'Riwayat belajar akan dihapus dari akunmu.' : 'Riwayat belajar akan dihapus dari perangkat ini.', () => {
        try {
          if (accountMode === 'account') {
            accountProgress.history = [];
            queueAccountSave();
          } else localStorage.removeItem(historyKey);
          renderHistory();
          el('history-status').textContent = 'Riwayat dihapus.';
        } catch {
          el('history-status').textContent = 'Riwayat belum bisa dihapus.';
        }
        el('history-title').tabIndex = -1;
        el('history-title').focus();
      }, 'Hapus riwayat');
    });
    el('report-cancel').addEventListener('click', () => el('report').close());
    el('report').addEventListener('close', () => {
      if (!el('timeout').open) reportOpener?.focus();
    });
    el('report-form').addEventListener('submit', event => {
      event.preventDefault();
      const { label } = el('package').selectedOptions[0].dataset;
      const note = el('report-note').value.trim();
      const message = `Paket: ${label} (${key})\nID soal: ${reportQuestion.id}\nAlasan: ${el('report-reason').value}` +
        (note ? '\nCatatan: ' + note : '');
      try {
        localStorage.setItem('study-quiz-report', message);
      } catch {
        el('report-error').textContent = 'Tidak bisa menyiapkan formulir. Coba aktifkan penyimpanan browser.';
        return;
      }
      // Tab baru: sesi dan timer di tab ini tidak terganggu.
      const link = document.createElement('a');
      link.href = '/ruang-belajar/#beri-masukan';
      link.target = '_blank';
      link.rel = 'noopener';
      link.click();
      el('report').close();
    });
    let preferred;
    if (accountMode === 'account') {
      const recent = Object.entries(accountProgress.sessions).filter(([, entry]) => entry.state)
        .sort(([, a], [, b]) => Number(a.state.finished) - Number(b.state.finished) || b.updated - a.updated);
      preferred = recent[0]?.[0];
    } else if (accountMode === 'local') {
      try { preferred = localStorage.getItem(packagePreference); } catch {}
    }
    const preset = preview ?? packages.find(option => option.value === params.get('paket') &&
      (!params.has('blok') || option.dataset.block === params.get('blok')));
    const savedPackage = packages.find(option => option.value === preferred);
    const requestedBlock = [...el('block').options].find(option => option.value === params.get('blok'))?.value;
    el('block').value = preset?.dataset.block ?? requestedBlock ?? savedPackage?.dataset.block ?? el('block').value;
    showPackages(preset?.value ?? (requestedBlock ? undefined : preferred));
    if (['practice', 'exam'].includes(params.get('mode'))) setupForm.elements.mode.value = params.get('mode');
    el('share').addEventListener('click', () => void copyText(location.href, el('share-status'), 'Tautan disalin.'));
    setupForm.addEventListener('change', event => {
      if (event.target === el('block')) {
        showPackages();
        void loadPackage();
      } else if (event.target === el('package')) void loadPackage();
      else {
        if (event.target.name === 'mode') syncPackageUrl();
        if (el('start').getAttribute('aria-disabled') === 'false' && accountMode !== 'guest') updateSetupSummary();
      }
    });
    setupForm.addEventListener('submit', event => {
      event.preventDefault();
      if ((el('start').getAttribute('aria-disabled') === 'true')) return;
      if (accountMode === 'guest') {
        promptQuizSignIn();
        return;
      }
      const deck = el('deck').value;
      const begin = () => {
        if (mixedSession) return start(mixedSession, deck, setupForm.elements.mode.value);
        const pool = packageQuestions(deck);
        const rows = el('shuffle').checked ? shuffle(pool) : pool;
        start(rows.slice(0, Number(el('limit').value) || rows.length), deck, setupForm.elements.mode.value);
      };
      if (state && !state.finished) {
        ask(el('start'), 'Mulai sesi baru?', 'Progres sesi sebelumnya akan diganti.', begin, 'Mulai sesi baru');
      } else begin();
    });
    el('info').addEventListener('click', event => {
      const link = event.target.closest('[data-quiz-deck]');
      if (!link) return;
      event.preventDefault();
      el('deck').value = link.dataset.quizDeck;
      updateSetupSummary();
      focus('deck');
    });
    el('load-retry').addEventListener('click', async () => {
      await loadPackage();
      (el('load-error').hidden ? el('start') : el('load-retry')).focus();
    });
    el('timeout').addEventListener('close', renderResults);
    el('complete').addEventListener('close', () => {
      el('complete').querySelector('.metpen-confetti')?.remove();
      focus('score');
    });
    el('resume').addEventListener('click', resume);
    el('delete').addEventListener('click', () => {
      ask(el('delete'), 'Hapus sesi?', accountMode === 'account' ? 'Progres sesi ini akan dihapus dari akunmu.' : 'Progres sesi ini akan hilang dari perangkat.', () => {
        discardSession();
        showSetup();
      }, 'Hapus sesi');
    });
    el('setup-open').addEventListener('click', () => {
      ask(el('setup-open'), 'Ganti paket/mode?', 'Sesi akan hilang. Lanjutkan?', () => {
        discardSession();
        showSetup();
      }, 'Ganti paket/mode');
    });
    el('new').addEventListener('click', showSetup);
    el('retry').addEventListener('click', () => start(wrongQuestions(), state.deck, state.mode, state.endTimestamp === null));
    el('copy-result').addEventListener('click', () => {
      const summary = [el('package').selectedOptions[0].dataset.label, el('score').textContent, el('summary').textContent,
        ...[...el('topics').querySelectorAll('li > span')].map(topic => topic.textContent)].join('\n');
      void copyText(summary, el('result-copy-status'), 'Ringkasan hasil disalin.');
    });
    el('filter').addEventListener('click', event => {
      const button = event.target.closest('button[data-review-filter]');
      if (button) review(button.dataset.reviewFilter);
    });
    el('list-open').addEventListener('click', () => {
      el('drawer').returnValue = '';
      el('drawer-content').append(...el('jump').querySelectorAll('p, .metpen-numbers'));
      stopAutoNext();
      el('drawer').showModal();
    });
    el('drawer').addEventListener('close', () => {
      el('jump').append(...el('drawer-content').children);
      if (el('drawer').returnValue !== 'jump' && !el('quiz').hidden) el('list-open').focus();
    });
    el('numbers').addEventListener('click', event => {
      const button = event.target.closest('button[data-index]');
      if (button) move(Number(button.dataset.index));
    });
    el('prev').addEventListener('click', () => move(state.position - 1));
    el('next').addEventListener('click', () => move(state.position + 1));
    document.addEventListener('keydown', handleQuizShortcut);
    const card = el('quiz').querySelector('.metpen-question-card');
    let swipeStart;
    card.addEventListener('touchstart', event => {
      swipeStart = null;
      if (event.touches.length !== 1 || event.target.closest('button, a, label, input, details')) return;
      const { clientX, clientY } = event.touches[0];
      swipeStart = { clientX, clientY };
    }, { passive: true });
    card.addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });
    card.addEventListener('touchend', event => {
      const start = swipeStart;
      swipeStart = null;
      if (!start || event.touches.length) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.clientX;
      const dy = touch.clientY - start.clientY;
      if (Math.abs(dx) < 80 || Math.abs(dx) < 2 * Math.abs(dy)) return;
      el(dx < 0 ? 'next' : 'prev').click();
    }, { passive: true });
    const shortcutToggle = el('shortcuts-enabled');
    shortcutToggle.checked = shortcutsEnabled();
    shortcutToggle.addEventListener('change', () => {
      try { localStorage.setItem(shortcutPreference, shortcutToggle.checked ? 'on' : 'off'); } catch {}
    });
    el('shortcuts').addEventListener('click', () => {
      shortcutToggle.checked = shortcutsEnabled();
      stopAutoNext();
      el('help').showModal();
    });
    el('help').addEventListener('close', () => {
      if (!el('timeout').open) el('shortcuts').focus();
    });
    el('flag').addEventListener('click', () => {
      if (!updateTimer()) return;
      state.flags[state.position] = !state.flags[state.position];
      save();
      renderFlag();
      renderProgress();
    });
    el('stop-next').addEventListener('click', () => {
      stopAutoNext();
      focus('explanation');
    });
    el('reanswer').addEventListener('click', () => {
      if (!updateTimer() || state.mode !== 'practice' || !state.checked[state.position]) return;
      stopAutoNext();
      reanswer = reanswer?.answer === null ? null : { answer: null };
      renderQuestion();
      if (reanswer) {
        el('options').querySelector('input').focus();
      } else {
        el('reanswer').focus();
      }
    });
    el('discussion').addEventListener('click', () => {
      if (!updateTimer()) return;
      const q = questionsById.get(state.ids[state.position]);
      if (!q.discussion) return;
      const panel = el('explanation');
      panel.hidden = !panel.hidden;
      el('discussion').textContent = panel.hidden ? 'Lihat Pembahasan' : 'Tutup Pembahasan';
      el('discussion').setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) panel.replaceChildren(...discussionText(q));
    });
    el('options').addEventListener('change', event => {
      if (!event.target.matches('input[name="metpen-answer"]') || !updateTimer() ||
          state.finished || event.target.disabled) return;
      if (reanswer) {
        if (reanswer.answer !== null) return;
        reanswer.answer = Number(event.target.value);
        renderQuestion();
        void playAnswer(reanswer.answer === questionsById.get(state.ids[state.position]).correct);
        el('reanswer').focus({ preventScroll: true });
        return;
      }
      if (state.checked[state.position]) return;
      state.answers[state.position] = Number(event.target.value);
      if (state.mode !== 'practice') {
        save();
        renderProgress();
        return;
      }
      state.checked[state.position] = true;
      const reward = awardAnswer();
      save();
      renderQuestion(reward);
      void playAnswer(!!reward);
      el('explanation').tabIndex = -1;
      focus('explanation');
      if (reward?.bonus) choosePower();
      scheduleAutoNext();
    });
    el('finish').addEventListener('click', () => {
      if (updateTimer()) ask(el('finish'), 'Selesaikan sesi?', countSummary(), () => {
        if (updateTimer()) finish();
      }, 'Selesaikan', 'Kembali periksa');
    });
    el('jump').open = wideQuiz.matches;
    wideQuiz.addEventListener('change', event => { el('jump').open = event.matches; });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopAutoNext();
      else if (!el('quiz').hidden) updateTimer();
    });
    root.addEventListener('keydown', event => {
      const dialog = event.target.closest('dialog[open]');
      if (!dialog || event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button, a[href], input, select, textarea')]
        .filter(control => !control.disabled && control.getClientRects().length);
      const edge = event.shiftKey ? controls[0] : controls.at(-1);
      if (event.target === edge) {
        event.preventDefault();
        (event.shiftKey ? controls.at(-1) : controls[0]).focus();
      }
    });
    const header = document.querySelector('body > header');
    if (header && 'ResizeObserver' in window) {
      const toolbar = root.querySelector('.metpen-question-heading');
      const observer = new ResizeObserver(() => {
        const style = document.documentElement.style;
        style.setProperty('--metpen-header-height', header.offsetHeight + 'px');
        style.setProperty('--metpen-toolbar-height', toolbar.offsetHeight + 'px');
        // Teks diperbesar: header soal dan bar bawah tidak boleh memakan sebagian besar layar.
        const stepBar = root.querySelector('.metpen-step-bar');
        root.classList.toggle('is-tall-chrome', toolbar.offsetHeight > innerHeight * .2 || stepBar.offsetHeight > innerHeight * .2);
      });
      observer.observe(header);
      observer.observe(toolbar);
      observer.observe(root.querySelector('.metpen-step-bar'));
    }
    wireCommunityEditor();
    await loadPackage();
    if (accountMode === 'guest' && params.get('masuk') === '1') promptQuizSignIn();
  }

  void init();
})();
