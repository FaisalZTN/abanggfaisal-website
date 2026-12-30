(() => {
  const dataEl = document.getElementById('anamnesis-data');
  const openBtn = document.getElementById('openAnamnesisBtn');
  const reader = document.getElementById('anamnesisReader');
  const closeBtn = document.getElementById('anCloseBtn');
  const filterBar = document.getElementById('anFilterBar');
  const sidebar = document.getElementById('anSidebar');
  const detail = document.getElementById('anDetail');
  const bodyEl = document.getElementById('anBody');
  const listToggle = document.getElementById('anListToggle');
  const searchInput = document.getElementById('anSearchInput');
  const lightbox = document.getElementById('anLightbox');
  const lightboxImg = document.getElementById('anLightboxImg');
  if (!dataEl || !openBtn || !reader) return;

  let BLOCKS = dataEl.dataset.source ? [] : JSON.parse(dataEl.textContent);
  let ALL = BLOCKS.flatMap(block => block.scenarios), request = null;
  const newCases = new Set(['kms-22', 'kms-23', 'kms-24', 'kms-25', 'ksi-14', 'knp-19', 'knp-20', 'knp-21']);
  const knpPsychIds = new Set(['knp-08', 'knp-09', 'knp-10', 'knp-11', 'knp-12', 'knp-16', 'knp-17', 'knp-18', 'knp-21']);
  const isKnpPsych = sc => sc.block === 'KNP' && knpPsychIds.has(sc.id);
  const sidebarHandle = document.getElementById('anSidebarHandle');
  const collapseKey = 'osce_sl4_sidebar_collapsed';
  const doneKey = 'osce_sl4_done_v2';
  const progress = document.getElementById('anProgress');
  let done = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(doneKey));
    if (Array.isArray(saved)) done = new Set(saved);
  } catch {}

  function studiedCount() {
    return ALL.filter(sc => done.has(sc.id)).length;
  }

  function stripTags(text) {
    const cell = document.createElement('template');
    cell.innerHTML = text;
    return cell.content.textContent.trim();
  }

  function diagnosisRow(sc) {
    return sc.tables.flatMap(table => table.rows.slice(1))
      .find(row => /Cara Diagnosis|Kriteria Diagnostik/i.test(stripTags(row[0])));
  }

  let activeBlock = 'ALL';
  let query = '';
  let activeId = ALL[0]?.id || '';

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const searchText = new WeakMap();
  function filtered() {
    const q = query.trim().toLowerCase();
    const list = ALL.filter(sc => {
      if (activeBlock === 'TODO' ? done.has(sc.id) : activeBlock !== 'ALL' && sc.block !== activeBlock) return false;
      if (!q) return true;
      if (!searchText.has(sc)) {
        searchText.set(sc, [sc.title, sc.category, sc.patientHint, sc.complaint, sc.skdi, sc.block,
          stripTags(diagnosisRow(sc)?.[1] || '')].join(' ').toLowerCase());
      }
      return searchText.get(sc).includes(q);
    });
    if (activeBlock === 'KNP') {
      return [...list.filter(sc => !isKnpPsych(sc)), ...list.filter(isKnpPsych)];
    }
    return list;
  }

  function renderTabs() {
    const completed = studiedCount();
    progress.value = completed;
    progress.max = ALL.length || 1;
    document.getElementById('anProgressText').textContent = `${completed} / ${ALL.length} dipelajari`;
    const tabs = [
      { code: 'ALL', label: 'Semua', count: ALL.length },
      ...BLOCKS.map(b => ({ code: b.code, label: b.code, count: b.count })),
      { code: 'TODO', label: 'Belum dipelajari', count: ALL.length - completed }
    ];
    filterBar.innerHTML = tabs.map(t =>
      `<button type="button" role="tab" class="an-tab${activeBlock === t.code ? ' active' : ''}" aria-selected="${activeBlock === t.code}" data-block="${t.code}">${esc(t.label)} <span class="an-tab-count">(${t.count})</span></button>`
    ).join('');
    filterBar.querySelectorAll('.an-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeBlock = btn.dataset.block;
        const list = filtered();
        if (list.length && !list.some(s => s.id === activeId)) activeId = list[0].id;
        renderTabs();
        filterBar.querySelector('[aria-selected="true"]').focus();
        renderSidebar();
        renderDetail();
      });
    });
  }

  function renderCaseBtn(sc) {
    const moduleReference = /mengacu modul/i.test(sc.skdi);
    const levels = [...new Set(sc.skdi.match(/\b(?:1|2|3[AB]|4A?)\b/g) || [])];
    const skdiLabel = moduleReference ? 'Modul SL4' : levels.length ? 'SKDI ' + levels.join(' / ') : '';
    return `<button type="button" class="an-case-btn${sc.id === activeId ? ' active' : ''}" data-id="${sc.id}">
      <span class="an-case-meta"><span>${esc(sc.block)} · #${sc.num}${done.has(sc.id) ? ' · Dipelajari' : ''}${newCases.has(sc.id) ? ' · Baru' : ''}</span>${skdiLabel ? `<span class="an-case-skdi" title="${esc(sc.skdi)}">${esc(skdiLabel)}</span>` : ''}</span>
      <span class="an-case-title">${esc(sc.title)}</span>
      <span class="an-case-sub">${esc(sc.complaint || sc.category)}</span>
    </button>`;
  }

  let visibleCases = [];
  function renderSidebar(list = filtered()) {
    visibleCases = list;
    if (!list.length) {
      sidebar.innerHTML = '<p class="an-empty">Tidak ada skenario yang cocok.</p>';
      return;
    }
    if (activeBlock === 'KNP') {
      const neuro = list.filter(sc => !isKnpPsych(sc));
      const psych = list.filter(isKnpPsych);
      let htmlOut = '';
      if (neuro.length) {
        htmlOut += `<div class="an-group-divider"><span>Neurologi</span><span class="an-group-count">(${neuro.length})</span></div>`;
        htmlOut += neuro.map(renderCaseBtn).join('');
      }
      if (psych.length) {
        htmlOut += `<div class="an-group-divider"><span>Psikiatri</span><span class="an-group-count">(${psych.length})</span></div>`;
        htmlOut += psych.map(renderCaseBtn).join('');
      }
      sidebar.innerHTML = htmlOut;
    } else {
      sidebar.innerHTML = list.map(renderCaseBtn).join('');
    }
  }

  sidebar.addEventListener('click', event => {
    const btn = event.target.closest('.an-case-btn');
    if (!btn) return;
    activeId = btn.dataset.id;
    sidebar.querySelector('.active')?.classList.remove('active');
    btn.classList.add('active');
    renderDetail(visibleCases);
    bodyEl.classList.remove('list-open');
    listToggle.setAttribute('aria-expanded', 'false');
    detail.scrollTop = 0;
  });

  function renderDetail(list = filtered()) {
    if (detail._scrollHandler) detail.removeEventListener('scroll', detail._scrollHandler);
    const sc = list.find(s => s.id === activeId) || list[0];
    if (!sc) {
      detail.innerHTML = '<p class="an-empty">Tidak ada skenario yang cocok. Ubah filter atau kata kunci.</p>';
      return;
    }
    const idx = list.findIndex(s => s.id === sc.id);
    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;

    const tocItems = [];
    const shortLabel = title => {
      if (/Anamnesis & Diagnosis/i.test(title)) return 'Anamnesis & Diagnosis';
      if (/Pemeriksaan Fisik/i.test(title)) return 'PF & Tatalaksana';
      if (/Anamnesis Lengkap/i.test(title)) return 'Anamnesis Psikiatri';
      if (/Pemeriksaan Mental 1/i.test(title)) return 'Status Mental (MSE)';
      if (/Cara Diagnosis/i.test(title)) return 'Kriteria Diagnosis';
      return title.length > 24 ? title.slice(0, 22) + '…' : title;
    };

    const diagnosis = diagnosisRow(sc);
    if (diagnosis) tocItems.push({ id: 'sec-diag', label: 'Kriteria Diagnosis' });
    const diagnosisHtml = diagnosis ? `<section id="sec-diag" class="an-card an-diagnosis" data-toc-sec="sec-diag">
      <div class="an-card-head">Cara diagnosis dan kriteria diagnostik</div>
      <div class="an-diagnosis-body">${diagnosis[1]}</div>
    </section>` : '';
    const tablesHtml = sc.tables.map((t, ti) => {
      const secId = `sec-tbl-${ti}`;
      tocItems.push({ id: secId, label: shortLabel(t.title) });
      const head = t.rows[0] || [];
      const bodyRows = t.rows.slice(1).filter(row => row !== diagnosis).map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
      return `<section id="${secId}" class="an-card" data-toc-sec="${secId}">
        <div class="an-card-head">${esc(t.title)}</div>
        <div class="an-table-wrap">
          <table class="an-table">
            <thead><tr>${head.map(h => `<th>${esc(h.replace(/<[^>]+>/g, '').trim())}</th>`).join('')}</tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
      </section>`;
    }).join('');

    if (sc.images.length) tocItems.push({ id: 'sec-photos', label: 'Foto Klinis' });
    const photosHtml = sc.images.length
      ? `<section id="sec-photos" class="an-card" data-toc-sec="sec-photos"><div class="an-card-head">Foto Klinis</div><div class="an-photos">${
          sc.images.map(im => `<figure class="an-photo-fig"><img src="${im.src}" alt="${esc(im.caption || sc.title)}" loading="lazy">${im.caption ? `<figcaption>${esc(im.caption)}</figcaption>` : ''}</figure>`).join('')
        }</div></section>`
      : '';

    const tocHtml = tocItems.map((it, i) =>
      `<button type="button" class="an-toc-link${i === 0 ? ' active' : ''}" data-target="${it.id}"><span class="an-toc-dot" aria-hidden="true"></span><span>${esc(it.label)}</span></button>`
    ).join('');

    detail.innerHTML = `<div class="an-detail-grid">
      <div class="an-detail-main">
        <div class="an-detail-head">
          <div class="an-badges">
            <span class="an-pill">${esc(sc.blockLabel)} · Skenario ${sc.num}</span>
            ${sc.skdi ? `<span class="an-pill skdi">${/mengacu modul/i.test(sc.skdi) ? esc(sc.skdi) : `SKDI: ${esc(sc.skdi)}`}</span>` : ''}
          </div>
          <h3 class="an-detail-title">${esc(sc.title)}</h3>
          ${sc.category ? `<p class="an-detail-cat">${esc(sc.category)}</p>` : ''}
          ${sc.definition ? `<p class="an-def-box"><strong>Definisi:</strong> ${esc(sc.definition)}</p>` : ''}
          <button type="button" class="an-nav-btn" id="anDoneBtn" aria-pressed="${done.has(sc.id)}">Tandai dipelajari</button>
        </div>
        ${diagnosisHtml}
        ${tablesHtml}
        ${photosHtml}
        <div class="an-nav-footer">
          <button type="button" class="an-nav-btn" id="anPrevBtn"${prev ? '' : ' disabled'}>← Sebelumnya${prev ? `: #${prev.num}` : ''}</button>
          <button type="button" class="an-nav-btn" id="anNextBtn"${next ? '' : ' disabled'}>${next ? `Berikutnya: #${next.num}` : 'Selesai'} →</button>
        </div>
      </div>
      <nav class="an-toc" aria-label="Tracker posisi bagian">
        <div class="an-toc-track">${tocHtml}</div>
      </nav>
    </div>`;

    const tocLinks = [...detail.querySelectorAll('.an-toc-link')];
    const tocSecs = [...detail.querySelectorAll('[data-toc-sec]')];
    tocLinks.forEach(btn => {
      btn.addEventListener('click', () => {
        const el = document.getElementById(btn.dataset.target);
        if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
        tocLinks.forEach(b => b.classList.toggle('active', b === btn));
      });
    });
    detail._scrollHandler = () => {
      const containerTop = detail.getBoundingClientRect().top;
      let currentId = tocSecs[0]?.id || '';
      for (const sec of tocSecs) {
        if (sec.getBoundingClientRect().top - containerTop <= 120) currentId = sec.id;
      }
      tocLinks.forEach(b => b.classList.toggle('active', b.dataset.target === currentId));
    };
    detail.addEventListener('scroll', detail._scrollHandler, { passive: true });

    detail.querySelector('#anDoneBtn').addEventListener('click', () => {
      if (done.has(sc.id)) done.delete(sc.id);
      else done.add(sc.id);
      try { localStorage.setItem(doneKey, JSON.stringify([...done])); } catch {}
      renderTabs();
      renderSidebar();
      renderDetail();
      (detail.querySelector('#anDoneBtn') || filterBar.querySelector('[aria-selected="true"]')).focus({preventScroll: true});
    });

    detail.querySelectorAll('.an-photo-fig img').forEach(img => {
      img.addEventListener('click', () => {
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        lightbox.classList.add('is-open');
      });
    });

    const prevBtn = document.getElementById('anPrevBtn');
    const nextBtn = document.getElementById('anNextBtn');
    if (prevBtn && prev) prevBtn.addEventListener('click', () => {
      activeId = prev.id; renderSidebar(); renderDetail(); detail.scrollTop = 0;
    });
    if (nextBtn && next) nextBtn.addEventListener('click', () => {
      activeId = next.id; renderSidebar(); renderDetail(); detail.scrollTop = 0;
    });
  }

  async function openReader() {
    reader.classList.add('is-open');
    reader.setAttribute('aria-hidden', 'false');
    document.body.classList.add('an-modal-open');
    try { if (location.hash !== '#skenario-anamnesis') history.replaceState(null, '', '#skenario-anamnesis'); } catch (_) {}
    closeBtn.focus();
    if (!ALL.length) {
      searchInput.disabled = true;
      detail.textContent = 'Memuat skenario…';
      try {
        request ??= fetch(dataEl.dataset.source, { signal: AbortSignal.timeout(8000) }).then(response => {
          if (!response.ok) throw Error('scenarios');
          return response.json();
        });
        BLOCKS = await request;
        ALL = BLOCKS.flatMap(block => block.scenarios);
        activeId ||= ALL[0]?.id || '';
      } catch {
        request = null;
        if (!reader.classList.contains('is-open')) return;
        const retry = document.createElement('button');
        retry.className = 'btn';
        retry.textContent = 'Coba muat lagi';
        retry.onclick = () => void openReader();
        detail.replaceChildren('Skenario belum bisa dimuat. ', retry);
        return;
      } finally {
        searchInput.disabled = false;
      }
    }
    if (!reader.classList.contains('is-open')) return;
    renderTabs();
    renderSidebar();
    renderDetail();
  }

  function closeReader() {
    reader.classList.remove('is-open');
    reader.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('an-modal-open');
    lightbox.classList.remove('is-open');
    try { if (location.hash === '#skenario-anamnesis') history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
    openBtn.focus();
  }

  openBtn.addEventListener('click', e => { e.preventDefault(); openReader(); });
  closeBtn.addEventListener('click', closeReader);
  lightbox.addEventListener('click', () => lightbox.classList.remove('is-open'));
  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    const list = filtered();
    if (visibleCases.length === list.length && list.every((sc, i) => visibleCases[i] === sc)) return;
    if (list.length && !list.some(s => s.id === activeId)) activeId = list[0].id;
    renderSidebar(list);
    renderDetail(list);
  });
  function toggleDesktopSidebar() {
    const collapsed = bodyEl.classList.toggle('sidebar-collapsed');
    if (sidebarHandle) {
      sidebarHandle.setAttribute('aria-expanded', String(!collapsed));
      sidebarHandle.setAttribute('title', collapsed ? 'Buka daftar (pintasan: [)' : 'Tutup daftar (pintasan: [)');
    }
    try { localStorage.setItem(collapseKey, collapsed ? '1' : '0'); } catch {}
  }
  if (sidebarHandle) {
    try {
      if (localStorage.getItem(collapseKey) === '1') {
        bodyEl.classList.add('sidebar-collapsed');
        sidebarHandle.setAttribute('aria-expanded', 'false');
        sidebarHandle.setAttribute('title', 'Buka daftar (pintasan: [)');
      }
    } catch {}
    sidebarHandle.addEventListener('click', toggleDesktopSidebar);
  }
  listToggle.addEventListener('click', () => {
    const open = bodyEl.classList.toggle('list-open');
    listToggle.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', e => {
    if (!reader.classList.contains('is-open')) return;
    if (e.key === 'Escape') {
      if (lightbox.classList.contains('is-open')) lightbox.classList.remove('is-open');
      else closeReader();
    } else if (e.target !== searchInput && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const list = filtered();
      const idx = list.findIndex(s => s.id === activeId);
      const nextIdx = e.key === 'ArrowRight' ? idx + 1 : idx - 1;
      if (nextIdx >= 0 && nextIdx < list.length) {
        activeId = list[nextIdx].id;
        renderSidebar();
        renderDetail();
        detail.scrollTop = 0;
      }
    }
  });
  if (location.hash === '#skenario-anamnesis') openReader();
})();
