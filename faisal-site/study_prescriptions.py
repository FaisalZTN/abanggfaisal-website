"""Resep Penyakit: validasi dan render halaman latihan peresepan per penyakit."""
import json
import re

from editorial import https_url

BASE = '/ruang-belajar/'
RESEP_PATH = BASE + 'resep/'
QUIZ_PATH = BASE + 'latihan-soal/'
SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')
DATE = re.compile(r'[0-9]{4}-[0-9]{2}-[0-9]{2}')
SYSTEMS = (('mata', 'Mata'), ('tht', 'THT'), ('kulit', 'Kulit'),
           ('neuropsikiatri', 'Neuropsikiatri'), ('muskuloskeletal', 'Muskuloskeletal'))
# SKDI 2012, as indexed in public/skdi-2012.json.
RECIPE_SKDI = {
    'blefaritis': '4A', 'glaukoma': '3B', 'hordeolum': '4A', 'keratitis': '3A',
    'konjungtivitis': '4A', 'otitis-eksterna': '4A', 'otitis-media-akut': '4A',
    'rinitis-alergika': '4A', 'rinitis-vasomotor': '4A', 'sinusitis': '3A',
    'dermatitis-atopik': '4A', 'impetigo': '4A', 'lepra': '4A',
    'pitiriasis-versikolor': '4A', 'tinea': '4A', 'varisela': '4A',
    'tetanus': '4A', 'tension-headache': '4A', 'migrain': '4A',
    'trigeminal-neuralgia': '3A', 'bells-palsy': '4A', 'penyakit-parkinson': '3A',
    'epilepsi': '3A', 'intoksikasi-akut-zat-psikoaktif': '3B',
    'gangguan-panik-cemas-menyeluruh-somatoform': '3A/4A', 'insomnia': '4A',
    'ulkus-terbuka-vulnus': '4A', 'ulkus-varikosum': '4A', 'gout-arthritis': '3A',
    'rheumatoid-arthritis': '3A', 'fraktur-tertutup': '3B', 'fraktur-terbuka': '3B',
    'osteoarthritis': '3A', 'osteomyelitis': '3B', 'osteoporosis': '3A',
}
STATUSES = ('draft', 'published')
REVIEW = {
    'berlaku': 'Sudah dicek dengan pedoman yang berlaku',
    'perlu-dicek': 'Perlu dicek ulang dengan pedoman terbaru',
    'digantikan': 'Pedoman sudah berubah, jangan dipakai',
}
PLACEHOLDER_SOURCE = re.compile(r'belum ada|belum diverifikasi|harus diverifikasi|perlu diverifikasi', re.I)
DISCLAIMER = ('Untuk latihan peresepan dewasa, bukan pengganti pertimbangan klinis dan pedoman terbaru. '
              'Periksa alergi, kehamilan, fungsi organ, dan interaksi obat sebelum meresepkan.')


def load_prescriptions(root, blocks, valid_date):
    """Baca JSON resep dan validasi ketat; kegagalan menghentikan build."""
    items = {}
    for path in sorted((root / 'content' / 'study-prescriptions').glob('*.json')):
        entry = json.loads(path.read_text(encoding='utf-8'))
        key = entry.get('id', '')
        if not SLUG.fullmatch(key) or key in items or path.stem != key:
            raise ValueError(f'ID resep tidak valid, ganda, atau tidak sama dengan nama berkas: {path.name}')
        items[key] = entry
        validate(entry, blocks, valid_date)
    return items


