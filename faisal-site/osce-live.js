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
    onlyUnfinished: false,
    searchQuery: '',
    gridExpanded: true,
    engine: 'gemini-live',
    sessionActive: false,
    liveReady: false,
    muted: false,
    durationSec: 600,
    remainingSec: 600,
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
    audioLead: 0.2,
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

  function getFilteredScenarios() {
    const q = state.searchQuery.trim().toLowerCase();
    const hist = state.onlyUnfinished ? loadHistory() : null;
    return SCENARIOS.filter(sc => {
      if (state.filterBlock !== 'ALL' && sc.block !== state.filterBlock) return false;
      if (hist && hist[sc.id]?.attempts > 0) return false;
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
      btn.innerHTML = `
        <div class="scenario-meta">
          <span>${escapeHtml(sc.blockCode)}</span>
          <span class="scenario-meta-right">${histBadge}<span>${sc.id === state.activeScenarioId ? 'Aktif' : (sc.isAllo ? 'Allo' : 'Auto')}</span></span>
        </div>
        <div class="scenario-title">${escapeHtml(sc.patientName)}</div>
        <div class="scenario-clue">${escapeHtml(sc.neutralLabel)}</div>
      `;
      btn.addEventListener('click', () => switchScenario(sc.id));
      el.scenarioGrid.appendChild(btn);
    });
  }

  // Face coordinates in percent. In a pair only the informant on the left speaks.
  const companionRoles = { 'ksi-05': 'Ibu', 'ksi-11': 'Ibu', 'knp-06': 'Istri', 'knp-07': 'Anak', 'knp-12': 'Ibu' };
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
    if (/^status lokalis/.test(l)) add('status lokalis', 'lokalis');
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


  const OTOSCOPY_ATLAS = {"1":{"num":1,"label":"Normal","img":"data:image/webp;base64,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"},"2":{"num":2,"label":"Serumen","img":"data:image/webp;base64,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"},"3":{"num":3,"label":"Retraksi (OMA St 1)","img":"data:image/webp;base64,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"},"4":{"num":4,"label":"Hiperemis (OMA St 2)","img":"data:image/webp;base64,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"},"5":{"num":5,"label":"Bulging (OMA St 3)","img":"data:image/webp;base64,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"},"6":{"num":6,"label":"Perforasi (OMA St 4)","img":"data:image/webp;base64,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"},"7":{"num":7,"label":"Retraksi refleks cahaya (-) / air fluid level (+)","img":"data:image/webp;base64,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"},"8":{"num":8,"label":"Resolving OME (air fluid level +)","img":"data:image/webp;base64,UklGRtgPAABXRUJQVlA4WAoAAAAQAAAAnwAAnwAAQUxQSDQGAAABoK5te9u2+UAQmaIS75Ppbm1nn0r3yhCZvZNj8bhSyd09miSSWkt2hkEQ33UBIEWRwPerPyICDgC2bRtALkmIpru3kR98IGNcGEI1hSFjDIInY7GAEjtJFaHEWPCAWxkv9Z5NNrNedm80LXN/OshuZVeXu51SKwtSicGwu3Qt7U//w5o8mAzvpJvdrrPFAlQ659MXkwk6lIa6kkpKmaPDyfDez8thCcwqyca9V2iZS6V13SfmKrl034L9n1fBkIcgcAbQKSkze+uf6rwFp64QswCy5XTozNXYILWywqS/2bWJ59nmLxNEXVaaF4bZok28zirPb0PQiOPU1yRyMveFa5M69zYR5Qwt/Ui4X2dFsN4vZ34ko4yD8ErlWY6Fk/mT7K1DxD1S90qZR4lElfoixsBThRK9oyoc0YOLlVUfacUYePttlypUL8XdxZa7OPDtCtVTcXyx1S4BX5g29JoK8yyGqL3jQoE5ek5tungUtbV7URU5+s/3ZrUynkVwOS8KDIHSjG9hRVFs5msMgwrHF0A0nvNdVBgMFaqLDS8Wx7soMSAWhVm82Qtt2yOw9QHETR6XQzsQc/ynwYsKuJjnOjSgsp9/WYOfb2ceoVw0jhtZMXyg7OfbINc2xM1M/wdzxEDXZeBNxG1UGCh0njcwnMPl6jzA4XP3cPhgxvQAh2/PKTFx2m0KOb3C5loCUpQYNIrizakomks7kI4WsqS3gM+nKQydykpza1RJnH1Y0qiSOPzlTiRA+riexOFj00QCcv0X8JpRG1ARgNeNVMCG2pGSUDOSEmpGugKHj2wkLPBjf9tIStioXgyWjrQmBVI/q/5FRsxTlSMp0Ph6BVhVjIdoIi0Bv6oKHNaP7D4xGwNRsSH4c5TUQGO+Bqyifmlrakr1JYiKWpqannJP8Bk1TWV1TVfJ4bwsEEkqT3IbjkGKRxRB49ExW7Lo+AtUJKF4uwnc7iTS7lC0gfdBWCzvk4XbzEDANW2m0rQxPAPM4EckC1NhEB3voyIK6r1pZLCQ2x2iNh6DYBD/Sxi+B8Fh872iCgoHxyIBD20nVY15FwT0KMN+Qh2mp03jPcpwsATQGaGmCij1TwDJIWXAzGBKGnr/i8E+abgO0M1Jw32Ijg1QIZL1g886ZT82ImqcxAa3SPu+8wx1OEwMrmrCMOoAg+UJYT/X3mOCQeeAMGRg0B3SBX0VhElu0/V7qf1lYCa5TxdkYmB/sVLQVCrsH4+YTadk/d72R/f3ymeGVEFfAwFgGona0HhgOwEE/KiIwquOAwarOWqSdp4x4f7dVOyR9K2nkuvAAZzyS4pKjS9jYABOuUZRKfE5FwBVJVV1VUlVXS6P6Pm/Fv3M1hXl37Yk7B+rOHx4RAwUDmb83xc7NiSmlPgVq76RTPAMJS3d45UZfisMFsdakxJTEHX+Z52QqMeLM+1qGLOBmlgnUBNrBVpivUBLrBUKGoLUTqwVMhpCUbypFwEYd2/boeDGHeBz3fZEyW0x9U8h7MYxJqxExW1Zc0k0aFRJBc53WyAAsPj0jg5Y0vLwEuPz+i3AqTdYhP0FtQEnl0uHUgfbtHO6ZLE3d8/7cJsasVBh4vRumAOKQl1syKmJAd8N8bOvxgatK6KI7xQqwOkzrD/oGf4eUzjeqB3TxdC8FyTumuntefaE4t3Dmvc8qhpGkveRgC9+DeWiBeZpK95RHKLdMFZR5G15b8WOt1AYnkLlC7XkzeR7Iis9mdrxtrqkMPd9/mK71nSR46ymvUXuzOetuw5uo68jtS650nng7DdCrb28Gm4v+eHcyGDJih6qo0vemIdycESvEi0d1R/LbOaITuKRsellz5xXedkW1pdsnC1WqP6I5cQf21p/bYl1q75Iqsr213PjZNWGUHqFjquMnf1N7r5uRdDOV+f+1eWydbfXycrP/akrNLWlXeXVvY0w3Nkdz/hVV0CZz7tlHeTLSgLAAvGOZwIcYVBhaq+04ax5hmVr+wNXgZgDQFDe9tDdSO+MJhXfBckqYomTST+9ttyxygxP+4BOh25341ZvMN2fHs54Mp1OR/eyq0tdgLYUbx4vIwaHSZIs/9i70XN5rbeenE06pR/w4qqHzwi2tfY3Z348tAcAVlA4IH4JAABQRACdASqgAKAAPkkcikOioaEZ6faEKASEsYFyA/wCI7o3mwQwey85+7t+2MEuuHAB8eLRLjwsfdQaVfLiq8swA4XAwXw3UcUyJg1xncrWabPV9fYaH/MbL0nfR5rWiBRrIZVPOhj06e+uQL2HWcJRJhixHgXwtSGjDX/pKEmf9TejaqajKzh38MO/i+y402A4IU5zlvx7HgFtlzNeml5yR4sYtTygEPTpQ7wniDVZKlxbPf5V2X8J2eIgrlfxscXZ/yu2SVMyTRx+TyTMeAH4FygTAlZ86tOIe3DqQGxVLbHH4trsACNBFOd/L/6oq8Z5OU9DIEzYBKUHbKtE+itRIequY7Yi7e/3KdzuBVCioLy/wG+D1ZPZZKZPF1nrXOeANxX2656QXlJBY2ZCLr3JGAL3PRY4L4QszDsu9p2yQUfgkrblB6gfZlyXemwfGzYl9Ow6swsQCc5V8b7/dQnjkU1vVf+9pjxrBw7FxcdjUqOynAsMB/c5toMBNsN3QGl/M8nDPtmOYK1OYxDCYKzHqIXEIO3f9oXCjuSWCFtDhB+E3J5/f++Fo2bTy/IEah+2RB2sTp8msEVOtzsW7+6e8cckl1q4Sea+4wN5ivYYi1jM/qVhbj0Vj9gxjLw/r94CxJHsyJxgBL6bgMG+DHoM5ML6kOs/7Xq74o0p+IhOHnFwXhBcqSLq+kCrfNghs99fh7Q8MFiI1N1lfOH30jE3XUUZmRxElK2dlgAA/veEBDwgI/mVzH/Mg3W/cAK/802YrDE2PMak9EZQeIHt1WJg4F4Br9/9/oIQdMd8XSXrq3YJiLQtz4lpbzr2Rq8PFkiSV43hCWYM/lUWsoEC09CHzweOZ3vZ7Cwl9z/wyF8KHfMt5aNJLsM9MsFqfORqx2IoOt6nRlIajs8wxdTWugK3Q39ZHm9S+1lYIt14m8bwNVqXsxvNFNa6JUGdOw1rI0Q9WB5S81D4ynTU/SiF9PbdhMyIa5jA9hmUfF89Niclls3ZU7dr3Jj8HDUx3Q2Dw7Z0XIFv3Cs0R9SUIA4nPT62006eqZ//P4F/5eiQBdh0I5tCATIwId6IhF4gQSRVbU87uexTkRxZ9tPtjeriQjlmu59l6agh3wEKIW+eEJ8EjuRCpmfl4WlbncvCb/Z0edNB4MQGSzeqdg7jyucJ8yAfl1RwAHmsYQGFtHm1Hyz1QBNa/RPDSnho0J5TV8fq7zArQ7TwdoOd22UrdPgohgxrX8cMomQcaPwCB1OwXYTvgi4OqVcZVGByzRgZi8RDX8O1H/V7Mx28NMKsmxcpzv9rhv9yVqiIiya2E4uHd0jlV+rgiNxfFE5p2E98TnnY0Yqetho7sr50HCtn1wN88blf1dRjlcDFk4m4dAcdQKCczEYA8UoWxI1gwP70EaK34AryEfOvzRw2C4XY4LPUEqaMMTyeTCIU9OYe9PX0i91BMtQv5HD3UJWgmnQHUL5jBd/NcntJ7HO9X8YcEVBTy/qXujqjUhMQ3qK9e6wnMlpSO10I729tALt3WrF+Pfz6u+k6KoQuFZY7ihMyeclQP2R2wn/+Eq85+dH56ksg4iBX7NW967GpFrwZa1UXxWBhsBEF77PZI3stmCr+WD2Mx8I/4nBYpF/Pud6AWkKl47sQUMx9bNjvyOJ6ZC4cSTPafA9kbGa/SEYtUH3MKN92SI4mfbesynIfZ5JZIztIs2AzW0c3288pyrwqzMGxQdbwXQuVfle3DIJY7g4wbC1N/GQHmFRXJHVhtkxb8gWLxsOLvaopXEgO2EWu28AV93WyZ0Ya7OQxa562l8SJ6Ol7yZrZnd6yluvFbINsTMUWe+JDTcgnEI/cUbGjuLKhz0/M5FNuEb5ywROAikqfdtWJTHD/OnPwdMEmtqmw4TspD7L5Tn2PYJ3LOItTcNixfkLAxOuAVjPHA9jRb4ExvAfdIMjRMpdV+X1+D2vPJ1eParUGwislx3uCXAr7COO1Q0SjUoTu9M6hHOzrk/u5hwyTBhW+lAk7jSSgQ75WbIYL8s511sj+gZZFbD2BCo/m7dTviN53zl774br41kYciyIS5tTpfNtHF6qOomckRlJRSTYoHPGlaUzSyp5uhVsc44DSCQtrtKO1yIprXTUmZR9m66kF1pzTdexCIHCuOrxX+YUvd808W8vTFHTSr4Iqu2bwN6Rn8zaP+o4F3O15+CG3TYDBwX6EUcjBfE0nvmyGHBsX5nl0yr5Vg59vVSic24GSofoV380gbvsaxRnPmhqcmsPfKAHILS8ejNEbPbbTyEf4WCYkbcNPFxR9gS9cz4pJT2+YrG/QnQhye9lfhBIdOZ3VuMguHinEFFGSLZ3c79LvM+GNyReTBwnQT7iG/Sch2FhP8v5srt4AwFOThUARA4FxTwyaIH8Dffk1L/DXLhMDSWMW2bt6n/jWN1NqKq6ZtBMhOu4seG0jK1Eu+TCA1ydOVCdDXVbGPxZ+B1PSkwwP0yW5UyRncbjABIyxcd/KoZX+PS1l+Za/c1tuw3Yj1mCGcBQncF/IgTJReVUDb0rni+YTFLbfGGRnV4p4r5ZkInTWi3SU7ycaZSH0F3uW3VBKQtV9vPgnxc5U6GuwONc25P6oN2LewIb8Mt4aUODEF6n/Po41pW7BKIs6Glxwpye7oWPVqrNKHN9zNcggJfbE0v+00e/KCdrd952Fo0eojmq2V/hKZtTQO+UAqngiJ2VU96pTh+8AxbuQt4LuznOnn7rs1SrI2WkM0xXAMzsi8HM/uJGiUXXg8C51CGgAEoNqlKHXx+2GFywAH4CjFOWluhSE8IzCy3FXZi1B5uAZcGWP3zCvV2r4yDeIEyEyjBUIdEWvgl/jtHfPj/+/NaTcj4HkwX9lM2tLxoCxfo82ERlW/FMZfcPx/u8pa7hDWyyPJ7RsOAIao7cslBb+OU41T4BAQPkexuh3T4sIolrvNEpmJIPMscjmnQGHEwM/LViyqo0dIQfCEark0TZB1gLnLnFHX+Q7iIv9QE9mjk6t//RTYrWwZS4NjDoyN1uawtwdwuStQu4guRwwFBU5Ulfd/h/+2hdd1Lm7iQp3v1NaVZSV5aAA1mtzZ1Bsvax2n+CoTuTVMW9WoWWD4IH1IZ4j9Uytp6+Wlj16NIdpXzhH9Ow6ZggoyPWDRhZ9eMtwM0OyQWfB75zmrZ9/6sIiqiHxzot9467qUrI/OaBf74l6/9c4bVTfP1Hf/62Y+Qt2v/6JE/hTWT7aOayQwAAAAAA="},"9":{"num":9,"label":"Otitis media serosa atau hiperemis","img":"data:image/webp;base64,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"},"10":{"num":10,"label":"Timpanosklerosis","img":"data:image/webp;base64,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"},"11":{"num":11,"label":"Perforasi central","img":"data:image/webp;base64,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"},"12":{"num":12,"label":"Grommet","img":"data:image/webp;base64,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"}};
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
          valWrap.textContent = item.value;
          const otoPics = getOtoscopyPicsForItem(sc, item);
          if (otoPics.length > 0) {
            const pWrap = document.createElement('div');
            pWrap.className = 'otoscopy-preview-wrap';
            otoPics.forEach(pic => {
              const fig = document.createElement('figure');
              fig.className = 'otoscopy-figure';
              const im = document.createElement('img');
              im.src = pic.data.img;
              im.alt = 'Temuan ' + pic.ear;
              const cap = document.createElement('figcaption');
              cap.textContent = pic.ear; // spoiler-free: no diagnosis label!
              fig.appendChild(im);
              fig.appendChild(cap);
              pWrap.appendChild(fig);
            });
            valWrap.appendChild(pWrap);
          }
          li.appendChild(valWrap);
          ul.appendChild(li);
        });
        content.appendChild(ul);
        card.appendChild(content);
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
    examStatus('Menghubungkan penguji…');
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
        if (!response.ok) throw new Error();
        auth = await response.json();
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
          question = answer = '';
        }
        question += turn.inputTranscription?.text || '';
        answer += turn.outputTranscription?.text || '';
        if (answer) updateExaminerIndicator('speaking', answer);
        for (const part of turn.modelTurn?.parts || []) {
          if (!examinerMuted && part.inlineData?.mimeType?.startsWith('audio/')) queuePcm24kAudio(part.inlineData.data);
        }
        if (turn.turnComplete) {
          state.receivingAudio = false;
          if (question.trim()) processExamRequest(question, true);
          if (!active()) return;
          examStatus(answer.trim());
          question = answer = '';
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
    const speech = items.map(it => formatForSpeechIndonesian(it.value)).join(' ');
    // Reveal the requested item(s) simultaneously as the examiner starts speaking
    const sc = getScenario();
    if (!state.revealedExams[sc.id]) state.revealedExams[sc.id] = {};
    items.forEach(item => {
      item.requested = true;
      item.revealed = true;
      if (typeof item.catIdx === 'number') state.revealedExams[sc.id][item.catIdx] = true;
    });
    renderExams();
    state.lastFlashedExamId = items[items.length - 1].id;
    renderExamModalTable();
    const firstRow = document.getElementById('row-' + items[0].id);
    if (firstRow) {
      setTimeout(() => firstRow.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    }
    if (!fromMic) {
      if (state.liveExam) sendExamText(items.map(item => item.label).join(', '));
      else speakExaminer(speech, true);
    }
    setTimeout(() => {
      state.lastFlashedExamId = null;
      items.forEach(it => {
        const elRow = document.getElementById('row-' + it.id);
        if (elRow) elRow.classList.remove('exam-row-flash');
      });
    }, 1800);
  }

  function processExamRequest(rawPhrase, fromMic = false) {
    const q = normalizeSpeechText(rawPhrase);
    if (!q) return;
    // Allow closing by voice if doctor says "sudahi pemeriksaan"
    if (/\b(sudahi pemeriksaan|selesai pemeriksaan|cukup pemeriksaan|kembali ke pasien|lanjut edukasi)\b/.test(q)) {
      closeExamModalAndResume(true);
      return;
    }
    const sc = getScenario();
    const rows = ensureExamItems(sc);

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
          li.textContent = row.label === row.value ? row.value : row.label + ': ' + row.value;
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
    state.remainingSec = Number(el.durationSelect.value) || 600;
    state.sessionCompletedFlag = false;
    state.threeMinBellPlayed = false;
    state.awaitingExamConsent = false;
    state.lastPatientReply = '';
    state.lastPatientReplyAt = 0;
    state.revealedDemographics[id] = { genderAge: false, job: false, address: false };
    state.superstarTriggered[id] = false;
    if (state.examModalOpen) closeExamModalAndResume(false);
    updateTimerBadge();
    el.stageCaption.textContent = 'Skenario berganti. Tekan Mulai Konsultasi untuk berbicara dengan pasien.';
    renderScenarios();
    renderActiveScenario();
  }

  function updateTimerBadge() {
    el.sessionTimer.textContent = formatTimer(Math.max(0, state.remainingSec));
    el.sessionTimer.classList.remove('warn', 'urgent');
    if (state.sessionActive) {
      if (state.remainingSec <= 30) el.sessionTimer.classList.add('urgent');
      else if (state.remainingSec <= 180) el.sessionTimer.classList.add('warn');
    }
  }

  function startTimer() {
    stopTimer();
    state.durationSec = Number(el.durationSelect.value) || 600;
    state.remainingSec = state.durationSec;
    state.timerSec = 0;
    state.sessionCompletedFlag = false;
    state.threeMinBellPlayed = false;
    el.durationSelect.disabled = true;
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
    if (el.durationSelect) el.durationSelect.disabled = false;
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

  function queuePcm24kAudio(base64Str) {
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
    // Schedule contiguous PCM chunks on the audio clock, with headroom for network jitter.
    const now = state.playbackCtx.currentTime;
    if (state.receivingAudio && state.nextPlayTime <= now) {
      state.audioLead = Math.min(0.45, state.audioLead + 0.08);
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
      if (state.activeSources.length === 0) {
        state.lastPlaybackEndedAt = Date.now();
        if (state.sessionActive && !state.examModalOpen) {
          el.stageCaption.textContent = 'Mendengarkan dokter... silakan bertanya.';
        }
      }
    };
  }

  function clearQueuedAudio() {
    state.receivingAudio = false;
    state.activeSources.forEach(src => { try { src.stop(); } catch (_) {} });
    state.activeSources = [];
    if (state.playbackCtx) state.nextPlayTime = state.playbackCtx.currentTime;
  }

  async function startGeminiLiveSession() {
    const id = ++sessionId;
    const sc = getScenario();
    state.audioLead = 0.2;
    state.engine = 'gemini-live';
    updateEngineControls();
    setStatus('connecting', 'Menghubungkan…');
    el.startSessionBtn.disabled = true;
    notice();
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

  function useBrowserFallback() {
    cleanupMedia();
    resumeAudio.hidden = true;
    el.startSessionBtn.disabled = false;
    el.muteBtn.disabled = true;
    showToast('Kuota suara server sedang sibuk. Beralih ke suara browser.');
    startBrowserSimSession();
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
      useBrowserFallback();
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
          const isPlayingNow = state.activeSources.length > 0 || (state.playbackCtx && state.playbackCtx.currentTime < state.nextPlayTime + 0.08);
          if (!state.examModalOpen && !state.isExaminerSpeaking && !isPlayingNow) {
            state.liveDoctorBuffer += scMsg.inputTranscription.text;
          }
        }
        if (scMsg.outputTranscription?.text) {
          state.livePatientBuffer += scMsg.outputTranscription.text;
          updateExpression(state.livePatientBuffer);
        }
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
          state.receivingAudio = false;
          let doctorAskedExam = false;
          if (state.liveDoctorBuffer.trim()) {
            const docText = state.liveDoctorBuffer.trim();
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
              if ((state.awaitingExamConsent || doctorAskedExam) && isPatientAgreement(cleanReply) && !state.examModalOpen) {
                state.awaitingExamConsent = false;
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
      const playbackActive = state.receivingAudio
        || state.activeSources.length > 0
        || (state.playbackCtx && state.playbackCtx.currentTime < state.nextPlayTime + 0.35);
      if (playbackActive) return;
      if (Date.now() - state.lastPlaybackEndedAt < 650) return;

      const down = resampleTo16k(e.inputBuffer.getChannelData(0), state.inputCtx.sampleRate);
      socket.send(JSON.stringify({
        realtimeInput: { audio: { data: float32ToBase64Pcm16(down), mimeType: 'audio/pcm;rate=16000' } }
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
    if (state.engine === 'gemini-live' && state.playbackCtx && (!state.liveReady || state.ws?.readyState !== WebSocket.OPEN)) {
      showToast('Tunggu hingga suara tersambung kembali.');
      return;
    }
    addMessage('doctor', clean);
    const askedExam = isPhysicalExamRequest(clean);
    if (askedExam) state.awaitingExamConsent = true;
    if (state.sessionActive && state.engine === 'gemini-live' && state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify({ realtimeInput: { text: clean } }));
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
      if (askedExam && !state.examModalOpen) {
        state.awaitingExamConsent = false;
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
    if (e.key === 'Escape') {
      closeResults();
      if (state.examModalOpen) closeExamModalAndResume(true);
    }
  });
  window.addEventListener('pagehide', () => stopSession());
  el.startSessionBtn.addEventListener('click', () => {
    if (state.sessionActive || state.playbackCtx) stopSession();
    else {
      const hour = new Date().getHours();
      const period = hour < 4 || hour >= 18 ? 'malam' : hour < 11 ? 'pagi' : hour < 15 ? 'siang' : 'sore';
      state.greeting = 'Selamat ' + period + ', Dokter.';
      prepareChime();
      if (location.protocol === 'file:') startBrowserSimSession();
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
  state.durationSec = Number(el.durationSelect.value) || 600;
  state.remainingSec = state.durationSec;
  updateTimerBadge();
  renderScenarios();
  renderActiveScenario();
  startVisualizer();

  if (new URLSearchParams(location.search).get('admin') === '1') openVoiceSettings();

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
