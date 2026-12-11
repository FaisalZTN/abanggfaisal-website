(() => {
  const root = document.querySelector('[data-metpen]');
  if (!root) return;

  const el = name => root.querySelector('#metpen-' + name);
  const letters = 'ABCDE';
  const packageLabels = {
    blueprint: 'Simulasi Blueprint', new: 'Materi Baru 2026',
    '2023': 'Hypothalamus 2023', '2022': 'Amygdala 2022', all: 'Semua Bank Soal',
  };
  const packagePreference = 'study-quiz-package';
  const packages = [...el('package').options];
  let key, version, bank, quota, state;
  let questionsById;
  let storageFailed = false;
  let timerInterval;
  const minute = 60_000;
  const wideQuiz = matchMedia('(min-width: 960px)');
  const desktopShortcuts = matchMedia('(min-width: 960px) and (hover: hover) and (pointer: fine)');

  function item(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function questionFigure(question, showCaption) {
    const figure = item('figure', '');
    figure.className = 'metpen-question-figure';
    const image = item('img', '');
    image.src = question.image;
    image.alt = 'Ilustrasi soal';
    image.loading = showCaption ? 'lazy' : 'eager';
    image.decoding = 'async';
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
      const pool = bank.filter(q => q.topic === topic);
      const recent = pool.filter(q => q.isNew).slice(0, count);
      return recent.concat(shuffle(pool.filter(q => !q.isNew)).slice(0, count - recent.length));
    });
  }

  function save() {
    if (!storageFailed) {
      try {
        localStorage.setItem(key, JSON.stringify({ version, state }));
      } catch {
        storageFailed = true;
      }
    }
    if (storageFailed) el('save').textContent = 'Penyimpanan browser nonaktif. Progres tersedia selama halaman ini terbuka.';
  }

  function restore() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
    const attempt = saved?.state;
    if (saved?.version !== version || !attempt || !['practice', 'exam'].includes(attempt.mode)
      || !Object.hasOwn(packageLabels, attempt.deck) || !Array.isArray(attempt.ids)
      || !attempt.ids.length || new Set(attempt.ids).size !== attempt.ids.length
      || !attempt.ids.every(id => questionsById.has(id))
      || !Number.isInteger(attempt.position) || attempt.position < 0 || attempt.position >= attempt.ids.length
      || !Array.isArray(attempt.answers) || attempt.answers.length !== attempt.ids.length
      || !attempt.answers.every(a => a === null || Number.isInteger(a) && a >= 0 && a < letters.length)
      || ![attempt.flags, attempt.checked].every(rows => Array.isArray(rows)
        && rows.length === attempt.ids.length && rows.every(value => typeof value === 'boolean'))
      || typeof attempt.finished !== 'boolean') return null;
    if (!attempt.finished && !Number.isFinite(attempt.deadline)) {
      attempt.deadline = Date.now() + attempt.ids.length * minute;
    }
    return attempt;
  }

  function screen(name) {
    root.dataset.screen = name;
    for (const view of ['setup', 'quiz', 'result']) el(view).hidden = view !== name;
  }

  function focus(name) {
    el(name).focus();
    el(name).scrollIntoView({ block: 'nearest' });
  }

  function finish(expired = false) {
    if (state.finished) return;
    clearInterval(timerInterval);
    state.finished = true;
    state.expired = expired;
    save();
    renderResults();
  }

  function updateTimer() {
    if (!state || state.finished) return false;
    const remaining = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
    if (!remaining) {
      finish(true);
      return false;
    }
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    const timer = el('timer');
    timer.textContent = mm + ':' + ss;
    timer.closest('.metpen-clock').classList.toggle('is-low', remaining <= 60);
    return true;
  }

  function startTimer() {
    clearInterval(timerInterval);
    if (updateTimer()) timerInterval = setInterval(updateTimer, 250);
  }

  function start(rows, deck, mode) {
    state = {
      ids: rows.map(q => q.id), deck, mode, position: 0, finished: false,
      deadline: Date.now() + rows.length * minute,
      answers: rows.map(() => null), flags: rows.map(() => false), checked: rows.map(() => false),
    };
    el('jump').open = wideQuiz.matches;
    save();
    resume();
  }

  function showSetup({ focusDeck = true } = {}) {
    clearInterval(timerInterval);
    if (state) {
      el('deck').value = state.deck;
      el('setup').querySelector('form').elements.mode.value = state.mode;
    }
    el('resume').hidden = !state;
    el('resume').textContent = state?.finished ? 'Lihat hasil sebelumnya' : 'Lanjutkan sesi';
    screen('setup');
    updateSetupSummary();
    if (focusDeck) (el('deck').hidden ? el('package') : el('deck')).focus();
  }

  function updateSetupSummary() {
    const count = Number(el('deck').selectedOptions[0].dataset.count);
    const exam = el('setup').querySelector('form').elements.mode.value === 'exam';
    el('session-count').textContent = count + ' soal';
    el('session-time').textContent = count + ' menit';
    el('session-review').textContent = exam ? 'Setelah sesi' : 'Saat latihan';
    el('start').textContent = exam ? 'Mulai simulasi' : 'Mulai latihan';
  }

  function answered() {
    return state.answers.filter(x => x !== null).length;
  }

  function renderProgress() {
    const total = state.ids.length;
    const ragu = state.flags.filter(Boolean).length;
    const count = answered();
    el('count').textContent = `${count} dari ${total} terjawab${ragu ? ' · ' + ragu + ' ragu' : ''}`;
    el('meter').max = total;
    el('meter').value = count;
    el('current-mode').textContent = state.mode === 'practice' ? 'Latihan' : 'Simulasi CBT';
    el('numbers').replaceChildren(...state.ids.map((_, index) => {
      const hasAnswer = state.answers[index] !== null;
      const flag = state.flags[index];
      const b = item('button', (index + 1) + (hasAnswer ? ' ✓' : '') + (flag ? ' ?' : ''));
      b.type = 'button';
      b.dataset.index = index;
      b.classList.toggle('is-answered', hasAnswer);
      b.classList.toggle('is-flagged', flag);
      b.setAttribute('aria-label', 'Soal ' + (index + 1) + (hasAnswer ? ', terjawab' : ', kosong') + (flag ? ', ragu' : ''));
      if (index === state.position) b.setAttribute('aria-current', 'step');
      return b;
    }));
  }

  function renderQuestion() {
    const index = state.position;
    const q = questionsById.get(state.ids[index]);
    const chosen = state.answers[index];
    const checked = state.mode === 'practice' && state.checked[index];
    const wrong = checked && chosen !== q.correct;
    screen('quiz');
    el('mode-note').hidden = checked;
    el('mode-note').textContent = state.mode === 'practice'
      ? 'Latihan · Tekan Cek jawaban untuk melihat pembahasan soal ini.'
      : 'Simulasi CBT · Pembahasan tampil setelah sesi selesai.';
    el('position').textContent = `Soal ${index + 1} / ${state.ids.length}`;
    el('topic').textContent = `${q.topic} · ${q.source}`;
    el('question').textContent = q.question;
    const media = el('question-media');
    media.hidden = !q.image;
    media.replaceChildren(...(q.image ? [questionFigure(q, checked)] : []));
    el('flag').setAttribute('aria-pressed', String(state.flags[index]));
    el('flag').textContent = state.flags[index] ? 'Ragu ✓' : 'Tandai ragu';
    el('options').disabled = checked;
    el('options').replaceChildren(...q.options.map((opt, optionIndex) => {
      const label = item('label', '');
      const radio = item('input', '');
      radio.type = 'radio';
      radio.name = 'metpen-answer';
      radio.value = optionIndex;
      radio.checked = optionIndex === chosen;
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
        label.append(answerBadge('Jawaban kamu', false));
      }
      return label;
    }));
    el('check').hidden = state.mode === 'exam';
    el('check').disabled = checked || chosen === null;
    const explanation = el('explanation');
    explanation.hidden = !checked;
    explanation.classList.toggle('metpen-explanation-wrong', wrong);
    explanation.replaceChildren();
    if (wrong) {
      const key = item('p', '');
      key.className = 'metpen-correct-key';
      key.append(answerBadge('Jawaban benar', true), ' ', letters[q.correct] + ' · ' + q.options[q.correct]);
      explanation.append(answerBadge('Jawaban kamu salah', false), item('p', q.explanation), key);
    } else if (checked) {
      explanation.append(item('strong', 'Jawaban benar'),
        item('p', 'Kunci ' + letters[q.correct] + ' · ' + q.options[q.correct]), item('p', q.explanation));
    }
    el('prev').disabled = index === 0;
    el('next').disabled = index + 1 === state.ids.length;
    renderProgress();
  }

  function move(index) {
    if (!updateTimer()) return;
    state.position = index;
    if (!wideQuiz.matches) el('jump').open = false;
    save();
    renderQuestion();
    focus('question');
  }

  function handleQuizShortcut(event) {
    if (!desktopShortcuts.matches || el('quiz').hidden || event.defaultPrevented || event.repeat ||
        event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    const answerRadio = target.matches('input[name="metpen-answer"]');
    if (target.isContentEditable || (!answerRadio && target.closest('input, select, textarea'))) return;

    if (/^[1-5]$/.test(event.key)) {
      const option = el('options').querySelectorAll('input')[Number(event.key) - 1];
      if (!option || option.matches(':disabled')) return;
      event.preventDefault();
      option.focus({ preventScroll: true });
      option.click();
    } else if (event.key === ' ') {
      // Leave Space available to activate controls or select an unchecked radio.
      if (target.closest('button, a, summary') || (answerRadio && !target.checked)) return;
      event.preventDefault();
      const next = el('next');
      if (!next.disabled) next.click();
    }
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
      if (wrongOnly && correct) return [];
      const detail = item('details', '');
      const summary = item('summary', `Soal ${index + 1} · ${q.topic} · ${correct ? 'Benar' : answer === null ? 'Kosong' : 'Salah'}`);
      detail.append(summary, item('p', q.question));
      if (q.image) detail.append(questionFigure(q, true));
      detail.append(item('p', answer === null ? 'Belum dijawab' : 'Jawabanmu ' + letters[answer] + ' · ' + q.options[answer]),
        item('p', 'Kunci ' + letters[q.correct] + ' · ' + q.options[q.correct]), item('p', q.explanation));
      return [detail];
    });
    el('review').replaceChildren(...(breakdown.length ? breakdown : [item('p', 'Semua jawaban benar.')]));
  }

  function wrongQuestions() {
    return state.ids.filter((id, i) => state.answers[i] !== questionsById.get(id).correct)
      .map(id => questionsById.get(id));
  }

  function renderResults() {
    const total = state.ids.length;
    const topics = new Map();
    let correct = 0;
    state.ids.forEach((id, index) => {
      const { topic, correct: key } = questionsById.get(id);
      const result = topics.get(topic) ?? { total: 0, right: 0 };
      result.total++;
      if (state.answers[index] === key) {
        correct++;
        result.right++;
      }
      topics.set(topic, result);
    });
    screen('result');
    el('expired').hidden = !state.expired;
    el('score').textContent = 'Nilai ' + Math.round(correct / total * 100) + ' / 100';
    el('summary').textContent = `${correct} benar · ${answered() - correct} salah · ${total - answered()} kosong`;
    el('topics').replaceChildren(...[...topics].map(([topic, x]) => item('li', `${topic} · ${x.right}/${x.total} benar`)));
    el('retry').hidden = correct === total;
    review(correct === total ? 'all' : 'wrong');
    focus('score');
  }

  function resume() {
    if (state.finished) renderResults();
    else if (updateTimer()) {
      renderQuestion();
      focus('question');
      startTimer();
    }
  }

  function showPackages(preferred) {
    const selector = el('package');
    const available = packages.filter(option => option.dataset.block === el('block').value);
    selector.replaceChildren(...available);
    if (available.some(option => option.value === preferred)) selector.value = preferred;
  }

  async function loadPackage(focusTarget) {
    const selector = el('package');
    const selected = selector.selectedOptions[0];
    const restoreFocus = focusTarget instanceof HTMLElement && document.activeElement === focusTarget;
    key = selected.value;
    version = selected.dataset.bank;
    const load = el('load');
    el('setup').hidden = true;
    load.hidden = false;
    load.textContent = 'Memuat bank soal…';
    try {
      const response = await fetch(version);
      if (!response.ok) throw new Error('Bank soal gagal dimuat');
      ({ questions: bank, quota } = await response.json());
      questionsById = new Map(bank.map(q => [q.id, q]));
    } catch {
      const retry = item('button', 'Coba lagi');
      retry.type = 'button';
      retry.addEventListener('click', () => void loadPackage());
      load.replaceChildren(document.createTextNode('Bank soal belum termuat. '), retry);
      el('setup').hidden = false;
      el('start').disabled = true;
      el('resume').hidden = true;
      el('deck').replaceChildren();
      el('deck').hidden = el('deck-label').hidden = true;
      el('info').hidden = true;
      for (const name of ['session-count', 'session-time', 'session-review']) el(name).textContent = '—';
      if (restoreFocus) focusTarget.focus();
      return;
    }

    const blueprint = selected.hasAttribute('data-blueprint');
    const decks = blueprint ? ['blueprint', 'new', '2023', '2022', 'all'] : ['all'];
    el('deck').replaceChildren();
    el('deck').hidden = decks.length < 2;
    el('deck-label').hidden = el('deck').hidden;
    el('info').hidden = !blueprint;
    for (const deck of decks) {
      const label = packageLabels[deck];
      const count = packageQuestions(deck).length;
      if (!count) continue;
      const option = new Option(label + ' · ' + count + ' soal', deck);
      option.dataset.count = count;
      el('deck').append(option);
    }
    el('quota').replaceChildren(...Object.entries(quota).map(([topic, count]) => {
      const row = item('li', '');
      row.append(item('span', topic), item('strong', count + ' soal'));
      return row;
    }));
    state = restore();
    if (state) save();
    try { localStorage.setItem(packagePreference, key); } catch {}
    load.hidden = true;
    el('start').disabled = false;
    showSetup({ focusDeck: false });
    if (restoreFocus) focusTarget.focus();
  }

  function init() {
    const setupForm = el('setup').querySelector('form');
    let preferred;
    try { preferred = localStorage.getItem(packagePreference); } catch {}
    const savedPackage = packages.find(option => option.value === preferred);
    if (savedPackage) el('block').value = savedPackage.dataset.block;
    showPackages(preferred);
    setupForm.addEventListener('change', event => {
      if (event.target === el('block')) {
        showPackages();
        void loadPackage(event.target);
      } else if (event.target === el('package')) void loadPackage(event.target);
      else if (!el('start').disabled) updateSetupSummary();
    });
    setupForm.addEventListener('submit', event => {
      event.preventDefault();
      if (el('start').disabled) return;
      if (state && (state.finished || answered() || state.flags.some(Boolean))
        && !confirm('Mulai sesi baru? Progres sesi sebelumnya akan diganti.')) return;
      const deck = el('deck').value;
      start(packageQuestions(deck), deck, setupForm.elements.mode.value);
    });
    el('resume').addEventListener('click', resume);
    el('setup-open').addEventListener('click', showSetup);
    el('new').addEventListener('click', showSetup);
    el('retry').addEventListener('click', () => start(wrongQuestions(), state.deck, state.mode));
    el('filter').addEventListener('click', event => {
      const button = event.target.closest('button[data-review-filter]');
      if (button) review(button.dataset.reviewFilter);
    });
    el('numbers').addEventListener('click', event => {
      const button = event.target.closest('button[data-index]');
      if (button) move(Number(button.dataset.index));
    });
    el('prev').addEventListener('click', () => move(state.position - 1));
    el('next').addEventListener('click', () => move(state.position + 1));
    el('quiz').addEventListener('keydown', handleQuizShortcut);
    el('flag').addEventListener('click', () => {
      if (!updateTimer()) return;
      state.flags[state.position] = !state.flags[state.position];
      save();
      renderQuestion();
    });
    el('options').addEventListener('change', event => {
      if (!event.target.matches('input[name="metpen-answer"]') || !updateTimer()) return;
      state.answers[state.position] = Number(event.target.value);
      save();
      el('check').disabled = false;
      renderProgress();
    });
    el('check').addEventListener('click', () => {
      if (!updateTimer()) return;
      state.checked[state.position] = true;
      save();
      renderQuestion();
      el('explanation').tabIndex = -1;
      focus('explanation');
    });
    el('finish').addEventListener('click', () => {
      const blanks = state.ids.length - answered();
      if (blanks && !confirm(`${blanks} soal masih kosong. Selesaikan sesi dan lihat hasil?`)) return;
      if (updateTimer()) finish();
    });
    el('jump').open = wideQuiz.matches;
    wideQuiz.addEventListener('change', event => { el('jump').open = event.matches; });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !el('quiz').hidden) updateTimer();
    });
    void loadPackage();
  }

  init();
})();
