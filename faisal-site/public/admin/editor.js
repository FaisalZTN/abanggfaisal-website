const cmsStatus = document.getElementById('cms-status');
if (!window.CMS) {
  cmsStatus.textContent = 'CMS belum bisa dimuat. Periksa koneksi lalu muat ulang halaman.';
} else {
  if (location.origin === 'http://127.0.0.1:8202' || document.querySelector('meta[name="admin-preview"]')) {
    CMS.registerEventListener({
      name: 'postSave',
      handler: ({entry}) => {
        const collection = entry.get('collection');
        if (document.querySelector('meta[name=admin-preview]') || ['study-prescriptions','study-quiz-banks'].includes(collection)) {
          window.dispatchEvent(new CustomEvent('local-draft-saved', {detail:collection}));
        }
      },
    });
    const lang = CMS.getLocale('en');
    CMS.registerLocale('admin-local', {
      ...lang,
      auth: {...lang.auth, login: 'Buka ruang kerja'},
      app: {...lang.app, header: {...lang.app.header, content: 'Konten', media: 'Media', quickAdd: 'Tambah konten'}},
      editor: {...lang.editor, editorToolbar: {
        ...lang.editor.editorToolbar,
        publish: 'Simpan draf', publishNow: 'Simpan sekarang', published: 'Simpan draf', viewLive:'Lihat situs ↗', writingIn:'Mengedit %{collectionLabel}',
        publishing: 'Menyimpan…', changesSaved: 'Tersimpan', unsavedChanges: 'Belum disimpan',
        publishAndCreateNew: 'Simpan dan buat baru', publishAndDuplicate: 'Simpan dan salin'
      }}
    });
  }
  (() => {
    const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const cells = line => line.replace(/^\||\|$/g, '').split('|').map(s => s.trim());
    const line = values => '| ' + values.map(v => v.replace(/\r?\n/g, ' ')).join(' | ') + ' |';
    CMS.registerEditorComponent({
      id: 'table', label: 'Tabel',
      fields: [
        {name: 'headers', label: 'Judul kolom (pisahkan dengan |)', widget: 'string'},
        {name: 'rows', label: 'Isi: satu baris per baris baru, pisahkan kolom dengan |', widget: 'text'}
      ],
      pattern: /^(\|[^\n]+\|)\n\|[\s:|\-]+\|\n((?:\|[^\n]*\|(?:\n|$))+)/m,
      fromBlock: match => ({headers: cells(match[1]).join(' | '), rows: match[2].trim().split('\n').map(l => cells(l).join(' | ')).join('\n')}),
      toBlock: data => {
        const headers = cells(data.headers || 'Kolom 1 | Kolom 2');
        return line(headers) + '\n' + line(headers.map(() => '---')) + '\n' + String(data.rows || '').split('\n').filter(Boolean).map(row => line(cells(row).slice(0, headers.length))).join('\n');
      },
      toPreview: data => '<div style="overflow:auto"><table><thead><tr>' + cells(data.headers || '').map(h => '<th>' + escape(h) + '</th>').join('') + '</tr></thead><tbody>' + String(data.rows || '').split('\n').filter(Boolean).map(row => '<tr>' + cells(row).map(c => '<td>' + escape(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'
    });
  })();

  // Save only the canonical Spotify URL, even when the input is copied iframe HTML.
  function spotifyEmbedUrl(value) {
    const input = String(value || '').trim();
    const source = /^<iframe\b[^>]*?\s+src=["']([^"']+)["']/i.exec(input)?.[1] ?? input;
    const track = /^https:\/\/open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?track\/([a-zA-Z0-9]{22})\/?(?:\?([^\s#]*))?$/.exec(source);
    if (!track) return '';
    const theme = new URLSearchParams(track[2]?.replaceAll('&amp;', '&')).get('theme');
    return `https://open.spotify.com/embed/track/${track[1]}${theme === '0' ? '?theme=0' : ''}`;
  }

  const spotifyBlock = /^\{\{spotify:([^\r\n]*)\}\}[ \t]*$/m;
  CMS.registerEditorComponent({
    id: 'spotify',
    label: 'Spotify',
    fields: [{ name: 'source', label: 'Kode Embed track atau tautan lagu', widget: 'text' }],
    pattern: spotifyBlock,
    fromBlock: ([, source]) => ({ source }),
    toBlock: ({ source }) => '{{spotify:' + spotifyEmbedUrl(source) + '}}',
    toPreview: ({ source }) => {
      const url = spotifyEmbedUrl(source);
      return url
        ? `<p><a href="${url}" target="_blank" rel="noopener noreferrer">Pemutar Spotify · Buka pratinjau lagu</a></p>`
        : '<p>Tempel kode Embed track atau tautan lagu Spotify.</p>';
    },
  });

  CMS.registerEventListener({
    name: 'preSave',
    handler: ({ entry }) => {
      const collection = entry.get('collection');
      const data = entry.get('data');
      if (collection === 'journal') {
        const article = data.get('article') || '';
        for (const [, source] of article.matchAll(new RegExp(spotifyBlock, 'gm'))) {
          if (!spotifyEmbedUrl(source)) throw new Error('Isi blok Spotify dengan kode Embed track atau tautan lagu yang valid.');
        }
      }
      const validDate = value => {
        if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith('0000')) {
          return false;
        }
        const parsed = new Date(value + 'T00:00:00Z');
        return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
      };

      if (collection === 'study_guidelines') {
        data.get('entries')?.forEach(item => {
          const reviewed = item.get('reviewed_on');
          if (reviewed && !validDate(reviewed)) {
            throw new Error(`${item.get('title')}: Terakhir ditinjau harus tanggal kalender yang valid (YYYY-MM-DD).`);
          }
        });
      }

      if (collection !== 'study_lectures') return;
      const { title, lecture_date: day, schedule_page: page, schedule_week: week, lecture_start: start, lecture_end: end } = data.toJS();
      const hasDay = day != null && day !== '';
      const hasPage = page != null && page !== '';
      const hasWeek = week != null && week !== '';
      if (hasDay && !validDate(day)) {
        throw new Error(`${title}: Tanggal kuliah harus tanggal kalender yang valid (YYYY-MM-DD).`);
      }
      if (hasPage && (!Number.isInteger(page) || page < 1)) {
        throw new Error(`${title}: Halaman PDF jadwal harus bilangan bulat minimal 1.`);
      }
      if (hasWeek && (!Number.isInteger(week) || week < 1)) {
        throw new Error(`${title}: Minggu jadwal harus bilangan bulat minimal 1.`);
      }
      if (hasDay !== (hasPage || hasWeek) || (hasPage && hasWeek)) {
        throw new Error(`${title}: Isi tanggal kuliah dan salah satu sumber (halaman atau minggu) bersama-sama.`);
      }
      const time = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
      if ((start || end) && !(hasDay && time.test(start) && time.test(end) && start < end)) {
        throw new Error(`${title}: Isi tanggal, sumber jadwal, dan jam mulai–selesai WITA yang valid.`);
      }
    }
  });
  CMS.registerPreviewStyle(document.getElementById('cms-editor-style').href);
  CMS.registerPreviewTemplate('journal', ({ entry, widgetFor, getAsset }) => {
    const data = entry.get('data');
    const element = window.h;
    const cover = data.get('cover');
    const date = data.get('date');
    const legacy = data.get('body')?.toArray() ?? [];
    return element('article', { className: 'cms-journal-preview', lang: 'id' },
      element('header', null,
        data.get('category') && element('p', { className: 'cms-preview-meta' }, data.get('category')),
        element('h1', null, data.get('title') || 'Judul artikel'),
        date && element('p', { className: 'cms-preview-meta' }, date),
        data.get('short') && element('p', { className: 'cms-preview-summary' }, data.get('short')),
      ),
      cover && element('img', { src: String(getAsset(cover)), alt: data.get('cover_alt') || '' }),
      element('div', { className: 'cms-preview-prose' },
        data.get('article')?.trim()
          ? widgetFor('article')
          : legacy.map((paragraph, index) => element('p', { key: index }, paragraph)),
      ),
    );
  });
  const quizPreview = window.createClass({
    getInitialState() { return { index: 0, section: 'questions' }; },
    componentDidMount() {
      this.selectQuestion = event => this.setState(event.detail);
      window.addEventListener('quiz-preview-selection', this.selectQuestion);
    },
    componentWillUnmount() { window.removeEventListener('quiz-preview-selection', this.selectQuestion); },
    render() {
    const { entry } = this.props;
    const h = window.h;
    const value = entry.getIn(['data', this.state.section]);
    const questions = Array.isArray(value) ? value : (value?.toJS?.() ?? []);
    return h('article', { className: 'quiz-preview', lang: 'id' },
      ...questions.slice(this.state.index, this.state.index + 1).map(q => {
        const options = q.options || [];
        const key = q.correct == null || q.correct === '' ? -1 : Number(q.correct);
        return h('section', { key: q.id },
          h('h2', null, [q.id, q.topic].filter(Boolean).join(' · ')),
          (q.image?.startsWith('/quiz-images/') || q.image?.startsWith('/api/study-account/admin-preview/images/')) && h('img', { src: q.image, alt: q.imageCaption || '', loading: 'lazy' }),
          h('p', null, q.question),
          h('ol', { type: 'A' }, ...options.map((option, i) =>
            h('li', { key: i, className: i === key ? 'correct' : '' }, option))),
          h('strong', null, this.state.section === 'recall' ? 'Jawaban' : options[key] ? 'Kunci ' + String.fromCharCode(65 + key) : 'Periksa kunci jawaban'),
          h('p', null, q.explanation ?? q.answer),
          q.source && h('small', {style:{background:'#eff4fc',borderRadius:12,padding:'4px 9px',color:'#40567d'}}, q.source)
        );
      })
    );
    }
  });
  // Decap selects the preview by file name for file collections.
  for (const file of [
    'metpen',
    'ksi-farmakologi',
    'ksi-mata',
    'ksi-bedah',
    'ksi-kulit-kelamin',
    'ksi-parasitologi',
    'ksi-parasitologi-teori',
    'ksi-praktikum-pa',
    'ksi-pretest-pa',
    'ksi-uprak-pa',
    'ksi-ub-2021',
    'ksi-ub-2022',
    'ksi-ub-2023',
    'knp-pretest-skill'
  ]) CMS.registerPreviewTemplate(file, quizPreview);

  const registerPackage = () => {
    const id = location.hash.split('/entries/')[1];
    if (id?.includes('-paket-')) CMS.registerPreviewTemplate(id, quizPreview);
  };
  registerPackage();
  window.addEventListener('hashchange',registerPackage);
  cmsStatus.hidden = true;
}

// Keep the native Decap collection list and its search in the mobile drawer.
const collectionsToggle = document.getElementById('collections-toggle');
function closeCollections() {
  collectionsToggle.setAttribute('aria-expanded', 'false');
}
collectionsToggle.addEventListener('click', () => {
  collectionsToggle.setAttribute('aria-expanded', collectionsToggle.getAttribute('aria-expanded') !== 'true');
});
window.addEventListener('hashchange', closeCollections);
document.addEventListener('click', event => {
  if (!event.target.closest('#collections-toggle, aside') || event.target.closest('aside a')) closeCollections();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && collectionsToggle.getAttribute('aria-expanded') === 'true') {
    closeCollections();
    collectionsToggle.focus();
  }
});
window.addEventListener('hashchange', () => {
  document.querySelector('.mobile-preview input').checked = false;
});

const tabs=document.querySelector('.mobile-preview');
function previewTab(active) {
  tabs.querySelector('input').checked=active;
  tabs.querySelectorAll('button').forEach((button,index)=>button.setAttribute('aria-pressed',String(index===Number(active))));
}
tabs.querySelectorAll('button').forEach((button,index)=>button.onclick=()=>previewTab(Boolean(index)));
window.addEventListener('hashchange',()=>previewTab(false));
