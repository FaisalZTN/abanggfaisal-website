(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.colorScheme = root.dataset.theme;
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.textContent = dark ? 'Mode Terang' : 'Mode Gelap';
  }
  function sync() {
    let saved = null;
    try { saved = localStorage.getItem('osce_sl4_theme'); } catch (e) {}
    apply(saved === 'dark' || (saved !== 'light' && system.matches));
  }
  sync();
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('themeToggleBtn');
    apply(root.dataset.theme === 'dark');
    if (btn) {
      btn.addEventListener('click', () => {
        const nextDark = root.dataset.theme !== 'dark';
        apply(nextDark);
        try { localStorage.setItem('osce_sl4_theme', nextDark ? 'dark' : 'light'); } catch (e) {}
      });
    }
  });
  system.addEventListener('change', sync);
  window.addEventListener('storage', event => { if (event.key === 'osce_sl4_theme') sync(); });
})();
(function () {
  'use strict';

  const SCENARIOS = /* SCENARIOS */ [];
  const SITE_CONFIG = Object.freeze({
    visitorMode: true,
    tokenEndpoint: '/api/gemini-live-token',
    fallbackToBrowserSim: true
  });

  let sessionId = 0;
  const state = {
    activeScenarioId: 'kms-07',
    filterBlock: 'ALL',
    searchQuery: '',
    gridExpanded: true,
    engine: 'gemini-live',
    sessionActive: false,
    muted: false,
    durationSec: 600,
    remainingSec: 600,
    timerSec: 0,
    timerHandle: null,
    sessionCompletedFlag: false,
    pendingCompletion: false,
    transcript: [],
    checkedItems: {},
    revealedExams: {},
    keyUnlocked: false,
    ws: null,
    micStream: null,
    inputCtx: null,
    inputProcessor: null,
    inputSource: null,
    playbackCtx: null,
    playbackAnalyser: null,
    micAnalyser: null,
    nextPlayTime: 0,
    activeSources: [],
    livePatientBuffer: '',
    liveDoctorBuffer: '',
    recognition: null,
    isSpeakingSim: false,
    rafId: null
  };

  const el = {
    statusChip: document.getElementById('statusChip'),
    statusText: document.getElementById('statusText'),
    libraryCountTag: document.getElementById('libraryCountTag'),
    searchScenarioInput: document.getElementById('searchScenarioInput'),
    randomBtn: document.getElementById('randomBtn'),
    toggleGridBtn: document.getElementById('toggleGridBtn'),
    scenarioGrid: document.getElementById('scenarioGrid'),
    activeBlockTag: document.getElementById('activeBlockTag'),
    patientName: document.getElementById('patientName'),
    patientDemographics: document.getElementById('patientDemographics'),
    audioCanvas: document.getElementById('audioCanvas'),
    stageCaption: document.getElementById('stageCaption'),
    startSessionBtn: document.getElementById('startSessionBtn'),
    muteBtn: document.getElementById('muteBtn'),
    pushTalkBtn: document.getElementById('pushTalkBtn'),
    durationSelect: document.getElementById('durationSelect'),
    sessionTimer: document.getElementById('sessionTimer'),
    doneModal: document.getElementById('doneModal'),
    doneTitle: document.getElementById('doneTitle'),
    doneSubtitle: document.getElementById('doneSubtitle'),
    doneTimeUsed: document.getElementById('doneTimeUsed'),
    doneScore: document.getElementById('doneScore'),
    doneDiagnosis: document.getElementById('doneDiagnosis'),
    doneBreakdown: document.getElementById('doneBreakdown'),
    closeDoneBtn: document.getElementById('closeDoneBtn'),
    doneRetryBtn: document.getElementById('doneRetryBtn'),
    doneNextBtn: document.getElementById('doneNextBtn'),
    doneViewKeyBtn: document.getElementById('doneViewKeyBtn'),
    clearChatBtn: document.getElementById('clearChatBtn'),
    transcriptList: document.getElementById('transcriptList'),
    textForm: document.getElementById('textForm'),
    textInput: document.getElementById('textInput'),
    sendTextBtn: document.getElementById('sendTextBtn'),
    doorNote: document.getElementById('doorNote'),
    checklistItems: document.getElementById('checklistItems'),
    scorePercent: document.getElementById('scorePercent'),
    checklistBadge: document.getElementById('checklistBadge'),
    checklistFill: document.getElementById('checklistFill'),
    examCards: document.getElementById('examCards'),
    keyLocked: document.getElementById('keyLocked'),
    keyUnlocked: document.getElementById('keyUnlocked'),
    revealKeyBtn: document.getElementById('revealKeyBtn'),
    hideKeyBtn: document.getElementById('hideKeyBtn'),
    runEvalBtn: document.getElementById('runEvalBtn'),
    evalOutput: document.getElementById('evalOutput'),
    keyContent: document.getElementById('keyContent'),
    toast: document.getElementById('toast')
  };

  function getScenario() {
    return SCENARIOS.find(s => s.id === state.activeScenarioId) || SCENARIOS[0];
  }

  function getFilteredScenarios() {
    const q = state.searchQuery.trim().toLowerCase();
    return SCENARIOS.filter(sc => {
      if (state.filterBlock !== 'ALL' && sc.block !== state.filterBlock) return false;
      if (!q) return true;
      return sc.patientName.toLowerCase().includes(q)
        || sc.neutralLabel.toLowerCase().includes(q)
        || sc.blockCode.toLowerCase().includes(q)
        || sc.demographics.toLowerCase().includes(q);
    });
  }

  function nowLabel() {
    return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }

  function formatTimer(sec) {
    return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 3200);
  }

  function setStatus(kind, label) {
    el.statusChip.className = 'status-badge' + (kind === 'live' ? ' live' : kind === 'error' ? ' error' : '');
    el.statusText.textContent = label;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateEngineControls() {
    const isSim = state.engine === 'browser-sim';
    el.pushTalkBtn.style.display = isSim ? 'inline-flex' : 'none';
    el.muteBtn.style.display = isSim ? 'none' : 'inline-flex';
  }

  function renderScenarios() {
    const list = getFilteredScenarios();
    el.libraryCountTag.textContent = `${list.length} Kasus`;
    el.scenarioGrid.innerHTML = '';
    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-grid';
      empty.textContent = 'Tidak ada skenario yang cocok dengan pencarian.';
      el.scenarioGrid.appendChild(empty);
      return;
    }
    list.forEach(sc => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scenario-card' + (sc.id === state.activeScenarioId ? ' active' : '');
      btn.setAttribute('aria-pressed', sc.id === state.activeScenarioId ? 'true' : 'false');
      btn.innerHTML = `
        <div class="scenario-meta">
          <span>${escapeHtml(sc.blockCode)}</span>
          <span>${sc.id === state.activeScenarioId ? 'Aktif' : (sc.isAllo ? 'Allo' : 'Auto')}</span>
        </div>
        <div class="scenario-title">${escapeHtml(sc.patientName)}</div>
        <div class="scenario-clue">${escapeHtml(sc.neutralLabel)}</div>
      `;
      btn.addEventListener('click', () => switchScenario(sc.id));
      el.scenarioGrid.appendChild(btn);
    });
  }

  function renderActiveScenario() {
    const sc = getScenario();
    el.activeBlockTag.textContent = sc.blockCode + (sc.isAllo ? ' · Allo/Heteroanamnesis' : '');
    el.patientName.textContent = sc.patientName;
    el.patientDemographics.textContent = sc.demographics;
    el.doorNote.textContent = sc.doorNote;
    renderChecklist();
    renderExams();
    renderKey();
    renderTranscript();
  }

  function renderChecklist() {
    const sc = getScenario();
    const checkedMap = state.checkedItems[sc.id] || {};
    el.checklistItems.innerHTML = '';
    let done = 0;
    sc.evalKeywords.forEach((item, idx) => {
      const isChecked = !!checkedMap[idx];
      if (isChecked) done++;
      const row = document.createElement('div');
      row.className = 'check-item' + (isChecked ? ' checked' : '');
      row.innerHTML = `
        <input id="chk-${sc.id}-${idx}" type="checkbox" ${isChecked ? 'checked' : ''} />
        <label for="chk-${sc.id}-${idx}">${escapeHtml(item.label)}</label>
      `;
      row.querySelector('input').addEventListener('change', (e) => {
        if (!state.checkedItems[sc.id]) state.checkedItems[sc.id] = {};
        state.checkedItems[sc.id][idx] = e.target.checked;
        renderChecklist();
      });
      el.checklistItems.appendChild(row);
    });
    const total = sc.evalKeywords.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    el.scorePercent.textContent = pct + '%';
    el.checklistBadge.textContent = `${done}/${total} poin`;
    el.checklistBadge.classList.toggle('done', total > 0 && done === total);
    el.checklistFill.style.width = pct + '%';
  }

  function renderExams() {
    const sc = getScenario();
    const revMap = state.revealedExams[sc.id] || {};
    el.examCards.innerHTML = '';
    sc.exams.forEach((ex, idx) => {
      const isOpen = !!revMap[idx];
      const card = document.createElement('div');
      card.className = 'exam-card';
      const head = document.createElement('div');
      head.className = 'exam-head';
      const title = document.createElement('span');
      title.textContent = ex.title;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-ghost btn-sm';
      btn.textContent = isOpen ? 'Tutup' : 'Minta Data';
      btn.addEventListener('click', () => {
        if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
        state.revealedExams[sc.id][idx] = !isOpen;
        renderExams();
      });
      head.appendChild(title);
      head.appendChild(btn);
      card.appendChild(head);
      if (isOpen) {
        const body = document.createElement('div');
        body.className = 'exam-content';
        const ul = document.createElement('ul');
        ex.items.forEach(line => {
          const li = document.createElement('li');
          li.textContent = line;
          ul.appendChild(li);
        });
        body.appendChild(ul);
        card.appendChild(body);
      }
      el.examCards.appendChild(card);
    });
  }

  function renderKey() {
    const sc = getScenario();
    if (state.keyUnlocked) {
      el.keyLocked.style.display = 'none';
      el.keyUnlocked.style.display = 'flex';
      const ddList = sc.differentials.length
        ? sc.differentials.map(d => `<li>${escapeHtml(d)}</li>`).join('')
        : '<li>Lihat catatan modul untuk diagnosis banding.</li>';
      el.keyContent.innerHTML = `
        <div class="key-block">
          <h3>Diagnosis Utama</h3>
          <p><strong>${escapeHtml(sc.diagnosis)}</strong></p>
        </div>
        <div class="key-block">
          <h3>Diagnosis Banding (Terurut)</h3>
          <ul>${ddList}</ul>
        </div>
        <div class="key-block">
          <h3>Kalimat Wajib / Persepsi Pasien</h3>
          <p>"${escapeHtml(sc.mustSay)}"</p>
        </div>
        <div class="key-block">
          <h3>Tata Laksana &amp; Edukasi</h3>
          <p>${escapeHtml(sc.management)}</p>
        </div>
      `;
    } else {
      el.keyLocked.style.display = 'flex';
      el.keyUnlocked.style.display = 'none';
      el.evalOutput.style.display = 'none';
    }
  }

  function renderTranscript() {
    el.transcriptList.innerHTML = '';
    if (state.transcript.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = '<strong>Belum ada percakapan</strong>Tekan <b>Mulai Konsultasi</b> untuk mulai berbicara, atau ketik pertanyaan dokter di kolom bawah.';
      el.transcriptList.appendChild(empty);
      return;
    }
    const sc = getScenario();
    state.transcript.forEach(m => {
      const div = document.createElement('div');
      if (m.role === 'system') {
        div.className = 'msg msg-system';
        div.textContent = m.text;
      } else {
        div.className = 'msg ' + (m.role === 'doctor' ? 'msg-doctor' : 'msg-patient');
        const label = m.role === 'doctor' ? 'Dokter (Anda)' : sc.speakerLabel;
        div.innerHTML = `<div class="msg-role"><span>${escapeHtml(label)}</span><span>${escapeHtml(m.time)}</span></div><div>${escapeHtml(m.text)}</div>`;
      }
      el.transcriptList.appendChild(div);
    });
    el.transcriptList.scrollTop = el.transcriptList.scrollHeight;
  }

  function addMessage(role, text) {
    const clean = (text || '').trim();
    if (!clean) return;
    state.transcript.push({ role, text: clean, time: nowLabel() });
    if (role === 'doctor') autoTickChecklist(clean);
    renderTranscript();
  }

  function autoTickChecklist(doctorText) {
    const sc = getScenario();
    const lower = doctorText.toLowerCase();
    if (!state.checkedItems[sc.id]) state.checkedItems[sc.id] = {};
    let changed = false;
    sc.evalKeywords.forEach((item, idx) => {
      if (state.checkedItems[sc.id][idx]) return;
      if (item.keys.some(k => lower.includes(k))) {
        state.checkedItems[sc.id][idx] = true;
        changed = true;
      }
    });
    if (changed) renderChecklist();
  }

  function switchScenario(id) {
    if (id === state.activeScenarioId) return;
    stopSession();
    state.activeScenarioId = id;
    state.transcript = [];
    state.keyUnlocked = false;
    state.timerSec = 0;
    state.remainingSec = Number(el.durationSelect.value) || 600;
    state.sessionCompletedFlag = false;
    updateTimerBadge();
    el.stageCaption.textContent = 'Skenario berganti. Tekan Mulai Konsultasi untuk berbicara dengan pasien.';
    renderScenarios();
    renderActiveScenario();
  }

  const EDU_CLOSING_KEYS = [
    'edukasi', 'saran saya', 'hindari', 'jangan lupa', 'kontrol ulang',
    'rujuk', 'minum obat', 'kompres', 'jaga kebersihan', 'istirahat yang cukup',
    'terima kasih', 'cukup sekian', 'ada yang ingin ditanyakan', 'sudah jelas',
    'semoga lekas sembuh', 'hati-hati'
  ];

  function updateTimerBadge() {
    el.sessionTimer.textContent = formatTimer(Math.max(0, state.remainingSec));
    el.sessionTimer.classList.remove('warn', 'urgent');
    if (state.sessionActive) {
      if (state.remainingSec <= 30) el.sessionTimer.classList.add('urgent');
      else if (state.remainingSec <= 120) el.sessionTimer.classList.add('warn');
    }
  }

  function startTimer() {
    stopTimer();
    state.durationSec = Number(el.durationSelect.value) || 600;
    state.remainingSec = state.durationSec;
    state.timerSec = 0;
    state.sessionCompletedFlag = false;
    state.pendingCompletion = false;
    el.durationSelect.disabled = true;
    updateTimerBadge();
    const started = Date.now();
    state.timerHandle = setInterval(() => {
      state.timerSec = Math.floor((Date.now() - started) / 1000);
      state.remainingSec = Math.max(0, state.durationSec - state.timerSec);
      updateTimerBadge();
      if (state.remainingSec <= 0) {
        stopTimer();
        finishAnamnesis('timeout');
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerHandle) { clearInterval(state.timerHandle); state.timerHandle = null; }
    if (el.durationSelect) el.durationSelect.disabled = false;
  }

  function isEducationClosing(text) {
    const lower = (text || '').toLowerCase();
    const hits = EDU_CLOSING_KEYS.filter(k => lower.includes(k)).length;
    const explicitClose = lower.includes('terima kasih') || lower.includes('cukup sekian') || lower.includes('ada yang ditanyakan') || lower.includes('semoga lekas sembuh') || lower.includes('edukasi');
    return explicitClose || hits >= 2;
  }

  function finishAnamnesis(reason) {
    if (state.sessionCompletedFlag) return;
    state.sessionCompletedFlag = true;
    state.pendingCompletion = false;
    const usedSec = state.timerSec;
    if (state.sessionActive) stopSession(false);

    const sc = getScenario();
    const checkedMap = state.checkedItems[sc.id] || {};
    const docMessages = state.transcript.filter(m => m.role === 'doctor').map(m => m.text).join(' ').toLowerCase();
    const covered = [];
    const missed = [];
    sc.evalKeywords.forEach((item, idx) => {
      const hit = !!checkedMap[idx] || item.keys.some(k => docMessages.includes(k));
      if (hit) covered.push(item.label);
      else missed.push(item.label);
    });
    const scorePct = Math.round((covered.length / sc.evalKeywords.length) * 100);

    el.doneTitle.textContent = reason === 'timeout' ? 'Waktu Stasi Habis' : 'Kamu Menyelesaikan Anamnesis';
    el.doneSubtitle.textContent = reason === 'timeout'
      ? `Hitung mundur selesai untuk skenario ${sc.patientName}. Berikut ringkasan hasil anamnesis Anda.`
      : `Edukasi dan penutupan konsultasi bersama ${sc.patientName} sudah terdeteksi. Sesi otomatis dihentikan.`;
    el.doneTimeUsed.textContent = formatTimer(usedSec);
    el.doneScore.textContent = `${covered.length}/${sc.evalKeywords.length} (${scorePct}%)`;
    el.doneDiagnosis.textContent = sc.diagnosis;
    el.doneBreakdown.textContent = [
      `Sudah tergali (${covered.length}):`,
      covered.length ? covered.map(x => '- ' + x).join('\n') : '- Belum ada poin tercatat.',
      '',
      `Perlu dilengkapi (${missed.length}):`,
      missed.length ? missed.map(x => '- ' + x).join('\n') : '- Semua poin utama sudah tercakup!'
    ].join('\n');

    el.doneModal.classList.add('open');
    el.closeDoneBtn.focus();
    state.keyUnlocked = true;
    renderKey();
  }

  function startVisualizer() {
    const canvas = el.audioCanvas;
    const ctx = canvas.getContext('2d');
    const freqBuf = new Uint8Array(64);
    let phase = 0;

    function draw() {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const isDark = document.documentElement.dataset.theme === 'dark';
      ctx.fillStyle = state.sessionActive
        ? (isDark ? '#b4d9fc' : '#1b2f7a')
        : (isDark ? '#334b78' : '#c7d9ef');
      const barCount = 38;
      const gap = 5;
      const barW = Math.max(3, (w - (barCount + 1) * gap) / barCount);

      let hasRealAudio = false;
      if (state.playbackAnalyser && state.activeSources.length > 0) {
        state.playbackAnalyser.getByteFrequencyData(freqBuf);
        hasRealAudio = true;
      } else if (state.micAnalyser && !state.muted && state.sessionActive) {
        state.micAnalyser.getByteFrequencyData(freqBuf);
        hasRealAudio = true;
      }
      phase += state.sessionActive ? 0.14 : 0.03;

      for (let i = 0; i < barCount; i++) {
        let amp = 0.08;
        if (hasRealAudio) amp = Math.max(0.08, freqBuf[i % freqBuf.length] / 255);
        else if (state.isSpeakingSim) amp = 0.25 + 0.55 * Math.abs(Math.sin(phase * 1.8 + i * 0.45));
        else if (state.sessionActive) amp = 0.1 + 0.1 * Math.sin(phase + i * 0.35);
        else amp = 0.06 + 0.03 * Math.sin(phase + i * 0.3);

        const barH = Math.max(6, amp * (h - 22));
        const x = gap + i * (barW + gap);
        const y = (h - barH) / 2;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x, y, barW, barH, 3) : ctx.rect(x, y, barW, barH);
        ctx.fill();
      }
      state.rafId = requestAnimationFrame(draw);
    }
    if (state.rafId) cancelAnimationFrame(state.rafId);
    draw();
  }

  function resampleTo16k(float32Arr, inputRate) {
    if (inputRate === 16000) return float32Arr;
    const ratio = inputRate / 16000;
    const outLen = Math.round(float32Arr.length / ratio);
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const idx = i * ratio;
      const lo = Math.floor(idx);
      const hi = Math.min(lo + 1, float32Arr.length - 1);
      const frac = idx - lo;
      out[i] = float32Arr[lo] * (1 - frac) + float32Arr[hi] * frac;
    }
    return out;
  }

  function float32ToBase64Pcm16(float32Arr) {
    const pcm = new Int16Array(float32Arr.length);
    for (let i = 0; i < float32Arr.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Arr[i]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    const bytes = new Uint8Array(pcm.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function queuePcm24kAudio(base64Str) {
    if (!state.playbackCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      state.playbackCtx = new AC({ sampleRate: 24000 });
      state.playbackAnalyser = state.playbackCtx.createAnalyser();
      state.playbackAnalyser.fftSize = 128;
      state.playbackAnalyser.connect(state.playbackCtx.destination);
      state.nextPlayTime = state.playbackCtx.currentTime;
    }
    if (state.playbackCtx.state === 'suspended') state.playbackCtx.resume().catch(() => {});
    const bin = atob(base64Str);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const int16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;

    const audioBuf = state.playbackCtx.createBuffer(1, float32.length, 24000);
    audioBuf.copyToChannel(float32, 0);
    const src = state.playbackCtx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(state.playbackAnalyser);
    const startAt = Math.max(state.playbackCtx.currentTime, state.nextPlayTime);
    src.start(startAt);
    state.nextPlayTime = startAt + audioBuf.duration;
    state.activeSources.push(src);
    src.onended = () => {
      state.activeSources = state.activeSources.filter(x => x !== src);
      if (state.activeSources.length === 0 && state.sessionActive) {
        el.stageCaption.textContent = 'Mendengarkan dokter... silakan bertanya.';
      }
    };
  }

  function clearQueuedAudio() {
    state.activeSources.forEach(src => { try { src.stop(); } catch (_) {} });
    state.activeSources = [];
    if (state.playbackCtx) state.nextPlayTime = state.playbackCtx.currentTime;
  }

  async function startGeminiLiveSession() {
    const id = ++sessionId;
    const sc = getScenario();
    state.engine = 'gemini-live';
    updateEngineControls();
    setStatus('connecting', 'Menghubungkan…');
    el.startSessionBtn.disabled = true;
    el.stageCaption.textContent = 'Menyiapkan sesi suara pasien…';
    let auth;
    try {
      const res = await fetch(SITE_CONFIG.tokenEndpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: sc.id }), signal: AbortSignal.timeout(10000)
      });
      if (!res.ok) throw new Error('token');
      auth = await res.json();
      if (!auth.token?.startsWith('auth_tokens/') || !auth.model || !auth.voice) throw new Error('token');
    } catch {
      if (id !== sessionId) return;
      el.startSessionBtn.disabled = false;
      if (SITE_CONFIG.fallbackToBrowserSim) {
        showToast('Gemini Live belum tersedia. Latihan dilanjutkan di browser.');
        startBrowserSimSession();
      }
      return;
    }
    if (id !== sessionId) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (id !== sessionId) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      state.micStream = stream;
    } catch {
      if (id !== sessionId) return;
      el.startSessionBtn.disabled = false;
      setStatus('error', 'Mikrofon tidak tersedia');
      el.stageCaption.textContent = 'Periksa izin mikrofon di browser, lalu mulai lagi.';
      return;
    }
    const chosenVoice = auth.voice === 'auto' ? sc.defaultVoice : auth.voice;
    const wsUrl = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(auth.token);
    let ws;
    const fallback = () => {
      if (id !== sessionId) return;
      stopSession();
      showToast('Koneksi live gagal. Latihan dilanjutkan di browser.');
      startBrowserSimSession();
    };
    try { ws = new WebSocket(wsUrl); } catch { fallback(); return; }
    const setupTimeout = setTimeout(fallback, 15000);
    state.ws = ws;
    state.liveDoctorBuffer = '';
    state.livePatientBuffer = '';

    ws.onopen = () => {
      ws.send(JSON.stringify({
        setup: {
          model: `models/${auth.model}`,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: chosenVoice } }
            }
          },
          systemInstruction: { parts: [{ text: sc.systemPrompt }] },
          inputAudioTranscription: {},
          outputAudioTranscription: {}
        }
      }));
    };

    ws.onmessage = async (evt) => {
      let textData = evt.data;
      if (textData instanceof Blob) textData = await textData.text();
      let msg;
      try { msg = JSON.parse(textData); } catch (_) { return; }

      if (state.ws !== ws) return;
      if (msg.error) { ws.close(); return; }
      if (msg.setupComplete) {
        clearTimeout(setupTimeout);
        el.startSessionBtn.disabled = false;
        state.sessionActive = true;
        state.muted = false;
        setStatus('live', 'Gemini Live Aktif');
        el.startSessionBtn.textContent = 'Akhiri Sesi';
        el.startSessionBtn.className = 'btn-danger';
        el.muteBtn.disabled = false;
        el.muteBtn.textContent = 'Matikan Mikrofon';
        el.stageCaption.textContent = 'Terhubung. Pasien siap, silakan menyapa sebagai dokter.';
        startTimer();
        try { startMicStreaming(); } catch { fallback(); return; }
        addMessage('system', `Sesi Gemini Live (${auth.model}, suara ${chosenVoice}) dimulai bersama ${sc.speakerLabel}.`);
        ws.send(JSON.stringify({
          realtimeInput: { text: 'Sesi konsultasi dimulai. Sapa dokter dengan singkat dan sebutkan keluhan utama saja.' }
        }));
        return;
      }

      if (msg.serverContent) {
        const scMsg = msg.serverContent;
        if (scMsg.interrupted) {
          clearQueuedAudio();
          el.stageCaption.textContent = 'Pasien berhenti sejenak, silakan lanjutkan pertanyaan.';
        }
        if (scMsg.inputTranscription && scMsg.inputTranscription.text) state.liveDoctorBuffer += scMsg.inputTranscription.text;
        if (scMsg.outputTranscription && scMsg.outputTranscription.text) state.livePatientBuffer += scMsg.outputTranscription.text;
        if (scMsg.modelTurn && Array.isArray(scMsg.modelTurn.parts)) {
          for (const part of scMsg.modelTurn.parts) {
            if (part.inlineData && part.inlineData.data && String(part.inlineData.mimeType || '').includes('audio')) {
              el.stageCaption.textContent = `${sc.speakerLabel} sedang berbicara...`;
              queuePcm24kAudio(part.inlineData.data);
            } else if (part.text && !scMsg.outputTranscription) {
              state.livePatientBuffer += part.text;
            }
          }
        }
        if (scMsg.turnComplete) {
          if (state.liveDoctorBuffer.trim()) {
            if (isEducationClosing(state.liveDoctorBuffer)) state.pendingCompletion = true;
            addMessage('doctor', state.liveDoctorBuffer);
            state.liveDoctorBuffer = '';
          }
          if (state.livePatientBuffer.trim()) {
            const hasEndTag = state.livePatientBuffer.includes('[SESI_SELESAI]');
            const cleanReply = state.livePatientBuffer.replace(/\[SESI_SELESAI\]/g, '').trim();
            if (cleanReply) addMessage('patient', cleanReply);
            state.livePatientBuffer = '';
            if (hasEndTag) state.pendingCompletion = true;
          }
          if (state.pendingCompletion) {
            const delay = state.playbackCtx ? (state.nextPlayTime - state.playbackCtx.currentTime) * 1000 : 0;
            setTimeout(() => { if (id === sessionId) finishAnamnesis('education'); }, Math.max(100, delay));
          }
        }
      }
    };

    ws.onclose = () => {
      clearTimeout(setupTimeout);
      if (state.ws !== ws) return;
      if (!state.sessionActive) return fallback();
      stopSession(true);
      el.stageCaption.textContent = 'Koneksi terputus. Mulai lagi untuk melanjutkan latihan.';
    };
  }

  function startMicStreaming() {
    if (!state.micStream) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    state.inputCtx = new AC();
    if (state.inputCtx.state === 'suspended') state.inputCtx.resume().catch(() => {});
    state.inputSource = state.inputCtx.createMediaStreamSource(state.micStream);
    state.micAnalyser = state.inputCtx.createAnalyser();
    state.micAnalyser.fftSize = 128;
    state.inputProcessor = state.inputCtx.createScriptProcessor(2048, 1, 1);
    state.inputSource.connect(state.micAnalyser);
    state.micAnalyser.connect(state.inputProcessor);
    state.inputProcessor.connect(state.inputCtx.destination);
    state.inputProcessor.onaudioprocess = (e) => {
      if (!state.sessionActive || state.muted || !state.ws || state.ws.readyState !== WebSocket.OPEN) return;
      const down = resampleTo16k(e.inputBuffer.getChannelData(0), state.inputCtx.sampleRate);
      state.ws.send(JSON.stringify({
        realtimeInput: { audio: { data: float32ToBase64Pcm16(down), mimeType: 'audio/pcm;rate=16000' } }
      }));
    };
  }

  function startBrowserSimSession() {
    state.engine = 'browser-sim';
    updateEngineControls();
    const sc = getScenario();
    state.sessionActive = true;
    setStatus('live', 'Mode Uji Coba Aktif');
    el.startSessionBtn.textContent = 'Akhiri Sesi';
    el.startSessionBtn.className = 'btn-danger';
    el.pushTalkBtn.disabled = false;
    el.pushTalkBtn.textContent = 'Bicara (Mode Browser)';
    el.stageCaption.textContent = 'Mode Uji Coba aktif. Klik "Bicara" atau ketik pertanyaan dokter.';
    startTimer();
    addMessage('system', `Mode Uji Coba Browser aktif untuk ${sc.speakerLabel}. Jawaban mengikuti skenario latihan.`);
    addMessage('patient', sc.openingLine);
    speakIndonesian(sc.openingLine, sc.gender);
  }

  function generateLocalReply(doctorText) {
    const sc = getScenario();
    const lower = doctorText.toLowerCase();
    for (const rule of sc.simRules) {
      if (rule.keys.some(k => lower.includes(k))) return rule.text;
    }
    return 'Bisa diperjelas lagi, Dok? Saya kurang paham maksud pertanyaannya, mungkin bisa ditanyakan soal sejak kapan, lokasi, rasa keluhan, obat, atau riwayat penyakit saya.';
  }

  function speakIndonesian(text, gender) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'id-ID';
      u.rate = 0.98;
      const voices = window.speechSynthesis.getVoices();
      const idVoices = voices.filter(v => (v.lang || '').toLowerCase().startsWith('id'));
      if (idVoices.length > 0) {
        const preferred = idVoices.find(v =>
          gender === 'female' ? /female|wanita|perempuan|gadis|siti/i.test(v.name) : /male|pria|laki|ardi/i.test(v.name)
        );
        u.voice = preferred || idVoices[0];
      }
      u.onstart = () => { state.isSpeakingSim = true; };
      u.onend = () => { state.isSpeakingSim = false; };
      u.onerror = () => { state.isSpeakingSim = false; };
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function triggerBrowserMicOnce() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showToast('Browser Anda belum mendukung SpeechRecognition. Silakan ketik pertanyaan di kolom bawah.');
      return;
    }
    if (state.recognition) {
      try { state.recognition.stop(); } catch (_) {}
      state.recognition = null;
      el.pushTalkBtn.textContent = 'Bicara (Mode Browser)';
      return;
    }
    const rec = new SR();
    rec.lang = 'id-ID';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    state.recognition = rec;
    el.pushTalkBtn.textContent = 'Mendengarkan... (Stop)';
    el.stageCaption.textContent = 'Silakan ucapkan pertanyaan dokter dalam Bahasa Indonesia...';
    const report = code => {
      const reasons = {
        'not-allowed': 'Izinkan penggunaan mikrofon di browser.',
        'network': 'Periksa koneksi internet dan layanan suara browser.',
        'no-speech': 'Suara belum terdengar. Tekan Bicara dan ulangi pertanyaan.'
      };
      el.stageCaption.textContent = 'SpeechRecognition (' + code + '). ' + (reasons[code] || 'Coba bicara lagi.');
    };
    rec.onresult = evt => {
      if (state.recognition === rec) handleDoctorText(evt.results[0][0].transcript);
    };
    rec.onerror = evt => {
      if (state.recognition === rec) report(evt.error);
    };
    rec.onend = () => {
      if (state.recognition !== rec) return;
      state.recognition = null;
      el.pushTalkBtn.textContent = 'Bicara (Mode Browser)';
      if (!el.stageCaption.textContent.startsWith('SpeechRecognition')) el.stageCaption.textContent = 'Tekan Bicara untuk bertanya lagi.';
    };
    try { rec.start(); } catch (err) { report(err.name); rec.onend(); }
  }

  function handleDoctorText(text) {
    const clean = (text || '').trim();
    if (!clean || el.startSessionBtn.disabled) return;
    addMessage('doctor', clean);
    const closingEdu = state.sessionActive && isEducationClosing(clean);
    if (state.sessionActive && state.engine === 'gemini-live' && state.ws && state.ws.readyState === WebSocket.OPEN) {
      if (closingEdu) state.pendingCompletion = true;
      state.ws.send(JSON.stringify({ realtimeInput: { text: clean } }));
      el.stageCaption.textContent = `${getScenario().speakerLabel} sedang menjawab...`;
      return;
    }
    const id = sessionId;
    const reply = closingEdu
      ? 'Terima kasih banyak penjelasan dan sarannya, Dok. Saya sudah mengerti dan akan saya ikuti di rumah.'
      : generateLocalReply(clean);
    setTimeout(() => {
      if (id !== sessionId) return;
      addMessage('patient', reply);
      speakIndonesian(reply, getScenario().gender);
      if (closingEdu) {
        setTimeout(() => { if (id === sessionId) finishAnamnesis('education'); }, 1800);
      }
    }, 350);
  }

  function cleanupMedia() {
    clearQueuedAudio();
    if (state.playbackCtx) {
      state.playbackCtx.close().catch(() => {});
      state.playbackCtx = state.playbackAnalyser = null;
    }
    if (state.inputProcessor) { try { state.inputProcessor.disconnect(); } catch (_) {} state.inputProcessor = null; }
    if (state.inputSource) { try { state.inputSource.disconnect(); } catch (_) {} state.inputSource = null; }
    if (state.inputCtx) { try { state.inputCtx.close(); } catch (_) {} state.inputCtx = null; }
    state.micAnalyser = null;
    if (state.micStream) { state.micStream.getTracks().forEach(t => t.stop()); state.micStream = null; }
    if (state.recognition) { try { state.recognition.stop(); } catch (_) {} state.recognition = null; }
    if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (_) {} }
    state.isSpeakingSim = false;
  }

  function stopSession(fromClose) {
    sessionId++;
    el.startSessionBtn.disabled = false;
    stopTimer();
    cleanupMedia();
    if (!fromClose && state.ws) { try { state.ws.close(1000, 'Session ended'); } catch (_) {} }
    state.ws = null;
    state.sessionActive = false;
    state.muted = false;
    el.muteBtn.textContent = 'Matikan Mikrofon';
    setStatus('idle', 'Belum terhubung');
    el.startSessionBtn.textContent = 'Mulai Konsultasi';
    el.startSessionBtn.className = 'btn-primary';
    el.muteBtn.disabled = true;
    el.pushTalkBtn.disabled = true;
    el.pushTalkBtn.textContent = 'Bicara (Mode Browser)';
    el.stageCaption.textContent = 'Sesi diakhiri. Anda dapat membuka tab Kunci OSCE untuk evaluasi.';
  }

  function runLocalEvaluation() {
    const sc = getScenario();
    const checkedMap = state.checkedItems[sc.id] || {};
    const docMessages = state.transcript.filter(m => m.role === 'doctor').map(m => m.text).join(' ').toLowerCase();
    const covered = [];
    const missed = [];
    sc.evalKeywords.forEach((item, idx) => {
      const hit = !!checkedMap[idx] || item.keys.some(k => docMessages.includes(k));
      if (hit) covered.push(item.label);
      else missed.push(item.label);
    });
    const score = Math.round((covered.length / sc.evalKeywords.length) * 100);
    const lines = [
      `Skor Cakupan Anamnesis: ${covered.length}/${sc.evalKeywords.length} poin (${score}%)`,
      '',
      `Sudah tergali (${covered.length}):`,
      covered.length ? covered.map(x => '- ' + x).join('\n') : '- Belum ada poin yang tercatat.',
      '',
      `Perlu dilengkapi (${missed.length}):`,
      missed.length ? missed.map(x => '- ' + x).join('\n') : '- Semua poin utama sudah tercakup!'
    ];
    el.evalOutput.textContent = lines.join('\n');
    el.evalOutput.style.display = 'block';
  }

  // Events
  document.querySelectorAll('.topic-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.filterBlock = tab.dataset.filter;
      document.querySelectorAll('.topic-tab').forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-pressed', String(active));
      });
      renderScenarios();
    });
  });

  el.searchScenarioInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderScenarios();
  });

  el.randomBtn.addEventListener('click', () => {
    const pool = getFilteredScenarios();
    if (!pool.length) return;
    const choices = pool.length > 1 ? pool.filter(s => s.id !== state.activeScenarioId) : pool;
    const pick = choices[Math.floor(Math.random() * choices.length)];
    switchScenario(pick.id);
    showToast(`Stasi acak: ${pick.patientName} (${pick.blockCode})`);
  });

  el.toggleGridBtn.addEventListener('click', () => {
    state.gridExpanded = !state.gridExpanded;
    el.scenarioGrid.classList.toggle('collapsed', !state.gridExpanded);
    el.toggleGridBtn.textContent = state.gridExpanded ? 'Tutup Daftar' : 'Buka Daftar';
    el.toggleGridBtn.setAttribute('aria-expanded', String(state.gridExpanded));
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') el.doneModal.classList.remove('open');
  });
  window.addEventListener('pagehide', () => stopSession());
  el.startSessionBtn.addEventListener('click', () => {
    if (state.sessionActive) stopSession();
    else startGeminiLiveSession();
  });

  el.muteBtn.addEventListener('click', () => {
    state.muted = !state.muted;
    el.muteBtn.textContent = state.muted ? 'Nyalakan Mikrofon' : 'Matikan Mikrofon';
    el.stageCaption.textContent = state.muted ? 'Mikrofon dijeda.' : 'Mendengarkan dokter... silakan bertanya.';
  });

  el.pushTalkBtn.addEventListener('click', triggerBrowserMicOnce);

  el.clearChatBtn.addEventListener('click', () => {
    stopSession();
    state.transcript = [];
    state.keyUnlocked = false;
    renderKey();
    state.checkedItems[state.activeScenarioId] = {};
    state.timerSec = 0;
    state.remainingSec = Number(el.durationSelect.value) || 600;
    state.sessionCompletedFlag = false;
    updateTimerBadge();
    renderTranscript();
    renderChecklist();
    showToast('Transkrip dan checklist direset.');
  });

  el.textForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = el.textInput.value.trim();
    if (!val) return;
    el.textInput.value = '';
    handleDoctorText(val);
  });

  document.querySelectorAll('.sub-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      document.querySelectorAll('.sub-tab').forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.side-pane').forEach(pane => {
        pane.classList.toggle('active', pane.id === 'pane-' + target);
      });
    });
  });

  el.revealKeyBtn.addEventListener('click', () => { state.keyUnlocked = true; renderKey(); });
  el.hideKeyBtn.addEventListener('click', () => { state.keyUnlocked = false; renderKey(); });
  el.runEvalBtn.addEventListener('click', runLocalEvaluation);

  el.durationSelect.addEventListener('change', () => {
    if (!state.sessionActive) {
      state.durationSec = Number(el.durationSelect.value) || 600;
      state.remainingSec = state.durationSec;
      updateTimerBadge();
    }
  });

  el.closeDoneBtn.addEventListener('click', () => el.doneModal.classList.remove('open'));
  el.doneModal.addEventListener('click', (e) => { if (e.target === el.doneModal) el.doneModal.classList.remove('open'); });
  el.doneViewKeyBtn.addEventListener('click', () => {
    el.doneModal.classList.remove('open');
    const keyTab = document.querySelector('.sub-tab[data-tab="key"]');
    if (keyTab) keyTab.click();
  });
  el.doneRetryBtn.addEventListener('click', () => {
    el.doneModal.classList.remove('open');
    el.clearChatBtn.click();
  });
  el.doneNextBtn.addEventListener('click', () => {
    el.doneModal.classList.remove('open');
    el.randomBtn.click();
  });
  updateEngineControls();
  state.durationSec = Number(el.durationSelect.value) || 600;
  state.remainingSec = state.durationSec;
  updateTimerBadge();
  renderScenarios();
  renderActiveScenario();
  startVisualizer();

  // The checklist sits beside the consultation at 980px and above.
  const tip = document.getElementById('desktopTip');
  if (matchMedia('(width < 980px)').matches && tip.showModal) {
    const key = 'osce_live_desktop_tip';
    let dismissed = false;
    try { dismissed = sessionStorage.getItem(key) === '1'; } catch {}
    if (!dismissed) {
      tip.querySelector('button').addEventListener('click', () => tip.close());
      tip.addEventListener('close', () => {
        try { sessionStorage.setItem(key, '1'); } catch {}
      });
      tip.showModal();
    }
  }
})();
