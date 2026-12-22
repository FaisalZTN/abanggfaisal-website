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

  const liveModels = ['gemini-live-1', 'gemini-4-live', 'gemini-3.8-live', 'gemini-2.5-flash-native-audio-dialog'];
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
    finishPrompt: document.getElementById('finishPrompt'),
    confirmFinishBtn: document.getElementById('confirmFinishBtn'),
    dismissFinishBtn: document.getElementById('dismissFinishBtn'),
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
    return /\b(pemeriksaan\s+fisik|periksa\s+fisik|izin\s+(?:melakukan\s+|untuk\s+)?memeriksa|boleh\s+(?:saya\s+)?periksa|saya\s+periksa\s+(?:ya|dulu|sekarang)|lanjut\s+(?:ke\s+)?pemeriksaan|mulai\s+pemeriksaan|cek\s+(?:tanda\s+vital|ttv|fisik))\b/i.test(text || '');
  }

  function isPatientAgreement(text) {
    return /\b(baik|iya|ya|boleh|silakan|silahkan|monggo|siap|tentu|mangga|setuju|oke|ok)\b/i.test(text || '');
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
          g.items.forEach(it => { it.revealed = false; });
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
          const val = document.createElement('span');
          val.className = 'exam-revealed-val';
          val.textContent = item.value;
          li.appendChild(lbl);
          li.appendChild(val);
          ul.appendChild(li);
        });
        content.appendChild(ul);
        card.appendChild(content);
      }

      body.appendChild(card);
    });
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
    items.forEach(item => { item.revealed = true; });
    state.lastFlashedExamId = items[items.length - 1].id;
    renderExamModalTable();
    const firstRow = document.getElementById('row-' + items[0].id);
    if (firstRow) firstRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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
    if (state.examModalOpen) closeExamModalAndResume(false);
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
      else if (state.remainingSec <= 180) el.sessionTimer.classList.add('warn');
    }
  }

  function startTimer() {
    stopTimer();
    state.durationSec = Number(el.durationSelect.value) || 600;
    state.remainingSec = state.durationSec;
    state.timerSec = 0;
    state.sessionCompletedFlag = false;
    state.pendingCompletion = false;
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

  function isEducationClosing(text) {
    const lower = (text || '').toLowerCase();
    const hits = EDU_CLOSING_KEYS.filter(k => lower.includes(k)).length;
    const explicitClose = lower.includes('cukup sekian') || lower.includes('ada yang ingin ditanyakan') || lower.includes('ada yang mau ditanyakan') || lower.includes('semoga lekas sembuh');
    const thankYouClosing = lower.includes('terima kasih') && (state.transcript.length >= 6 || hits >= 1);
    return explicitClose || thankYouClosing || hits >= 2;
  }

  let lastEvalSummary = null;
  function showFinishPrompt() {
    if (!state.sessionActive || state.sessionCompletedFlag) return;
    if (el.finishPrompt) el.finishPrompt.hidden = false;
  }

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
    state.pendingCompletion = false;
    if (el.finishPrompt) el.finishPrompt.hidden = true;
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
          const isPlayingNow = state.activeSources.length > 0 || (state.playbackCtx && state.playbackCtx.currentTime < state.nextPlayTime + 0.25);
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
    if (el.finishPrompt) el.finishPrompt.hidden = true;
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
      el.doneModal.classList.remove('open');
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
  el.confirmFinishBtn.addEventListener('click', () => finishAnamnesis('education'));
  el.dismissFinishBtn.addEventListener('click', () => {
    el.finishPrompt.hidden = true;
    state.pendingCompletion = false;
  });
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
    state.awaitingExamConsent = false;
    state.lastPatientReply = '';
    state.lastPatientReplyAt = 0;
    state.revealedDemographics[state.activeScenarioId] = { genderAge: false, job: false, address: false };
    state.superstarTriggered[state.activeScenarioId] = false;
    renderDemographics();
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
