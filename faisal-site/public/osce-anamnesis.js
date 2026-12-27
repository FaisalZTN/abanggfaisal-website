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
  const newCases = new Set(['kms-14', 'kms-15', 'knp-16', 'knp-17']);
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

  function filtered() {
    const q = query.trim().toLowerCase();
    return ALL.filter(sc => {
      if (activeBlock === 'TODO' ? done.has(sc.id) : activeBlock !== 'ALL' && sc.block !== activeBlock) return false;
      if (!q) return true;
      return [sc.title, sc.category, sc.patientHint, sc.complaint, sc.skdi, sc.block,
        stripTags(diagnosisRow(sc)?.[1] || '')].join(' ').toLowerCase().includes(q);
    });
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

  function renderSidebar() {
    const list = filtered();
    if (!list.length) {
      sidebar.innerHTML = '<p class="an-empty">Tidak ada skenario yang cocok.</p>';
      return;
    }
    sidebar.innerHTML = list.map(sc => {
      const moduleReference = /mengacu modul/i.test(sc.skdi);
      const levels = [...new Set(sc.skdi.match(/\b(?:1|2|3[AB]|4A?)\b/g) || [])];
      const skdiLabel = moduleReference ? 'Modul SL4' : levels.length ? 'SKDI ' + levels.join(' / ') : '';
      return `<button type="button" class="an-case-btn${sc.id === activeId ? ' active' : ''}" data-id="${sc.id}">
        <span class="an-case-meta"><span>${esc(sc.block)} · #${sc.num}${done.has(sc.id) ? ' · Dipelajari' : ''}${newCases.has(sc.id) ? ' · Baru' : ''}</span>${skdiLabel ? `<span class="an-case-skdi" title="${esc(sc.skdi)}">${esc(skdiLabel)}</span>` : ''}</span>
        <span class="an-case-title">${esc(sc.title)}</span>
        <span class="an-case-sub">${esc(sc.complaint || sc.category)}</span>
      </button>`;
    }).join('');
    sidebar.querySelectorAll('.an-case-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeId = btn.dataset.id;
        renderSidebar();
        renderDetail();
        bodyEl.classList.remove('list-open');
        listToggle.setAttribute('aria-expanded', 'false');
        detail.scrollTop = 0;
      });
    });
  }

  function renderDetail() {
    const list = filtered();
    const sc = list.find(s => s.id === activeId) || list[0];
    if (!sc) {
      detail.innerHTML = '<p class="an-empty">Tidak ada skenario yang cocok. Ubah filter atau kata kunci.</p>';
      return;
    }
    const idx = list.findIndex(s => s.id === sc.id);
    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;

    const diagnosis = diagnosisRow(sc);
    const diagnosisHtml = diagnosis ? `<div class="an-card an-diagnosis">
      <div class="an-card-head">Cara diagnosis dan kriteria diagnostik</div>
      <div class="an-diagnosis-body">${diagnosis[1]}</div>
    </div>` : '';
    const tablesHtml = sc.tables.map(t => {
      const head = t.rows[0] || [];
      const bodyRows = t.rows.slice(1).filter(row => row !== diagnosis).map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
      return `<div class="an-card">
        <div class="an-card-head">${esc(t.title)}</div>
        <div class="an-table-wrap">
          <table class="an-table">
            <thead><tr>${head.map(h => `<th>${esc(h.replace(/<[^>]+>/g, '').trim())}</th>`).join('')}</tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
      </div>`;
    }).join('');

    const photosHtml = sc.images.length
      ? `<div class="an-card"><div class="an-card-head">Foto Klinis</div><div class="an-photos">${
          sc.images.map(im => `<figure class="an-photo-fig"><img src="${im.src}" alt="${esc(im.caption || sc.title)}" loading="lazy">${im.caption ? `<figcaption>${esc(im.caption)}</figcaption>` : ''}</figure>`).join('')
        }</div></div>`
      : '';

    detail.innerHTML = `<div class="an-detail-inner">
      <div class="an-detail-head">
        <div class="an-badges">
          <span class="an-pill">${esc(sc.blockLabel)} · Skenario ${sc.num}</span>
          ${sc.skdi ? `<span class="an-pill skdi">${/mengacu modul/i.test(sc.skdi) ? esc(sc.skdi) : `SKDI: ${esc(sc.skdi)}`}</span>` : ''}
        </div>
        <h3 class="an-detail-title">${esc(sc.title)}</h3>
        ${sc.category ? `<p class="an-detail-cat">${esc(sc.category)}</p>` : ''}
        <button type="button" class="an-nav-btn" id="anDoneBtn" aria-pressed="${done.has(sc.id)}">Tandai dipelajari</button>
      </div>
      ${diagnosisHtml}
      ${tablesHtml}
      ${photosHtml}
      <div class="an-nav-footer">
        <button type="button" class="an-nav-btn" id="anPrevBtn"${prev ? '' : ' disabled'}>← Sebelumnya${prev ? `: #${prev.num}` : ''}</button>
        <button type="button" class="an-nav-btn" id="anNextBtn"${next ? '' : ' disabled'}>${next ? `Berikutnya: #${next.num}` : 'Selesai'} →</button>
      </div>
    </div>`;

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
    if (list.length && !list.some(s => s.id === activeId)) activeId = list[0].id;
    renderSidebar();
    renderDetail();
  });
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