def validate(entry, blocks, valid_date):
    key = entry['id']
    if not entry.get('title', '').strip() or not entry.get('summary', '').strip():
        raise ValueError(f'Resep {key}: judul dan ringkasan wajib diisi.')
    if entry.get('block', 'ksi') not in blocks:
        raise ValueError(f'Resep {key}: blok tidak ditemukan.')
    if entry.get('system') not in dict(SYSTEMS):
        raise ValueError(f'Resep {key}: sistem tidak dikenal.')
    if entry.get('status') not in STATUSES:
        raise ValueError(f'Resep {key}: status harus draft atau published.')
    if entry.get('practice') and not SLUG.fullmatch(entry['practice']):
        raise ValueError(f'Resep {key}: ID paket latihan soal tidak valid.')
    if entry.get('review_status') not in REVIEW:
        raise ValueError(f'Resep {key}: status tinjauan tidak dikenal.')
    if entry.get('status') != 'published':
        return
    if not valid_date(entry.get('reviewed_on')) and not (
        entry['review_status'] == 'perlu-dicek' and not entry.get('reviewed_on') and valid_date(entry.get('added_on'))
    ):
        raise ValueError(f'Resep {key}: tanggal peninjauan wajib diisi dengan benar.')
    if not entry.get('definition', '').strip() or not entry.get('diagnosis', '').strip():
        raise ValueError(f'Resep {key}: definisi dan manifestasi klinis wajib diisi.')
    sources = entry.get('sources') or []
    if not sources:
        raise ValueError(f'Resep {key}: minimal satu sumber wajib dicantumkan.')
    for source in sources:
        if not source.get('label', '').strip():
            raise ValueError(f'Resep {key}: setiap sumber memerlukan label.')
        if PLACEHOLDER_SOURCE.search(source['label']):
            raise ValueError(f'Resep {key}: sumber masih berupa catatan "belum ada/harus diverifikasi"; simpan sebagai draft sampai sumbernya jelas.')
        if source.get('url') and not https_url(source['url']):
            raise ValueError(f'Resep {key}: URL sumber harus HTTPS.')
    regimens = entry.get('regimens') or []
    if not regimens:
        raise ValueError(f'Resep {key}: minimal satu regimen wajib diisi.')
    for example in entry.get('examples') or []:
        if not example.get('title', '').strip() or not example.get('lines') or any(
            not line.strip() for line in example['lines']
        ):
            raise ValueError(f'Resep {key}: contoh dari lampiran memerlukan judul dan isi.')
    for regimen in regimens:
        if not regimen.get('title', '').strip() or not regimen.get('drugs'):
            raise ValueError(f'Resep {key}: setiap regimen memerlukan judul dan obat.')
        for drug in regimen['drugs']:
            if not drug.get('name', '').strip() or not drug.get('dose', '').strip():
                raise ValueError(f'Resep {key}: setiap obat memerlukan nama dan dosis.')
        for line in regimen.get('prescriptions') or []:
            if not line.get('r', '').strip() or not line.get('s', '').strip():
                raise ValueError(f'Resep {key}: baris resep memerlukan R/ dan S.')


def format_date(value, months):
    year, month, day = value.split('-')
    return f'{int(day)} {months[int(month) - 1]} {year}'


def visible(entries, preview):
    return [item for item in entries.values() if preview or item['status'] == 'published']


def search_entries(entries, preview):
    labels = dict(SYSTEMS)
    result = []
    for item in sorted(visible(entries, preview), key=lambda x: x['title'].casefold()):
        names = ' '.join(drug['name'] for regimen in item['regimens'] for drug in regimen['drugs'])
        result.append((item['title'], f'Resep Penyakit · {labels[item["system"]]}', names,
                       f'{RESEP_PATH}{item["id"]}/'))
    return result


def render_drug(drug, e):
    def field(key):
        return f'<span>{e(drug[key])}</span>' if drug.get(key) else ''

    parts = [
        f'<div class="resep-drug-name"><strong>{e(drug["name"])}</strong>{field("form")}</div>',
        '<div class="resep-dose"><span class="resep-field-label">Dosis dan aturan pakai</span>'
        f'{field("dose")}{field("rule")}</div>',
    ]
    if drug.get('duration'):
        parts.append(f'<div class="resep-duration"><span class="resep-field-label">Durasi</span>{field("duration")}</div>')
    if drug.get('fornas'):
        parts.append(f'<span class="resep-fornas">Fornas 2023: {e(drug["fornas"])}</span>')
    if drug.get('note'):
        parts.append(f'<small>{e(drug["note"])}</small>')
    return '<li>' + ''.join(parts) + '</li>'


def render_regimen(regimen, e):
    html = [f'<article class="resep-regimen"><h3>{e(regimen["title"])}</h3>']
    if regimen.get('note'):
        html.append(f'<p class="resep-note">{e(regimen["note"])}</p>')
    html.append('<div class="resep-columns" aria-hidden="true"><span>Obat dan sediaan</span>'
                '<span>Dosis dan aturan pakai</span><span>Durasi</span></div>')
    html.append('<ul class="resep-drugs">' + ''.join(render_drug(d, e) for d in regimen['drugs']) + '</ul>')
    html.append('</article>')
    return ''.join(html)


