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
      collection:{...lang.collection,
        sidebar:{...lang.collection.sidebar,searchAll:'Cari semua',collections:'Koleksi'},
        collectionTop:{...lang.collection.collectionTop,sortBy:'Urutkan',viewAs:'Tampilan',viewAsList:'Daftar',viewAsGrid:'Kisi'},
      },
      ui:{...lang.ui,toast:{...lang.ui.toast,entrySaved:'Draf tersimpan',onFailToPersist:'Gagal menyimpan draf. %{details}',missingRequiredField:'Lengkapi kolom wajib sebelum menyimpan.'}},
      editor: {...lang.editor,
        editorWidgets:{...lang.editor.editorWidgets,list:{...lang.editor.editorWidgets.list,add:'+ Tambah %{item}',addType:'+ Tambah %{item}'}},
        editorControl:{...lang.editor.editorControl,field:{...lang.editor.editorControl.field,optional:'opsional'}},
        editorToolbar: {
        ...lang.editor.editorToolbar,
        publish: 'Simpan draf', publishNow: 'Simpan sekarang', published: 'Simpan draf', viewLive:'Lihat situs ↗', backCollection:'Mengedit %{collectionLabel}', deleteEntry:'Hapus entri',deletePublishedEntry:'Hapus entri',duplicate:'Salin',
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
    label: 'Pemutar Spotify di isi tulisan',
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
      if(collection==='about_archive' && data.has('entries')){
        const used=new Set();
        const normalized = data.update('entries',entries=>entries.map(frame=>{
          const slug=String(frame.get('id')||frame.get('title')||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
          if(!slug||used.has(slug))throw Error('Setiap foto harus punya ID unik. Periksa '+(slug||'ID kosong')+'.');
          if (frame.get('image') && !frame.get('alt')?.trim()) throw Error('Isi deskripsi foto untuk '+frame.get('title')+'.');
          if (!frame.get('image') && !frame.get('story')?.trim() && !frame.get('role')?.trim()) {
            throw Error('Isi foto atau cerita untuk '+frame.get('title')+'.');
          }
          used.add(slug);
          return frame.set('id',slug);
        }));
        if (!normalized.has('layout')) return normalized;
        const layout = normalized.get('layout');
        return normalized.set('layout',Object.fromEntries(
          Object.entries(layout?.toJS?.() ?? layout ?? {}).filter(([id])=>used.has(id))
        ));
      }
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
  CMS.registerPreviewStyle('/design-tokens.css');
  CMS.registerPreviewStyle(document.getElementById('cms-editor-style').href);
  const previewData=entry=>entry.get('data')?.toJS?.() ?? {};
  CMS.registerPreviewTemplate('study-prescriptions',({entry})=>{
    const h=window.h,d=previewData(entry);
    const check=d.review_status==='perlu-dicek';
    const reviewed=new Date(d.reviewed_on+'T00:00:00');
    return h('article',{'data-admin-foundation':'',className:'reading-preview recipe-preview'},
      h('h1',null,d.title||'Resep baru'),
      h('span',{className:'chip'},[d.block?.toUpperCase(),({mata:'Mata',kulit:'Kulit',tht:'THT'})[d.system]].filter(Boolean).join(' · ')),
      h('span',{className:'chip '+(check?'pending':'')},check?'⚠ Perlu dicek':d.review_status==='berlaku'?'✓ Berlaku':d.review_status==='digantikan'?'↻ Digantikan':'Belum ditinjau'),
      h('p',null,d.summary),
      d.notes && h('aside',null,'⚠ ',d.notes),
      h('h2',{id:'recipe-definition'},'Definisi penyakit'),h('p',null,d.definition),
      h('h2',null,'Manifestasi klinis'),h('p',null,d.diagnosis),
      d.non_drug && h('section',null,h('h2',null,'Terapi non-obat'),d.non_drug),
      (d.regimens||[]).map((r,i)=>h('section',{key:i},
        h('h2',{id:'recipe-regimen-'+i},r.title),r.note && h('aside',null,'⚠ ',r.note),
        (r.drugs||[]).map((drug,j)=>h('p',{key:j},h('strong',null,drug.name),
          h('br'),[drug.dose,drug.rule,drug.duration,drug.form,drug.fornas&&'Fornas · '+drug.fornas,drug.note].filter(Boolean).join(' · '))),
        (r.prescriptions||[]).map((rx,j)=>h('div',{key:j},rx.r,h('br'),rx.s)))),
      h('h2',{id:'recipe-sources'},'Sumber'),
      (d.sources||[]).map((s,i)=>h('p',{key:i},/^https:\/\//i.test(s.url)?h('a',{href:s.url,target:'_blank',rel:'noopener noreferrer'},s.label+' ↗'):s.label)),
      Number.isFinite(+reviewed)&&h('p',null,'Ditinjau '+reviewed.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})),
      d.practice && h('a',{className:'chip',href:'/ruang-belajar/latihan-soal/?paket='+encodeURIComponent(d.practice),target:'_blank',rel:'noopener'},d.practice+' ↗'));
  });
  const frameId = frame => String(frame.id || frame.title || '').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const frameLimit = value => Math.round(Math.max(-12,Math.min(12,value)));
  CMS.registerWidget('frames-layout', window.createClass({
    componentDidMount() { window.addEventListener('archive-layout-change',this.move); },
    componentWillUnmount() { window.removeEventListener('archive-layout-change',this.move); },
    move({detail:{id,x,y}}) {
      const layout = {...(this.props.value?.toJS?.() ?? this.props.value)};
      if (x || y) layout[id] = [x,y];
      else delete layout[id];
      this.props.onChange(layout);
    },
    render() {
      const h = window.h;
      return h('div',{id:this.props.forID,className:'frames-layout-control'},
        h('p',null,'Buka Pratinjau, lalu geser kartu. Dengan keyboard, pilih kartu dan gunakan tombol panah. Home mereset satu kartu.'),
        h('button',{type:'button',className:'quiet',onClick:()=>this.props.onChange({})},'Reset posisi semua kartu'));
    }
  }));
  const FramesBoard = window.createClass({
    componentDidMount() {
      this.resizeObserver = new ResizeObserver(this.paintThread);
      this.resizeObserver.observe(this.board);
      this.paintThread();
    },
    componentDidUpdate() { this.paintThread(); },
    componentWillUnmount() { this.resizeObserver.disconnect(); },
    paintThread() {
      const bounds = this.board.getBoundingClientRect();
      const points = [...this.board.querySelectorAll('.frame-pin')].map(pin => {
        const rect = pin.getBoundingClientRect();
        return [rect.left + rect.width/2 - bounds.left, rect.top + rect.height/2 - bounds.top];
      });
      const path = points.map(([x,y],index)=>{
        if (!index) return 'M '+x+' '+y;
        const [previousX,previousY] = points[index-1];
        const mid = (previousX+x)/2;
        const sag = Math.min(28,Math.abs(x-previousX)*.12);
        return `C ${mid} ${previousY+sag}, ${mid} ${y+sag}, ${x} ${y}`;
      }).join(' ');
      this.thread.setAttribute('d',path);
    },
    commit(id,x,y) {
      window.dispatchEvent(new CustomEvent('archive-layout-change',{detail:{id,x:frameLimit(x),y:frameLimit(y)}}));
    },
    start(event,id,x,y) {
      if (!event.isPrimary || event.button !== 0) return;
      const card = event.currentTarget;
      card.setPointerCapture(event.pointerId);
      this.drag = {id,x,y,left:event.clientX,top:event.clientY,pointer:event.pointerId};
    },
    move(event) {
      const drag = this.drag;
      if (drag?.pointer !== event.pointerId) return;
      const card = event.currentTarget;
      drag.nextX = frameLimit(drag.x + (event.clientX-drag.left)*100/card.offsetWidth);
      drag.nextY = frameLimit(drag.y + (event.clientY-drag.top)*100/card.offsetHeight);
      card.style.translate = `${drag.nextX}% ${drag.nextY}%`;
      this.paintThread();
    },
    end(event,save) {
      const drag = this.drag;
      if (drag?.pointer !== event.pointerId) return;
      this.drag = null;
      if (save && drag.nextX !== undefined) this.commit(drag.id,drag.nextX,drag.nextY);
      else event.currentTarget.style.translate = `${drag.x}% ${drag.y}%`;
      this.paintThread();
    },
    render() {
      const h = window.h, {data,getAsset} = this.props;
      return h('article',{'data-admin-foundation':'',className:'frames-preview'},
        h('div',{className:'frame-board',ref:node=>{this.board=node;}},
          h('svg',{className:'frame-thread','aria-hidden':true},h('path',{ref:node=>{this.thread=node;}})),
          (data.entries||[]).map((frame,index)=>{
            const id = frameId(frame);
            const [x,y] = data.layout?.[id] || [0,0];
            return h('button',{key:id||index,type:'button',className:'frame-card',style:{translate:`${x}% ${y}%`},
              'aria-label':'Atur posisi '+frame.title,
              'aria-keyshortcuts':'ArrowLeft ArrowRight ArrowUp ArrowDown Home',
              onPointerDown:event=>this.start(event,id,x,y),onPointerMove:this.move,
              onPointerUp:event=>this.end(event,true),onPointerCancel:event=>this.end(event,false),
              onKeyDown:event=>{
                const moves={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]};
                if (event.key!=='Home' && !moves[event.key]) return;
                event.preventDefault();
                if (event.key==='Home') this.commit(id,0,0);
                else this.commit(id,x+moves[event.key][0],y+moves[event.key][1]);
              }},
              h('span',{className:'frame-pin','aria-hidden':true}),
              frame.image ? h('img',{src:getAsset(frame.image)?.toString(),alt:frame.alt||'',draggable:false})
                : h('span',{className:'frame-note'},frame.story||frame.title),
              h('small',null,frame.category),h('strong',null,frame.title),
              h('small',null,frame.date?.replace(/ · tanggal publikasi$/,'')));
          })));
    }
  });
  CMS.registerPreviewTemplate('frames',({entry,getAsset})=>window.h(FramesBoard,{data:previewData(entry),getAsset}));
  CMS.registerPreviewTemplate('journal', ({ entry, widgetFor, getAsset }) => {
    const data = entry.get('data');
    const element = window.h;
    const cover = data.get('cover');
    const date = data.get('date');
    const legacy = data.get('body')?.toArray() ?? [];
    return element('article', { className: 'cms-journal-preview', 'data-admin-foundation':'', lang: 'id' },
      element('header', null,
        data.get('category') && element('p', { className: 'cms-preview-meta' }, data.get('category')),
        element('h1', null, data.get('title') || 'Judul artikel'),
        date && element('p', { className: 'cms-preview-meta' }, new Date(date+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})),
        data.get('short') && element('p', { className: 'cms-preview-summary' }, data.get('short')),
      ),
      cover && element('img', { src: window.adminImageURL(cover)!==cover?window.adminImageURL(cover):String(getAsset(cover)), alt: data.get('cover_alt') || '' }),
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
    return h('article', { className: 'quiz-preview', 'data-admin-foundation':'', lang: 'id' },
      ...questions.slice(this.state.index, this.state.index + 1).map(q => {
        const options = q.options || [];
        const key = q.correct == null || q.correct === '' ? -1 : Number(q.correct);
        return h('section', { key: q.id },
          h('h2', null, 'Soal '+q.id,' ',q.topic && h('small',{className:'chip'},q.topic)),
          (q.image?.startsWith('/quiz-images/') || q.image?.startsWith('/api/study-account/admin-preview/images/')) && h('img', { src: q.image, alt: q.imageCaption || '', loading: 'lazy' }),
          h('p', null, q.question),
          h('ol', { type: 'A' }, ...options.map((option, i) =>
            h('li', { key: i, className: i === key ? 'correct' : '' }, option))),
          h('strong', null, this.state.section === 'recall' ? 'Jawaban' : options[key] ? 'Kunci ' + String.fromCharCode(65 + key) : 'Periksa kunci jawaban'),
          h('p', null, q.explanation ?? q.answer),
          q.source && h('small', {className:'chip'}, q.source)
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
    'knp-ub-2024',
    'knp-ub-2022',
    'knp-ub-2021',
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
const sidebarToggle = document.getElementById('sidebar-toggle');
const sidebarPreference = 'admin.sidebar.compact';
function resizeSidebar(compact) {
  document.body.toggleAttribute('data-sidebar-compact', compact);
  sidebarToggle.setAttribute('aria-expanded', String(!compact));
  const label = compact ? 'Buka sidebar' : 'Ciutkan sidebar';
  sidebarToggle.setAttribute('aria-label', label);
  try { localStorage.setItem(sidebarPreference, compact ? '1' : '0'); } catch {}
}
try { resizeSidebar(localStorage.getItem(sidebarPreference) === '1'); } catch {}
sidebarToggle.addEventListener('click', () => resizeSidebar(!document.body.hasAttribute('data-sidebar-compact')));
document.addEventListener('click', event => {
  if (!event.target.closest('[data-sidebar-search]')) return;
  resizeSidebar(false);
  document.querySelector('#admin-sidebar input')?.focus();
});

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
