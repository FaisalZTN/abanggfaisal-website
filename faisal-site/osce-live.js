(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.colorScheme = root.dataset.theme;
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
      const label = dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      btn.setAttribute('aria-pressed', String(dark));
    }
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
    defaultModel: 'gemini-live-1',
    voiceMode: 'auto',
    tokenEndpoint: '/api/gemini-live-token',
    fallbackToBrowserSim: true
  });

  const liveModels = ['gemini-live-1', 'gemini-4-live', 'gemini-3.8-live'];
  const voiceOptions = {
    male: ['Achird', 'Algenib', 'Algieba', 'Alnilam', 'Charon', 'Enceladus', 'Fenrir', 'Iapetus', 'Orus', 'Puck', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Umbriel', 'Zubenelgenubi'],
    female: ['Achernar', 'Aoede', 'Autonoe', 'Callirrhoe', 'Despina', 'Erinome', 'Gacrux', 'Kore', 'Laomedeia', 'Leda', 'Pulcherrima', 'Sulafat', 'Vindemiatrix', 'Zephyr']
  };
  let adminModel = SITE_CONFIG.defaultModel;
  const modelSelect = document.getElementById('modelSelect');
  let adminVoice = SITE_CONFIG.voiceMode;
  const voiceDialog = document.getElementById('voiceDialog');
  const voiceSelect = document.getElementById('voiceSelect');
  async function openVoiceSettings() {
    if (location.protocol === "file:" || voiceDialog.open) return;
    try {
      const response = await fetch('/api/study-account/admin-preview/voice-access', {cache: 'no-store'});
      if (!response.ok || (await response.json()).owner !== true) return;
    } catch { return; }
    if (voiceSelect.options.length === 1) {
      for (const model of liveModels) modelSelect.append(new Option(model, model));
      for (const [gender, label] of [['female', 'Perempuan'], ['male', 'Laki-laki']]) {
        const group = document.createElement('optgroup');
        group.label = label;
        for (const name of voiceOptions[gender]) group.append(new Option(name, name));
        voiceSelect.append(group);
      }
    }
    modelSelect.value = adminModel;
    voiceSelect.value = adminVoice;
    voiceDialog.returnValue = '';
    voiceDialog.showModal();
  }
  voiceDialog.addEventListener('close', () => {
    if (voiceDialog.returnValue !== 'apply') return;
    adminVoice = voiceSelect.value;
    adminModel = modelSelect.value;
  });
  document.addEventListener('keydown', event => {
    if (event.ctrlKey && event.shiftKey && event.code === 'KeyA' && !event.repeat) {
      event.preventDefault();
      openVoiceSettings();
    }
  });

  let sessionId = 0;
  const state = {
    greeting: '',
    activeScenarioId: 'kms-07',
    filterBlock: 'ALL',
    filterSkdi: 'ALL',
    onlyUnfinished: false,
    searchQuery: '',
    gridExpanded: true,
    engine: 'gemini-live',
    sessionActive: false,
    liveReady: false,
    muted: false,
    durationSec: 480,
    remainingSec: 480,
    timerSec: 0,
    timerHandle: null,
    sessionCompletedFlag: false,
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
    audioLead: 0.35,
    preBufferQueue: [],
    preBufferDur: 0,
    preBufferTimer: null,
    receivingAudio: false,
    activeSources: [],
    livePatientBuffer: '',
    liveDoctorBuffer: '',
    recognition: null,
    isSpeakingSim: false,
    threeMinBellPlayed: false,
    lastPlaybackEndedAt: 0,
    lastPatientReply: '',
    lastPatientReplyAt: 0,
    awaitingExamConsent: false,
    examModalOpen: false,
    examAutoOpened: {},
    dermaKeyUnlocked: {},
    dermaUserInput: {},
    otoKeyUnlocked: {},
    otoUserInput: {},
    examItems: {},
    examRecognition: null,
    examListening: false,
    isExaminerSpeaking: false,
    lastFlashedExamId: null,
    revealedDemographics: {},
    superstarTriggered: {},
    rafId: null
  };

  const el = {
    statusChip: document.getElementById('statusChip'),
    statusText: document.getElementById('statusText'),
    libraryCountTag: document.getElementById('libraryCountTag'),
    searchScenarioInput: document.getElementById('searchScenarioInput'),
    filterUnfinishedBtn: document.getElementById('filterUnfinishedBtn'),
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
    customDuration: document.getElementById('customDuration'),
    sessionTimer: document.getElementById('sessionTimer'),
    doneModal: document.getElementById('doneModal'),
    doneTitle: document.getElementById('doneTitle'),
    doneSubtitle: document.getElementById('doneSubtitle'),
    doneTimeUsed: document.getElementById('doneTimeUsed'),
    doneScore: document.getElementById('doneScore'),
    libraryProgressTag: document.getElementById('libraryProgressTag'),
    portraitWrap: document.getElementById('portraitWrap'),
    alloSpeakerBadge: document.getElementById('alloSpeakerBadge'),
    speakerAgeBadge: document.getElementById('speakerAgeBadge'),
    speakerMoodBadge: document.getElementById('speakerMoodBadge'),
    doneCritAlert: document.getElementById('doneCritAlert'),
    finishNowBtn: document.getElementById('finishNowBtn'),
    recallForm: document.getElementById('recallForm'),
    guessDxInput: document.getElementById('guessDxInput'),
    guessDdxInput: document.getElementById('guessDdxInput'),
    skipRecallBtn: document.getElementById('skipRecallBtn'),
    evalResults: document.getElementById('evalResults'),
    doneUserDx: document.getElementById('doneUserDx'),
    doneDiagnosis: document.getElementById('doneDiagnosis'),
    doneDifferentials: document.getElementById('doneDifferentials'),
    mustSayPill: document.getElementById('mustSayPill'),
    doneMustSay: document.getElementById('doneMustSay'),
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
    openExamModalBtn: document.getElementById('openExamModalBtn'),
    examModal: document.getElementById('examModal'),
    closeExamModalTopBtn: document.getElementById('closeExamModalTopBtn'),
    examinerDot: document.getElementById('examinerDot'),
    examinerStatusText: document.getElementById('examinerStatusText'),
    examMicToggleBtn: document.getElementById('examMicToggleBtn'),
    examRequestForm: document.getElementById('examRequestForm'),
    examRequestInput: document.getElementById('examRequestInput'),
    examModalBody: document.getElementById('examModalBody'),
    examProgressNote: document.getElementById('examProgressNote'),
    endExamResumeBtn: document.getElementById('endExamResumeBtn'),
    toast: document.getElementById('toast')
  };

  function getScenario() {
    return SCENARIOS.find(s => s.id === state.activeScenarioId) || SCENARIOS[0];
  }

  function getSkdiMeta(raw) {
    const text = String(raw || '').trim();
    const has4A = /\b4A\b/i.test(text);
    const has3B = /\b3B\b/i.test(text);
    const has3A = /\b3A\b/i.test(text);
    const has2 = /\b2\b/.test(text) && !has3A && !has3B && !has4A;
    if (has3A && has4A) {
      return {
        codes: ['3A', '4A'],
        short: '3A / 4A',
        label: 'SKDI 3A / 4A',
        full: text,
        cls: 'skdi-3a',
        desc: '3A: diagnosis, terapi awal & rujuk non-gawat darurat; 4A: tuntas mandiri.'
      };
    }
    if (has4A) {
      return {
        codes: ['4A'],
        short: '4A',
        label: 'SKDI 4A',
        full: text,
        cls: 'skdi-4a',
        desc: 'Mampu mendiagnosis dan menatalaksana secara mandiri dan tuntas.'
      };
    }
    if (has3B) {
      return {
        codes: ['3B'],
        short: '3B',
        label: 'SKDI 3B',
        full: text,
        cls: 'skdi-3b',
        desc: 'Gawat darurat: diagnosis, stabilisasi awal, dan rujuk segera.'
      };
    }
    if (has3A) {
      return {
        codes: ['3A'],
        short: '3A',
        label: 'SKDI 3A',
        full: text,
        cls: 'skdi-3a',
        desc: 'Bukan gawat darurat: diagnosis, terapi awal, dan rujuk bila perlu.'
      };
    }
    if (has2) {
      return {
        codes: ['OTHER'],
        short: '2',
        label: 'SKDI 2',
        full: text,
        cls: 'skdi-2',
        desc: 'Mampu mendiagnosis klinik dan merujuk ke spesialis.'
      };
    }
    return {
      codes: ['OTHER'],
      short: 'Modul SL4',
      label: text || 'Mengacu Modul Skill Lab 4',
      full: text || 'Mengacu Modul Skill Lab 4',
      cls: 'skdi-other',
      desc: 'Tingkat kompetensi mengacu panduan Modul Skill Lab 4.'
    };
  }

  function matchesSkdiFilter(sc, filter) {
    if (!filter || filter === 'ALL') return true;
    return getSkdiMeta(sc.skdi).codes.includes(filter);
  }

  function updateSkdiCounts() {
    const row = document.getElementById('skdiFilterRow');
    if (!row) return;
    const pool = SCENARIOS.filter(sc => state.filterBlock === 'ALL' || sc.block === state.filterBlock);
    row.querySelectorAll('.skdi-chip').forEach(btn => {
      const f = btn.dataset.skdi;
      const cnt = pool.filter(sc => matchesSkdiFilter(sc, f)).length;
      const span = btn.querySelector('.skdi-chip-count');
      if (span) span.textContent = `(${cnt})`;
    });
  }

  function getFilteredScenarios() {
    const q = state.searchQuery.trim().toLowerCase();
    const hist = state.onlyUnfinished ? loadHistory() : null;
    return SCENARIOS.filter(sc => {
      if (state.filterBlock !== 'ALL' && sc.block !== state.filterBlock) return false;
      if (!matchesSkdiFilter(sc, state.filterSkdi)) return false;
      if (hist && hist[sc.id]?.attempts > 0) return false;
      if (!q) return true;
      const skdiMeta = getSkdiMeta(sc.skdi);
      return sc.patientName.toLowerCase().includes(q)
        || sc.neutralLabel.toLowerCase().includes(q)
        || sc.blockCode.toLowerCase().includes(q)
        || sc.demographics.toLowerCase().includes(q)
        || skdiMeta.label.toLowerCase().includes(q)
        || skdiMeta.full.toLowerCase().includes(q);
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

  const HISTORY_KEY = 'osce_live_history_v1';
  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}') || {}; } catch { return {}; }
  }
  function saveScenarioResult(scenarioId, scorePct, usedSec) {
    const hist = loadHistory();
    const prev = hist[scenarioId] || { attempts: 0, bestPct: 0, lastPct: 0, lastSec: 0 };
    hist[scenarioId] = {
      attempts: prev.attempts + 1,
      bestPct: Math.max(prev.bestPct, scorePct),
      lastPct: scorePct,
      lastSec: usedSec,
      updatedAt: Date.now()
    };
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(hist)); } catch {}
    return hist[scenarioId];
  }
  function cleanDiffText(text) {
    return String(text || '').replace(/^\s*\d+\.\s*/, '').trim();
  }
  function escapeRegex(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function matchesKeyword(text, kw) {
    const clean = String(kw || '').trim().toLowerCase();
    if (!clean) return false;
    const re = new RegExp('(?:^|[^a-z0-9])' + escapeRegex(clean) + '(?:$|[^a-z0-9])', 'i');
    return re.test(text);
  }
  function evaluateChecklist(sc) {
    const checkedMap = state.checkedItems[sc.id] || {};
    const docMessages = state.transcript.filter(m => m.role === 'doctor').map(m => m.text).join(' ').toLowerCase();
    const covered = [];
    const missed = [];
    const missedCritical = [];
    let earnedWeight = 0;
    let totalWeight = 0;
    let doneCount = 0;
    sc.evalKeywords.forEach((item, idx) => {
      const w = item.weight || 1;
      totalWeight += w;
      const hit = !!checkedMap[idx] || item.keys.some(k => matchesKeyword(docMessages, k));
      if (hit) {
        doneCount++;
        earnedWeight += w;
        covered.push((item.critical ? '[KRITIS] ' : '') + item.label);
      } else {
        missed.push((item.critical ? '[KRITIS] ' : '') + item.label);
        if (item.critical) missedCritical.push(item.label);
      }
    });
    const scorePct = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
    return { covered, missed, missedCritical, earnedWeight, totalWeight, doneCount, totalItems: sc.evalKeywords.length, scorePct };
  }
  function isMustSayRevealed(sc) {
    const target = String(sc.mustSay || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const stop = new Set(['dok', 'saya', 'yang', 'dan', 'atau', 'ini', 'itu', 'tidak', 'nggak', 'cuma', 'juga', 'bisa', 'sudah', 'lagi', 'jadi', 'kalau', 'karena', 'untuk', 'dengan', 'pada', 'dari', 'kok', 'sih', 'ya']);
    const tokens = [...new Set(target.split(/\s+/).filter(w => w.length >= 4 && !stop.has(w)))];
    if (tokens.length < 3) return false;
    const patientText = state.transcript.filter(m => m.role === 'patient').map(m => m.text).join(' ').toLowerCase();
    const hits = tokens.filter(t => patientText.includes(t)).length;
    return hits >= Math.max(3, Math.ceil(tokens.length * 0.45));
  }
  const portrait = document.getElementById('patientPortrait');
  const avatarToggle = document.getElementById('avatarToggle');
  const audioNotice = document.getElementById('audioNotice');
  const resumeAudio = document.getElementById('resumeAudio');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function showPortrait(visible) {
    portrait.hidden = !visible;
    if (el.portraitWrap) el.portraitWrap.hidden = !visible;
    avatarToggle.textContent = visible ? 'Sembunyikan karakter' : 'Tampilkan karakter';
    avatarToggle.setAttribute('aria-expanded', String(visible));
  }
  try { showPortrait(localStorage.getItem('osce_live_avatar') !== 'hide'); } catch {}
  avatarToggle.addEventListener('click', () => {
    showPortrait(portrait.hidden);
    try { localStorage.setItem('osce_live_avatar', portrait.hidden ? 'hide' : 'show'); } catch {}
  });

  function notice(message = '') {
    audioNotice.textContent = message;
    audioNotice.hidden = !message;
  }

  function setStatus(kind, label) {
    el.statusChip.hidden = kind === 'idle';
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
    updateSkdiCounts();
    const list = getFilteredScenarios();
    const hist = loadHistory();
    const completedCount = SCENARIOS.filter(s => (hist[s.id]?.attempts || 0) > 0).length;
    el.libraryCountTag.textContent = `${list.length} Kasus`;
    if (el.libraryProgressTag) el.libraryProgressTag.textContent = `${completedCount}/${SCENARIOS.length} selesai`;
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
      const h = hist[sc.id];
      const histBadge = h ? `<span class="history-pill ${h.bestPct < 60 ? 'low' : ''}">${h.bestPct}% · ${h.attempts}x</span>` : '';
      const skdiMeta = getSkdiMeta(sc.skdi);
      const skdiMini = `<span class="skdi-pill skdi-mini ${skdiMeta.cls}" title="${escapeHtml(skdiMeta.full)}">${escapeHtml(skdiMeta.short)}</span>`;
      btn.innerHTML = `
        <div class="scenario-meta">
          <span>${escapeHtml(sc.blockCode)}</span>
          <span class="scenario-meta-right">${skdiMini}${histBadge}<span>${sc.id === state.activeScenarioId ? 'Aktif' : (sc.isAllo ? 'Allo' : 'Auto')}</span></span>
        </div>
        <div class="scenario-title">${escapeHtml(sc.patientName)}</div>
        <div class="scenario-clue">${escapeHtml(sc.neutralLabel)}</div>
      `;
      btn.addEventListener('click', () => switchScenario(sc.id));
      el.scenarioGrid.appendChild(btn);
    });
  }

  // Face coordinates in percent. In a pair only the informant on the left speaks.
  const companionRoles = { 'ksi-05': 'Ibu', 'ksi-11': 'Ibu', 'knp-06': 'Istri', 'knp-07': 'Anak', 'knp-12': 'Ibu', 'knp-13': 'Ibu', 'knp-14': 'Adik', 'knp-15': 'Istri' };
  const portraits = {
    'kms-01-ian': ['dpr-ian', 50, 42, 57],
    'kms-09': ['elder-hijab', 51, 38, 60],
    'ksi-04': ['hendra', 51, 34, 52],
    'ksi-05': ['raka', 36, 35, 55],
    'ksi-07': ['elder-hijab', 51, 38, 60],
    'ksi-08': ['elder-woman', 50, 39, 61],
    'ksi-11': ['fathan', 35, 34, 54],
    'knp-05': ['elder-man', 52, 37, 60],
    'knp-06': ['bagas', 33, 39, 58],
    'knp-07': ['syamsudin', 32, 32, 52],
    'knp-12': ['wahyu', 32, 36, 56]
  };

  function updateExpression(text = '') {
    const sc = getScenario();
    let mood = sc.isAllo && sc.mood === 'pain' ? 'anxious' : sc.mood;
    const labels = { pain: 'Menahan nyeri', anxious: 'Cemas', tired: 'Tampak lelah', calm: 'Tenang' };
    // Use the latest cue so a change of tone within one reply is visible.
    const cues = /(?:tidak|nggak|gak|tak) (?:begitu |terlalu |lagi )?(?:sakit|nyeri|cemas|takut|khawatir)|terima kasih|lebih baik|membaik|sudah reda|sudah mengerti|lebih tenang|sudah lega|sakit|nyeri|perih|takut|khawatir|cemas|lelah|lemas|pusing|menangis|kejang/gi;
    for (const [cue] of text.matchAll(cues)) {
      if (/^(sakit|nyeri|perih|pusing)$/i.test(cue)) mood = sc.isAllo ? 'anxious' : 'pain';
      else if (/^(takut|khawatir|cemas|menangis|kejang)$/i.test(cue)) mood = 'anxious';
      else if (/^(lelah|lemas)$/i.test(cue)) mood = 'tired';
      else mood = 'calm';
    }
    if (el.speakerMoodBadge.dataset.mood === mood) return;
    el.speakerMoodBadge.dataset.mood = mood;
    el.speakerMoodBadge.textContent = labels[mood] || sc.moodLabel;
    el.speakerMoodBadge.className = 'meta-pill mood-' + mood;
    portrait.classList.toggle('concerned', mood !== 'calm');
    portrait.style.setProperty('--expression', mood === 'tired' ? '0.65' : '1');
  }

  function renderPortrait(sc) {
    const custom = portraits[sc.id];
    const [asset, x, eyes, mouth] = custom || [sc.gender, 53, sc.gender === 'female' ? 38 : 35, 54];
    portrait.style.setProperty('--portrait', 'url("/osce-portraits/' + asset + '.webp")');
    portrait.style.setProperty('--face-x', x + '%');
    portrait.style.setProperty('--eye-y', eyes + '%');
    portrait.style.setProperty('--mouth-y', mouth + '%');
    portrait.style.setProperty('--eye-width', sc.isAllo ? '17%' : '22%');
    portrait.classList.toggle('illustrated', !!custom);
    portrait.classList.toggle('female', sc.gender === 'female');
    portrait.classList.toggle('portrait-dpr-ian', sc.id === 'kms-01-ian');
    portrait.classList.remove('talking');
    updateExpression();
    const identity = document.getElementById('speakerIdentity');
    identity.hidden = !sc.isAllo;
    identity.textContent = sc.isAllo ? 'Yang menjawab: ' + sc.speakerLabel : '';
  }


  function parseScenarioDemographics(sc) {
    const raw = sc.demographics || '';
    const parts = raw.split('·').map(p => p.trim()).filter(Boolean);
    return {
      genderAge: parts[0] || '',
      job: parts[1] || '',
      address: parts[2] || ''
    };
  }

  function renderDemographics() {
    const sc = getScenario();
    const parts = parseScenarioDemographics(sc);
    const rev = state.revealedDemographics[sc.id] || { genderAge: false, job: false, address: false };
    const shown = [];
    if (rev.genderAge && parts.genderAge) shown.push(parts.genderAge);
    if (rev.job && parts.job) shown.push(parts.job);
    if (rev.address && parts.address) shown.push(parts.address);

    el.patientDemographics.className = 'patient-sub demo-reveal-wrap';
    el.patientDemographics.innerHTML = '';
    if (shown.length === 0) {
      const hint = document.createElement('span');
      hint.className = 'demo-pill demo-pill-hidden';
      hint.textContent = 'Identitas belum digali';
      el.patientDemographics.appendChild(hint);
    } else {
      shown.forEach(txt => {
        const pill = document.createElement('span');
        pill.className = 'demo-pill';
        pill.textContent = txt;
        el.patientDemographics.appendChild(pill);
      });
    }
  }

  function checkAndRevealDemographics(text) {
    const sc = getScenario();
    const lower = (text || '').toLowerCase();
    const parts = parseScenarioDemographics(sc);
    if (!state.revealedDemographics[sc.id]) {
      state.revealedDemographics[sc.id] = { genderAge: false, job: false, address: false };
    }
    const rev = state.revealedDemographics[sc.id];
    const newlyRevealed = [];

    // 1. Usia / jenis kelamin
    if (!rev.genderAge && parts.genderAge) {
      const ageNum = (parts.genderAge.match(/(\d+)/) || [])[1];
      const hitAge = (ageNum && new RegExp(`\\b${ageNum}\\b`).test(lower) && /\b(tahun|thn|umur|usia)\b/.test(lower))
        || /\b\d{1,3}\s*(tahun|thn)\b/.test(lower);
      if (hitAge) {
        rev.genderAge = true;
        newlyRevealed.push(parts.genderAge);
      }
    }

    // 2. Pekerjaan
    if (!rev.job && parts.job) {
      const jobClean = parts.job.toLowerCase().trim();
      const jobTokens = jobClean.split(/[\s\/,()-]+/).filter(t => t.length >= 4);
      const hitJob = (jobClean.length >= 3 && lower.includes(jobClean))
        || jobTokens.some(t => lower.includes(t))
        || /\b(penyanyi|musisi|mahasiswa|mahasiswi|pelajar|guru|dosen|karyawan|pegawai|wiraswasta|pedagang|petani|buruh|sopir|supir|perawat|dokter|bidan|pensiunan|ibu rumah tangga|teknisi|ojol)\b/.test(lower);
      if (hitJob) {
        rev.job = true;
        newlyRevealed.push(parts.job);
      }
    }

    // 3. Alamat / domisili
    if (!rev.address && parts.address) {
      const addrClean = parts.address.toLowerCase().trim();
      const hitAddr = (addrClean.length >= 3 && lower.includes(addrClean))
        || /\b(jln\.?|jl\.?|jalan|tinggal di|alamat|domisili|banjarmasin|banjarbaru|martapura|jakarta|bandung|surabaya)\b/.test(lower);
      if (hitAddr) {
        rev.address = true;
        newlyRevealed.push(parts.address);
      }
    }

    if (newlyRevealed.length > 0) {
      renderDemographics();
      showToast('Identitas terungkap: ' + newlyRevealed.join(' · '));
    }
  }


  function triggerSuperstarEffect(sc) {
    if (!sc || sc.id !== 'kms-01-ian') return;
    if (state.superstarTriggered[sc.id]) return;
    state.superstarTriggered[sc.id] = true;

    const wrap = el.portraitWrap;
    if (!wrap) return;
    wrap.classList.add('superstar-aura');

    document.querySelectorAll('.superstar-layer, .superstar-banner').forEach(node => node.remove());

    const rect = wrap.getBoundingClientRect();
    const cx = rect.left + window.scrollX + rect.width / 2;
    const cy = rect.top + window.scrollY + rect.height / 2;

    const layer = document.createElement('div');
    layer.className = 'superstar-layer';
    layer.style.left = cx + 'px';
    layer.style.top = cy + 'px';

    const glyphs = ['✦', '★', '✧', '✨', '⋆'];
    const colors = ['#fde047', '#fef08a', '#ffffff', '#f9a8d4', '#7dd3fc'];
    for (let i = 0; i < 20; i++) {
      const star = document.createElement('span');
      star.className = 'superstar-star';
      star.textContent = glyphs[i % glyphs.length];
      const angle = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.25;
      const dist = 70 + Math.random() * 72;
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist - 14);
      star.style.setProperty('--tx', tx + 'px');
      star.style.setProperty('--ty', ty + 'px');
      star.style.setProperty('--sz', (15 + Math.round(Math.random() * 17)) + 'px');
      star.style.setProperty('--col', colors[i % colors.length]);
      star.style.setProperty('--dur', (1.5 + Math.random() * 0.9).toFixed(2) + 's');
      star.style.setProperty('--delay', (Math.random() * 0.35).toFixed(2) + 's');
      star.style.setProperty('--rot', (Math.random() > 0.5 ? 1 : -1) * (90 + Math.round(Math.random() * 120)) + 'deg');
      layer.appendChild(star);
    }
    document.body.appendChild(layer);

    const banner = document.createElement('div');
    banner.className = 'superstar-banner';
    banner.style.left = cx + 'px';
    banner.style.top = (rect.bottom + window.scrollY + 8) + 'px';
    banner.textContent = '★ Christian Yu · DPR IAN ★';
    document.body.appendChild(banner);

    showToast('✨ Christian Yu muncul!');
    setTimeout(() => {
      wrap.classList.remove('superstar-aura');
      layer.remove();
      banner.remove();
    }, 3100);
  }

  function renderActiveScenario() {
    const sc = getScenario();
    renderPortrait(sc);
    el.speakerAgeBadge.textContent = sc.speakerAgeLabel || 'Dewasa';
    el.alloSpeakerBadge.hidden = !sc.isAllo;
    el.alloSpeakerBadge.textContent = companionRoles[sc.id] || 'Keluarga';
    el.speakerAgeBadge.hidden = sc.isAllo;
    el.activeBlockTag.textContent = sc.blockCode + (sc.isAllo ? ' · Allo/Heteroanamnesis' : '');
    el.patientName.textContent = sc.isAllo ? 'Pasien: ' + sc.patientName : sc.patientName;
    renderDemographics();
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
    let earnedW = 0;
    let totalW = 0;
    sc.evalKeywords.forEach((item, idx) => {
      const isChecked = !!checkedMap[idx];
      const w = item.weight || 1;
      totalW += w;
      if (isChecked) { done++; earnedW += w; }
      const row = document.createElement('div');
      row.className = 'check-item' + (item.critical ? ' critical' : '') + (isChecked ? ' checked' : '');
      const critTag = item.critical ? `<span class="crit-pill">Kritis ×${w}</span>` : '';
      row.innerHTML = `
        <input id="chk-${sc.id}-${idx}" type="checkbox" ${isChecked ? 'checked' : ''} />
        <label for="chk-${sc.id}-${idx}">${escapeHtml(item.label)}${critTag}</label>
      `;
      row.querySelector('input').addEventListener('change', (e) => {
        if (!state.checkedItems[sc.id]) state.checkedItems[sc.id] = {};
        state.checkedItems[sc.id][idx] = e.target.checked;
        renderChecklist();
      });
      el.checklistItems.appendChild(row);
    });
    const total = sc.evalKeywords.length;
    const pct = totalW > 0 ? Math.round((earnedW / totalW) * 100) : 0;
    el.scorePercent.textContent = pct + '%';
    el.checklistBadge.textContent = `${done}/${total} poin`;
    el.checklistBadge.classList.toggle('done', total > 0 && done === total);
    el.checklistFill.style.width = pct + '%';
  }


  // === Anti-Echo Helper (fixes tablet speaker -> mic loop e.g. Samsung Tab S9) ===
  function normalizeSpeechText(str) {
    return (str || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function isLikelyEcho(doctorText) {
    const last = normalizeSpeechText(state.lastPatientReply);
    const cur = normalizeSpeechText(doctorText);
    if (!last || !cur) return false;
    if (Date.now() - state.lastPatientReplyAt > 18000) return false;
    if (cur.length >= 12 && (last.includes(cur) || cur.includes(last))) return true;
    const dTokens = cur.split(' ').filter(t => t.length >= 3);
    const pTokens = new Set(last.split(' ').filter(t => t.length >= 3));
    if (dTokens.length >= 3 && pTokens.size >= 2) {
      let overlap = 0;
      dTokens.forEach(t => { if (pTokens.has(t)) overlap++; });
      if (overlap / dTokens.length >= 0.65) return true;
    }
    return false;
  }

  function isPhysicalExamRequest(text) {
    return /\b(pemeriksaan\s+fisik|periksa\s+fisik|melakukan\s+pemeriksaan|izin\s+(?:melakukan\s+|untuk\s+)?(?:memeriksa|periksa|pemeriksaan)|boleh\s+(?:saya\s+|kami\s+)?(?:memeriksa|periksa)|(?:saya|kita|kami)\s+(?:akan\s+|mau\s+|coba\s+)?(?:memeriksa|periksa)|lanjut\s+(?:ke\s+)?pemeriksaan|mulai\s+pemeriksaan|masuk\s+(?:ke\s+)?pemeriksaan|cek\s+(?:tanda\s+vital|ttv|fisik|tekanan\s+darah|tensi|nadi|suhu)|diperiksa\s+(?:ya|dulu|sekarang)|periksa\s+(?:dulu|sekarang|ya|kondisi|badan|tubuh|keadaan))\b/i.test(text || '');
  }

  function isPatientAgreement(text) {
    return /\b(baik|iya|ya|boleh|silakan|silahkan|monggo|siap|tentu|mangga|setuju|oke|ok|bersedia|tidak\s+apa[-\s]?apa|nggak\s+apa[-\s]?apa|gak\s+apa[-\s]?apa)\b/i.test(text || '');
  }

  // === Interactive Physical Exam Modal (Item-by-Item + Deep Male Examiner Voice) ===
  function buildExamSynonyms(label, category) {
    const l = (label || '').toLowerCase();
    const keys = [];
    const add = (...arr) => arr.forEach(x => { if (x && !keys.includes(x)) keys.push(x); });
    if (/kesadaran/.test(l)) add('kesadaran', 'tingkat kesadaran', 'gcs', 'compos mentis', 'sadar');
    if (/keadaan umum/.test(l)) add('keadaan umum', 'kondisi umum', 'ku', 'tampak sakit');
    if (/antropometri/.test(l)) add('antropometri', 'tinggi badan', 'berat badan', 'imt', 'bmi', 'status gizi', 'tb bb', 'bb tb');
    if (/^(td|tekanan darah)/.test(l)) add('tekanan darah', 'tensi', 'td', 'blood pressure', 'sistolik', 'diastolik');
    if (/nadi/.test(l)) add('nadi', 'denyut nadi', 'heart rate', 'hr', 'frekuensi nadi');
    if (/^(rr|respirasi|laju napas|napas)/.test(l)) add('rr', 'respirasi', 'laju napas', 'frekuensi napas', 'napas', 'nafas', 'pernapasan', 'pernafasan');
    if (/suhu/.test(l)) add('suhu', 'temperatur', 'temp', 'suhu tubuh', 'demam');
    if (/spo2|saturasi/.test(l)) add('spo2', 'saturasi', 'saturasi oksigen', 'oksigen');
    if (/kepala.*leher/.test(l)) add('kepala leher', 'kepala dan leher', 'kepala', 'leher', 'konjungtiva', 'sklera', 'kgb', 'struma');
    if (/thorax.*inspeksi/.test(l)) add('inspeksi thorax', 'inspeksi toraks', 'inspeksi dada', 'inspeksi paru');
    if (/thorax.*palpasi/.test(l)) add('palpasi thorax', 'palpasi toraks', 'palpasi dada', 'vocal fremitus', 'fremitus');
    if (/thorax.*perkusi/.test(l)) add('perkusi thorax', 'perkusi toraks', 'perkusi dada', 'perkusi paru');
    if (/thorax.*auskultasi/.test(l)) add('auskultasi thorax', 'auskultasi toraks', 'auskultasi dada', 'auskultasi paru', 'suara napas', 'suara nafas', 'suara jantung', 'ronki', 'rhonki', 'wheezing', 'murmur');
    if (/abdomen/.test(l)) add('abdomen', 'perut', 'bising usus', 'nyeri tekan perut');
    if (/ekstremitas/.test(l)) add('ekstremitas', 'akral', 'crt', 'edema', 'anggota gerak');
    if (/^status lokalis/.test(l) || /lokasi.*distribusi|effloresensi|ukk/.test(l)) add('status lokalis', 'lokalis', 'kulit', 'ruam', 'lesi', 'ukk', 'efloresensi', 'effloresensi', 'gambar kulit', 'foto kulit');
    if (/inspeksi/.test(l) && !/thorax/.test(l)) add('inspeksi lokalis', 'inspeksi');
    if (/palpasi/.test(l) && !/thorax/.test(l)) add('palpasi lokalis', 'palpasi', 'nyeri tekan');
    if (/perkusi/.test(l) && !/thorax/.test(l)) add('perkusi lokalis', 'perkusi');
    if (/auskultasi/.test(l) && !/thorax/.test(l)) add('auskultasi lokalis', 'auskultasi');
    if (/rom|tes khusus/.test(l)) add('rom', 'range of motion', 'tes khusus', 'provokasi', 'spurling', 'finkelstein', 'phalen', 'tinel', 'lasegue');
    if (/neurologis/.test(l)) add('neurologis', 'neurologi', 'motorik', 'sensorik', 'refleks', 'saraf kranial', 'kekuatan otot');
    if (/otoskop/i.test(l)) add('otoskopi', 'otoskop', 'membran timpani', 'lihat telinga', 'periksa telinga', 'liang telinga', 'telinga');
    if (/otoskop.*(kanan|\bad\b|dekstra)/i.test(l)) add('otoskopi kanan', 'telinga kanan', 'otoskopi ad', 'ad');
    if (/otoskop.*(kiri|\bas\b|sinistra)/i.test(l)) add('otoskopi kiri', 'telinga kiri', 'otoskopi as', 'as');
    if (/status mental|mse|penampilan|alam perasaan|mood|afek|pembicaraan|proses pikir|isi pikir|persepsi|kognitif|tilikan/.test(l)) {
      add(l.split(':')[0].trim(), 'status mental', 'mse');
    }
    if (/laboratorium|darah rutin|kimia/.test(category.toLowerCase())) {
      add('laboratorium', 'lab', 'darah rutin', 'cek darah', 'kimia darah', 'hasil lab');
    }
    if (/penunjang/.test(category.toLowerCase())) {
      add('penunjang', 'pemeriksaan penunjang', 'x-ray', 'xray', 'rontgen', 'foto', 'mri', 'ct scan', 'usg', 'ekg', 'ecg');
    }
    if (/tata laksana/.test(category.toLowerCase())) {
      add('tata laksana', 'tatalaksana', 'penanganan awal');
    }
    // Always add clean label phrase
    const shortLabel = l.replace(/\(.*?\)/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (shortLabel && shortLabel.length >= 2) add(shortLabel);
    return keys;
  }

  function ensureExamItems(sc) {
    if (state.examItems[sc.id]) return state.examItems[sc.id];
    const rows = [];
    let counter = 0;
    sc.exams.forEach((ex, catIdx) => {
      const catTitle = ex.title || `Pemeriksaan ${catIdx + 1}`;
      let subPrefix = '';
      ex.items.forEach(rawLine => {
        const line = String(rawLine || '').trim();
        if (!line) return;
        // Header-only line such as "Thorax (Jantung & Paru):"
        if (line.endsWith(':') && !line.slice(0, -1).includes(':')) {
          subPrefix = line.slice(0, -1).replace(/\(.*?\)/g, '').trim();
          return;
        }
        const colonIdx = line.indexOf(':');
        let label = '';
        let value = '';
        if (colonIdx > 0 && colonIdx <= 44) {
          label = line.slice(0, colonIdx).trim();
          value = line.slice(colonIdx + 1).trim();
          if (subPrefix && !label.toLowerCase().includes(subPrefix.toLowerCase())) {
            label = `${subPrefix} - ${label}`;
          }
        } else {
          label = subPrefix ? `${subPrefix}` : catTitle.replace(/^\d+\.\s*/, '');
          value = line;
        }
        const id = `${sc.id}-ex-${counter++}`;
        rows.push({
          id,
          catIdx,
          category: catTitle,
          label,
          value: value || line,
          revealed: false,
          keywords: buildExamSynonyms(label, catTitle)
        });
      });
    });
    state.examItems[sc.id] = rows;
    return rows;
  }


  const OTOSCOPY_ATLAS = {"1":{"num":1,"label":"Normal","img":"data:image/webp;base64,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"},"2":{"num":2,"label":"Serumen","img":"data:image/webp;base64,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"},"3":{"num":3,"label":"Retraksi (OMA St 1)","img":"data:image/webp;base64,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"},"4":{"num":4,"label":"Hiperemis (OMA St 2)","img":"data:image/webp;base64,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"},"5":{"num":5,"label":"Bulging (OMA St 3)","img":"data:image/webp;base64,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"},"6":{"num":6,"label":"Perforasi (OMA St 4)","img":"data:image/webp;base64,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"},"7":{"num":7,"label":"Retraksi refleks cahaya (-) / air fluid level (+)","img":"data:image/webp;base64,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"},"8":{"num":8,"label":"Resolving OME (air fluid level +)","img":"data:image/webp;base64,UklGRtgPAABXRUJQVlA4WAoAAAAQAAAAnwAAnwAAQUxQSDQGAAABoK5te9u2+UAQmaIS75Ppbm1nn0r3yhCZvZNj8bhSyd09miSSWkt2hkEQ33UBIEWRwPerPyICDgC2bRtALkmIpru3kR98IGNcGEI1hSFjDIInY7GAEjtJFaHEWPCAWxkv9Z5NNrNedm80LXN/OshuZVeXu51SKwtSicGwu3Qt7U//w5o8mAzvpJvdrrPFAlQ659MXkwk6lIa6kkpKmaPDyfDez8thCcwqyca9V2iZS6V13SfmKrl034L9n1fBkIcgcAbQKSkze+uf6rwFp64QswCy5XTozNXYILWywqS/2bWJ59nmLxNEXVaaF4bZok28zirPb0PQiOPU1yRyMveFa5M69zYR5Qwt/Ui4X2dFsN4vZ34ko4yD8ErlWY6Fk/mT7K1DxD1S90qZR4lElfoixsBThRK9oyoc0YOLlVUfacUYePttlypUL8XdxZa7OPDtCtVTcXyx1S4BX5g29JoK8yyGqL3jQoE5ek5tungUtbV7URU5+s/3ZrUynkVwOS8KDIHSjG9hRVFs5msMgwrHF0A0nvNdVBgMFaqLDS8Wx7soMSAWhVm82Qtt2yOw9QHETR6XQzsQc/ynwYsKuJjnOjSgsp9/WYOfb2ceoVw0jhtZMXyg7OfbINc2xM1M/wdzxEDXZeBNxG1UGCh0njcwnMPl6jzA4XP3cPhgxvQAh2/PKTFx2m0KOb3C5loCUpQYNIrizakomks7kI4WsqS3gM+nKQydykpza1RJnH1Y0qiSOPzlTiRA+riexOFj00QCcv0X8JpRG1ARgNeNVMCG2pGSUDOSEmpGugKHj2wkLPBjf9tIStioXgyWjrQmBVI/q/5FRsxTlSMp0Ph6BVhVjIdoIi0Bv6oKHNaP7D4xGwNRsSH4c5TUQGO+Bqyifmlrakr1JYiKWpqannJP8Bk1TWV1TVfJ4bwsEEkqT3IbjkGKRxRB49ExW7Lo+AtUJKF4uwnc7iTS7lC0gfdBWCzvk4XbzEDANW2m0rQxPAPM4EckC1NhEB3voyIK6r1pZLCQ2x2iNh6DYBD/Sxi+B8Fh872iCgoHxyIBD20nVY15FwT0KMN+Qh2mp03jPcpwsATQGaGmCij1TwDJIWXAzGBKGnr/i8E+abgO0M1Jw32Ijg1QIZL1g886ZT82ImqcxAa3SPu+8wx1OEwMrmrCMOoAg+UJYT/X3mOCQeeAMGRg0B3SBX0VhElu0/V7qf1lYCa5TxdkYmB/sVLQVCrsH4+YTadk/d72R/f3ymeGVEFfAwFgGona0HhgOwEE/KiIwquOAwarOWqSdp4x4f7dVOyR9K2nkuvAAZzyS4pKjS9jYABOuUZRKfE5FwBVJVV1VUlVXS6P6Pm/Fv3M1hXl37Yk7B+rOHx4RAwUDmb83xc7NiSmlPgVq76RTPAMJS3d45UZfisMFsdakxJTEHX+Z52QqMeLM+1qGLOBmlgnUBNrBVpivUBLrBUKGoLUTqwVMhpCUbypFwEYd2/boeDGHeBz3fZEyW0x9U8h7MYxJqxExW1Zc0k0aFRJBc53WyAAsPj0jg5Y0vLwEuPz+i3AqTdYhP0FtQEnl0uHUgfbtHO6ZLE3d8/7cJsasVBh4vRumAOKQl1syKmJAd8N8bOvxgatK6KI7xQqwOkzrD/oGf4eUzjeqB3TxdC8FyTumuntefaE4t3Dmvc8qhpGkveRgC9+DeWiBeZpK95RHKLdMFZR5G15b8WOt1AYnkLlC7XkzeR7Iis9mdrxtrqkMPd9/mK71nSR46ymvUXuzOetuw5uo68jtS650nng7DdCrb28Gm4v+eHcyGDJih6qo0vemIdycESvEi0d1R/LbOaITuKRsellz5xXedkW1pdsnC1WqP6I5cQf21p/bYl1q75Iqsr213PjZNWGUHqFjquMnf1N7r5uRdDOV+f+1eWydbfXycrP/akrNLWlXeXVvY0w3Nkdz/hVV0CZz7tlHeTLSgLAAvGOZwIcYVBhaq+04ax5hmVr+wNXgZgDQFDe9tDdSO+MJhXfBckqYomTST+9ttyxygxP+4BOh25341ZvMN2fHs54Mp1OR/eyq0tdgLYUbx4vIwaHSZIs/9i70XN5rbeenE06pR/w4qqHzwi2tfY3Z348tAcAVlA4IH4JAABQRACdASqgAKAAPkkcikOioaEZ6faEKASEsYFyA/wCI7o3mwQwey85+7t+2MEuuHAB8eLRLjwsfdQaVfLiq8swA4XAwXw3UcUyJg1xncrWabPV9fYaH/MbL0nfR5rWiBRrIZVPOhj06e+uQL2HWcJRJhixHgXwtSGjDX/pKEmf9TejaqajKzh38MO/i+y402A4IU5zlvx7HgFtlzNeml5yR4sYtTygEPTpQ7wniDVZKlxbPf5V2X8J2eIgrlfxscXZ/yu2SVMyTRx+TyTMeAH4FygTAlZ86tOIe3DqQGxVLbHH4trsACNBFOd/L/6oq8Z5OU9DIEzYBKUHbKtE+itRIequY7Yi7e/3KdzuBVCioLy/wG+D1ZPZZKZPF1nrXOeANxX2656QXlJBY2ZCLr3JGAL3PRY4L4QszDsu9p2yQUfgkrblB6gfZlyXemwfGzYl9Ow6swsQCc5V8b7/dQnjkU1vVf+9pjxrBw7FxcdjUqOynAsMB/c5toMBNsN3QGl/M8nDPtmOYK1OYxDCYKzHqIXEIO3f9oXCjuSWCFtDhB+E3J5/f++Fo2bTy/IEah+2RB2sTp8msEVOtzsW7+6e8cckl1q4Sea+4wN5ivYYi1jM/qVhbj0Vj9gxjLw/r94CxJHsyJxgBL6bgMG+DHoM5ML6kOs/7Xq74o0p+IhOHnFwXhBcqSLq+kCrfNghs99fh7Q8MFiI1N1lfOH30jE3XUUZmRxElK2dlgAA/veEBDwgI/mVzH/Mg3W/cAK/802YrDE2PMak9EZQeIHt1WJg4F4Br9/9/oIQdMd8XSXrq3YJiLQtz4lpbzr2Rq8PFkiSV43hCWYM/lUWsoEC09CHzweOZ3vZ7Cwl9z/wyF8KHfMt5aNJLsM9MsFqfORqx2IoOt6nRlIajs8wxdTWugK3Q39ZHm9S+1lYIt14m8bwNVqXsxvNFNa6JUGdOw1rI0Q9WB5S81D4ynTU/SiF9PbdhMyIa5jA9hmUfF89Niclls3ZU7dr3Jj8HDUx3Q2Dw7Z0XIFv3Cs0R9SUIA4nPT62006eqZ//P4F/5eiQBdh0I5tCATIwId6IhF4gQSRVbU87uexTkRxZ9tPtjeriQjlmu59l6agh3wEKIW+eEJ8EjuRCpmfl4WlbncvCb/Z0edNB4MQGSzeqdg7jyucJ8yAfl1RwAHmsYQGFtHm1Hyz1QBNa/RPDSnho0J5TV8fq7zArQ7TwdoOd22UrdPgohgxrX8cMomQcaPwCB1OwXYTvgi4OqVcZVGByzRgZi8RDX8O1H/V7Mx28NMKsmxcpzv9rhv9yVqiIiya2E4uHd0jlV+rgiNxfFE5p2E98TnnY0Yqetho7sr50HCtn1wN88blf1dRjlcDFk4m4dAcdQKCczEYA8UoWxI1gwP70EaK34AryEfOvzRw2C4XY4LPUEqaMMTyeTCIU9OYe9PX0i91BMtQv5HD3UJWgmnQHUL5jBd/NcntJ7HO9X8YcEVBTy/qXujqjUhMQ3qK9e6wnMlpSO10I729tALt3WrF+Pfz6u+k6KoQuFZY7ihMyeclQP2R2wn/+Eq85+dH56ksg4iBX7NW967GpFrwZa1UXxWBhsBEF77PZI3stmCr+WD2Mx8I/4nBYpF/Pud6AWkKl47sQUMx9bNjvyOJ6ZC4cSTPafA9kbGa/SEYtUH3MKN92SI4mfbesynIfZ5JZIztIs2AzW0c3288pyrwqzMGxQdbwXQuVfle3DIJY7g4wbC1N/GQHmFRXJHVhtkxb8gWLxsOLvaopXEgO2EWu28AV93WyZ0Ya7OQxa562l8SJ6Ol7yZrZnd6yluvFbINsTMUWe+JDTcgnEI/cUbGjuLKhz0/M5FNuEb5ywROAikqfdtWJTHD/OnPwdMEmtqmw4TspD7L5Tn2PYJ3LOItTcNixfkLAxOuAVjPHA9jRb4ExvAfdIMjRMpdV+X1+D2vPJ1eParUGwislx3uCXAr7COO1Q0SjUoTu9M6hHOzrk/u5hwyTBhW+lAk7jSSgQ75WbIYL8s511sj+gZZFbD2BCo/m7dTviN53zl774br41kYciyIS5tTpfNtHF6qOomckRlJRSTYoHPGlaUzSyp5uhVsc44DSCQtrtKO1yIprXTUmZR9m66kF1pzTdexCIHCuOrxX+YUvd808W8vTFHTSr4Iqu2bwN6Rn8zaP+o4F3O15+CG3TYDBwX6EUcjBfE0nvmyGHBsX5nl0yr5Vg59vVSic24GSofoV380gbvsaxRnPmhqcmsPfKAHILS8ejNEbPbbTyEf4WCYkbcNPFxR9gS9cz4pJT2+YrG/QnQhye9lfhBIdOZ3VuMguHinEFFGSLZ3c79LvM+GNyReTBwnQT7iG/Sch2FhP8v5srt4AwFOThUARA4FxTwyaIH8Dffk1L/DXLhMDSWMW2bt6n/jWN1NqKq6ZtBMhOu4seG0jK1Eu+TCA1ydOVCdDXVbGPxZ+B1PSkwwP0yW5UyRncbjABIyxcd/KoZX+PS1l+Za/c1tuw3Yj1mCGcBQncF/IgTJReVUDb0rni+YTFLbfGGRnV4p4r5ZkInTWi3SU7ycaZSH0F3uW3VBKQtV9vPgnxc5U6GuwONc25P6oN2LewIb8Mt4aUODEF6n/Po41pW7BKIs6Glxwpye7oWPVqrNKHN9zNcggJfbE0v+00e/KCdrd952Fo0eojmq2V/hKZtTQO+UAqngiJ2VU96pTh+8AxbuQt4LuznOnn7rs1SrI2WkM0xXAMzsi8HM/uJGiUXXg8C51CGgAEoNqlKHXx+2GFywAH4CjFOWluhSE8IzCy3FXZi1B5uAZcGWP3zCvV2r4yDeIEyEyjBUIdEWvgl/jtHfPj/+/NaTcj4HkwX9lM2tLxoCxfo82ERlW/FMZfcPx/u8pa7hDWyyPJ7RsOAIao7cslBb+OU41T4BAQPkexuh3T4sIolrvNEpmJIPMscjmnQGHEwM/LViyqo0dIQfCEark0TZB1gLnLnFHX+Q7iIv9QE9mjk6t//RTYrWwZS4NjDoyN1uawtwdwuStQu4guRwwFBU5Ulfd/h/+2hdd1Lm7iQp3v1NaVZSV5aAA1mtzZ1Bsvax2n+CoTuTVMW9WoWWD4IH1IZ4j9Uytp6+Wlj16NIdpXzhH9Ow6ZggoyPWDRhZ9eMtwM0OyQWfB75zmrZ9/6sIiqiHxzot9467qUrI/OaBf74l6/9c4bVTfP1Hf/62Y+Qt2v/6JE/hTWT7aOayQwAAAAAA="},"9":{"num":9,"label":"Otitis media serosa atau hiperemis","img":"data:image/webp;base64,UklGRrIPAABXRUJQVlA4WAoAAAAQAAAAnwAAnwAAQUxQSDQGAAABoK5te9u2+UAQmaIS75Ppbm1nn0r3yhCZvZNj8bhSyd09miSSWkt2hkEQ33UBIEWRwPerPyICDgC2bRtALkmIpru3kR98IGNcGEI1hSFjDIInY7GAEjtJFaHEWPCAWxkv9Z5NNrNedm80LXN/OshuZVeXu51SKwtSicGwu3Qt7U//w5o8mAzvpJvdrrPFAlQ659MXkwk6lIa6kkpKmaPDyfDez8thCcwqyca9V2iZS6V13SfmKrl034L9n1fBkIcgcAbQKSkze+uf6rwFp64QswCy5XTozNXYILWywqS/2bWJ59nmLxNEXVaaF4bZok28zirPb0PQiOPU1yRyMveFa5M69zYR5Qwt/Ui4X2dFsN4vZ34ko4yD8ErlWY6Fk/mT7K1DxD1S90qZR4lElfoixsBThRK9oyoc0YOLlVUfacUYePttlypUL8XdxZa7OPDtCtVTcXyx1S4BX5g29JoK8yyGqL3jQoE5ek5tungUtbV7URU5+s/3ZrUynkVwOS8KDIHSjG9hRVFs5msMgwrHF0A0nvNdVBgMFaqLDS8Wx7soMSAWhVm82Qtt2yOw9QHETR6XQzsQc/ynwYsKuJjnOjSgsp9/WYOfb2ceoVw0jhtZMXyg7OfbINc2xM1M/wdzxEDXZeBNxG1UGCh0njcwnMPl6jzA4XP3cPhgxvQAh2/PKTFx2m0KOb3C5loCUpQYNIrizakomks7kI4WsqS3gM+nKQydykpza1RJnH1Y0qiSOPzlTiRA+riexOFj00QCcv0X8JpRG1ARgNeNVMCG2pGSUDOSEmpGugKHj2wkLPBjf9tIStioXgyWjrQmBVI/q/5FRsxTlSMp0Ph6BVhVjIdoIi0Bv6oKHNaP7D4xGwNRsSH4c5TUQGO+Bqyifmlrakr1JYiKWpqannJP8Bk1TWV1TVfJ4bwsEEkqT3IbjkGKRxRB49ExW7Lo+AtUJKF4uwnc7iTS7lC0gfdBWCzvk4XbzEDANW2m0rQxPAPM4EckC1NhEB3voyIK6r1pZLCQ2x2iNh6DYBD/Sxi+B8Fh872iCgoHxyIBD20nVY15FwT0KMN+Qh2mp03jPcpwsATQGaGmCij1TwDJIWXAzGBKGnr/i8E+abgO0M1Jw32Ijg1QIZL1g886ZT82ImqcxAa3SPu+8wx1OEwMrmrCMOoAg+UJYT/X3mOCQeeAMGRg0B3SBX0VhElu0/V7qf1lYCa5TxdkYmB/sVLQVCrsH4+YTadk/d72R/f3ymeGVEFfAwFgGona0HhgOwEE/KiIwquOAwarOWqSdp4x4f7dVOyR9K2nkuvAAZzyS4pKjS9jYABOuUZRKfE5FwBVJVV1VUlVXS6P6Pm/Fv3M1hXl37Yk7B+rOHx4RAwUDmb83xc7NiSmlPgVq76RTPAMJS3d45UZfisMFsdakxJTEHX+Z52QqMeLM+1qGLOBmlgnUBNrBVpivUBLrBUKGoLUTqwVMhpCUbypFwEYd2/boeDGHeBz3fZEyW0x9U8h7MYxJqxExW1Zc0k0aFRJBc53WyAAsPj0jg5Y0vLwEuPz+i3AqTdYhP0FtQEnl0uHUgfbtHO6ZLE3d8/7cJsasVBh4vRumAOKQl1syKmJAd8N8bOvxgatK6KI7xQqwOkzrD/oGf4eUzjeqB3TxdC8FyTumuntefaE4t3Dmvc8qhpGkveRgC9+DeWiBeZpK95RHKLdMFZR5G15b8WOt1AYnkLlC7XkzeR7Iis9mdrxtrqkMPd9/mK71nSR46ymvUXuzOetuw5uo68jtS650nng7DdCrb28Gm4v+eHcyGDJih6qo0vemIdycESvEi0d1R/LbOaITuKRsellz5xXedkW1pdsnC1WqP6I5cQf21p/bYl1q75Iqsr213PjZNWGUHqFjquMnf1N7r5uRdDOV+f+1eWydbfXycrP/akrNLWlXeXVvY0w3Nkdz/hVV0CZz7tlHeTLSgLAAvGOZwIcYVBhaq+04ax5hmVr+wNXgZgDQFDe9tDdSO+MJhXfBckqYomTST+9ttyxygxP+4BOh25341ZvMN2fHs54Mp1OR/eyq0tdgLYUbx4vIwaHSZIs/9i70XN5rbeenE06pR/w4qqHzwi2tfY3Z348tAcAVlA4IFgJAACwRgCdASqgAKAAPkUcikOioaEaOqY4KAREsYFwAIwxuhr31vncXZ/c8a0mGII/kd4a4APjxZ9chdlr6EEeO3whSaa8ViJHMlyJO7+Z4ZbUDXEOxPgxTpgZaoMKWX7oZo4lC2+ObvoY59GhW220c5SzLzyJVHdc5zBFTGvtj7x17s3VjSvgJlyxSiLqbNAO8U0jvj7b6IkwobPIG/Y/J6BEJoxFKyQ58ZVPnGM7STUn0+K2fYy0OHqw/H9roL5isJXRhtTsOKxvceyJkNNri8qJzZTA2E9j3TcdDrJtAzA80y4+oraxhk7CPhmP5Ql4RroKIziO+q9sE2d3Lisrh3yKa6qFu0IuSVgNu88IJdDFmefSpUfo/Rqtr7a9ZbwZDcKmXK74UcmKhFoV46dslOVFyNxMXEtjU2WOJihUkapXe8dPsQYlTBGoRJY/P9CkI3xKbaWY3tAm/NLDo3shvxcC2lF1adCH3KX0Rmz1mv/cC3sFXqCmrg6ZPlSPu0zKS5zusIdvcZceuG0HXUaFXdn9Kgv8CpEF0qxzAgDjSa8v/NB18sfGhnMpARHoFvmcrOwqDVAGmEZ2x8qs37IIX1FYYplFQ1IDZiLgWZAl0CF84X/I1JIKCfjG1IdAbNfTn9EXu8lnoVYVnCIfnAqcdJ0r/xDIXCkNUkXvt+01DQlvC+32YV9I0zM3L6p57zrRth/GZ7LcK0il1/y4Bf+h8a88MntLulN8kB5aNlgP+H+Z9OOydJnv8YU2SjS035qAAP74nUT2o3607/iKH/9Yphp+4oYfwJ+6A9xAUvLVa+Nv94fYan0+8yZxru0o7WqqFxnlmcmY+Y8ITQNsADXdz1pyiEnZ5VvF/VK7vqiMfIZVo8mb5MnxquqIAGV4LM8Rc8yz1LUXeQgr5IHb1Dpyd61n8Skm9AK9mVoYrmoxwP/tn5RGIjrFdXJrCA3AlQH5Rfmx3GYJfwogeuMyTcuewAe+oR1j/jWA1afkmcfajJ81XvX9dBKmBkgJN/SVIheRO4rcURCEc+a/dcw918svzdCWI+pcI8opuaYzao9Bazp9j7Kiem5DfVDkaS31uocod2hK/4Jbo5k+/xg9NC4IrwlI/v90NYSHerLWPW5oMI1gLnuBZJYyDfCxSDIR1aoLSknJciz9wjUF0QpdsnkIy3coQfO90wuvqgPwavtyM/a6sJtJDz8XX8JoUoUiKOXap3UmdzzLhQ2BgUvZKl3LtASBiGpKilFx0SalICUlMt4BiCuGLmyODrhwm9TSSK9/9gsFj2rM3hkOmXeQKXdInqvIO38iFUV8EwsLuBt+SAvRbCIQrWfmWdXxSirU4/96aDY/fPBYGMTcq+CSHuYfFD2hji4EZ+GfZoLKSiUlWIjYW7JrDQ5IkQszGUgvmuT7Qz+N48Qv7yWH4EnOiX6gw1gfWlnXnLy3CWCGDkdHGgEXN0SNC9w0+yDg7LZR8frXg/GLS+1VF8e8ftMFPxrpKmQfg7nyS/PyxKxhT3+u+pQQ9wjUJ7XnxUm+ai9mWOjocnk2qYW7KIP2iLnQh1rYvyM0Ian4irf3I4OlOL9TAETbIIIlbckJkPxHj/A8XY4nDCHf3mYGgnF9eKvogtWI1ws9w42+MJEgSX8zo6q8VfKqtLzGQwgAw1wITPIeosiAyaswzCYOIr+ll7U6GO/5LWL3U0zddbxtkpfXG5xMN+yLG6qnKkQD17UWClos6EeJmUT1yhKQ4Udawb5YKIgPqbYc1ydaVb43lFGcAznTMXWhXVk1RC6w47dS58deoCrupikZlFGfinU8gI7cn8CDlAe350gmbFmPhfBAXpYYHSl2+JwtNA3U8ugbZ2ffFbnSWbnSMyH3SVc7mss9tteUS14M+++jZPwmTWi834eNkX+nt+Y030tiSPuPgLVzSeHi2UNhELHL61co3BDTRIpUE3Nva2K3ElRlUbs43K8HjoOpTM8ec7wyBK0wFcg3pCPTbrittbfsKOWyHbftSj1cDrZv3AKEo/AczIcWvU5uzpp6WCST7ILn4W2JobcxCewHO0cYt5Zw7t2EBz6L66e++PPWMFzCKXgz+wUhmob3r5ee20IYOvcbcGWlh786w6QhdsZElo7lOnuvRxf+1isJojcdVqVSNbPn+UDR4/zDLm/LmPw/fi1CFap5ggvJ3hM2ZLytXRBbGmgQHfWjmh+HNQbF+FjYZGS2kh1Pm5chgsfcNBpB4QVd2HE0fZwglSZeN5qKyA3aMbsrnO5LiIRPAJ6VMZbm9AaGks4mDfCfzr8CzYYBR+a5sI6k002wCwaiBndvLntxk0Od+t9Mz+FSeWr96RmpYBcaZ2FwHjktokGjTfRgdZoSwiLBN646G4lS3MLDEre3DmLoOjMHUEdcuRwQq5Ufx5GV+Lpei0xkpKefH3g9cZD6Oz8uIXZPFplKBxQizGH8uIlz1dsxigAMlWla2lWahjcAuHZjqTY1O7x7BoMZj4UGxxnWXXAKWBl/GUXNZAm7Wa2Wis7pOTsX6HJf3Dvsseqnr+t0VUw9AvmZZc7YdM+c2BL195lGYzphYuJ1lLI+zN9jkjIhyK10EMm5Rt+4fteywNrnqXqYwAX9dDFOgNegBbIMiCH2hwCNJ+K2lhaLezA77EBzRhnb+lF21IpkyD0c94ukxMO9tAl1XDLARb6t33cyswx56DJ950iHXM1WlJ65NzUpYcy7K4nfFYi7kIswcValYtZ5a6bQqt2C1K4z6jKbQweKo7kctEdgZ23xHFdgBArFPHQsQ6bp9H+gEgGtSbzIUbBJvmbaVg7pXFQp7ewR/5dRxAx77S9LDayK15NYuJ7AsaFR7kZ42qbob7uaIfPqzO4ANxZrdxcKKiI4JHtQAbWBefC3ojH2IWNlTH0I74OWFwc74FNp8akANUP9ZEeqJz2rKB4rVU/2v1yn3B9xwGojdcjRBfMcFEExwtdGIxDdQTAB5Ra90b4ynIhzJ9kLvRi8Q//5Nv/2Mx//kWe7QpL4v57P5XIS9z4EhPyAII3eZCME/YXL+xcnYS4HB5z3p3AyFxUIV0B7ZeTT6pPBehHYb813f6FJcHeBAokMgmbwBGVW/D5lyLNX3FWgRWC4PkbwfCNLZgsCEeqggDkhby1BtAf7iQaEbpizjp19Y1o6XlKafVP97/bHvbLuq9+p1h2jhIq7IOoKBkwAAAAA"},"10":{"num":10,"label":"Timpanosklerosis","img":"data:image/webp;base64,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"},"11":{"num":11,"label":"Perforasi central","img":"data:image/webp;base64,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"},"12":{"num":12,"label":"Grommet","img":"data:image/webp;base64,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"}};
  const SCENARIO_OTOSCOPY = {
    'ksi-09': { AD: [2], AS: [1], default: [2, 1] },
    'ksi-10': { default: [1] },
    'ksi-11': { AD: [5], AS: [1], default: [5, 1] },
    'ksi-12': { default: [1] }
  };
  let showOtoAtlasInModal = false;

  function getOtoscopyPicsForItem(sc, item) {
    const map = SCENARIO_OTOSCOPY[sc.id];
    if (!map) return [];
    const lbl = (item.label || '').toLowerCase();
    if (!/otoskop/i.test(lbl)) return [];
    const isAD = /\b(kanan|ad|dekstra)\b/.test(lbl);
    const isAS = /\b(kiri|as|sinistra)\b/.test(lbl);
    let nums = [];
    if (isAD && map.AD) nums = map.AD;
    else if (isAS && map.AS) nums = map.AS;
    else nums = map.default || [];
    return nums.map(n => ({ num: n, ear: isAD ? 'Telinga Kanan (AD)' : isAS ? 'Telinga Kiri (AS)' : (nums.length === 2 ? (n === nums[0] ? 'Telinga Kanan (AD)' : 'Telinga Kiri (AS)') : 'Bilateral'), data: OTOSCOPY_ATLAS[String(n)] })).filter(x => x.data);
  }


  const DERMA_IMAGES = {"ksi-01":{"alt":"Foto Klinis Status Lokalis Kulit (Kasus 1)","img":"data:image/webp;base64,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"},"ksi-02":{"alt":"Foto Klinis Status Lokalis Kulit (Kasus 2)","img":"data:image/webp;base64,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"},"ksi-03":{"alt":"Foto Klinis Status Lokalis Kulit (Kasus 3)","img":"data:image/webp;base64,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"},"ksi-04":{"alt":"Foto Klinis Status Lokalis Kulit (Kasus 4)","img":"data:image/webp;base64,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"}};
  function isDermaStatusLokalisItem(sc, item) {
    if (!DERMA_IMAGES[sc.id]) return false;
    const cat = (item.category || '').toLowerCase();
    const lbl = (item.label || '').toLowerCase();
    return cat.includes('status lokalis') || cat.includes('khusus kulit') || /eff?loresensi|ukk|lokasi.*distribusi|palpasi.*sensibilitas/.test(lbl);
  }

  function isOtoscopyGatedItem(sc, item) {
    return getOtoscopyPicsForItem(sc, item).length > 0;
  }

  function looksLikeDermaInterpretation(q) {
    if (!q) return false;
    if (/\b(interpretasi|menurut saya|saya lihat|tampak|terlihat|lesinya)\b/.test(q)) return true;
    return /\b(makula|plakat|papul|vesikel|hipopigmentasi|hiperpigmentasi|eritem|skuama|anular|ovoid|sirsinar|central healing|herpetiformis|dermatomal|krusta|erosi|ekskoriasi|besnier|batas tegas|sirkumskripta|unilateral|konfluen|geografis|bula|pustul|pitiriasiformis|madidans|alodinia|hiperestesia|panu|tinea|zoster|dka|dermatitis|herpes)\b/.test(q);
  }

  function looksLikeOtoscopyInterpretation(q) {
    if (!q) return false;
    if (/\b(interpretasi|menurut saya|saya lihat|tampak|terlihat|membran timpaninya)\b/.test(q)) return true;
    return /\b(serumen|normal|intak|utuh|mutiara|mengilap|refleks cahaya|cone of light|hiperemis|merah|bulging|menonjol|retraksi|perforasi|keruh|suram|oklusi|menutup|air fluid|timpanosklerosis|grommet|oma|ome|otitis|serosa|cairan|sekret|jam 7|jam 5)\b/.test(q);
  }

  const photoDialog = document.getElementById('examPhoto');
  const photoContent = document.getElementById('examPhotoContent');
  let photoItems = [];
  let photoAnswerRow = '';
  let photoReturnTimer = null;
  let photoReturnInterval = null;
  let photoTranscriptTimer = null;
  let examFlashTimer = null;
  let examScrollTimer = null;
  let examDoneOverlayTimer = null;

  function clearPhotoTimers() {
    if (photoReturnTimer) { clearTimeout(photoReturnTimer); photoReturnTimer = null; }
    if (photoReturnInterval) { clearInterval(photoReturnInterval); photoReturnInterval = null; }
    if (photoTranscriptTimer) { clearTimeout(photoTranscriptTimer); photoTranscriptTimer = null; }
  }

  function clearExamUiTimers() {
    clearPhotoTimers();
    if (examFlashTimer) { clearTimeout(examFlashTimer); examFlashTimer = null; }
    if (examScrollTimer) { clearTimeout(examScrollTimer); examScrollTimer = null; }
    if (examDoneOverlayTimer) { clearTimeout(examDoneOverlayTimer); examDoneOverlayTimer = null; }
    document.querySelectorAll('.exam-done-overlay').forEach(n => n.remove());
  }

  const INTERPRETATION_FILLERS = new Set([
    'eh', 'ehm', 'emm', 'em', 'hmm', 'hm', 'mmm', 'mm', 'uh', 'uhm', 'ah', 'oh',
    'ya', 'iya', 'yup', 'yep', 'oke', 'ok', 'okay', 'baik', 'sip', 'siap', 'nah',
    'anu', 'apa', 'gimana', 'sebentar', 'bentar', 'tunggu', 'halo', 'tes', 'cek',
    'permisi', 'maaf', 'dok', 'dokter', 'pak', 'bu', 'mas', 'mbak', 'jadi', 'terus',
    'lalu', 'coba', 'lihat', 'liat', 'nih', 'sih', 'kan', 'deh', 'dong', 'lah'
  ]);

  function isMeaningfulPhotoAnswer(raw) {
    const cleaned = normalizeSpeechText(raw);
    if (!cleaned || cleaned.length < 4) return false;
    const words = cleaned.split(/\s+/).filter(Boolean);
    const meaningful = words.filter(w => w.length >= 2 && !INTERPRETATION_FILLERS.has(w));
    return meaningful.length >= 1;
  }

  function hasLockedPhotoOpen(sc = getScenario()) {
    if (!photoDialog.open) return false;
    if (DERMA_IMAGES[sc.id] && !state.dermaKeyUnlocked[sc.id] && photoItems.some(it => isDermaStatusLokalisItem(sc, it))) {
      return true;
    }
    const otoMap = state.otoKeyUnlocked[sc.id] || {};
    return photoItems.some(it => isOtoscopyGatedItem(sc, it) && !otoMap[it.id]);
  }

  photoDialog.addEventListener('animationend', event => {
    if (event.target === photoDialog && !event.pseudoElement && event.animationName === 'examPhotoFadeOut') {
      photoDialog.close();
    }
  });
  photoDialog.addEventListener('close', () => {
    if (photoDialog.open) return;
    clearPhotoTimers();
    photoDialog.classList.remove('is-returning');
    photoItems = [];
    photoContent.replaceChildren();
    if (state.examModalOpen) {
      renderExamModalTable();
      const answer = document.getElementById(photoAnswerRow);
      if (answer) {
        answer.tabIndex = -1;
        answer.focus({ preventScroll: true });
        answer.scrollIntoView({ block: 'nearest' });
      }
    }
    photoAnswerRow = '';
  });

  function finishPhotoInterpretation(item) {
    clearPhotoTimers();
    photoAnswerRow = 'row-' + item.id;
    photoDialog.classList.remove('is-returning');
    renderExamModalTable();
    renderExams();

    if (photoDialog.open) {
      const oldBanner = photoContent.querySelector('.photo-return-banner');
      if (oldBanner) oldBanner.remove();
      const banner = document.createElement('div');
      banner.className = 'photo-return-banner';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-live', 'polite');

      const row = document.createElement('div');
      row.className = 'photo-return-row';
      const label = document.createElement('span');
      let remainingMs = 3000;
      let paused = false;
      let countdownStartedAt = Date.now();
      label.textContent = '✓ Kunci jawaban ditampilkan — kembali ke pemeriksaan dalam 3 detik…';

      const actions = document.createElement('div');
      actions.className = 'photo-return-actions';
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.className = 'btn-ghost btn-sm';
      pauseBtn.textContent = 'Tahan';
      const returnNowBtn = document.createElement('button');
      returnNowBtn.type = 'button';
      returnNowBtn.className = 'btn-ghost btn-sm';
      returnNowBtn.textContent = 'Lanjut';

      const closePopupNow = () => {
        clearPhotoTimers();
        if (!photoDialog.open) return;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) photoDialog.close();
        else photoDialog.classList.add('is-returning');
      };

      const startCountdown = (ms) => {
        if (photoReturnTimer) { clearTimeout(photoReturnTimer); photoReturnTimer = null; }
        if (photoReturnInterval) { clearInterval(photoReturnInterval); photoReturnInterval = null; }
        countdownStartedAt = Date.now();
        remainingMs = Math.max(0, ms);
        const secs = Math.max(1, Math.ceil(remainingMs / 1000));
        label.textContent = `✓ Kunci jawaban ditampilkan — kembali ke pemeriksaan dalam ${secs} detik…`;
        photoReturnInterval = setInterval(() => {
          const left = Math.max(0, remainingMs - (Date.now() - countdownStartedAt));
          const s = Math.ceil(left / 1000);
          if (s > 0) {
            label.textContent = `✓ Kunci jawaban ditampilkan — kembali ke pemeriksaan dalam ${s} detik…`;
          } else {
            clearInterval(photoReturnInterval);
            photoReturnInterval = null;
          }
        }, 250);
        photoReturnTimer = setTimeout(closePopupNow, remainingMs);
      };

      pauseBtn.addEventListener('click', () => {
        if (!paused) {
          paused = true;
          remainingMs = Math.max(200, remainingMs - (Date.now() - countdownStartedAt));
          if (photoReturnTimer) { clearTimeout(photoReturnTimer); photoReturnTimer = null; }
          if (photoReturnInterval) { clearInterval(photoReturnInterval); photoReturnInterval = null; }
          banner.classList.add('is-paused');
          pauseBtn.textContent = 'Mulai Hitung';
          label.textContent = '✓ Kunci jawaban ditahan — klik "Lanjut" saat siap kembali.';
        } else {
          paused = false;
          banner.classList.remove('is-paused');
          pauseBtn.textContent = 'Tahan';
          startCountdown(remainingMs);
        }
      });

      returnNowBtn.addEventListener('click', closePopupNow);

      actions.appendChild(pauseBtn);
      actions.appendChild(returnNowBtn);
      row.appendChild(label);
      row.appendChild(actions);

      const track = document.createElement('div');
      track.className = 'photo-return-track';
      const fill = document.createElement('div');
      fill.className = 'photo-return-fill';
      track.appendChild(fill);

      banner.appendChild(row);
      banner.appendChild(track);
      photoContent.prepend(banner);

      const keyBadge = photoContent.querySelector('.interp-key-badge');
      if (keyBadge) {
        if (examScrollTimer) clearTimeout(examScrollTimer);
        examScrollTimer = setTimeout(() => {
          examScrollTimer = null;
          if (photoDialog.open) keyBadge.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 40);
      } else {
        photoDialog.scrollTop = 0;
      }

      startCountdown(3000);
    }
  }

  function requestedPhotos(sc, phrase) {
    const q = normalizeSpeechText(phrase);
    const photo = /\b(foto|gambar|visualisasi|gambaran)(nya)?\b/.test(q);
    const skin = DERMA_IMAGES[sc.id] && (/status lokalis|pemeriksaan kulit|periksa kulit/.test(q) || photo);
    const ear = SCENARIO_OTOSCOPY[sc.id] && (/oto\s?[sc]kop|otoscop|membran timpani/.test(q) || photo);
    if (!skin && !ear) return [];
    const rows = ensureExamItems(sc);
    if (skin) return rows.filter(row => isDermaStatusLokalisItem(sc, row));
    const side = /\b(kanan|ad|dekstra)\b/.test(q) ? 'kanan' : /\b(kiri|as|sinistra)\b/.test(q) ? 'kiri' : '';
    return rows.filter(row => isOtoscopyGatedItem(sc, row) &&
      (!side || !/kanan|kiri/i.test(row.label) || row.label.toLowerCase().includes(side)));
  }

  function showRequestedPhoto(phrase) {
    const items = requestedPhotos(getScenario(), phrase);
    if (!items.length) return false;
    openExamModal();
    revealAndSpeakExamItems(items);
    return true;
  }

  function renderExamModalTable() {
    const sc = getScenario();
    const rows = ensureExamItems(sc);
    const revealedCount = rows.filter(r => r.revealed).length;
    if (el.examProgressNote) {
      el.examProgressNote.textContent = revealedCount > 0
        ? `${revealedCount} data pemeriksaan telah dibuka`
        : 'Belum ada data dibuka — sebutkan pemeriksaan yang diminta';
    }
    const grouped = [];
    const map = new Map();
    rows.forEach(r => {
      if (!map.has(r.category)) {
        const g = { title: r.category, items: [] };
        map.set(r.category, g);
        grouped.push(g);
      }
      map.get(r.category).items.push(r);
    });
    const body = el.examModalBody;
    photoContent.replaceChildren();
    body.innerHTML = '';
    grouped.forEach(g => {
      const revealedItems = g.items.filter(it => it.revealed);
      const allOpen = g.items.length > 0 && revealedItems.length === g.items.length;

      const card = document.createElement('div');
      card.className = 'exam-modal-card' + (revealedItems.length ? ' has-revealed' : '');

      const head = document.createElement('div');
      head.className = 'exam-modal-card-head';

      const title = document.createElement('span');
      title.textContent = g.title;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-ghost btn-sm';
      btn.textContent = allOpen ? 'Tutup' : 'Minta Data';
      btn.addEventListener('click', () => {
        if (allOpen) {
          if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
          g.items.forEach(it => {
            it.revealed = false;
            if (typeof it.catIdx === 'number') state.revealedExams[sc.id][it.catIdx] = false;
          });
          renderExams();
          renderExamModalTable();
        } else {
          const toReveal = g.items.filter(it => !it.revealed);
          revealAndSpeakExamItems(toReveal);
        }
      });

      head.appendChild(title);
      head.appendChild(btn);
      card.appendChild(head);

      // Spoiler-free: render body ONLY once at least one item in this category is requested
      if (revealedItems.length > 0) {
        const content = document.createElement('div');
        content.className = 'exam-modal-card-body';

        // Active-recall Dermatology Image Gate (ksi-01..ksi-04):
        // Show photo FIRST, hold UKK/text key until participant interprets it!
        const isDermaCat = !!DERMA_IMAGES[sc.id] && /status lokalis|khusus kulit/i.test(g.title);
        const keyUnlocked = !isDermaCat || !!state.dermaKeyUnlocked[sc.id];

        if (isDermaCat) {
          const dCard = document.createElement('div');
          dCard.className = 'derma-exam-card';
          const pBox = document.createElement('div');
          pBox.className = 'derma-photo-box';
          const pImg = document.createElement('img');
          pImg.src = DERMA_IMAGES[sc.id].img;
          pImg.alt = DERMA_IMAGES[sc.id].alt;
          pBox.appendChild(pImg);
          dCard.appendChild(pBox);

          if (!keyUnlocked) {
            const form = document.createElement('form');
            form.className = 'derma-interp-form';
            const fLbl = document.createElement('label');
            fLbl.textContent = 'Interpretasikan lesi kulit ini terlebih dahulu (lokasi, batas, warna, efloresensi/UKK):';
            const fNote = document.createElement('p');
            fNote.className = 'interp-locked-note';
            fNote.textContent = 'Kunci jawaban akan terbuka setelah Anda menulis atau menyebutkan interpretasi (bisa lewat kolom ini atau suara).';
            const ta = document.createElement('textarea');
            ta.placeholder = 'Tulis interpretasi foto kulit';
            ta.value = state.dermaUserInput[sc.id] || '';
            ta.addEventListener('input', () => { state.dermaUserInput[sc.id] = ta.value; });
            ta.id = 'derma-interpretation';
            fLbl.htmlFor = ta.id;
            const acts = document.createElement('div');
            acts.className = 'derma-interp-actions';
            const subBtn = document.createElement('button');
            subBtn.type = 'submit';
            subBtn.className = 'btn-primary btn-sm';
            subBtn.textContent = 'Kirim Interpretasi & Buka Kunci';
            const unlockNow = (txt) => {
              state.dermaUserInput[sc.id] = (txt || '').trim();
              state.dermaKeyUnlocked[sc.id] = true;
              if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
              state.revealedExams[sc.id][revealedItems[0].catIdx] = true;
              finishPhotoInterpretation(revealedItems[0]);
            };
            form.addEventListener('submit', (e) => {
              e.preventDefault();
              if (!ta.value.trim()) {
                ta.focus();
                return;
              }
              unlockNow(ta.value);
            });
            acts.appendChild(subBtn);
            form.appendChild(fLbl);
            form.appendChild(fNote);
            form.appendChild(ta);
            form.appendChild(acts);
            dCard.appendChild(form);
          } else {
            if (state.dermaUserInput[sc.id]) {
              const uBox = document.createElement('div');
              uBox.className = 'derma-user-answer';
              uBox.innerHTML = '<strong>Interpretasi Anda:</strong> ' + escapeHtml(state.dermaUserInput[sc.id]);
              dCard.appendChild(uBox);
            }
            const kBadge = document.createElement('span');
            kBadge.className = 'interp-key-badge';
            kBadge.textContent = '✓ Kunci Jawaban Status Lokalis Terbuka';
            dCard.appendChild(kBadge);
          }
          content.appendChild(dCard);
        }

        // Spoiler-free: do NOT mount dermatology key items into DOM until unlocked
        if (!(isDermaCat && !keyUnlocked)) {
          const ul = document.createElement('ul');
          ul.className = 'exam-revealed-list';
          revealedItems.forEach(item => {
            const li = document.createElement('li');
            li.id = 'row-' + item.id;
            li.className = 'exam-revealed-item' + (state.lastFlashedExamId === item.id ? ' exam-row-flash' : '');
            const lbl = document.createElement('span');
            lbl.className = 'exam-revealed-label';
            lbl.textContent = item.label;
            li.appendChild(lbl);
            const valWrap = document.createElement('span');
            valWrap.className = 'exam-revealed-val';

            const otoPics = getOtoscopyPicsForItem(sc, item);
            if (otoPics.length > 0) {
              if (!state.otoKeyUnlocked[sc.id]) state.otoKeyUnlocked[sc.id] = {};
              if (!state.otoUserInput[sc.id]) state.otoUserInput[sc.id] = {};
              const otoUnlocked = !!state.otoKeyUnlocked[sc.id][item.id];

              const pWrap = document.createElement('div');
              pWrap.className = 'otoscopy-preview-wrap';
              otoPics.forEach(pic => {
                const fig = document.createElement('figure');
                fig.className = 'otoscopy-figure';
                const im = document.createElement('img');
                im.src = pic.data.img;
                im.alt = 'Temuan ' + pic.ear;
                const cap = document.createElement('figcaption');
                cap.textContent = pic.ear;
                if (otoUnlocked && pic.data && pic.data.label) {
                  const ab = document.createElement('span');
                  ab.className = 'oto-atlas-badge';
                  ab.textContent = `#${pic.num} ${pic.data.label}`;
                  cap.appendChild(ab);
                }
                fig.appendChild(im);
                fig.appendChild(cap);
                pWrap.appendChild(fig);
              });
              valWrap.appendChild(pWrap);

              if (!otoUnlocked) {
                const oBox = document.createElement('div');
                oBox.className = 'oto-interp-box';
                const form = document.createElement('form');
                form.className = 'derma-interp-form';
                const fLbl = document.createElement('label');
                const earText = otoPics.map(p => p.ear).join(' & ');
                fLbl.textContent = `Interpretasikan gambaran otoskopi ${earText} terlebih dahulu:`;
                const fNote = document.createElement('p');
                fNote.className = 'interp-locked-note';
                fNote.textContent = 'Sebutkan atau tulis temuan (liang telinga, membran timpani, warna, refleks cahaya, bulging/perforasi/serumen) untuk membuka kunci jawaban.';
                const ta = document.createElement('textarea');
                ta.placeholder = 'Tulis interpretasi foto otoskopi';
                ta.id = 'oto-interpretation-' + item.id;
                fLbl.htmlFor = ta.id;
                ta.value = state.otoUserInput[sc.id][item.id] || '';
                ta.addEventListener('input', () => { state.otoUserInput[sc.id][item.id] = ta.value; });
                const acts = document.createElement('div');
                acts.className = 'derma-interp-actions';
                const subBtn = document.createElement('button');
                subBtn.type = 'submit';
                subBtn.className = 'btn-primary btn-sm';
                subBtn.textContent = 'Kirim Interpretasi & Buka Kunci';
                const unlockOtoNow = (txt) => {
                  state.otoUserInput[sc.id][item.id] = (txt || '').trim();
                  state.otoKeyUnlocked[sc.id][item.id] = true;
                  if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
                  state.revealedExams[sc.id][item.catIdx] = true;
                  finishPhotoInterpretation(item);
                };
                form.addEventListener('submit', (e) => {
                  e.preventDefault();
                  if (!ta.value.trim()) {
                    ta.focus();
                    return;
                  }
                  unlockOtoNow(ta.value);
                });
                acts.appendChild(subBtn);
                form.appendChild(fLbl);
                form.appendChild(fNote);
                form.appendChild(ta);
                form.appendChild(acts);
                oBox.appendChild(form);
                valWrap.appendChild(oBox);
              } else {
                const userOto = state.otoUserInput[sc.id][item.id];
                if (userOto) {
                  const uBox = document.createElement('div');
                  uBox.className = 'derma-user-answer';
                  uBox.style.marginTop = '8px';
                  uBox.innerHTML = '<strong>Interpretasi Anda:</strong> ' + escapeHtml(userOto);
                  valWrap.appendChild(uBox);
                }
                const kBadge = document.createElement('span');
                kBadge.className = 'interp-key-badge';
                kBadge.style.marginTop = '8px';
                kBadge.textContent = '✓ Kunci Jawaban Otoskopi Terbuka';
                valWrap.appendChild(kBadge);
                const keyTxt = document.createElement('div');
                keyTxt.style.marginTop = '4px';
                keyTxt.textContent = item.value;
                valWrap.appendChild(keyTxt);
              }
            } else {
              valWrap.textContent = item.value;
            }
            li.appendChild(valWrap);
            ul.appendChild(li);
          });
          content.appendChild(ul);
        }
        if (photoItems.some(item => g.items.includes(item))) {
          if (!isDermaCat) {
            for (const row of content.querySelectorAll('.exam-revealed-item')) {
              if (!photoItems.some(item => row.id === 'row-' + item.id)) row.remove();
            }
          }
          photoContent.appendChild(content);
        } else {
          card.appendChild(content);
        }
      }

      body.appendChild(card);
    });

    if (showOtoAtlasInModal) {
      const atlasCard = document.createElement('div');
      atlasCard.className = 'exam-modal-card';
      const aHead = document.createElement('div');
      aHead.className = 'exam-modal-card-head';
      aHead.textContent = 'Atlas Referensi Otoskopi (1–12)';
      atlasCard.appendChild(aHead);
      const grid = document.createElement('div');
      grid.className = 'otoscopy-atlas-grid';
      for (let i = 1; i <= 12; i++) {
        const entry = OTOSCOPY_ATLAS[String(i)];
        if (!entry) continue;
        const cell = document.createElement('div');
        cell.className = 'otoscopy-atlas-item';
        const img = document.createElement('img');
        img.src = entry.img;
        img.alt = `${i}. ${entry.label}`;
        const sp = document.createElement('span');
        sp.innerHTML = `<strong>${i}.</strong> ${escapeHtml(entry.label)}`;
        cell.appendChild(img);
        cell.appendChild(sp);
        grid.appendChild(cell);
      }
      atlasCard.appendChild(grid);
      body.appendChild(atlasCard);
    }
  }

  function formatForSpeechIndonesian(value) {
    const spokenVal = String(value || '')
      .replace(/(\d+)\s*\/\s*(\d+)\s*mmHg/gi, '$1 per $2 milimeter air raksa')
      .replace(/(\d+)\s*x\s*\/\s*menit/gi, '$1 kali per menit')
      .replace(/°C/g, ' derajat Celsius')
      .replace(/(\d),(\d)/g, '$1 koma $2')
      .replace(/\(\s*-\s*\/\s*-\s*\)/g, 'negatif bilateral')
      .replace(/\(\s*\+\s*\/\s*\+\s*\)/g, 'positif bilateral')
      .replace(/\(\s*-\s*\)/g, 'negatif')
      .replace(/\(\s*\+\s*\)/g, 'positif')
      .replace(/SpO2/gi, 'saturasi oksigen')
      .replace(/CRT/g, 'pengisian kapiler')
      .replace(/KGB/g, 'kelenjar getah bening')
      .replace(/IMT/g, 'indeks massa tubuh')
      .replace(/TB/g, 'tinggi badan')
      .replace(/BB/g, 'berat badan');
    return spokenVal;
  }

  function updateExaminerIndicator(mode, text) {
    const avatarWrap = document.getElementById('examinerAvatarWrap');
    const eq = document.getElementById('examinerEq');
    if (avatarWrap) {
      avatarWrap.classList.remove('connecting', 'listening', 'speaking');
      if (mode === 'connecting' || mode === 'listening' || mode === 'speaking') {
        avatarWrap.classList.add(mode);
      }
    }
    if (eq) eq.classList.toggle('active', mode === 'speaking' || mode === 'connecting');
    if (el.examinerDot) {
      el.examinerDot.classList.remove('listening', 'speaking');
      if (mode === 'listening') el.examinerDot.classList.add('listening');
      if (mode === 'speaking') el.examinerDot.classList.add('speaking');
    }
    if (el.examinerStatusText && text) el.examinerStatusText.textContent = text;
    if (el.examMicToggleBtn) {
      el.examMicToggleBtn.textContent = state.examListening ? 'Jeda mikrofon' : 'Aktifkan mikrofon';
    }
  }

  function createLiveSocket(auth) {
    const wsUrl = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(auth.token);
    return new WebSocket(wsUrl);
  }

  function sendSetup(ws, auth, chosenVoice, instruction) {
    ws.send(JSON.stringify({
      setup: {
        model: `models/${auth.model}`,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: chosenVoice } }
          }
        },
        systemInstruction: { parts: [{ text: instruction }] },
        inputAudioTranscription: {},
        outputAudioTranscription: {}
      }
    }));
  }

  let examiner = null;
  let examinerMuted = false;
  try { examinerMuted = localStorage.getItem('osce_exam_muted') === '1'; } catch {}
  const soundButton = document.getElementById('examSoundToggle');
  function updateExamSound() {
    soundButton.textContent = examinerMuted ? 'Nyalakan suara' : 'Matikan suara';
    soundButton.setAttribute('aria-pressed', String(examinerMuted));
  }
  updateExamSound();
  soundButton.addEventListener('click', () => {
    examinerMuted = !examinerMuted;
    try { localStorage.setItem('osce_exam_muted', examinerMuted ? '1' : '0'); } catch {}
    updateExamSound();
    if (examinerMuted) {
      clearQueuedAudio();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    }
  });

  function endExamConnection() {
    const current = examiner;
    examiner = null;
    if (!current) return;
    clearTimeout(current.timeout);
    if (photoTranscriptTimer) { clearTimeout(photoTranscriptTimer); photoTranscriptTimer = null; }
    current.abort.abort();
    current.ws?.close();
    clearQueuedAudio();
  }

  function examStatus(message) {
    updateExaminerIndicator(state.examListening ? 'listening' : 'idle', message ||
      (state.examListening ? 'Penguji mendengarkan…' : 'Mikrofon dijeda.'));
  }

  function examinerFailed(message) {
    endExamConnection();
    state.examListening = false;
    examStatus(message);
  }

  async function connectExaminer() {
    endExamConnection();
    const current = { abort: new AbortController(), ready: false, pending: [] };
    examiner = current;
    const scenarioId = getScenario().id;
    updateExaminerIndicator('connecting', 'Menghubungkan penguji…');
    try {
      prepareOutput();
      if (!state.micStream) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        if (examiner !== current) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        state.micStream = stream;
      }
      if (!state.inputCtx) startMicStreaming();
      await state.inputCtx.resume();
    } catch {
      if (examiner === current) examinerFailed('Periksa izin mikrofon lalu aktifkan kembali.');
      return;
    }

    async function attempt(model) {
      if (examiner !== current) return;
      if (!model) return examinerFailed('Penguji belum tersambung. Aktifkan kembali mikrofon untuk mencoba lagi.');
      let auth;
      try {
        const response = await fetch(SITE_CONFIG.tokenEndpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'examiner', scenarioId, model }),
          signal: AbortSignal.any([current.abort.signal, AbortSignal.timeout(12000)])
        });
        if (examiner !== current) return;
        if (response.status === 429 && !current.waited) {
          current.waited = true;
          const delay = Math.min(16, Number(response.headers.get('Retry-After')) || 15);
          examStatus('Menyambungkan ulang dalam ' + delay + ' detik…');
          current.timeout = setTimeout(() => attempt(model), delay * 1000);
          return;
        }
        auth = await response.json();
        if (!response.ok) {
          if (examiner === current) examinerFailed(voiceIssue('Gemini', auth.error));
          return;
        }
        if (examiner !== current) return;
        if (!auth.instruction || !auth.token?.startsWith('auth_tokens/') ||
            liveModels.indexOf(auth.model) < liveModels.indexOf(model)) throw new Error();
        current.ws = createLiveSocket(auth);
      } catch {
        if (examiner === current) examinerFailed('Koneksi penguji gagal. Aktifkan kembali mikrofon untuk mencoba lagi.');
        return;
      }
      const ws = current.ws;
      const active = () => current === examiner && current.ws === ws;
      const retry = () => {
        if (!active()) return;
        clearTimeout(current.timeout);
        current.ws = null;
        current.ready = false;
        ws.close();
        clearQueuedAudio();
        examStatus('Menyambungkan ulang penguji…');
        attempt(liveModels[liveModels.indexOf(auth.model) + 1]);
      };
      current.timeout = setTimeout(retry, 15000);
      ws.onclose = ws.onerror = retry;
      ws.onopen = () => {
        if (active()) sendSetup(ws, auth, auth.voice, auth.instruction);
      };
      let question = '';
      let answer = '';
      let photoTurn = false;
      ws.binaryType = 'arraybuffer';
      ws.onmessage = event => {
        if (!active()) return;
        const msg = JSON.parse(typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data));
        if (msg.error) return retry();
        if (msg.setupComplete) {
          clearTimeout(current.timeout);
          current.ready = true;
          examStatus();
          for (const text of current.pending.splice(0)) sendExamText(text);
          return;
        }
        const turn = msg.serverContent;
        if (!turn) return;
        if (turn.interrupted) {
          clearQueuedAudio();
          if (photoTranscriptTimer) { clearTimeout(photoTranscriptTimer); photoTranscriptTimer = null; }
          question = answer = '';
          photoTurn = false;
        }
        const chunkText = turn.inputTranscription?.text || '';
        if (chunkText) question += chunkText;
        // Use Gemini's transcription during photo interpretation, without playing its reply.
        photoTurn ||= photoDialog.open;
        if (photoTurn && chunkText && isMeaningfulPhotoAnswer(question) && hasLockedPhotoOpen()) {
          if (photoTranscriptTimer) clearTimeout(photoTranscriptTimer);
          const flushPhotoAnswer = () => {
            photoTranscriptTimer = null;
            if (!active() || !photoDialog.open || !hasLockedPhotoOpen()) return;
            const spoken = question.trim();
            if (!spoken) return;
            question = '';
            processExamRequest(spoken, true);
          };
          photoTranscriptTimer = setTimeout(flushPhotoAnswer, 900);
        }
        if (!photoTurn) {
          answer += turn.outputTranscription?.text || '';
          if (answer) updateExaminerIndicator('speaking', answer);
          for (const part of turn.modelTurn?.parts || []) {
            if (!examinerMuted && part.inlineData?.mimeType?.startsWith('audio/')) queuePcmAudio(part.inlineData.data);
          }
        }
        if (turn.turnComplete) {
          if (photoTranscriptTimer) { clearTimeout(photoTranscriptTimer); photoTranscriptTimer = null; }
          flushPreBuffer();
          state.receivingAudio = false;
          if (question.trim()) processExamRequest(question, true);
          if (!active()) return;
          examStatus(photoTurn ? '' : answer.trim());
          question = answer = '';
          photoTurn = false;
        }
      };
    }
    await attempt(state.liveModel || liveModels[0]);
  }

  function sendExamText(text) {
    if (!examiner) return;
    if (!examiner.ready) {
      examiner.pending.push(text);
      return;
    }
    if (examiner.ws.readyState === WebSocket.OPEN) {
      examiner.ws.send(JSON.stringify({ realtimeInput: { text } }));
    }
  }

  function playExamDoneChime() {
    try {
      prepareChime();
      const ctx = chimeContext;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const start = ctx.currentTime + 0.02;
      // Crisp, warm two-note confirmation chime ("ding-ting!")
      const notes = [
        { offset: 0.0, freq: 783.99, dur: 0.28, gain: 0.12 },  // G5
        { offset: 0.11, freq: 1046.50, dur: 0.55, gain: 0.15 } // C6
      ];
      notes.forEach(n => {
        const at = start + n.offset;
        const end = at + n.dur;
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const g = ctx.createGain();
        const gOver = ctx.createGain();
        osc.type = 'sine';
        over.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, at);
        over.frequency.setValueAtTime(n.freq * 2, at);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(n.gain, at + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        gOver.gain.setValueAtTime(0.0001, at);
        gOver.gain.linearRampToValueAtTime(n.gain * 0.22, at + 0.01);
        gOver.gain.exponentialRampToValueAtTime(0.0001, at + n.dur * 0.65);
        osc.connect(g).connect(ctx.destination);
        over.connect(gOver).connect(ctx.destination);
        osc.start(at);
        over.start(at);
        osc.stop(end + 0.04);
        over.stop(end + 0.04);
      });
    } catch (_) {}
  }

  function showExamDoneCheckmark() {
    playExamDoneChime();
    document.querySelectorAll('.exam-done-overlay').forEach(n => n.remove());
    const ov = document.createElement('div');
    ov.className = 'exam-done-overlay';
    ov.setAttribute('role', 'status');
    ov.setAttribute('aria-live', 'polite');
    ov.innerHTML = '<div class="exam-done-card"><span class="exam-done-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span>Pemeriksaan sudah selesai</span></div>';
    document.body.appendChild(ov);
    if (examDoneOverlayTimer) clearTimeout(examDoneOverlayTimer);
    examDoneOverlayTimer = setTimeout(() => {
      examDoneOverlayTimer = null;
      ov.remove();
    }, 2300);
  }

  function stopExamRecognition() {
    state.examListening = false;
    if (state.examRecognition) {
      try { state.examRecognition.onend = null; state.examRecognition.stop(); } catch (_) {}
      state.examRecognition = null;
    }
    if (!state.isExaminerSpeaking) {
      updateExaminerIndicator('idle', 'Mic penguji dijeda. Klik "Mulai Mic Penguji" atau ketik permintaan.');
    }
  }

  function startExamRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      state.examListening = false;
      updateExaminerIndicator('idle', 'Browser ini belum mendukung SpeechRecognition. Silakan ketik permintaan atau klik tombol Minta.');
      return;
    }
    if (state.examRecognition) {
      stopExamRecognition();
      return;
    }
    if (state.isExaminerSpeaking) return;
    const rec = new SR();
    rec.lang = 'id-ID';
    rec.continuous = true;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    state.examRecognition = rec;
    state.examListening = true;
    updateExaminerIndicator('listening', 'Mendengarkan permintaan pemeriksaan dokter...');
    rec.onresult = (evt) => {
      if (!state.examModalOpen || state.isExaminerSpeaking) return;
      for (let i = evt.resultIndex; i < evt.results.length; i++) {
        if (evt.results[i].isFinal) {
          const phrase = (evt.results[i][0].transcript || '').trim();
          if (phrase) processExamRequest(phrase);
        }
      }
    };
    rec.onerror = (evt) => {
      if (evt.error === 'not-allowed') {
        state.examListening = false;
        state.examRecognition = null;
        updateExaminerIndicator('idle', 'Izin mikrofon belum aktif. Ketik permintaan atau klik tombol Minta.');
      }
    };
    rec.onend = () => {
      if (state.examRecognition !== rec) return;
      state.examRecognition = null;
      if (state.examModalOpen && state.examListening && !state.isExaminerSpeaking) {
        setTimeout(() => { if (state.examModalOpen && state.examListening && !state.isExaminerSpeaking) startExamRecognition(); }, 300);
      } else {
        state.examListening = false;
        updateExaminerIndicator('idle', 'Mic penguji berhenti. Klik "Mulai Mic Penguji" untuk lanjut bicara.');
      }
    };
    try { rec.start(); } catch (_) {
      state.examListening = false;
      state.examRecognition = null;
    }
  }

  let examinerSpeechTurn = 0;
  async function speakExaminer(text, resumeMicAfter) {
    if (state.liveExam) {
      examStatus(text);
      return;
    }
    const turn = ++examinerSpeechTurn;
    const shouldResume = !!resumeMicAfter;
    if (state.examRecognition) {
      try { state.examRecognition.onend = null; state.examRecognition.stop(); } catch (_) {}
      state.examRecognition = null;
    }
    state.isExaminerSpeaking = true;
    updateExaminerIndicator('speaking', text);
    const finish = () => {
      if (turn !== examinerSpeechTurn) return;
      state.isExaminerSpeaking = false;
      state.lastPlaybackEndedAt = Date.now();
      if (state.examModalOpen && shouldResume && state.examListening) {
        setTimeout(() => {
          if (turn === examinerSpeechTurn && state.examModalOpen && state.examListening && !state.isExaminerSpeaking) startExamRecognition();
        }, 420);
      } else if (state.examModalOpen) {
        updateExaminerIndicator('idle', text);
      }
    };
    if (examinerMuted || !('speechSynthesis' in window)) { finish(); return; }
    try {
      if (state.recognition) {
        try { state.recognition.stop(); } catch (_) {}
        state.recognition = null;
        if (el.pushTalkBtn) el.pushTalkBtn.textContent = 'Bicara (Mode Browser)';
      }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'id-ID';
      u.rate = 0.92;
      u.pitch = 0.70; // Deep male OSCE examiner voice
      const synth = window.speechSynthesis;
      if (!synth.getVoices().length) {
        await new Promise(resolve => {
          const done = () => { clearTimeout(t); synth.removeEventListener('voiceschanged', done); resolve(); };
          const t = setTimeout(done, 700);
          synth.addEventListener('voiceschanged', done);
        });
      }
      if (turn !== examinerSpeechTurn) return;
      const voices = synth.getVoices();
      const idVoices = voices.filter(v => (v.lang || '').toLowerCase().startsWith('id'));
      const deepMale = idVoices.find(v => /\b(ardi|andika|male|pria|laki)\b/i.test(v.name))
        || idVoices.find(v => !/female|wanita|perempuan|gadis|siti/i.test(v.name))
        || idVoices[0];
      if (deepMale) u.voice = deepMale;
      u.onend = finish;
      u.onerror = finish;
      synth.speak(u);
    } catch (_) { finish(); }
  }

  function revealAndSpeakExamItems(items, fromMic = false) {
    if (!items || !items.length) return;
    const sc = getScenario();
    if (!state.otoKeyUnlocked[sc.id]) state.otoKeyUnlocked[sc.id] = {};
    const lockedDerma = !state.dermaKeyUnlocked[sc.id] && items.some(it => isDermaStatusLokalisItem(sc, it));
    const lockedOtoItems = items.filter(it => isOtoscopyGatedItem(sc, it) && !state.otoKeyUnlocked[sc.id][it.id]);
    if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
    items.forEach(item => {
      item.requested = true;
      item.revealed = true;
      const itemIsLockedDerma = lockedDerma && isDermaStatusLokalisItem(sc, item);
      const itemIsLockedOto = isOtoscopyGatedItem(sc, item) && !state.otoKeyUnlocked[sc.id][item.id];
      if (!itemIsLockedDerma && !itemIsLockedOto) state.revealedExams[sc.id][item.catIdx] = true;
    });
    renderExams();
    photoItems = items.filter(item => isDermaStatusLokalisItem(sc, item) || isOtoscopyGatedItem(sc, item));
    if (!photoItems.length && photoDialog.open) photoDialog.close();
    state.lastFlashedExamId = items[items.length - 1].id;
    renderExamModalTable();
    if (photoItems.length) {
      document.getElementById('examPhotoTitle').textContent = DERMA_IMAGES[sc.id] ? 'Foto kulit' : 'Foto otoskopi';
      clearPhotoTimers();
      if (!photoDialog.open) {
        photoDialog.classList.remove('is-returning');
        if (state.liveExam) clearQueuedAudio();
        photoDialog.showModal();
      }
      photoDialog.scrollTop = 0;
    }
    const firstRow = document.getElementById('row-' + items[0].id);
    if (firstRow && !photoDialog.open) {
      if (examScrollTimer) clearTimeout(examScrollTimer);
      examScrollTimer = setTimeout(() => {
        examScrollTimer = null;
        if (state.examModalOpen && !photoDialog.open) firstRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
    if (!fromMic && !photoItems.length) {
      if (state.liveExam) sendExamText(items.map(item => item.label).join(', '));
      else speakExaminer(items.map(item => formatForSpeechIndonesian(item.value)).join(' '), true);
    }
    if (examFlashTimer) clearTimeout(examFlashTimer);
    examFlashTimer = setTimeout(() => {
      examFlashTimer = null;
      state.lastFlashedExamId = null;
      items.forEach(it => {
        const elRow = document.getElementById('row-' + it.id);
        if (elRow) elRow.classList.remove('exam-row-flash');
      });
    }, 1800);
  }

  function processExamRequest(rawPhrase, fromMic = false) {
    const q = normalizeSpeechText(rawPhrase);
    if (!q || photoDialog.classList.contains('is-returning')) return;
    // Allow closing by voice if doctor says "sudahi pemeriksaan"
    if (/\b(pemeriksaan\s+(?:nya\s+)?(?:sudah|udah|telah)?\s*selesai|sudahi\s+pemeriksaan|selesai\s+pemeriksaan|cukup\s+pemeriksaan|pemeriksaan\s+cukup|kembali\s+ke\s+pasien|lanjut\s+edukasi)\b/.test(q)) {
      closeExamModalAndResume(true);
      return;
    }
    const sc = getScenario();
    const rows = ensureExamItems(sc);

    const photos = requestedPhotos(sc, q);
    const asking = /\b(minta|tolong|tampilkan|tunjukkan|lihatkan|mohon|bagaimana|mana|buka|boleh|ulang|perlihatkan)\b/.test(q);
    const lockedPhotoOpen = hasLockedPhotoOpen(sc);

    // If a locked photo popup is currently open, accept ANY substantive answer (right or wrong) immediately!
    if (lockedPhotoOpen && !asking && isMeaningfulPhotoAnswer(rawPhrase)) {
      if (DERMA_IMAGES[sc.id] && !state.dermaKeyUnlocked[sc.id]) {
        const revealedDermaItems = rows.filter(it => it.revealed && isDermaStatusLokalisItem(sc, it));
        if (revealedDermaItems.length > 0) {
          state.dermaUserInput[sc.id] = rawPhrase.trim();
          state.dermaKeyUnlocked[sc.id] = true;
          if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
          state.revealedExams[sc.id][revealedDermaItems[0].catIdx] = true;
          finishPhotoInterpretation(revealedDermaItems[0]);
          return;
        }
      }
      if (!state.otoKeyUnlocked[sc.id]) state.otoKeyUnlocked[sc.id] = {};
      if (!state.otoUserInput[sc.id]) state.otoUserInput[sc.id] = {};
      const lockedRevealedOto = photoItems.filter(it => it.revealed && isOtoscopyGatedItem(sc, it) && !state.otoKeyUnlocked[sc.id][it.id]);
      if (lockedRevealedOto.length > 0) {
        let targets = lockedRevealedOto;
        const side = /\b(kanan|ad|dekstra)\b/.test(q) ? 'kanan' : /\b(kiri|as|sinistra)\b/.test(q) ? 'kiri' : '';
        if (side) {
          const filtered = lockedRevealedOto.filter(it => it.label.toLowerCase().includes(side));
          if (filtered.length) targets = filtered;
        }
        if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
        targets.forEach(it => {
          state.otoUserInput[sc.id][it.id] = rawPhrase.trim();
          state.otoKeyUnlocked[sc.id][it.id] = true;
          state.revealedExams[sc.id][it.catIdx] = true;
        });
        finishPhotoInterpretation(targets[0]);
        return;
      }
    }

    const interpreting = DERMA_IMAGES[sc.id] ? looksLikeDermaInterpretation(q) : looksLikeOtoscopyInterpretation(q);
    if (photos.length && (!photoDialog.open || (asking && !interpreting))) {
      revealAndSpeakExamItems(photos, fromMic);
      return;
    }

    // Match individual requested items strictly one-by-one (do not reveal all at once)
    const matched = [];
    rows.forEach(item => {
      const hit = item.keywords.some(k => {
        const nk = normalizeSpeechText(k);
        if (!nk) return false;
        if (nk.length <= 2) return new RegExp(`\\b${nk}\\b`).test(q);
        return q.includes(nk);
      });
      if (hit) matched.push(item);
    });

    if (/otoskop|membran timpani/.test(q)) {
      const side = /\b(kanan|ad|dekstra)\b/.test(q) ? 'kanan' : /\b(kiri|as|sinistra)\b/.test(q) ? 'kiri' : '';
      if (side) {
        const ear = matched.filter(row => /otoskop/i.test(row.label) && row.label.toLowerCase().includes(side));
        if (ear.length) matched.splice(0, matched.length, ...ear);
      }
    }
    // Auto-unlock Dermatology key if photo is already revealed & participant gives interpretation
    if (DERMA_IMAGES[sc.id] && !state.dermaKeyUnlocked[sc.id]) {
      const revealedDermaItems = rows.filter(it => it.revealed && isDermaStatusLokalisItem(sc, it));
      if (photoDialog.open && !asking && revealedDermaItems.length > 0 && looksLikeDermaInterpretation(q)) {
        state.dermaUserInput[sc.id] = rawPhrase.trim();
        state.dermaKeyUnlocked[sc.id] = true;
        if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
        state.revealedExams[sc.id][revealedDermaItems[0].catIdx] = true;
        finishPhotoInterpretation(revealedDermaItems[0]);
        return;
      }
    }

    // Auto-unlock Otoscopy key if image is already revealed & participant gives interpretation
    if (!state.otoKeyUnlocked[sc.id]) state.otoKeyUnlocked[sc.id] = {};
    if (!state.otoUserInput[sc.id]) state.otoUserInput[sc.id] = {};
    const lockedRevealedOto = photoItems.filter(it => it.revealed && isOtoscopyGatedItem(sc, it) && !state.otoKeyUnlocked[sc.id][it.id]);
    if (photoDialog.open && !asking && lockedRevealedOto.length && looksLikeOtoscopyInterpretation(q)) {
      let targets = lockedRevealedOto;
      const side = /\b(kanan|ad|dekstra)\b/.test(q) ? 'kanan' : /\b(kiri|as|sinistra)\b/.test(q) ? 'kiri' : '';
      if (!side && lockedRevealedOto.length > 1 && !/bilateral|kedua|keduanya/.test(q)) {
        showToast('Sebutkan telinga kanan atau kiri saat menginterpretasikan foto.');
        return;
      }
      if (side) {
        const filtered = lockedRevealedOto.filter(it => it.label.toLowerCase().includes(side));
        if (!filtered.length && lockedRevealedOto.some(it => /kanan|kiri/i.test(it.label))) return;
        if (filtered.length) targets = filtered;
      }
      if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
      targets.forEach(it => {
        state.otoUserInput[sc.id][it.id] = rawPhrase.trim();
        state.otoKeyUnlocked[sc.id][it.id] = true;
        state.revealedExams[sc.id][it.catIdx] = true;
      });
      finishPhotoInterpretation(targets[0]);
      return;
    }

    if (DERMA_IMAGES[sc.id] && /status lokalis|lesi|ruam|eff?loresensi|ukk|pemeriksaan kulit/.test(q)) {
      revealAndSpeakExamItems(rows.filter(item => isDermaStatusLokalisItem(sc, item)), fromMic);
      return;
    }
    if (fromMic && (!matched.length || matched.length > 3)) return;
    if (matched.length === 0) {
      speakExaminer(
        'Silakan sebutkan pemeriksaan yang ingin diminta secara spesifik ya, Dok.',
        true
      );
      return;
    }

    // If a broad keyword matched > 2 rows in TTV, guide doctor to ask one by one
    if (matched.length > 3 && /\b(semua|ttv|tanda vital|fisik|head to toe)\b/.test(q)) {
      speakExaminer(
        'Mohon sebutkan satu per satu ya, Dok.',
        true
      );
      return;
    }

    revealAndSpeakExamItems(matched.slice(0, 3), fromMic);
  }

  function openExamModal() {
    if (state.examModalOpen) return;
    state.examModalOpen = true;
    state.awaitingExamConsent = false;
    // Clear patient queued audio so examiner & patient voices never overlap
    clearQueuedAudio();
    if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (_) {} }
    if (state.recognition) {
      try { state.recognition.stop(); } catch (_) {}
      state.recognition = null;
    }
    renderExamModalTable();
    el.examModal.classList.add('open');
    document.body.classList.add('modal-open');
    state.liveExam = location.protocol !== 'file:';
    state.examListening = !state.muted;
    state.liveDoctorBuffer = state.livePatientBuffer = '';
    if (state.liveExam) {
      if (state.examListening || state.micStream) connectExaminer();
      else examStatus();
      return;
    }
    speakExaminer('Mode pemeriksaan fisik dibuka, Dok. Silakan sebutkan data pemeriksaan yang ingin diminta satu per satu.', true);
  }

  function closeExamModalAndResume(announce = true) {
    if (!state.examModalOpen) return;
    state.examModalOpen = false;
    clearPhotoTimers();
    photoItems = [];
    if (photoDialog.open) photoDialog.close();
    endExamConnection();
    if (state.liveExam && !state.liveReady && !state.ws) cleanupMedia();
    state.liveExam = false;
    examinerSpeechTurn++;
    stopExamRecognition();
    if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (_) {} }
    state.isExaminerSpeaking = false;
    state.lastPlaybackEndedAt = Date.now();
    el.examModal.classList.remove('open');
    if (!el.doneModal.classList.contains('open')) document.body.classList.remove('modal-open');

    if (announce) {
      const sc = getScenario();
      const rows = ensureExamItems(sc);
      const checkedLabels = rows.filter(r => r.revealed).map(r => r.label);
      addMessage(
        'system',
        checkedLabels.length
          ? `Pemeriksaan fisik selesai (${checkedLabels.length} item diminta: ${checkedLabels.join(', ')}). Lanjut ke mode voice bersama pasien.`
          : 'Pemeriksaan fisik ditutup. Lanjut ke mode voice bersama pasien.'
      );
      el.stageCaption.textContent = 'Pemeriksaan fisik selesai. Silakan lanjut menjelaskan diagnosis dan edukasi kepada pasien.';
      showExamDoneCheckmark();
      showToast('Kembali ke mode voice pasien.');
    }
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
        const catRows = ensureExamItems(sc).filter(row => row.catIdx === idx);
        const hasLockedDermaCat = DERMA_IMAGES[sc.id] && /status lokalis|khusus kulit/i.test(ex.title) && !state.dermaKeyUnlocked[sc.id];
        if (!state.otoKeyUnlocked[sc.id]) state.otoKeyUnlocked[sc.id] = {};
        const hasLockedOtoCat = catRows.some(row => isOtoscopyGatedItem(sc, row) && !state.otoKeyUnlocked[sc.id][row.id]);
        if (!isOpen && (hasLockedDermaCat || hasLockedOtoCat)) {
          openExamModal();
          revealAndSpeakExamItems(catRows);
          return;
        }
        const nextOpen = !isOpen;
        state.revealedExams[sc.id][idx] = nextOpen;
        const rows = ensureExamItems(sc);
        rows.forEach(row => {
          if (row.catIdx !== idx) return;
          row.revealed = nextOpen;
          if (nextOpen) row.requested = true;
        });
        if (state.examModalOpen) renderExamModalTable();
        renderExams();
      });
      head.appendChild(title);
      head.appendChild(btn);
      card.appendChild(head);
      if (isOpen) {
        const body = document.createElement('div');
        body.className = 'exam-content';
        const ul = document.createElement('ul');
        ensureExamItems(sc).filter(row => row.catIdx === idx && row.revealed).forEach(row => {
          const li = document.createElement('li');
          const rowDermaLocked = isDermaStatusLokalisItem(sc, row) && !state.dermaKeyUnlocked[sc.id];
          const rowOtoLocked = isOtoscopyGatedItem(sc, row) && !(state.otoKeyUnlocked[sc.id] && state.otoKeyUnlocked[sc.id][row.id]);
          if (rowDermaLocked) {
            li.textContent = row.label + ': [Foto kulit siap diinterpretasikan — buka popup pemeriksaan untuk membuka kunci]';
          } else if (rowOtoLocked) {
            li.textContent = row.label + ': [Foto otoskopi siap diinterpretasikan — buka popup pemeriksaan untuk membuka kunci]';
          } else {
            li.textContent = row.label === row.value ? row.value : row.label + ': ' + row.value;
          }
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
        ? sc.differentials.map(d => `<li>${escapeHtml(cleanDiffText(d))}</li>`).join('')
        : '<li>Lihat catatan modul untuk diagnosis banding.</li>';
      el.keyContent.innerHTML = `
        <div class="key-block">
          <div class="key-head-row">
            <h3>Diagnosis Utama</h3>
            <span class="skdi-pill ${getSkdiMeta(sc.skdi).cls}" title="${escapeHtml(getSkdiMeta(sc.skdi).full)}">${escapeHtml(getSkdiMeta(sc.skdi).label)}</span>
          </div>
          <p><strong>${escapeHtml(sc.diagnosis)}</strong></p>
          <p class="skdi-note">${escapeHtml(getSkdiMeta(sc.skdi).desc)}</p>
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
          <p style="white-space:pre-line;line-height:1.5;">${escapeHtml(sc.management)}</p>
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
    if (role === 'doctor' && isLikelyEcho(clean)) {
      console.info('OSCE Live: Echo suppressed ->', clean);
      return;
    }
    if (role === 'patient') {
      state.lastPatientReply = clean;
      state.lastPatientReplyAt = Date.now();
      checkAndRevealDemographics(clean);
      if (/\bchristian\s*yu\b|\bdpr\s*ian\b/i.test(clean)) {
        triggerSuperstarEffect(getScenario());
      }
    }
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
      if (item.keys.some(k => matchesKeyword(lower, k))) {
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
    state.remainingSec = readDuration();
    state.sessionCompletedFlag = false;
    state.threeMinBellPlayed = false;
    state.awaitingExamConsent = false;
    state.lastPatientReply = '';
    state.lastPatientReplyAt = 0;
    state.revealedDemographics[id] = { genderAge: false, job: false, address: false };
    state.superstarTriggered[id] = false;
    delete state.examItems[id];
    state.revealedExams[id] = {};
    state.examAutoOpened[id] = false;
    state.dermaKeyUnlocked[id] = false;
    state.dermaUserInput[id] = '';
    state.otoKeyUnlocked[id] = {};
    state.otoUserInput[id] = {};
    if (state.examModalOpen) closeExamModalAndResume(false);
    updateTimerBadge();
    el.stageCaption.textContent = 'Skenario berganti. Tekan Mulai Konsultasi untuk berbicara dengan pasien.';
    renderScenarios();
    renderActiveScenario();
  }

  function readDuration() {
    if (el.durationSelect.value !== 'custom') return Number(el.durationSelect.value);
    return el.customDuration.validity.valid ? el.customDuration.valueAsNumber * 60 : 0;
  }

  function lockDuration(locked) {
    el.durationSelect.disabled = locked;
    el.customDuration.disabled = locked;
  }

  function updateTimerBadge() {
    el.sessionTimer.textContent = !state.sessionActive && !readDuration() ? '–:–' : formatTimer(state.remainingSec);
    el.sessionTimer.classList.remove('warn', 'urgent');
    if (state.sessionActive) {
      if (state.remainingSec <= 30) el.sessionTimer.classList.add('urgent');
      else if (state.remainingSec <= 180) el.sessionTimer.classList.add('warn');
    }
  }

  function startTimer() {
    stopTimer();
    state.durationSec = readDuration();
    state.remainingSec = state.durationSec;
    state.timerSec = 0;
    state.sessionCompletedFlag = false;
    state.threeMinBellPlayed = false;
    lockDuration(true);
    updateTimerBadge();
    const started = Date.now();
    state.timerHandle = setInterval(() => {
      state.timerSec = Math.floor((Date.now() - started) / 1000);
      state.remainingSec = Math.max(0, state.durationSec - state.timerSec);
      updateTimerBadge();
      if (state.durationSec > 180 && !state.threeMinBellPlayed && state.remainingSec <= 180 && state.remainingSec > 0) {
        state.threeMinBellPlayed = true;
        playOsceBell();
        showToast('Bell OSCE: Sisa waktu 3 menit!');
        addMessage('system', '🔔 Bell OSCE berbunyi — sisa waktu stasi 3 menit.');
      }
      if (state.remainingSec <= 0) {
        stopTimer();
        finishAnamnesis('timeout');
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerHandle) { clearInterval(state.timerHandle); state.timerHandle = null; }
    lockDuration(false);
  }

  let lastEvalSummary = null;

  // Unlock on the user's click so a timeout can play the same cue as manual completion.
  let chimeContext;
  function prepareChime() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!chimeContext || chimeContext.state === 'closed') chimeContext = new Audio();
      if (chimeContext.state === 'suspended') chimeContext.resume().catch(() => {});
    } catch { chimeContext = null; }
  }

  function playFinishChime() {
    const ctx = chimeContext;
    if (ctx?.state !== 'running') return;
    const start = ctx.currentTime + 0.02;
    // C major arpeggio with a soft attack and a longer final note.
    [523.25, 659.25, 783.99, 1046.50].forEach((frequency, i) => {
      const at = start + i * 0.115;
      const end = at + (i === 3 ? 0.65 : 0.34);
      const note = ctx.createOscillator();
      const gain = ctx.createGain();
      note.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.075, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      note.connect(gain).connect(ctx.destination);
      note.start(at);
      note.stop(end);
    });
  }

  // Long resonant dual-tone OSCE bell ("tengg... tongg...") for 3-minute warning.
  function playOsceBell() {
    try {
      prepareChime();
      const ctx = chimeContext;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const start = ctx.currentTime + 0.03;
      const strikes = [
        { offset: 0.0, freq: 659.25, dur: 1.9, gain: 0.16 },  // "tengg"
        { offset: 0.85, freq: 523.25, dur: 2.5, gain: 0.18 }  // "tongg" (panjang)
      ];
      strikes.forEach(s => {
        const at = start + s.offset;
        const end = at + s.dur;
        const harmonics = [
          { mult: 1.0, amp: 1.0 },
          { mult: 2.0, amp: 0.38 },
          { mult: 2.756, amp: 0.22 },
          { mult: 4.07, amp: 0.10 }
        ];
        harmonics.forEach(h => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(s.freq * h.mult, at);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(s.gain * h.amp, at + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, end);
          osc.connect(g).connect(ctx.destination);
          osc.start(at);
          osc.stop(end + 0.05);
        });
      });
    } catch (_) {}
  }

  function finishAnamnesis(reason) {
    if (state.sessionCompletedFlag) return;
    state.sessionCompletedFlag = true;
    if (state.examModalOpen) closeExamModalAndResume(false);
    state.awaitingExamConsent = false;
    state.threeMinBellPlayed = false;
    const usedSec = state.timerSec;
    if (state.sessionActive) stopSession(false);

    const sc = getScenario();
    const evalRes = evaluateChecklist(sc);
    const { covered, missed, missedCritical, scorePct, doneCount, totalItems } = evalRes;
    const mustSayHit = isMustSayRevealed(sc);
    saveScenarioResult(sc.id, scorePct, usedSec);
    renderScenarios();

    lastEvalSummary = { sc, covered, missed, missedCritical, scorePct, usedSec, mustSayHit, reason };

    el.doneTitle.textContent = reason === 'timeout' ? 'Waktu Stasi Habis' : 'Sesi Anamnesis Selesai';
    el.doneSubtitle.textContent = reason === 'timeout'
      ? `Hitung mundur selesai untuk skenario ${sc.patientName}. Tulis dulu dugaan diagnosis Anda sebelum kunci dibuka.`
      : `Sesi bersama ${sc.patientName} selesai. Tulis dulu dugaan diagnosis Anda untuk latihan active recall.`;
    el.doneTimeUsed.textContent = formatTimer(usedSec);
    el.doneScore.textContent = `${doneCount}/${totalItems} (${scorePct}%)`;

    el.guessDxInput.value = '';
    el.guessDdxInput.value = '';
    el.recallForm.hidden = false;
    el.evalResults.hidden = true;
    el.doneModal.classList.add('open');
    document.body.classList.add('modal-open');
    el.guessDxInput.focus({preventScroll: true});
    el.doneModal.querySelector('.completion-layout').scrollTop = 0;
    el.doneModal.querySelector('.modal').scrollTop = 0;
    playFinishChime();
  }

  function revealModalEvaluation() {
    if (!lastEvalSummary) return;
    const { sc, covered, missed, missedCritical, mustSayHit } = lastEvalSummary;
    const userDx = el.guessDxInput.value.trim();
    const userDdxRaw = el.guessDdxInput.value.trim();
    const userSummary = [
      userDx ? `Utama: ${userDx}` : 'Utama: (tidak diisi)',
      userDdxRaw ? `Banding: ${userDdxRaw.replace(/\n+/g, ', ')}` : ''
    ].filter(Boolean).join(' · ');

    el.doneUserDx.textContent = userSummary;
    el.doneDiagnosis.textContent = sc.diagnosis;
    el.doneDifferentials.innerHTML = sc.differentials.length
      ? sc.differentials.map(d => `<li>${escapeHtml(cleanDiffText(d))}</li>`).join('')
      : '<li>Lihat catatan modul untuk diagnosis banding.</li>';

    el.mustSayPill.textContent = mustSayHit ? 'Sudah terungkap di percakapan' : 'Belum terungkap jelas';
    el.mustSayPill.className = 'must-say-pill ' + (mustSayHit ? 'hit' : 'miss');
    el.doneMustSay.textContent = `"${sc.mustSay}"`;

    if (el.doneCritAlert) {
      el.doneCritAlert.hidden = false;
      if (missedCritical && missedCritical.length) {
        el.doneCritAlert.className = 'crit-alert';
        el.doneCritAlert.textContent = 'Poin kritis terlewat: ' + missedCritical.join('; ');
      } else {
        el.doneCritAlert.className = 'crit-alert ok';
        el.doneCritAlert.textContent = 'Poin kritis / red flag khusus kasus sudah tergali.';
      }
    }
    const examRows = ensureExamItems(sc);
    const requestedExams = examRows.filter(r => r.requested);
    const sumText = document.getElementById('doneExamSummaryText');
    const sumList = document.getElementById('doneExamSummaryList');
    if (sumText && sumList) {
      sumText.textContent = requestedExams.length
        ? `${requestedExams.length}/${examRows.length} item pemeriksaan diminta selama sesi ini.`
        : `Belum ada item pemeriksaan yang diminta (${examRows.length} tersedia di stasi ini).`;
      sumList.innerHTML = requestedExams.length
        ? requestedExams.map(r => `<li><strong>${escapeHtml(r.label)}</strong>: ${escapeHtml(r.value)}</li>`).join('')
        : '';
    }

    el.doneBreakdown.textContent = [
      `Sudah tergali (${covered.length}):`,
      covered.length ? covered.map(x => '- ' + x).join('\n') : '- Belum ada poin tercatat.',
      '',
      `Perlu dilengkapi (${missed.length}):`,
      missed.length ? missed.map(x => '- ' + x).join('\n') : '- Semua poin utama sudah tercakup!'
    ].join('\n');

    el.recallForm.hidden = true;
    el.evalResults.hidden = false;
    el.doneSubtitle.textContent = `Berikut perbandingan diagnosis dan ringkasan anamnesis untuk ${sc.patientName}.`;
    state.keyUnlocked = true;
    renderKey();
  }

  function startVisualizer() {
    const canvas = el.audioCanvas;
    const ctx = canvas.getContext('2d');
    const freqBuf = new Uint8Array(64);
    let phase = 0;
    let changedAt = 0;
    const waveform = new Uint8Array(128);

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
      // Only animate the patient from their output, never from the doctor's microphone.
      let speaking = state.isSpeakingSim && Math.sin(phase) > -0.5;
      if (state.playbackAnalyser && state.activeSources.length && state.playbackCtx.state === 'running') {
        state.playbackAnalyser.getByteTimeDomainData(waveform);
        speaking = waveform.some(sample => Math.abs(sample - 128) > 5);
      }
      const now = performance.now();
      if (!portrait.hidden && now - changedAt > 85) {
        const open = speaking && !reduceMotion.matches;
        if (portrait.classList.contains('talking') !== open) {
          portrait.classList.toggle('talking', open);
          changedAt = now;
        }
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

  function prepareOutput() {
    if (!state.playbackCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      state.playbackCtx = new AC();
      state.playbackAnalyser = state.playbackCtx.createAnalyser();
      state.playbackAnalyser.fftSize = 128;
      state.playbackAnalyser.connect(state.playbackCtx.destination);
      state.nextPlayTime = state.playbackCtx.currentTime;
    }
    const ctx = state.playbackCtx;
    const sync = () => {
      if (state.playbackCtx === ctx) resumeAudio.hidden = ctx.state === 'running';
    };
    ctx.onstatechange = sync;
    sync();
    if (ctx.state !== 'running') ctx.resume().then(sync, sync);
  }

  resumeAudio.addEventListener('click', () => {
    if (state.playbackCtx) prepareOutput();
    state.inputCtx?.resume().catch(() => {});
  });

  function scheduleAudioBuffer(audioBuf) {
    if (!state.playbackCtx || !state.playbackAnalyser) return;
    const src = state.playbackCtx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(state.playbackAnalyser);
    // Schedule contiguous PCM chunks on the audio clock, with generous adaptive headroom (0.35s–0.85s).
    const now = state.playbackCtx.currentTime;
    if (state.receivingAudio && state.nextPlayTime <= now) {
      state.audioLead = Math.min(0.85, state.audioLead + 0.10);
    }
    const startAt = state.nextPlayTime > now ? state.nextPlayTime : now + state.audioLead;
    state.receivingAudio = true;
    src.start(startAt);
    state.nextPlayTime = startAt + audioBuf.duration;
    state.activeSources.push(src);
    src.onended = () => {
      src.disconnect();
      if (!state.activeSources.includes(src)) return;
      state.activeSources = state.activeSources.filter(x => x !== src);
      if (state.activeSources.length === 0 && state.preBufferQueue.length === 0) {
        state.lastPlaybackEndedAt = Date.now();
        if (state.engine === 'eleven' && !state.examModalOpen) state.receivingAudio = false;
        if (state.sessionActive && !state.examModalOpen) {
          el.stageCaption.textContent = 'Mendengarkan dokter... silakan bertanya.';
        }
      }
    };
  }

  function flushPreBuffer() {
    if (state.preBufferTimer) {
      clearTimeout(state.preBufferTimer);
      state.preBufferTimer = null;
    }
    if (!state.preBufferQueue.length) return;
    const pending = state.preBufferQueue;
    state.preBufferQueue = [];
    state.preBufferDur = 0;
    pending.forEach(buf => scheduleAudioBuffer(buf));
  }

  function queuePcmAudio(base64Str, sampleRate = 24000) {
    if (!state.playbackCtx) return;
    const bin = atob(base64Str);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const int16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;

    const audioBuf = state.playbackCtx.createBuffer(1, float32.length, sampleRate);
    audioBuf.copyToChannel(float32, 0);

    // Pre-buffer the start of a new utterance (~280ms or max 220ms wait) so initial words don't stutter.
    const isFreshUtterance = state.activeSources.length === 0 && !state.receivingAudio;
    if (isFreshUtterance || state.preBufferQueue.length > 0) {
      state.preBufferQueue.push(audioBuf);
      state.preBufferDur += audioBuf.duration;
      if (state.preBufferDur >= 0.28 || state.preBufferQueue.length >= 3) {
        flushPreBuffer();
      } else if (!state.preBufferTimer) {
        state.preBufferTimer = setTimeout(flushPreBuffer, 220);
      }
      return;
    }
    scheduleAudioBuffer(audioBuf);
  }

  function clearQueuedAudio() {
    if (state.preBufferTimer) {
      clearTimeout(state.preBufferTimer);
      state.preBufferTimer = null;
    }
    state.preBufferQueue = [];
    state.preBufferDur = 0;
    state.receivingAudio = false;
    state.activeSources.forEach(src => { try { src.stop(); } catch (_) {} });
    state.activeSources = [];
    if (state.playbackCtx) state.nextPlayTime = state.playbackCtx.currentTime;
  }

  const elevenMode = location.origin === 'https://codex-osce-eleven.abanggfaisall.pages.dev'
    && new URLSearchParams(location.search).get('suara') === 'eleven';
  if (elevenMode) {
    document.querySelector('.osce-subtitle').textContent =
      'Uji suara pasien ElevenLabs. Penguji dan suara cadangan menggunakan Gemini. Gunakan data simulasi saja.';
  }
  const elevenElaraVoiceId = 'v0BDBRzkDfMWBTyRzQZr';
  const elevenVoices = {
    female: { young: elevenElaraVoiceId, adult: 'OZ0L6eISlOejga3XjDFt', mature: 'WQP7cQUF5aAS6Axh5yaa', senior: 'BFd5oBc2DDna33pSi4Gf' },
    male: { young: '7QN34D2r3hCNwbOYIeK0', adult: 'ktkP7Nsj67dw2zcplQYt', mature: 'gOupLcAkjEnguROwi4oS', senior: '6WwXjDDEMyNmFG95zycZ' }
  };

  let elevenIssue = '';
  function voiceIssue(provider, code) {
    const reasons = {
      missing_key: 'API key belum tersedia di Preview',
      limit_unavailable: 'Cloudflare gagal memeriksa batas sesi',
      upstream: 'Cloudflare tidak dapat menjangkau layanan suara',
      request: 'format permintaan sesi tidak sesuai',
      scenario: 'skenario belum tersedia di server',
      address: 'Cloudflare tidak dapat memeriksa alamat koneksi',
      provider: 'layanan menolak permintaan sesi',
      missing_agent: 'Agent ID belum tersedia di Preview',
      agent: 'cek ID Pasien OSCE dan pastikan API key berasal dari workspace yang sama',
      agent_lookup: 'ID agen tidak ditemukan dan API key tidak bisa membaca daftar agen',
      origin: 'gunakan tautan cabang Preview',
      provider_key: 'API key ditolak',
      provider_denied: 'izin API ditolak',
      provider_restriction: 'akses API dibatasi',
      provider_quota: 'batas penggunaan tercapai',
      provider_billing: 'periksa tagihan layanan',
      rate_limit: 'tunggu 15 detik sebelum mencoba lagi',
      limit: 'tunggu 15 detik sebelum mencoba lagi',
      response: 'tautan sesi tidak valid',
      audio: 'atur input PCM 16 kHz dan output PCM',
      socket: 'koneksi suara terputus',
      setup: 'agent menolak konfigurasi sesi',
      timeout: 'waktu koneksi habis',
      access: 'masuk kembali ke Cloudflare Access'
    };
    return provider + ' — ' + (Object.hasOwn(reasons, code) ? reasons[code] : 'gagal membuka sesi') + '.';
  }

  async function startElevenSession() {
    const id = ++sessionId;
    const sc = getScenario();
    const voiceId = sc.id === 'kms-07' ? elevenElaraVoiceId : elevenVoices[sc.gender][sc.speakerAgeGroup];
    state.engine = 'eleven';
    state.liveReady = false;
    updateEngineControls();
    setStatus('connecting', 'Menghubungkan ElevenLabs…');
    el.startSessionBtn.textContent = 'Batalkan';
    let ws, timeout, outputRate, consentTimer;
    let pendingText = '';
    let lastReply;
    const active = () => id === sessionId && state.engine === 'eleven' && (!ws || ws === state.ws);
    function fallback(reason = 'socket', status) {
      clearTimeout(timeout);
      clearTimeout(consentTimer);
      if (!active()) return;
      state.ws = null;
      state.liveReady = false;
      ws?.close();
      if (!state.examModalOpen) clearQueuedAudio();
      elevenIssue = voiceIssue('ElevenLabs', reason) + (status ? ' (HTTP ' + status + ')' : '');
      showToast(elevenIssue + ' Beralih ke Gemini.');
      startGeminiLiveSession();
    }
    try {
      prepareOutput();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (!active()) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      state.micStream = stream;
    } catch {
      if (active()) {
        stopSession();
        showToast('Periksa izin mikrofon dan mulai lagi.');
      }
      return;
    }
    try {
      const res = await fetch('/api/eleven-live-session', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: sc.id }), signal: AbortSignal.timeout(10000)
      });
      if (res.redirected) return fallback('access');
      const payload = await res.json();
      if (!res.ok) {
        const status = Number.isInteger(payload.status) ? payload.status : res.status;
        return fallback(payload.error, status);
      }
      const { signedUrl } = payload;
      if (!active()) return;
      ws = new WebSocket(signedUrl);
      state.ws = ws;
    } catch { return fallback(); }
    timeout = setTimeout(() => fallback('timeout'), 15000);
    ws.onclose = event => fallback(event.code === 1008 ? 'setup' : 'socket');
    ws.onopen = () => {
      if (!active()) return;
      ws.send(JSON.stringify({
        type: 'conversation_initiation_client_data',
        dynamic_variables: { skenario: sc.systemPrompt, salam: state.greeting },
        conversation_config_override: { tts: { voice_id: voiceId } }
      }));
    };
    ws.sendDoctorText = text => {
      pendingText = text;
      ws.send(JSON.stringify({ type: 'user_message', text }));
    };
    function waitForConsentAudio() {
      if (!active() || state.examModalOpen || !state.awaitingExamConsent) return;
      if (state.activeSources.length || state.preBufferQueue.length) {
        consentTimer = setTimeout(waitForConsentAudio, 200);
        return;
      }
      state.examAutoOpened[sc.id] = true;
      openExamModal();
    }
    ws.onmessage = event => {
      if (!active()) return;
      try {
        const m = JSON.parse(event.data);
        if (m.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', event_id: m.ping_event.event_id }));
          return;
        }
        if (m.type === 'error') return fallback('setup');
        if (m.type === 'conversation_initiation_metadata') {
          if (state.liveReady) return;
          const meta = m.conversation_initiation_metadata_event;
          const rate = /^pcm_(16000|22050|24000|32000|44100|48000)$/.exec(meta.agent_output_audio_format);
          if (!rate || meta.user_input_audio_format !== 'pcm_16000') return fallback('audio');
          outputRate = Number(rate[1]);
          clearTimeout(timeout);
          if (!state.inputCtx) startMicStreaming();
          state.liveReady = state.sessionActive = true;
          setStatus('live', 'ElevenLabs aktif');
          notice(voiceId === elevenElaraVoiceId ? 'ElevenLabs aktif · Suara yang diminta: Elara' : 'ElevenLabs aktif');
          el.startSessionBtn.textContent = 'Akhiri Sesi';
          el.startSessionBtn.className = 'btn-danger';
          el.muteBtn.disabled = el.finishNowBtn.disabled = false;
          el.stageCaption.textContent = 'Pasien tersambung. Silakan mulai anamnesis.';
          startTimer();
          addMessage('system', 'Sesi dimulai bersama ' + sc.speakerLabel + '.');
          return;
        }
        if (!state.liveReady || state.examModalOpen) return;
        if (m.type === 'interruption') {
          clearTimeout(consentTimer);
          clearQueuedAudio();
        } else if (m.type === 'audio') {
          queuePcmAudio(m.audio_event.audio_base_64, outputRate);
        } else if (m.type === 'user_transcript') {
          const text = m.user_transcription_event.user_transcript.trim();
          const duplicate = pendingText === text;
          pendingText = '';
          if (!text || duplicate || isLikelyEcho(text)) return;
          addMessage('doctor', text);
          if (!showRequestedPhoto(text) && isPhysicalExamRequest(text)) state.awaitingExamConsent = true;
        } else if (m.type === 'agent_response') {
          const reply = m.agent_response_event.agent_response.trim();
          if (!reply) return;
          addMessage('patient', reply);
          lastReply = state.transcript.at(-1);
          if (state.awaitingExamConsent && isPatientAgreement(reply) && !state.examAutoOpened[sc.id]) {
            clearTimeout(consentTimer);
            consentTimer = setTimeout(waitForConsentAudio, 600);
          }
        } else if (m.type === 'agent_response_correction' && lastReply) {
          const correction = m.agent_response_correction_event;
          if (lastReply.text === correction.original_agent_response) {
            lastReply.text = correction.corrected_agent_response;
            state.lastPatientReply = lastReply.text;
            renderTranscript();
          }
        }
      } catch { fallback(); }
    };
  }

  async function startGeminiLiveSession() {
    const id = ++sessionId;
    const sc = getScenario();
    state.audioLead = 0.35;
    state.engine = 'gemini-live';
    updateEngineControls();
    setStatus('connecting', 'Menghubungkan…');
    el.startSessionBtn.disabled = true;
    notice(elevenIssue);
    try { prepareOutput(); } catch {
      stopSession();
      showToast('Audio live tidak tersedia. Beralih ke mode browser.');
      startBrowserSimSession();
      return;
    }
    const payload = { scenarioId: sc.id, model: adminModel };
    if (adminVoice !== 'auto') payload.adminVoice = adminVoice;
    await connectLive(id, sc, payload);
  }

  function useBrowserFallback(reason = 'socket') {
    cleanupMedia();
    resumeAudio.hidden = true;
    el.startSessionBtn.disabled = false;
    el.muteBtn.disabled = true;
    showToast('Beralih ke suara browser.');
    startBrowserSimSession();
    notice([elevenIssue, voiceIssue('Gemini', reason)].filter(Boolean).join(' '));
  }

  async function connectLive(id, sc, payload) {
    if (id !== sessionId) return;
    setStatus('connecting', 'Menghubungkan…');
    el.stageCaption.textContent = 'Menyambungkan suara pasien…';
    el.startSessionBtn.disabled = false;
    if (!state.sessionActive) el.startSessionBtn.textContent = 'Batalkan';
    let auth;
    const requestToken = () => fetch(SITE_CONFIG.tokenEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(10000)
    });
    try {
      let res = await requestToken();
      if (id !== sessionId) return;
      if (res.status === 429 && res.headers.has('Retry-After')) {
        const wait = Math.min(16, Number(res.headers.get('Retry-After')) || 15);

        for (let left = wait; left > 0; left--) {
          el.stageCaption.textContent = 'Sesi baru akan tersambung dalam ' + left + ' detik…';
          await new Promise(resolve => setTimeout(resolve, 1000));
          if (id !== sessionId) return;
        }

        res = await requestToken();
      }
      auth = await res.json();
      if (id !== sessionId) return;
      // A provider_quota response means the server already tried the entire suffix.
      const quota = auth?.error?.status === 'RESOURCE_EXHAUSTED' || auth?.status === 'RESOURCE_EXHAUSTED';
      if (quota || (res.status === 429 && !res.headers.has('Retry-After') && auth?.error !== 'provider_quota')) {
        const next = liveModels[liveModels.indexOf(payload.model) + 1];
        if (next) return connectLive(id, sc, { ...payload, model: next });
      }
      if (!res.ok) throw new Error('token');
      if (!auth.token?.startsWith('auth_tokens/') || liveModels.indexOf(auth.model) < liveModels.indexOf(payload.model) || !auth.voice) throw new Error('token');
    } catch {
      if (id !== sessionId) return;
      useBrowserFallback(auth?.error || 'connection');
      return;
    }
    if (id !== sessionId) return;
    try {
      if (!state.micStream) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        if (id !== sessionId) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        state.micStream = stream;
      }
    } catch {
      if (id !== sessionId) return;
      stopSession();
      setStatus('error', 'Mikrofon tidak tersedia');
      el.stageCaption.textContent = 'Periksa izin mikrofon di browser, lalu mulai lagi.';
      return;
    }
    const chosenVoice = auth.voice === 'auto' ? sc.defaultVoice : auth.voice;
    let ws;
    let ready = false;
    let failed = false;
    let setupTimeout;
    const fallback = () => {
      if (failed || id !== sessionId || (ws && state.ws !== ws)) return;
      failed = true;
      clearTimeout(setupTimeout);
      state.liveReady = false;
      state.ws = null;
      ws?.close();
      state.receivingAudio = false;
      if (ready) {
        if (state.liveDoctorBuffer.trim()) {
          addMessage('doctor', state.liveDoctorBuffer);
        }
        const partial = state.livePatientBuffer.replace(/\[SESI_SELESAI\]/g, '').trim();
        if (partial) addMessage('patient', partial);
        state.liveDoctorBuffer = state.livePatientBuffer = '';
      }
      const next = liveModels[liveModels.indexOf(auth.model) + 1];
      if (!next) return useBrowserFallback();
      connectLive(id, sc, { ...payload, model: next });
    };
    try { ws = createLiveSocket(auth); } catch { fallback(); return; }
    setupTimeout = setTimeout(fallback, 15000);
    state.liveReady = false;
    state.ws = ws;
    state.liveDoctorBuffer = '';
    state.livePatientBuffer = '';

    ws.onopen = () => {
      if (state.ws !== ws) return;
      sendSetup(ws, auth, chosenVoice, sc.systemPrompt);
    };

    // Synchronous decoding keeps binary frames ordered, including turnComplete.
    ws.binaryType = 'arraybuffer';
    const decoder = new TextDecoder();
    ws.onmessage = evt => {
      const textData = typeof evt.data === 'string' ? evt.data : decoder.decode(evt.data);
      let msg;
      try { msg = JSON.parse(textData); } catch (_) { return; }

      if (state.ws !== ws) return;
      if (msg.error || msg.code === 429 || msg.status === 'RESOURCE_EXHAUSTED') return fallback();
      if (msg.setupComplete && !ready) {
        ready = true;
        clearTimeout(setupTimeout);
        const continuing = state.sessionActive;
        try { if (!state.inputCtx) startMicStreaming(); } catch { fallback(); return; }
        state.sessionActive = true;
        state.liveReady = true;
        state.liveModel = auth.model;
        console.info('OSCE Live', auth.model);
        setStatus('live', 'Gemini Live Aktif');
        if (elevenIssue) notice(elevenIssue + ' Pasien kini menggunakan Gemini Live.');
        el.startSessionBtn.textContent = 'Akhiri Sesi';
        el.startSessionBtn.className = 'btn-danger';
        el.muteBtn.disabled = false;
        el.finishNowBtn.disabled = false;
        el.stageCaption.textContent = continuing ? 'Tersambung kembali. Silakan lanjutkan.' : 'Terhubung. Pasien siap, silakan menyapa sebagai dokter.';
        if (!continuing) {
          startTimer();
          addMessage('system', 'Sesi dimulai bersama ' + sc.speakerLabel + '.');
          ws.send(JSON.stringify({
            realtimeInput: { text: `MULAI SESI. Ucapkan hanya "${state.greeting}" lalu tunggu dokter.` }
          }));
        }
        return;
      }

      if (ready && msg.serverContent && !state.examModalOpen) {
        const scMsg = msg.serverContent;
        if (scMsg.interrupted) {
          clearQueuedAudio();
          el.stageCaption.textContent = 'Pasien berhenti sejenak, silakan lanjutkan pertanyaan.';
        }
        if (scMsg.inputTranscription && scMsg.inputTranscription.text) {
          // Input transcripts can arrive after the patient's audio starts.
          state.liveDoctorBuffer += scMsg.inputTranscription.text;
        }
        if (scMsg.outputTranscription?.text) {
          state.livePatientBuffer += scMsg.outputTranscription.text;
          updateExpression(state.livePatientBuffer);
        }
        if (scMsg.modelTurn && Array.isArray(scMsg.modelTurn.parts)) {
          for (const part of scMsg.modelTurn.parts) {
            if (part.inlineData && part.inlineData.data && String(part.inlineData.mimeType || '').includes('audio')) {
              el.stageCaption.textContent = `${sc.speakerLabel} sedang berbicara...`;
              queuePcmAudio(part.inlineData.data);
            } else if (part.text && !scMsg.outputTranscription) {
              state.livePatientBuffer += part.text;
            }
          }
        }
        if (scMsg.turnComplete) {
          flushPreBuffer();
          state.receivingAudio = false;
          let doctorAskedExam = false;
          if (state.liveDoctorBuffer.trim()) {
            const docText = state.liveDoctorBuffer.trim();
            if (showRequestedPhoto(docText)) {
              addMessage('doctor', docText);
              return;
            }
            if (isPhysicalExamRequest(docText)) {
              state.awaitingExamConsent = true;
              doctorAskedExam = true;
            }
            addMessage('doctor', docText);
            state.liveDoctorBuffer = '';
          }
          if (state.livePatientBuffer.trim()) {
            const cleanReply = state.livePatientBuffer.replace(/\[SESI_SELESAI\]/g, '').trim();
            if (cleanReply) {
              addMessage('patient', cleanReply);
              if ((state.awaitingExamConsent || doctorAskedExam) && isPatientAgreement(cleanReply) && !state.examModalOpen && !state.examAutoOpened[sc.id]) {
                state.awaitingExamConsent = false;
                state.examAutoOpened[sc.id] = true;
                const delay = state.playbackCtx ? Math.max(400, (state.nextPlayTime - state.playbackCtx.currentTime) * 1000 + 250) : 900;
                setTimeout(() => { if (id === sessionId && state.sessionActive && !state.examModalOpen) openExamModal(); }, delay);
              }
            }
            state.livePatientBuffer = '';
          }
        }
      }
    };

    ws.onerror = fallback;
    ws.onclose = fallback;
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
      const inExam = state.examModalOpen;
      const socket = inExam ? examiner?.ws : state.ws;
      if (socket?.readyState !== WebSocket.OPEN) return;
      if (inExam) {
        if (!examiner.ready || !state.examListening) return;
      } else if (!state.liveReady || !state.sessionActive || state.muted || state.isSpeakingSim) return;
      // Keep loudspeaker playback out of both microphone paths.
      const playbackActive = state.preBufferQueue.length > 0 || state.receivingAudio
        || state.activeSources.length > 0
        || (state.playbackCtx && state.playbackCtx.currentTime < state.nextPlayTime + 0.35);
      if (playbackActive) return;
      if (Date.now() - state.lastPlaybackEndedAt < 650) return;

      const down = resampleTo16k(e.inputBuffer.getChannelData(0), state.inputCtx.sampleRate);
      const data = float32ToBase64Pcm16(down);
      if (!inExam && state.engine === 'eleven') {
        socket.send(JSON.stringify({ user_audio_chunk: data }));
        return;
      }
      socket.send(JSON.stringify({
        realtimeInput: { audio: { data, mimeType: 'audio/pcm;rate=16000' } }
      }));
    };
  }

  function startBrowserSimSession() {
    const continuing = state.sessionActive;
    state.engine = 'browser-sim';
    updateEngineControls();
    const sc = getScenario();
    state.sessionActive = true;
    setStatus('fallback', 'Mode browser');
    notice(location.protocol === 'file:'
      ? 'Salinan evaluasi offline. Suara mengikuti dukungan browser dan perangkat ini.'
      : 'Gemini Live belum tersambung. Suara cadangan mengikuti perangkat ini.');
    el.startSessionBtn.textContent = 'Akhiri Sesi';
    el.startSessionBtn.className = 'btn-danger';
    el.pushTalkBtn.disabled = false;
    el.finishNowBtn.disabled = false;
    el.pushTalkBtn.textContent = 'Bicara (Mode Browser)';
    el.stageCaption.textContent = 'Mode Uji Coba aktif. Klik "Bicara" atau ketik pertanyaan dokter.';
    if (continuing) return;
    startTimer();
    addMessage('system', `Mode Uji Coba Browser aktif untuk ${sc.speakerLabel}. Jawaban mengikuti skenario latihan.`);
    addMessage('patient', state.greeting);
    speakIndonesian(state.greeting, sc.gender);
  }

  function generateLocalReply(doctorText) {
    const sc = getScenario();
    const lower = doctorText.toLowerCase();
    const question = lower.replace(/^(?:selamat\s+)?(?:pagi|siang|sore|malam|halo|hai|assalamualaikum)\b[,\s]*/, '');
    if (/^(?:(?:bu|ibu|bapak|pak|mas|mbak|kak|adik|dek|dok)\b)?[\s.!?]*$/.test(question)) return 'Iya, Dok.';

    const answers = [];
    const companion = sc.isAllo && /\b(?:ibu|bu|bapak|pak|pendamping|anda)\b/.test(question)
      && !/pasien|anak|ayah|suami|bapak ibu/.test(question);
    if (/nama|identitas|dengan siapa|siapa (?:ini|anda|ibu|bapak)/.test(question) && !/nama (?:obat|penyakit)/.test(question)) {
      const rawName = companion ? sc.speakerLabel.split(' (')[0] : sc.patientName;
      const cleanName = sc.id === 'kms-01-ian' ? 'Christian Yu' : rawName.replace(/^(?:Tn|Ny|An|Nn|Sdr)\.\s*/, '');
      answers.push(cleanName);
    }
    if (/\b(?:umur|usia)\w*/.test(question)) answers.push(companion ? null : sc.demographics.match(/\d+\s*tahun/i)?.[0]);
    if (/pekerjaan|kerja apa|bekerja sebagai/.test(question)) answers.push(companion ? null : sc.demographics.split('·')[1]?.trim());
    if (/alamat|tinggal di|domisili/.test(question)) answers.push(companion ? null : sc.systemPrompt.match(/Alamat:\s*([^;\n]+)/i)?.[1]);
    if (answers.length) return answers.some(Boolean) ? answers.filter(Boolean).join(', ') + ', Dok.' : 'Maksudnya data pasien, Dok?';

    if (!/lokasi|di\s*mana|sebelah|bagian|sejak|kapan|berapa|durasi|keluhan lain|menjalar|seperti apa|skala|pencetus/.test(question)
        && /keluhannya|keluhan utama|apa keluhan|keluhan apa|yang (?:di)?rasakan|bisa (?:saya |kami )?bantu|^kenapa(?:[ ,?!.]|$)|ada apa|alasan datang|sakit apa|mengeluh apa/.test(question)) {
      return sc.briefComplaint;
    }
    if (/di\s*mana|lokasi|sebelah|bagian/.test(question)) {
      const locationRule = sc.simRules.find(rule => rule.keys.includes('lokasi'));
      if (locationRule) return locationRule.text;
    }
    if (/perkenalkan|saya (?:dokter|dr\.)/.test(question)) return 'Iya, Dok.';
    for (const rule of sc.simRules) {
      if (rule.keys.some(k => question.includes(k))) return rule.text;
    }
    return 'Bisa diperjelas lagi, Dok? Saya kurang paham maksud pertanyaannya, mungkin bisa ditanyakan soal sejak kapan, lokasi, rasa keluhan, obat, atau riwayat penyakit saya.';
  }

  let speechTurn = 0;
  async function speakIndonesian(text, gender) {
    updateExpression(text);
    const turn = ++speechTurn;
    const current = () => id === sessionId && turn === speechTurn;
    const id = sessionId;
    const unavailable = () => {
      if (!current()) return;
      state.isSpeakingSim = false;
      notice('Suara browser tidak tersedia. Baca transkrip atau akhiri sesi dan coba Gemini Live lagi.');
    };
    if (!('speechSynthesis' in window)) return unavailable();
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'id-ID';
      u.rate = 0.98;
      const synth = window.speechSynthesis;
      if (!synth.getVoices().length) {
        await new Promise(resolve => {
          const ready = () => {
            clearTimeout(timer);
            synth.removeEventListener('voiceschanged', ready);
            resolve();
          };
          const timer = setTimeout(ready, 800);
          synth.addEventListener('voiceschanged', ready);
        });
        if (!current()) return;
      }
      const voices = synth.getVoices();
      const idVoices = voices.filter(v => (v.lang || '').toLowerCase().startsWith('id'));
      if (idVoices.length > 0) {
        const preferred = idVoices.find(v =>
          gender === 'female' ? /female|wanita|perempuan|gadis|siti/i.test(v.name) : /\b(male|pria|laki|ardi|andika)\b/i.test(v.name)
        );
        u.voice = preferred || idVoices[0];
      }
      u.onstart = () => { if (current()) state.isSpeakingSim = true; };
      u.onend = () => { if (current()) state.isSpeakingSim = false; };
      u.onerror = e => { if (!['canceled', 'interrupted'].includes(e.error)) unavailable(); };
      window.speechSynthesis.speak(u);
    } catch { unavailable(); }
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
    if (state.engine !== 'browser-sim' && state.playbackCtx && (!state.liveReady || state.ws?.readyState !== WebSocket.OPEN)) {
      showToast('Tunggu hingga suara tersambung kembali.');
      return;
    }
    addMessage('doctor', clean);
    if (showRequestedPhoto(clean)) return;
    const askedExam = isPhysicalExamRequest(clean);
    if (askedExam) state.awaitingExamConsent = true;
    if (state.sessionActive && state.engine !== 'browser-sim' && state.ws && state.ws.readyState === WebSocket.OPEN) {
      if (state.engine === 'eleven') state.ws.sendDoctorText(clean);
      else state.ws.send(JSON.stringify({ realtimeInput: { text: clean } }));
      el.stageCaption.textContent = `${getScenario().speakerLabel} sedang menjawab...`;
      return;
    }
    const id = sessionId;
    const reply = askedExam
      ? 'Baik, Dok, silakan diperiksa.'
      : generateLocalReply(clean);
    setTimeout(() => {
      if (id !== sessionId) return;
      addMessage('patient', reply);
      speakIndonesian(reply, getScenario().gender);
      const curId = getScenario().id;
      if (askedExam && !state.examModalOpen && !state.examAutoOpened[curId]) {
        state.awaitingExamConsent = false;
        state.examAutoOpened[curId] = true;
        setTimeout(() => { if (id === sessionId && state.sessionActive && !state.examModalOpen) openExamModal(); }, 1100);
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
    if (state.examModalOpen) closeExamModalAndResume(false);
    clearExamUiTimers();
    clearQueuedAudio();
    sessionId++;
    el.startSessionBtn.disabled = false;
    stopTimer();
    cleanupMedia();
    portrait.classList.remove('talking');
    resumeAudio.hidden = true;
    notice();
    if (!fromClose && state.ws) { try { state.ws.close(1000, 'Session ended'); } catch (_) {} }
    state.ws = null;
    state.liveReady = false;
    state.sessionActive = false;
    state.muted = false;
    el.muteBtn.textContent = 'Matikan Mikrofon';
    setStatus('idle', '');
    el.startSessionBtn.textContent = 'Mulai Konsultasi';
    el.startSessionBtn.className = 'btn-primary';
    el.muteBtn.disabled = true;
    el.pushTalkBtn.disabled = true;
    el.finishNowBtn.disabled = true;
    el.pushTalkBtn.textContent = 'Bicara (Mode Browser)';
    el.stageCaption.textContent = 'Sesi diakhiri. Anda dapat membuka tab Kunci OSCE untuk evaluasi.';
  }

  function runLocalEvaluation() {
    const sc = getScenario();
    const { covered, missed, missedCritical, scorePct, doneCount, totalItems } = evaluateChecklist(sc);
    const lines = [
      `Skor Berbobot Anamnesis: ${doneCount}/${totalItems} poin (${scorePct}%)`,
      missedCritical.length ? `Perhatian — Kritis terlewat: ${missedCritical.join('; ')}` : 'Poin kritis / red flag kasus sudah tercakup.',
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

  document.querySelectorAll('.skdi-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      state.filterSkdi = chip.dataset.skdi;
      document.querySelectorAll('.skdi-chip').forEach(c => {
        const active = c === chip;
        c.classList.toggle('active', active);
        c.setAttribute('aria-pressed', String(active));
      });
      renderScenarios();
    });
  });

  el.searchScenarioInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderScenarios();
  });

  if (el.filterUnfinishedBtn) {
    el.filterUnfinishedBtn.addEventListener('click', () => {
      state.onlyUnfinished = !state.onlyUnfinished;
      el.filterUnfinishedBtn.classList.toggle('active', state.onlyUnfinished);
      el.filterUnfinishedBtn.setAttribute('aria-pressed', String(state.onlyUnfinished));
      renderScenarios();
    });
  }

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
    if (e.key === 'Escape' && !photoDialog.open) {
      closeResults();
      if (state.examModalOpen) closeExamModalAndResume(true);
    }
  });
  window.addEventListener('pagehide', () => stopSession());
  el.startSessionBtn.addEventListener('click', () => {
    if (state.sessionActive || state.playbackCtx) stopSession();
    else {
      if (!readDuration()) {
        el.customDuration.focus();
        showToast('Masukkan durasi 1–60 menit dalam bilangan bulat.');
        return;
      }
      elevenIssue = '';
      lockDuration(true);
      const hour = new Date().getHours();
      const period = hour < 4 || hour >= 18 ? 'malam' : hour < 11 ? 'pagi' : hour < 15 ? 'siang' : 'sore';
      state.greeting = 'Selamat ' + period + ', Dokter.';
      prepareChime();
      if (location.protocol === 'file:') startBrowserSimSession();
      else if (elevenMode) startElevenSession();
      else startGeminiLiveSession();
    }
  });

  el.muteBtn.addEventListener('click', () => {
    state.muted = !state.muted;
    el.muteBtn.textContent = state.muted ? 'Nyalakan Mikrofon' : 'Matikan Mikrofon';
    el.stageCaption.textContent = state.muted ? 'Mikrofon dijeda.' : 'Mendengarkan dokter... silakan bertanya.';
  });

  el.pushTalkBtn.addEventListener('click', triggerBrowserMicOnce);
  if (el.openExamModalBtn) el.openExamModalBtn.addEventListener('click', openExamModal);
  if (el.closeExamModalTopBtn) el.closeExamModalTopBtn.addEventListener('click', () => closeExamModalAndResume(true));
  if (el.endExamResumeBtn) el.endExamResumeBtn.addEventListener('click', () => closeExamModalAndResume(true));
  const toggleOtoAtlasBtn = document.getElementById('toggleOtoAtlasBtn');
  if (toggleOtoAtlasBtn) {
    toggleOtoAtlasBtn.addEventListener('click', () => {
      showOtoAtlasInModal = !showOtoAtlasInModal;
      toggleOtoAtlasBtn.textContent = showOtoAtlasInModal ? 'Tutup Atlas Otoskopi' : 'Atlas Otoskopi (1–12)';
      renderExamModalTable();
      if (showOtoAtlasInModal) {
        setTimeout(() => {
          const atlasEl = el.examModalBody.querySelector('.otoscopy-atlas-grid');
          if (atlasEl) atlasEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    });
  }
  if (el.examMicToggleBtn) {
    el.examMicToggleBtn.addEventListener('click', () => {
      if (state.liveExam) {
        state.examListening = !state.examListening;
        if (!examiner && state.examListening) connectExaminer();
        else {
          if (!state.examListening && examiner?.ready && examiner.ws.readyState === WebSocket.OPEN) {
            examiner.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
          }
          examStatus();
        }
        return;
      }
      if (state.examListening) stopExamRecognition();
      else startExamRecognition();
    });
  }
  if (el.examRequestForm) {
    el.examRequestForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = el.examRequestInput.value.trim();
      if (!val) return;
      el.examRequestInput.value = '';
      processExamRequest(val);
    });
  }
  el.finishNowBtn.addEventListener('click', () => finishAnamnesis('manual'));
  el.recallForm.addEventListener('submit', (e) => {
    e.preventDefault();
    revealModalEvaluation();
  });
  el.skipRecallBtn.addEventListener('click', revealModalEvaluation);

  el.clearChatBtn.addEventListener('click', () => {
    stopSession();
    state.transcript = [];
    state.keyUnlocked = false;
    renderKey();
    state.checkedItems[state.activeScenarioId] = {};
    state.examAutoOpened[state.activeScenarioId] = false;
    state.dermaKeyUnlocked[state.activeScenarioId] = false;
    state.dermaUserInput[state.activeScenarioId] = '';
    state.otoKeyUnlocked[state.activeScenarioId] = {};
    state.otoUserInput[state.activeScenarioId] = {};
    delete state.examItems[state.activeScenarioId];
    state.revealedExams[state.activeScenarioId] = {};
    state.awaitingExamConsent = false;
    state.lastPatientReply = '';
    state.lastPatientReplyAt = 0;
    state.revealedDemographics[state.activeScenarioId] = { genderAge: false, job: false, address: false };
    state.superstarTriggered[state.activeScenarioId] = false;
    renderDemographics();
    renderExams();
    state.timerSec = 0;
    state.remainingSec = readDuration();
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

  function previewDuration() {
    state.durationSec = readDuration();
    state.remainingSec = state.durationSec;
    updateTimerBadge();
  }
  el.durationSelect.addEventListener('change', () => {
    const custom = el.durationSelect.value === 'custom';
    el.customDuration.hidden = !custom;
    if (custom) el.customDuration.focus();
    previewDuration();
  });
  el.customDuration.addEventListener('input', previewDuration);

  function closeResults() {
    el.doneModal.classList.remove('open');
    if (!state.examModalOpen) document.body.classList.remove('modal-open');
  }
  el.closeDoneBtn.addEventListener('click', closeResults);
  el.doneModal.addEventListener('click', (e) => { if (e.target === el.doneModal) { closeResults(); } });
  if (el.examModal) el.examModal.addEventListener('click', (e) => { if (e.target === el.examModal) closeExamModalAndResume(true); });
  el.doneViewKeyBtn.addEventListener('click', () => {
    closeResults();
    const keyTab = document.querySelector('.sub-tab[data-tab="key"]');
    if (keyTab) keyTab.click();
  });
  el.doneRetryBtn.addEventListener('click', () => {
    closeResults();
    el.clearChatBtn.click();
  });
  el.doneNextBtn.addEventListener('click', () => {
    closeResults();
    el.randomBtn.click();
  });
  updateEngineControls();
  state.durationSec = readDuration();
  state.remainingSec = state.durationSec;
  updateTimerBadge();
  renderScenarios();
  renderActiveScenario();
  startVisualizer();

  if (new URLSearchParams(location.search).get('admin') === '1') openVoiceSettings();

  const notes = document.getElementById('releaseNotes');
  const notesButton = document.getElementById('showReleaseNotes');
  const release = notes.querySelector('time').dataset.release;
  const notesKey = 'osce_live_release_seen';
  const tipKey = 'osce_live_desktop_tip';
  const narrow = matchMedia('(width < 980px)');
  let seen = false;
  try { seen = localStorage.getItem(notesKey) === release; } catch {}
  notesButton.addEventListener('click', () => notes.showModal());
  notes.addEventListener('close', () => {
    try { localStorage.setItem(notesKey, release); } catch {}
    if (narrow.matches) {
      try { sessionStorage.setItem(tipKey, '1'); } catch {}
    }
  });
  if (!seen && notes.showModal && !document.querySelector('dialog[open]')) {
    notes.showModal();
    return;
  }

  // The checklist sits beside the consultation at 980px and above.
  const tip = document.getElementById('desktopTip');
  if (narrow.matches && tip.showModal && !document.querySelector('dialog[open]')) {
    const key = tipKey;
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