def render_example(regimen, e):
    def line(text):
        prefix = re.match(r'(?:atau )?R/|S\.?(?=\s)', text)
        if not prefix:
            return e(text)
        return f'<b>{e(prefix[0])}</b>{e(text[prefix.end():])}'

    rows = ''.join(f'<li><code>{line(x["r"])}</code>\n<code>{line(x["s"])}</code></li>\n'
                   for x in regimen['prescriptions'])
    return (f'<article class="resep-rx"><div class="resep-rx-head"><h3>{e(regimen["title"])}</h3>'
            '<button type="button" class="btn resep-copy-btn" data-copy-rx hidden>Salin resep</button></div>'
            f'<ol role="list">{rows}</ol></article>')


def render_reference_example(example, e):
    rows = ''.join(f'<li><code>{e(line)}</code></li>' for line in example['lines'])
    return (f'<article class="resep-rx"><div class="resep-rx-head"><h3>{e(example["title"])}</h3>'
            '<button type="button" class="btn resep-copy-btn" data-copy-rx hidden>Salin resep</button></div>'
            f'<ol role="list">{rows}</ol></article>')


def prose(text, render_article):
    return '<div class="prose">' + render_article({'article': text}) + '</div>'


def practice_link(item):
    if item.get('practice'):
        return (f'<p><a class="btn" href="{QUIZ_PATH}?blok={item.get("block", "ksi")}&amp;paket={item["practice"]}">'
                'Latihan soal terkait @@arrow-right@@</a></p>')
    return '<p class="resep-note">Paket latihan soal untuk topik ini belum tersedia.</p>'


def review_banner(item):
    if item['review_status'] == 'berlaku':
        return ''
    note = ('Contoh dari bahan kuliah. Verifikasi obat, dosis, dan indikasi sebelum menggunakannya.'
            if item.get('added_on') and not item.get('reviewed_on') else
            'Cocokkan dosis dengan PNPK atau pedoman profesi sebelum dipakai belajar.')
    return f'<p class="resep-review-banner" role="note"><strong>Status: {REVIEW[item["review_status"]]}.</strong> {note}</p>'


def render_treatment(item, months, e, render_article):
    sections = [f'<section><h2>{title}</h2>{prose(item[key], render_article)}</section>'
                for key, title in [('definition', 'Definisi penyakit'), ('diagnosis', 'Manifestasi klinis')]
                if item.get(key, '').strip()]
    sections.append('<section><h2>Obat dan resep</h2>')
    if item.get('non_drug', '').strip():
        sections.append(f'<h3>Terapi non-obat</h3>{prose(item["non_drug"], render_article)}')
    sections.extend(render_regimen(r, e) for r in item['regimens'])
    sections.append('</section><section><h2>Contoh resep</h2>')
    examples = [render_example(r, e) for r in item['regimens'] if r.get('prescriptions')]
    examples.extend(render_reference_example(example, e) for example in item.get('examples') or [])
    sections.extend(examples or ['<p class="resep-note">Materi ini belum memuat contoh resep.</p>'])
    sections.append('</section><section><h2>Catatan</h2>')
    if item.get('notes', '').strip():
        sections.append(prose(item['notes'], render_article))
    sections.append(f'<p class="resep-note">{e(REVIEW[item["review_status"]])}.</p></section>')
    sources = ''.join(
        '<li>' + (f'<a href="{e(s["url"])}">{e(s["label"])} @@external-link@@</a>' if s.get('url') else e(s['label'])) + '</li>'
        for s in item.get('sources') or [])
    reviewed = (f'<p>Terakhir ditinjau {e(format_date(item["reviewed_on"], months))}.</p>'
                if item.get('reviewed_on') else
                f'<p>Ditambahkan {e(format_date(item["added_on"], months))}.</p>' if item.get('added_on') else '')
    return f'''{review_banner(item)}
        <div class="osce-material-layout">
          <div class="osce-material-body resep-body">{"".join(sections)}</div>
          <aside class="osce-material-source resep-source"><h2>Sumber</h2>
            <ul>{sources}</ul>
            {reviewed}
            {practice_link(item)}
            <p><a class="link-action" href="/ruang-belajar/generator-resep/">Latih penulisan resep</a></p>
          </aside>
        </div>'''


