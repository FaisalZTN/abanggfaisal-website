const cmsStatus = document.getElementById('cms-status');
if (!window.CMS) {
  cmsStatus.textContent = 'CMS belum bisa dimuat. Periksa koneksi lalu muat ulang halaman.';
} else {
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
  cmsStatus.hidden = true;
}
