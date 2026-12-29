(() => {
  const BUNDLE = JSON.parse(document.getElementById('osce-bundle').textContent);
  const SCENARIOS = BUNDLE.scenarios;
  const CHECKLISTS = BUNDLE.checklists;
  const AUDIO_CLIPS = BUNDLE.audio || {};

  const SKILL_GROUPS = [
    { id: 'ksi-tht', block: 'KSI', label: 'KSI · Anamnesis + PF THT', pool: ['ksi-09','ksi-10','ksi-11','ksi-12'] },
    { id: 'ksi-mata', block: 'KSI', label: 'KSI · Anamnesis + PF Mata', pool: ['ksi-05','ksi-06','ksi-07','ksi-08','ksi-13'] },
    { id: 'ksi-kulit', block: 'KSI', label: 'KSI · Anamnesis + Kulit (± KOH)', pool: ['ksi-01','ksi-02','ksi-03','ksi-04'] },
    { id: 'kms-anam', block: 'KMS', label: 'KMS · Anamnesis + PF MSK', pool: ['kms-01','kms-02','kms-03','kms-04','kms-05','kms-06','kms-07','kms-08','kms-09','kms-10','kms-11','kms-12','kms-13','kms-14','kms-15'] },
    { id: 'kms-hecting', block: 'KMS', label: 'KMS · Tindakan Hecting (Mandiri)', pool: ['hec-lengan','hec-dahi','hec-kaki'] },
    { id: 'kms-balut-bidai', block: 'KMS', label: 'KMS · Balut & Bidai (Mandiri)', pool: ['bb-sendi','bb-humerus','bb-antebrachii','bb-bahu','bb-femur','bb-tungkai','bb-fibula'] },
    { id: 'knp-neuro', block: 'KNP', label: 'KNP · Anamnesis + PF Neurologi', pool: ['knp-01','knp-02','knp-03','knp-04','knp-05','knp-06','knp-07','knp-13','knp-14','knp-15','knp-20'] },
    { id: 'knp-psikiatri', block: 'KNP', label: 'KNP · Status Mental (Psikiatri)', pool: ['knp-08','knp-09','knp-10','knp-11','knp-12','knp-16','knp-17','knp-18','knp-21'] }
  ];
  const GROUP_MAP = Object.fromEntries(SKILL_GROUPS.map(g => [g.id, g]));

  const PHASES = [
    { name: 'Duduk Depan Pintu', dur: 15 },
    { name: 'Baca Soal Depan Pintu', dur: 60 },
    { name: 'Di Dalam Ruangan Uji', dur: 480 }
  ];

  let stations = [
    { slot: 1, groupId: 'ksi-tht', scenarioId: 'ksi-11', locked: false },
    { slot: 2, groupId: 'ksi-kulit', scenarioId: 'ksi-01', locked: false },
    { slot: 3, groupId: 'kms-anam', scenarioId: 'kms-13', locked: false },
    { slot: 4, groupId: 'kms-hecting', scenarioId: 'hec-lengan', locked: false },
    { slot: 5, groupId: 'knp-neuro', scenarioId: 'knp-13', locked: false },
    { slot: 6, groupId: 'knp-psikiatri', scenarioId: 'knp-18', locked: false }
  ];
  let selectedSlot = 1;
  let activeTab = 'door';
  let revealedCards = {};
  let scores = {};

  let phaseIdx = 0;
  let timeLeft = PHASES[0].dur;
  let running = false;
  let intervalId = null;
  let warnedThreeMin = false;
  let soundOn = true;

  // Theme sync (matching osce_sl4_theme key)
  const root = document.documentElement;
  const btnTheme = document.getElementById('btnTheme');
  function applyTheme(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.colorScheme = root.dataset.theme;
    btnTheme.setAttribute('aria-pressed', String(dark));
  }
  try {
    const saved = localStorage.getItem('theme') || localStorage.getItem('osce_sl4_theme');
    applyTheme(saved ? saved === 'dark' : true);
  } catch (e) { applyTheme(true); }
  btnTheme.addEventListener('click', () => {
    const nextDark = root.dataset.theme !== 'dark';
    applyTheme(nextDark);
    try { localStorage.setItem('osce_sl4_theme', nextDark ? 'dark' : 'light'); localStorage.setItem('theme', nextDark ? 'dark' : 'light'); } catch (e) {}
  });

  // Real MP3 Audio Engine (single-instance reuse prevents doubled/overlapping beeps)
  const audioPool = {};
  let activeVoice = null;
  let activeBeep = null;
  let lastBeepKey = '';
  let lastBeepAt = 0;
  function playClip(name, isBeep = false) {
    if (!soundOn || !AUDIO_CLIPS[name]) return;
    try {
      if (!audioPool[name]) {
        audioPool[name] = new Audio(AUDIO_CLIPS[name]);
        audioPool[name].preload = 'auto';
      }
      const a = audioPool[name];
      if (isBeep) {
        const now = Date.now();
        if (now - lastBeepAt < 700) return;
        lastBeepAt = now;
        if (activeBeep && activeBeep !== a) {
          try { activeBeep.pause(); activeBeep.currentTime = 0; } catch (_) {}
        }
        activeBeep = a;
      } else {
        if (activeVoice && activeVoice !== a) {
          try { activeVoice.pause(); activeVoice.currentTime = 0; } catch (_) {}
        }
        if (activeBeep) {
          try { activeBeep.pause(); activeBeep.currentTime = 0; } catch (_) {}
        }
        activeVoice = a;
      }
      a.pause();
      a.currentTime = 0;
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) {}
  }

  const BELL_ON_SVG = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
  const BELL_OFF_SVG = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
  document.getElementById('btnSound').addEventListener('click', (e) => {
    soundOn = !soundOn;
    document.getElementById('soundIco').innerHTML = soundOn ? BELL_ON_SVG : BELL_OFF_SVG;
    e.currentTarget.classList.toggle('muted', !soundOn);
    if (!soundOn) { if (activeVoice) { try { activeVoice.pause(); activeVoice.currentTime = 0; } catch (_) {} } if (activeBeep) { try { activeBeep.pause(); activeBeep.currentTime = 0; } catch (_) {} } }
  });
  document.getElementById('btnTestBell').addEventListener('click', () => playClip('bell_3min'));

  function fmtTime(sec) {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function renderTimer() {
    const el = document.getElementById('timerClock');
    el.textContent = fmtTime(timeLeft);
    el.classList.remove('warn', 'danger');
    if (phaseIdx === 1) el.classList.add('warn');
    if (phaseIdx === 2 && timeLeft <= 180) el.classList.add('danger');

    document.querySelectorAll('#phasePills .phase-pill').forEach(p => {
      p.classList.toggle('active', Number(p.dataset.phase) === phaseIdx);
    });
    document.getElementById('timerMeta').innerHTML = `Station aktif: <strong>S${selectedSlot}</strong> · Fase: ${PHASES[phaseIdx].name} · Lonceng 3 mnt &amp; tet 10×`;
    const tbtn = document.getElementById('btnTimerToggle');
    tbtn.textContent = running ? '⏸ Jeda' : '▶ Mulai';
    tbtn.classList.toggle('btn-start', !running);
    tbtn.classList.toggle('btn-pause', running);
  }

  function tick() {
    if (timeLeft > 1) {
      timeLeft--;
      if (phaseIdx === 2 && timeLeft === 180 && !warnedThreeMin) {
        warnedThreeMin = true;
        playClip('bell_3min');
      }
      if (timeLeft <= 10 && timeLeft >= 1) {
        const beepKey = `${phaseIdx}:${timeLeft}`;
        if (lastBeepKey !== beepKey) {
          lastBeepKey = beepKey;
          playClip('beep', true);
        }
      }
      renderTimer();
    } else {
      if (phaseIdx === 0) {
        playClip('baca_soal');
        phaseIdx = 1; timeLeft = PHASES[1].dur; warnedThreeMin = false; lastBeepKey = ''; activeTab = 'door';
        renderTimer(); renderDetail();
      } else if (phaseIdx === 1) {
        playClip('masuk');
        phaseIdx = 2; timeLeft = PHASES[2].dur; warnedThreeMin = false; lastBeepKey = '';
        renderTimer();
      } else {
        timeLeft = 0; playClip('waktu_habis'); stopTimer(); renderTimer();
      }
    }
  }

  function startTimer() {
    if (intervalId) clearInterval(intervalId);
    if (phaseIdx === 0 && timeLeft === PHASES[0].dur) playClip('welcome');
    running = true;
    intervalId = setInterval(tick, 1000);
    renderTimer();
  }
  function stopTimer() {
    running = false;
    if (intervalId) { clearInterval(intervalId); intervalId = null; }
    renderTimer();
  }

  document.getElementById('btnTimerToggle').addEventListener('click', () => running ? stopTimer() : startTimer());
  document.getElementById('btnTimerReset').addEventListener('click', () => {
    stopTimer(); phaseIdx = 0; timeLeft = PHASES[0].dur; warnedThreeMin = false; lastBeepKey = ''; renderTimer();
  });
  document.getElementById('btnNextPhase').addEventListener('click', () => {
    phaseIdx = (phaseIdx + 1) % 3; timeLeft = PHASES[phaseIdx].dur; warnedThreeMin = false; lastBeepKey = ''; renderTimer();
  });
  document.getElementById('btnNextStation').addEventListener('click', () => {
    selectedSlot = (selectedSlot % 6) + 1;
    phaseIdx = 0; timeLeft = PHASES[0].dur; warnedThreeMin = false; activeTab = 'door';
    renderAll();
  });
  document.querySelectorAll('#phasePills .phase-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      phaseIdx = Number(pill.dataset.phase); timeLeft = PHASES[phaseIdx].dur; warnedThreeMin = false; renderTimer();
    });
  });

  function getChecklistForStation(st) {
    const s = SCENARIOS[st.scenarioId];
    if (st.groupId === 'kms-hecting') return CHECKLISTS['hecting'];
    if (st.groupId === 'kms-balut-bidai') return CHECKLISTS[s.checklistKey || 'bb-sendi'];
    if (st.groupId === 'kms-anam') return CHECKLISTS['anam-kms'];
    if (st.groupId === 'knp-neuro') return CHECKLISTS['neuro'];
    if (st.groupId === 'knp-psikiatri') return CHECKLISTS['psikiatri'];
    if (st.groupId === 'ksi-mata') return CHECKLISTS['mata'];
    if (st.groupId === 'ksi-tht') return st.scenarioId === 'ksi-12' ? CHECKLISTS['tht-epistaksis'] : CHECKLISTS['tht'];
    if (st.groupId === 'ksi-kulit') return (st.scenarioId === 'ksi-01' || st.scenarioId === 'ksi-02') ? CHECKLISTS['kulit-koh'] : CHECKLISTS['kulit'];
    return CHECKLISTS['anam-kms'];
  }

  function getCommandsForStation(st) {
    const s = SCENARIOS[st.scenarioId];
    if (s.commands) return s.commands;
    if (st.groupId === 'ksi-tht') {
      if (st.scenarioId === 'ksi-12') {
        return [
          'Lakukan anamnesis terarah.',
          'Lakukan pemeriksaan fisik dan tata laksana awal yang sesuai.',
          'Usulkan 1 diagnosis dan 2 diagnosis banding kepada penguji.',
          'Lakukan KIE kepada pasien/keluarga.'
        ];
      }
      return [
        'Lakukan anamnesis terarah.',
        'Lakukan pemeriksaan fisik yang sesuai.',
        'Usulkan 1 diagnosis dan 2 diagnosis banding kepada penguji.',
        'Tuliskan resep terapi.',
        'Lakukan KIE kepada pasien/orang tua pasien.'
      ];
    }
    if (st.groupId === 'ksi-mata') {
      return [
        'Lakukan anamnesis menyeluruh.',
        'Lakukan pemeriksaan fisik yang sesuai.',
        'Usulkan 1 diagnosis dan 2 diagnosis banding kepada penguji.',
        'Tuliskan resep terapi atau rencana rujukan.',
        'Lakukan KIE kepada pasien.'
      ];
    }
    if (st.groupId === 'ksi-kulit') {
      const hasKoh = (st.scenarioId === 'ksi-01' || st.scenarioId === 'ksi-02');
      const arr = ['Lakukan anamnesis lengkap.', 'Minta hasil pemeriksaan fisik status lokalis kepada penguji.'];
      if (hasKoh) arr.push('Lakukan pemeriksaan penunjang yang sesuai.');
      arr.push('Sampaikan 1 diagnosis dan 2 diagnosis banding kepada penguji.');
      arr.push('Tuliskan resep terapi.');
      arr.push('Berikan edukasi kepada pasien.');
      return arr;
    }
    if (st.groupId === 'kms-anam') {
      return [
        'Lakukan anamnesis menyeluruh.',
        'Lakukan pemeriksaan fisik status lokalis dan pemeriksaan fisik yang sesuai.',
        'Usulkan pemeriksaan penunjang yang relevan kepada penguji.',
        'Usulkan 1 diagnosis dan 2 diagnosis banding kepada penguji.',
        'Tuliskan resep terapi dan KIE kepada pasien.'
      ];
    }
    if (st.groupId === 'knp-neuro') {
      return [
        'Lakukan anamnesis terarah.',
        'Lakukan pemeriksaan fisik spesifik yang sesuai.',
        'Usulkan pemeriksaan penunjang yang relevan kepada penguji.',
        'Sampaikan 1 diagnosis dan 2 diagnosis banding kepada penguji.',
        'Berikan edukasi dan rencana rujukan kepada pasien/keluarga.'
      ];
    }
    if (st.groupId === 'knp-psikiatri') {
      return [
        'Lakukan anamnesis lengkap sesuai daftar pemeriksaan status mental.',
        'Sampaikan hasil anamnesis psikiatri dan status mental kepada penguji.',
        'Usulkan 1 diagnosis dan 2 diagnosis banding kepada penguji.',
        'Lakukan KIE kepada pasien/keluarga.'
      ];
    }
    return ['Lakukan anamnesis.', 'Lakukan pemeriksaan fisik yang sesuai.', 'Sampaikan diagnosis dan KIE.'];
  }

  function calcChecklistScore(st) {
    const cl = getChecklistForStation(st);
    let totalItems = 0, earned = 0, scoredCount = 0;
    cl.sections.forEach((sec, si) => {
      sec.items.forEach((_, ii) => {
        totalItems++;
        const k = `${st.slot}:${st.scenarioId}:${si}:${ii}`;
        if (scores[k] !== undefined) { scoredCount++; earned += scores[k]; }
      });
    });
    const maxScore = totalItems * 2;
    const pct = maxScore > 0 ? Math.round((earned / maxScore) * 100) : 0;
    return { earned, maxScore, pct, scoredCount, totalItems };
  }

  function pickRandomFrom(arr, excludeSet = new Set()) {
    const avail = arr.filter(x => !excludeSet.has(x));
    const pool = avail.length ? avail : arr;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }

  function buildA4SheetHtml(st) {
    const s = SCENARIOS[st.scenarioId];
    const cmds = getCommandsForStation(st);
    return `
      <div class="a4-paper">
        <div class="a4-sec-label">Skenario Klinik:</div>
        <p class="a4-scenario">${escapeHtml(s.doorScenario)}</p>
        <div class="a4-sec-label">Perintah:</div>
        <ol class="a4-cmds">${cmds.map(c => `<li>${escapeHtml(c)}</li>`).join('')}</ol>
      </div>
    `;
  }

  // Offscreen high-res A4 Landscape PNG generator (1754x1240 px @ 150 DPI, 14pt headings, 12pt body, pure white paper, black ink)
  function downloadA4Png(st) {
    const g = GROUP_MAP[st.groupId];
    const s = SCENARIOS[st.scenarioId];
    const cmds = getCommandsForStation(st);

    const W = 1754, H = 1240; // A4 Landscape @ 150 DPI (297mm x 210mm)
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Pure white A4 Landscape paper background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const marginX = 140; // ~24mm
    const maxW = W - marginX * 2;
    let y = 140;

    ctx.fillStyle = '#000000';
    ctx.textBaseline = 'top';

    function wrapLines(text, font, width) {
      ctx.font = font;
      const words = String(text || '').split(/\s+/);
      const lines = [];
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > width && line) {
          lines.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
      return lines;
    }

    // 14pt bold heading @ 150dpi = 29px; 12pt body @ 150dpi = 25px
    const font14Bold = 'bold 29px "Times New Roman", Georgia, serif';
    const font12 = '25px "Times New Roman", Georgia, serif';
    const lineH = 42;

    ctx.font = font14Bold;
    ctx.fillText('Skenario Klinik:', marginX, y);
    y += 46;

    ctx.font = font12;
    for (const ln of wrapLines(s.doorScenario, font12, maxW)) {
      ctx.fillText(ln, marginX, y);
      y += lineH;
    }
    y += 38;

    ctx.font = font14Bold;
    ctx.fillText('Perintah:', marginX, y);
    y += 46;

    ctx.font = font12;
    cmds.forEach((cmd, idx) => {
      const numStr = `${idx + 1}. `;
      const numW = ctx.measureText(numStr).width + 6;
      const lines = wrapLines(cmd, font12, maxW - numW);
      lines.forEach((ln, li) => {
        if (li === 0) ctx.fillText(numStr, marginX, y);
        ctx.fillText(ln, marginX + numW, y);
        y += lineH;
      });
      y += 10;
    });

    const a = document.createElement('a');
    a.download = `Station_${st.slot}_Blok_${g.block}_A4_Landscape.png`;
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function printA4Pdf(st) {
    document.getElementById('printSheet').innerHTML = buildA4SheetHtml(st);
    window.print();
  }

  // Fullscreen Modal wiring
  const fsModal = document.getElementById('fsModal');
  function openFullscreenA4() {
    const st = stations.find(x => x.slot === selectedSlot);
    const g = GROUP_MAP[st.groupId];
    document.getElementById('fsTag').textContent = `Station ${st.slot} · Blok ${g.block}`;
    document.getElementById('fsBody').innerHTML = buildA4SheetHtml(st);
    fsModal.classList.add('open');
  }
  function closeFullscreenA4() { fsModal.classList.remove('open'); }
  document.getElementById('btnFsClose').addEventListener('click', closeFullscreenA4);
  document.getElementById('btnFsPng').addEventListener('click', () => downloadA4Png(stations.find(x => x.slot === selectedSlot)));
  document.getElementById('btnFsPrint').addEventListener('click', () => printA4Pdf(stations.find(x => x.slot === selectedSlot)));
  document.getElementById('btnFsPrev').addEventListener('click', () => {
    selectedSlot = selectedSlot === 1 ? 6 : selectedSlot - 1;
    renderAll(); openFullscreenA4();
  });
  document.getElementById('btnFsNext').addEventListener('click', () => {
    selectedSlot = (selectedSlot % 6) + 1;
    renderAll(); openFullscreenA4();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeFullscreenA4();
      document.getElementById('lightbox').classList.remove('open');
    }
  });

  function setActivePresetBtn(id) {
    ['btnPresetExample', 'btnPresetDefault'].forEach(bid => {
      const b = document.getElementById(bid);
      const isAct = bid === id;
      b.classList.toggle('active', isAct);
      b.classList.toggle('btn-ghost', !isAct);
    });
  }

  document.getElementById('btnRandomizeAll').addEventListener('click', () => {
    const used = new Set(stations.filter(s => s.locked).map(s => s.scenarioId));
    stations.forEach(st => {
      if (st.locked) return;
      const nextId = pickRandomFrom(GROUP_MAP[st.groupId].pool, used);
      st.scenarioId = nextId; used.add(nextId);
    });
    revealedCards = {}; renderAll();
  });

  document.getElementById('btnRandomizeSkills').addEventListener('click', () => {
    const shuffle = a => [...a].sort(() => Math.random() - 0.5);
    const chosen = [
      ...shuffle(['ksi-tht', 'ksi-mata', 'ksi-kulit']).slice(0, 2),
      ...shuffle(['kms-anam', 'kms-hecting', 'kms-balut-bidai']).slice(0, 2),
      ...shuffle(['knp-neuro', 'knp-psikiatri'])
    ];
    const used = new Set();
    stations.forEach((st, i) => {
      if (st.locked) { used.add(st.scenarioId); return; }
      st.groupId = chosen[i];
      const nextId = pickRandomFrom(GROUP_MAP[st.groupId].pool, used);
      st.scenarioId = nextId; used.add(nextId);
    });
    revealedCards = {}; setActivePresetBtn(null); renderAll();
  });

  document.getElementById('btnUnlockAll').addEventListener('click', () => {
    stations.forEach(s => s.locked = false); renderCircuit();
  });

  document.getElementById('btnPresetExample').addEventListener('click', () => {
    stations = [
      { slot: 1, groupId: 'ksi-tht', scenarioId: 'ksi-11', locked: false },
      { slot: 2, groupId: 'ksi-kulit', scenarioId: 'ksi-01', locked: false },
      { slot: 3, groupId: 'kms-anam', scenarioId: 'kms-13', locked: false },
      { slot: 4, groupId: 'kms-hecting', scenarioId: 'hec-lengan', locked: false },
      { slot: 5, groupId: 'knp-neuro', scenarioId: 'knp-13', locked: false },
      { slot: 6, groupId: 'knp-psikiatri', scenarioId: 'knp-18', locked: false }
    ];
    revealedCards = {}; setActivePresetBtn('btnPresetExample'); renderAll();
  });

  document.getElementById('btnPresetDefault').addEventListener('click', () => {
    stations = [
      { slot: 1, groupId: 'ksi-tht', scenarioId: 'ksi-11', locked: false },
      { slot: 2, groupId: 'ksi-mata', scenarioId: 'ksi-08', locked: false },
      { slot: 3, groupId: 'kms-anam', scenarioId: 'kms-09', locked: false },
      { slot: 4, groupId: 'kms-balut-bidai', scenarioId: 'bb-antebrachii', locked: false },
      { slot: 5, groupId: 'knp-neuro', scenarioId: 'knp-02', locked: false },
      { slot: 6, groupId: 'knp-psikiatri', scenarioId: 'knp-17', locked: false }
    ];
    revealedCards = {}; setActivePresetBtn('btnPresetDefault'); renderAll();
  });

  function renderCircuit() {
    const grid = document.getElementById('circuitGrid');
    const counts = { KSI: 0, KMS: 0, KNP: 0 };

    grid.innerHTML = stations.map(st => {
      const g = GROUP_MAP[st.groupId];
      const s = SCENARIOS[st.scenarioId];
      counts[g.block]++;
      const sc = calcChecklistScore(st);
      const opts = SKILL_GROUPS.map(opt => `<option value="${opt.id}" ${opt.id === st.groupId ? 'selected' : ''}>${opt.label}</option>`).join('');
      return `
        <div class="station-card ${st.slot === selectedSlot ? 'selected' : ''}" data-slot="${st.slot}" data-block="${g.block}">
          <div class="sc-top">
            <div class="sc-num-wrap">
              <span class="sc-num">S${st.slot}</span>
              <span class="sc-block ${g.block}">${g.block}</span>
            </div>
            <div class="sc-actions">
              <button type="button" class="sc-mini-btn" data-action="roll" data-slot="${st.slot}" title="Acak kasus di station ini">↻</button>
              <button type="button" class="sc-mini-btn ${st.locked ? 'locked' : ''}" data-action="lock" data-slot="${st.slot}" title="${st.locked ? 'Buka kunci' : 'Kunci station'}">${st.locked ? '🔒' : '🔓'}</button>
            </div>
          </div>
          <select class="sc-select" data-slot="${st.slot}" aria-label="Pilih skill station ${st.slot}">${opts}</select>
          <h3 class="sc-title">${escapeHtml(s.title)}</h3>
          <p class="sc-hint">${escapeHtml(s.patientHint || s.complaint || '')}</p>
          <div class="sc-foot">
            <span>${escapeHtml(s.skdi || '')}</span>
            <span class="sc-score-pill">${sc.scoredCount > 0 ? `${sc.earned}/${sc.maxScore} (${sc.pct}%)` : 'Belum dinilai'}</span>
          </div>
        </div>
      `;
    }).join('');

    document.getElementById('cntKSI').textContent = counts.KSI;
    document.getElementById('cntKMS').textContent = counts.KMS;
    document.getElementById('cntKNP').textContent = counts.KNP;

    grid.querySelectorAll('.station-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('select, button')) return;
        selectedSlot = Number(card.dataset.slot);
        renderAll();
      });
    });
    grid.querySelectorAll('.sc-select').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const slot = Number(sel.dataset.slot);
        const st = stations.find(x => x.slot === slot);
        st.groupId = e.target.value;
        st.scenarioId = pickRandomFrom(GROUP_MAP[st.groupId].pool);
        revealedCards[slot] = false;
        selectedSlot = slot;
        setActivePresetBtn(null);
        renderAll();
      });
    });
    grid.querySelectorAll('.sc-mini-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const slot = Number(btn.dataset.slot);
        const st = stations.find(x => x.slot === slot);
        if (btn.dataset.action === 'lock') st.locked = !st.locked;
        else if (btn.dataset.action === 'roll') {
          const others = new Set(stations.filter(x => x.slot !== slot).map(x => x.scenarioId));
          st.scenarioId = pickRandomFrom(GROUP_MAP[st.groupId].pool, others);
          revealedCards[slot] = false;
        }
        renderAll();
      });
    });
  }

  function renderTableHtml(table) {
    if (!table || !table.rows || !table.rows.length) return '';
    const rows = table.rows.slice(1).map(r => `<tr><td>${r[0] || ''}</td><td>${r[1] || ''}</td></tr>`).join('');
    return `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Keterangan</th><th>Isi</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function renderDetail() {
    const st = stations.find(x => x.slot === selectedSlot);
    const g = GROUP_MAP[st.groupId];
    const s = SCENARIOS[st.scenarioId];
    const cl = getChecklistForStation(st);
    const sc = calcChecklistScore(st);
    const isRevealed = !!revealedCards[st.slot];

    let bodyHtml = '';

    if (activeTab === 'door') {
      bodyHtml = `
        <div class="door-toolbar">
          <span class="door-toolbar-note">Format Kertas Putih A4 Landscape · Judul 14pt · Isi 12pt · Teks Hitam Siap Cetak</span>
          <div class="door-toolbar-actions">
            <button type="button" class="btn btn-ghost btn-sm" id="btnOpenFs">⛶ Pop-up Fullscreen</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnDlPng">⬇ Download Gambar (A4)</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btnPrintPdf">🖨️ Print / PDF (A4)</button>
          </div>
        </div>
        <div class="a4-stage">${buildA4SheetHtml(st)}</div>
      `;
    } else if (activeTab === 'sp') {
      let content = '';
      const isPsych = st.groupId === 'knp-psikiatri' && s.tables && s.tables.length >= 4;
      if (isPsych) {
        content = [
          `<h4 class="sp-sec-title">1. ${escapeHtml(s.tables[0].title)}</h4>` + renderTableHtml(s.tables[0]),
          `<h4 class="sp-sec-title">2. ${escapeHtml(s.tables[2].title)}</h4>` + renderTableHtml(s.tables[2]),
          `<h4 class="sp-sec-title">3. ${escapeHtml(s.tables[3].title)}</h4>` + renderTableHtml(s.tables[3])
        ].join('');
      } else if (s.tables && s.tables[0]) {
        content = renderTableHtml(s.tables[0]);
      } else {
        content = `<div class="info-box"><strong>Station Prosedur Mandiri (${escapeHtml(s.category)}):</strong><br>${escapeHtml(s.doorScenario)}<br><br><strong>Catatan Alat &amp; Penguji:</strong> ${escapeHtml(s.notes || '')}</div>`;
      }
      const photos = (s.images && s.images.length) ? `
        <div class="photo-grid">${s.images.map(img => `
          <div class="photo-card" data-src="${escapeHtml(img.src)}">
            <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.caption || 'Foto klinis')}" loading="lazy" />
            <div class="photo-cap">${escapeHtml(img.caption || '')}</div>
          </div>`).join('')}</div>` : '';
      bodyHtml = content + photos;
    } else if (activeTab === 'pf') {
      let inner = '';
      const isPsych = st.groupId === 'knp-psikiatri' && s.tables && s.tables.length >= 4;
      if (s.tables && s.tables.length > 1) {
        const pfTables = isPsych ? [s.tables[1]] : s.tables.slice(1);
        inner = pfTables.map(t => `<h4 class="sp-sec-title">${escapeHtml(t.title)}</h4>` + renderTableHtml(t)).join('');
        if (s.images && s.images.length) {
          inner += `<div class="photo-grid">${s.images.map(img => `
            <div class="photo-card" data-src="${escapeHtml(img.src)}">
              <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.caption || 'Foto klinis')}" loading="lazy" />
              <div class="photo-cap">${escapeHtml(img.caption || '')}</div>
            </div>`).join('')}</div>`;
        }
      } else {
        inner = `<div class="info-box"><strong>Catatan Peralatan &amp; Fokus Penilaian:</strong><br>${escapeHtml(s.notes || 'Ikuti langkah pada tab Checklist Penguji.')}</div>`;
      }
      bodyHtml = inner;
    } else if (activeTab === 'checklist') {
      const secs = cl.sections.map((sec, si) => `
        <div class="cl-section">
          <div class="cl-sec-title">${escapeHtml(sec.heading)}</div>
          ${sec.items.map((item, ii) => {
            const key = `${st.slot}:${st.scenarioId}:${si}:${ii}`;
            const val = scores[key];
            return `
              <div class="cl-row">
                <div class="cl-text">${escapeHtml(item)}</div>
                <div class="cl-btns">
                  <button type="button" class="score-btn ${val === 0 ? 'picked-0' : ''}" data-key="${key}" data-val="0">0</button>
                  <button type="button" class="score-btn ${val === 1 ? 'picked-1' : ''}" data-key="${key}" data-val="1">1</button>
                  <button type="button" class="score-btn ${val === 2 ? 'picked-2' : ''}" data-key="${key}" data-val="2">2</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `).join('');

      bodyHtml = `
        <div class="cl-head">
          <div>
            <div style="font-weight:700;font-size:0.9rem">${escapeHtml(cl.title)}</div>
            <div style="font-size:0.75rem;color:var(--text-muted)">0 = tidak dilakukan · 1 = dilakukan kurang benar/lengkap · 2 = dilakukan dengan benar</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="badge ${sc.scoredCount > 0 ? (sc.pct >= 70 ? 'KMS' : '') : ''}" style="${sc.scoredCount > 0 && sc.pct < 70 ? 'background:var(--danger-bg);color:var(--danger);border-color:var(--danger-border);' : ''}">${sc.scoredCount > 0 ? (sc.pct >= 70 ? 'LULUS (NBL ≥ 70)' : 'REMEDIAL (< 70)') : 'NBL: 70%'}</span>
            <span class="cl-score-big">${sc.earned} / ${sc.maxScore} (${sc.pct}%)</span>
            <button type="button" class="btn btn-ghost btn-sm" id="btnResetScore">Reset Skor</button>
          </div>
        </div>
        ${secs}
      `;
    }

    const panel = document.getElementById('detailPanel');
    panel.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="dh-badges">
            <span class="badge ${g.block}">Station ${st.slot} · ${g.block}</span>
            <span class="badge">${escapeHtml(g.label)}</span>
            <span class="badge">${escapeHtml(s.skdi || '')}</span>
          </div>
          <h2 class="detail-title">${escapeHtml(s.title)}</h2>
          <p class="detail-sub">${escapeHtml(s.category || '')} ${s.complaint ? '· ' + escapeHtml(s.complaint) : ''}</p>
          ${s.definition ? `<p class="detail-def"><strong>Definisi:</strong> ${escapeHtml(s.definition)}</p>` : ''}
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="btnDetailRoll">↻ Ganti Kasus Acak</button>
      </div>
      <div class="tabs-bar">
        <button type="button" class="tab-btn ${activeTab === 'door' ? 'active' : ''}" data-tab="door">Soal Depan Pintu (A4)</button>
        <button type="button" class="tab-btn ${activeTab === 'sp' ? 'active' : ''}" data-tab="sp">Skenario SP / Pasien</button>
        <button type="button" class="tab-btn ${activeTab === 'pf' ? 'active' : ''}" data-tab="pf">Kartu PF &amp; Penunjang</button>
        <button type="button" class="tab-btn ${activeTab === 'checklist' ? 'active' : ''}" data-tab="checklist">Checklist Penguji (${sc.pct}%)</button>
      </div>
      <div class="detail-body">${bodyHtml}</div>
    `;

    panel.querySelectorAll('.tab-btn').forEach(tb => {
      tb.addEventListener('click', () => { activeTab = tb.dataset.tab; renderDetail(); });
    });
    panel.querySelector('#btnDetailRoll').addEventListener('click', () => {
      const others = new Set(stations.filter(x => x.slot !== st.slot).map(x => x.scenarioId));
      st.scenarioId = pickRandomFrom(GROUP_MAP[st.groupId].pool, others);
      revealedCards[st.slot] = false;
      renderAll();
    });

    const bFs = panel.querySelector('#btnOpenFs');
    const bPng = panel.querySelector('#btnDlPng');
    const bPdf = panel.querySelector('#btnPrintPdf');
    if (bFs) bFs.addEventListener('click', openFullscreenA4);
    if (bPng) bPng.addEventListener('click', () => downloadA4Png(st));
    if (bPdf) bPdf.addEventListener('click', () => printA4Pdf(st));

    const rev1 = panel.querySelector('#btnToggleReveal');
    const rev2 = panel.querySelector('#btnToggleRevealInner');
    if (rev1) rev1.addEventListener('click', () => { revealedCards[st.slot] = !revealedCards[st.slot]; renderDetail(); });
    if (rev2) rev2.addEventListener('click', () => { revealedCards[st.slot] = true; renderDetail(); });

    const btnResetScore = panel.querySelector('#btnResetScore');
    if (btnResetScore) btnResetScore.addEventListener('click', () => {
      const prefix = `${st.slot}:${st.scenarioId}:`;
      Object.keys(scores).forEach(k => { if (k.startsWith(prefix)) delete scores[k]; });
      renderAll();
    });

    panel.querySelectorAll('.score-btn').forEach(sb => {
      sb.addEventListener('click', () => {
        const k = sb.dataset.key;
        const v = Number(sb.dataset.val);
        if (scores[k] === v) delete scores[k]; else scores[k] = v;
        renderCircuit(); renderDetail();
      });
    });

    panel.querySelectorAll('.photo-card').forEach(pc => {
      pc.addEventListener('click', () => {
        document.getElementById('lightboxImg').src = pc.dataset.src;
        document.getElementById('lightbox').classList.add('open');
      });
    });
  }

  document.getElementById('lightboxClose').addEventListener('click', () => document.getElementById('lightbox').classList.remove('open'));
  document.getElementById('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') e.currentTarget.classList.remove('open'); });

  function renderAll() {
    renderTimer();
    renderCircuit();
    renderDetail();
  }

  renderAll();
})();