def render_detail(item, blocks, treatment, write, e):
    labels = dict(SYSTEMS)
    block = blocks[item.get('block', 'ksi')]
    write(f'{RESEP_PATH}{item["id"]}/', f'Resep {item["title"]}',
          f'Obat, dosis dewasa, dan contoh resep untuk {item["title"]}. {item["summary"]}', f'''
    <div class="public-editorial study-osce osce-material study-resep">
      <div class="editorial-forest"><div class="editorial-inner">
        <a class="link-action" href="{RESEP_PATH}">@@arrow-left@@ Resep Penyakit</a>
        <p class="osce-material-block">{e(labels[item["system"]])} · {e(block["title"])}</p>
        <h1>{e(item["title"])}</h1>
        <p>{e(item["summary"])}</p>
        <p class="resep-disclaimer" role="note"><strong>Materi belajar.</strong> {e(DISCLAIMER)}</p>
        {treatment}
      </div></div>
    </div>''', 'study')


def render_index(entries, treatments, write, e):
    groups = []
    for system, label in SYSTEMS:
        group = sorted((x for x in entries if x['system'] == system), key=lambda x: (x.get('catalogue_order') or 100, x['title'].casefold()))
        if not group:
            continue
        cards = []
        for item in group:
            level = RECIPE_SKDI.get(item['id'])
            badge = f'<span class="resep-skdi" data-skdi="{e(level or "")}">SKDI {e(level or "—")}</span>'
            cards.append(
                f'<li data-recipe-search-row><details><summary><span class="resep-sum-title">{e(item["title"])}</span>{badge}</summary>'
                f'<div class="resep-panel"><p>{e(item["summary"])}</p>{treatments[item["id"]]}'
                f'<a class="link-action" href="{RESEP_PATH}{item["id"]}/">Buka halaman {e(item["title"])} @@arrow-right@@</a>'
                '</div></details></li>')
        cards = ''.join(cards)
        groups.append(f'<section id="resep-{system}" aria-labelledby="resep-{system}-title">'
                      f'<div class="resep-sec-head"><h2 id="resep-{system}-title">{e(label)}</h2>'
                      f'<span class="resep-sec-meta">{len(group)} penyakit</span></div>'
                      f'<ul class="resep-list">{cards}</ul></section>')
    body = ''.join(groups) or '<p>Belum ada resep yang diterbitkan.</p>'
    write(RESEP_PATH, 'Resep Penyakit',
          'Obat, dosis dewasa, dan contoh resep per penyakit untuk blok Sensoris dan Integumentum, Neuropsikiatri, serta Muskuloskeletal.', f'''
    <div class="public-editorial study-osce study-resep" data-study-resep>
      <script defer src="/reading-motion.js"></script>
      <div class="editorial-forest"><div class="editorial-inner">
        <a class="link-action" href="{BASE}">@@arrow-left@@ Ruang Belajar</a>
        <h1>Resep Penyakit</h1>
        <p>Pilihan obat, dosis dewasa, dan contoh resep per penyakit untuk blok Sensoris dan Integumentum, Neuropsikiatri, serta Muskuloskeletal.</p>
        <p class="resep-disclaimer" role="note"><strong>Materi belajar.</strong> {e(DISCLAIMER)}</p>
        <div class="study-search resep-toolbar" data-recipe-filter hidden>
          <label class="visually-hidden" for="recipe-search">Cari penyakit, obat, gejala, atau SKDI</label>
          <div class="resep-toolbar-actions">
            <input id="recipe-search" type="search" autocomplete="off" placeholder="Cari penyakit, obat, gejala, atau SKDI">
            <button type="button" class="resep-tool-btn" data-recipe-expand>Buka semua</button>
            <button type="button" class="resep-tool-btn" data-recipe-reset>Reset</button>
          </div>
          <div class="resep-chips" role="group" aria-label="Filter sistem organ"></div>
          <p class="study-search-status" role="status"></p>
        </div>
        <div class="resep-results">{body}</div>
        <p class="resep-ref-strip"><strong>Daftar obat resmi</strong>
          <a class="link-action" href="https://e-fornas.kemkes.go.id/guest/daftar-obat">e-Fornas Kemenkes RI</a>
          <a class="link-action" href="https://satusehat.kemkes.go.id/kfa-browser">KFA Browser SatuSehat</a>
        </p>
      </div></div>
    </div>''', 'study')


def render_prescriptions(entries, blocks, months, write, e, render_article, preview):
    shown = visible(entries, preview)
    treatments = {}
    for item in shown:
        treatments[item['id']] = render_treatment(item, months, e, render_article)
        render_detail(item, blocks, treatments[item['id']], write, e)
    render_index(shown, treatments, write, e)
