"""Build study dashboards, teacher directories and tutorials by block."""
import hashlib
import json
import re
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

from editorial import https_url
from study_prescriptions import load_prescriptions, render_prescriptions, search_entries
from study_calendar import schedule_reference, write_calendar

BASE = '/ruang-belajar/'
DEFAULT_BLOCK = 'ksi'
SLUG_PATTERN = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')
STUDY_QUOTE = '''
<figure class="study-quote">
  <blockquote lang="ar" dir="rtl">وَقُلْ رَّبِّ زِدْنِيْ عِلْمًا</blockquote>
  <figcaption>
    <span class="study-quote-translation">“Ya Tuhanku, tambahkanlah ilmu kepadaku.”</span>
    <a href="https://quran.kemenag.go.id/quran/per-ayat/surah/20?from=108&amp;to=135">QS Taha [20]: 114 · Qur’an Kemenag</a>
  </figcaption>
</figure>'''
MONTHS = ('Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
          'September', 'Oktober', 'November', 'Desember')
DATE_PATTERN = re.compile(r'[0-9]{4}-[0-9]{2}-[0-9]{2}')
TIME_PATTERN = re.compile(r'(?:[01][0-9]|2[0-3]):[0-5][0-9]')


def valid_date(value):
    if not isinstance(value, str) or not DATE_PATTERN.fullmatch(value):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def validate_lecture_schedule(item):
    title = item['title']
    day = item.get('lecture_date')
    page = item.get('schedule_page')
    week = item.get('schedule_week')
    has_day = day not in (None, '')
    has_page = page not in (None, '')
    has_week = week not in (None, '')
    confirmation = item.get('schedule_confirmation')
    if confirmation not in (None, '', 'confirmed', 'tentative') or (confirmation and not has_day):
        raise ValueError(f'{title}: konfirmasi jadwal hanya untuk sesi bertanggal dengan status yang valid.')
    not_held = item.get('class_not_held', False)
    if type(not_held) is not bool or (not_held and has_day):
        raise ValueError(f'{title}: status belum terlaksana hanya untuk kuliah tanpa jadwal aktif.')
    if has_day and not valid_date(day):
        raise ValueError(f'{title}: tanggal kuliah harus tanggal kalender yang valid (YYYY-MM-DD).')
    if has_page and (type(page) is not int or page < 1):
        raise ValueError(f'{title}: halaman PDF jadwal harus bilangan bulat minimal 1.')
    if has_week and (type(week) is not int or week < 1):
        raise ValueError(f'{title}: minggu jadwal harus bilangan bulat minimal 1.')
    source = item.get('schedule_source')
    has_named_source = isinstance(source, str) and bool(source.strip())
    if ((has_day and not (has_page or has_week or has_named_source))
            or (not has_day and (has_page or has_week)) or (has_page and has_week)):
        raise ValueError(f'{title}: isi tanggal kuliah dan sumber jadwal (halaman, minggu, atau nama pengumuman) bersama-sama.')
    start, end = item.get('lecture_start') or '', item.get('lecture_end') or ''
    if (start or end) and not (has_day and isinstance(start, str) and isinstance(end, str)
                              and TIME_PATTERN.fullmatch(start) and TIME_PATTERN.fullmatch(end) and start < end):
        raise ValueError(f'{title}: isi tanggal, sumber jadwal, dan jam mulai–selesai WITA yang valid.')


def build_study(root, output, write, head, escape, render_article, preview=False, *, icon=lambda name: ""):
    def records(collection):
        items = {}
        for path in sorted((root / 'content' / collection).glob('*.json')):
            entry = json.loads(path.read_text(encoding='utf-8'))
            if collection in ('study-tutorials','study-osce-materials') and entry.get('status')=='archived':
                continue
            key = entry['id']
            if not SLUG_PATTERN.fullmatch(key) or key in items:
                raise ValueError(f'ID Ruang Belajar tidak valid atau ganda: {path}')
            items[key] = entry
        return items

    blocks = records('study-blocks')
    if DEFAULT_BLOCK not in blocks:
        raise ValueError('Blok KSI diperlukan untuk tautan Ruang Belajar yang sudah ada.')
    for block in blocks.values():
        if not block.get('title', '').strip() or block.get('status') not in ('active', 'archived', 'coming-soon'):
            raise ValueError(f'Nama atau status blok tidak valid: {block["id"]}')

    teachers = records('study-teachers')
    lectures = records('study-lectures')
    tutorials = records('study-tutorials')
    prescriptions = load_prescriptions(root, blocks, valid_date)
    guidelines = json.loads((root / 'content/study-guidelines.json').read_text(encoding='utf-8')).get('entries') or []
    for item in (*teachers.values(), *lectures.values(), *tutorials.values()):
        if entry_block(item) not in blocks:
            raise ValueError(f'Blok tidak ditemukan: {item["title"]}.')

    for item in lectures.values():
        if any(key not in teachers for key in (item.get('teachers') or [])):
            raise ValueError(f'Pengajar tidak ditemukan: {item["title"]}')
        validate_lecture_schedule(item)
        for material in item.get('materials') or []:
            if not material.get('label', '').strip() or not https_url(material.get('url', '')):
                raise ValueError(f'Materi kuliah memerlukan judul dan URL HTTPS: {item["title"]}')
    for item in tutorials.values():
        if any(key not in lectures or entry_block(lectures[key]) != entry_block(item)
               for key in item.get('related') or []):
            raise ValueError(f'Kuliah terkait harus berasal dari blok yang sama: {item["title"]}')
        for topic in item.get('topics') or []:
            if not topic['title'].strip() or not topic['body'].strip():
                raise ValueError(f'Judul dan isi topik wajib diisi: {item["title"]}')
    for item in guidelines:
        if not item.get('title', '').strip() or not https_url(item.get('url', '')):
            raise ValueError('Guideline memerlukan judul dan URL HTTPS.')
        if item.get('kind') not in (None, '', 'document', 'portal'):
            raise ValueError(f'{item["title"]}: jenis rujukan tidak dikenal.')
        reviewed = item.get('reviewed_on')
        if reviewed and not valid_date(reviewed):
            raise ValueError(f'{item["title"]}: tanggal peninjauan guideline tidak valid.')
        if item.get('review_status') not in (None, '', 'berlaku', 'perlu-dicek', 'digantikan'):
            raise ValueError(f'{item["title"]}: status guideline tidak dikenal.')

    def block_entries(items):
        grouped = {block_id: {} for block_id in blocks}
        for key, item in items.items():
            grouped[entry_block(item)][key] = item
        return grouped

    # Validate references before excluding archived material from public views.
    lectures = {key: entry for key, entry in lectures.items() if entry.get('status') != 'archived'}
    lectures_by_block = block_entries(lectures)
    tutorials_by_block = block_entries(tutorials)
    teachers_by_block = block_entries(teachers)
    shared_guidelines = render_guidelines(guidelines, escape)
    compact_guidelines = render_guidelines(guidelines, escape, compact=True)
    comments_path = root / 'content/study-comments.json'
    comments = []
    if comments_path.is_file():
        comments = json.loads(comments_path.read_text(encoding='utf-8')).get('entries') or []
    schedule = defaultdict(list)
    published = sorted(
        (item for item in lectures.values()
         if item['status'] == 'published' and item.get('lecture_date')
         and (blocks[entry_block(item)]['status'] == 'active'
              or item.get('show_on_main_schedule') is True)),
        key=lambda item: (item['lecture_date'], item.get('lecture_start') or '99:99', item['number']),
    )
    for item in published:
        block_id = entry_block(item)
        schedule[item['lecture_date']].append({
            'title': item['title'],
            'start': item.get('lecture_start') or '',
            'end': item.get('lecture_end') or '',
            'location': item.get('lecture_location') or '',
            'block': blocks[block_id]['title'],
            'url': (BASE + 'materi/' if block_id == DEFAULT_BLOCK else block_path(block_id)) + '#' + item['id'],
        })
    output.mkdir(parents=True, exist_ok=True)
    (output / 'study-schedule.json').write_text(
        json.dumps(schedule, ensure_ascii=False, separators=(',', ':')), encoding='utf-8',
    )

    schedule_months = defaultdict(dict)
    for day, sessions in schedule.items():
        schedule_months[day[:7]][day] = sessions
    schedule_directory = output / 'study-schedule'
    schedule_directory.mkdir(exist_ok=True)
    for month, days in schedule_months.items():
        (schedule_directory / f'{month}.json').write_text(
            json.dumps(days, ensure_ascii=False, separators=(',', ':')), encoding='utf-8',
        )

    ordered = sorted(blocks.values(), key=lambda b: (b['id'] != DEFAULT_BLOCK,
                                                     b['status'] == 'coming-soon', b['title'].casefold()))
    for block in ordered:
        block_id = block['id']
        selector = block_selector(ordered, block_id, escape)
        if block['status'] == 'coming-soon':
            render_pending_block(block, selector, shared_guidelines, write, escape)
            continue
        render_block(block, selector, compact_guidelines if block_id == DEFAULT_BLOCK else shared_guidelines,
                     lectures_by_block[block_id], tutorials_by_block[block_id],
                     teachers, teachers_by_block[block_id], output, write, head, escape, render_article, preview,
                     icon=icon, comments=comments, prescriptions=search_entries(prescriptions, preview),
                     combined_schedule=[(item, blocks[entry_block(item)]) for item in published]
                     if block_id == DEFAULT_BLOCK else None)
        if block_id == DEFAULT_BLOCK:
            index_file = output / 'ruang-belajar' / 'index.html'
            if index_file.is_file():
                materi_dir = output / 'ruang-belajar' / 'materi'
                materi_dir.mkdir(parents=True, exist_ok=True)
                materi_html = index_file.read_text(encoding='utf-8').replace(
                    'https://abanggfaisal.my.id/ruang-belajar/"',
                    'https://abanggfaisal.my.id/ruang-belajar/materi/"',
                ).replace(
                    'href="/ruang-belajar/#',
                    'href="/ruang-belajar/materi/#',
                ).replace(
                    'Katalog kuliah, daftar dosen pengajar, dan catatan tutorial Keluhan Sensoris dan Integumentum.',
                    'Jadwal lengkap, katalog kuliah, daftar dosen pengajar, dan catatan tutorial blok Keluhan Sensoris dan Integumentum.',
                )
                (materi_dir / 'index.html').write_text(materi_html, encoding='utf-8')

    catalogue = json.loads((root / 'content/study-osce.json').read_text(encoding='utf-8'))
    materials = records('study-osce-materials')
    render_osce_materials(catalogue, materials, write, escape, render_article, preview)
    render_prescriptions(prescriptions, blocks, MONTHS, write, escape, render_article, preview)
    write(KSI_ATLAS_PATH, 'Atlas efloresensi', 'Skema lesi kulit untuk latihan OSCE Blok KSI.',
          render_ksi_atlas(escape), 'study')
    write(BASE + 'belajar-osce/', 'Belajar OSCE', 'Pilih semester dan blok untuk membuka Modul Skill Lab.',
          render_osce(catalogue, escape, output), 'study')

    write(BASE + 'skdi/', 'Database SKDI',
          'Daftar penyakit dan topik klinis berdasarkan kompetensi dokter.', """
    <div class="study-block skdi-tracker" data-skdi-tracker>
      <div class="skdi-heading">
        <div class="study-heading">
          <a class="link-action" href="/ruang-belajar/">@@arrow-left@@ Kembali ke Ruang Belajar</a>
          <h1>Database SKDI</h1>
          <p>Cari penyakit dan pantau progres belajar.</p>
        </div>
        <label class="skdi-edition">Edisi SKDI<select data-skdi-edition>
            <option value="2012" selected>SKDI 2012</option>
            <option value="2024">SKDI 2024</option>
          </select></label>
      </div>
      <div class="skdi-summary">
        <div><strong data-skdi-total>—</strong><small>Total entri</small></div>
        <div><strong data-skdi-done>—</strong><small>Dikuasai</small></div>
        <div><strong data-skdi-percent>—</strong><small>Progres belajar</small></div>
        <progress data-skdi-progress max="100" value="0" aria-label="Progres penguasaan seluruh entri"></progress>
      </div>
      <div class="skdi-filters">
        <label>Cari penyakit<input data-skdi-query type="search" placeholder="Contoh: otitis, anemia, gastritis"></label>
        <button class="skdi-filter-toggle" type="button" data-skdi-filter-toggle aria-controls="skdi-extra-filters" aria-expanded="false">Filter</button>
        <div class="skdi-extra-filters" id="skdi-extra-filters">
          <label>Sistem organ<select data-skdi-system><option value="">Semua sistem</option></select></label>
          <label>Status belajar<select data-skdi-status><option value="">Semua status</option>
            <option value="new">Belum dipelajari</option><option value="learning">Sedang dipelajari</option>
            <option value="done">Sudah dikuasai</option></select></label>
        </div>
        <a class="link-action skdi-guide-link" href="#skdi-competency-title">Panduan kompetensi <span aria-hidden="true">↓</span></a>
        <div class="skdi-levels" role="group" aria-label="Filter kompetensi">
          <button type="button" data-skdi-level="" aria-pressed="true">Semua</button>
          <button type="button" data-skdi-level="4A" data-level="4A" data-skdi-edition-only="2012" aria-pressed="false">4A</button>
          <button type="button" data-skdi-level="4" data-level="4" data-skdi-edition-only="2024" aria-pressed="false" hidden>4</button>
          <button type="button" data-skdi-level="3B" data-level="3B" aria-pressed="false">3B</button>
          <button type="button" data-skdi-level="3A" data-level="3A" aria-pressed="false">3A</button>
          <button type="button" data-skdi-level="2" data-level="2" aria-pressed="false">2</button>
          <button type="button" data-skdi-level="1" data-level="1" aria-pressed="false">1</button>
          <button type="button" data-skdi-level="3" data-level="3" data-skdi-edition-only="2024" aria-pressed="false" hidden>3</button>
        </div>
      </div>
      <div class="skdi-results-header">
        <h2 class="skdi-results-heading" data-skdi-results-heading tabindex="-1">Hasil pencarian</h2>
        <p class="meta" data-skdi-count role="status" aria-atomic="true">Memuat database…</p>
      </div>
      <p data-skdi-storage role="status" hidden></p>
      <div data-skdi-list class="skdi-list"></div>
      <div class="skdi-pager" data-skdi-pager hidden>
        <button type="button" data-skdi-prev>Sebelumnya</button><span data-skdi-page></span>
        <button type="button" data-skdi-next>Berikutnya</button>
      </div>
      <section class="skdi-source" aria-labelledby="skdi-competency-title">
        <h2 id="skdi-competency-title">Tingkat Kompetensi</h2>
        <div class="skdi-competency-grid">
          <article class="skdi-competency-card" data-level="4A">
            <span class="skdi-competency-number" data-skdi-top-level>4A</span>
            <div><h3>Mandiri dan tuntas</h3><p>Diagnosis dan penatalaksanaan secara mandiri hingga tuntas.</p></div>
          </article>
          <article class="skdi-competency-card" data-level="3B">
            <span class="skdi-competency-number" aria-label="Kompetensi 3B">3B</span>
            <div><h3>Gawat darurat</h3><p>Diagnosis, penatalaksanaan awal kegawatdaruratan, dan rujuk.</p></div>
          </article>
          <article class="skdi-competency-card" data-level="3A">
            <span class="skdi-competency-number" aria-label="Kompetensi 3A">3A</span>
            <div><h3>Bukan gawat darurat</h3><p>Diagnosis, penatalaksanaan awal kasus non-gawat darurat, dan rujuk.</p></div>
          </article>
          <article class="skdi-competency-card" data-level="2">
            <span class="skdi-competency-number" aria-label="Kompetensi 2">2</span>
            <div><h3>Diagnosis dan rujuk</h3><p>Menegakkan diagnosis dan menentukan rujukan yang tepat.</p></div>
          </article>
          <article class="skdi-competency-card" data-level="1">
            <span class="skdi-competency-number" aria-label="Kompetensi 1">1</span>
            <div><h3>Mengenali dan menjelaskan</h3><p>Mengenali serta menjelaskan gambaran klinis penyakit.</p></div>
          </article>
          <article class="skdi-competency-card" data-level="3" data-skdi-edition-only="2024" hidden>
            <span class="skdi-competency-number" aria-label="Kompetensi 3 tanpa A atau B">3</span>
            <div><h3>Tanpa subkategori A/B</h3><p>Dua entri tertulis 3 pada sumber; tidak diklasifikasikan ulang.</p></div>
          </article>
        </div>
        <details class="skdi-source-note"><summary>Sumber dan catatan database</summary>
          <p data-skdi-edition-only="2012">Standar Kompetensi Dokter Indonesia 2012, Konsil Kedokteran Indonesia,
          Lampiran 3 (Daftar Penyakit), halaman cetak 45–66. Nomor dan entri berulang mengikuti tabel sumber.</p>
          <p data-skdi-edition-only="2024" hidden>Keputusan KKI Nomor 193/KKI/KEP/VIII/2024, Lampiran 3, halaman cetak 90–113.
          Transkripsi dari PDF pindaian; verifikasi ke dokumen asli bila diperlukan. Entri berulang
          dipertahankan. Jumlah entri bukan jumlah penyakit unik.</p>
          <p>Status belajar disimpan pada browser ini, bukan penilaian kompetensi formal.</p>
        </details>
      </section>
      <noscript><p>Aktifkan JavaScript untuk mencari dan mencatat progres. Unduh data <a href="/skdi-2012.json">SKDI 2012</a> atau <a href="/skdi-2024.json">SKDI 2024</a>.</p></noscript>
    </div>""", 'study')


def entry_block(item):
    return item.get('block') or DEFAULT_BLOCK


def block_path(block_id):
    return BASE if block_id == DEFAULT_BLOCK else f'{BASE}blok/{block_id}/'


OSCE_PATH = BASE + 'belajar-osce/'
KSI_ATLAS_PATH = OSCE_PATH + 'ksi-1/atlas-efloresensi/'
STUDY_SUPPORT = '''
<details id="dukungan" class="study-collapsible">
<summary>@@coffee@@<h2 id="study-support-title">Dukung Ruang Belajar</h2>
  <small>Traktir kopi lewat QRIS.</small>@@chevron-right@@</summary>
<section class="study-support" data-study-support aria-labelledby="study-support-title">
  <div>
    <p>Dukung pembaruan jadwal, latihan soal, dan materi OSCE.</p>
    <div class="study-support-actions">
      <a class="btn" href="/study-support/qris-poster.webp" data-qris-open>Traktir kopi via QRIS @@external-link@@</a>
      <button type="button" data-study-copy>Salin tautan</button>
      <button type="button" data-study-share>Bagikan Ruang Belajar @@arrow-right@@</button>
    </div>
    <p class="study-support-note">Dukungan bersifat sukarela.</p>
    <p data-study-share-status role="status" aria-live="polite" hidden></p>
    <input data-study-share-url aria-label="URL Ruang Belajar" readonly hidden>
  </div>
  <a class="study-support-preview" href="/study-support/qris-poster.webp" data-qris-open aria-label="Buka poster QRIS">
    <img src="/study-support/qris-code.webp" width="895" height="890" loading="lazy" alt="Kode QRIS">
    <span>Pindai dari aplikasi pembayaran.</span>
  </a>
  <dialog class="study-qris-dialog" aria-labelledby="study-qris-title">
    <div class="study-qris-heading">
      <h3 id="study-qris-title">Traktir kopi via QRIS</h3>
      <form method="dialog"><button type="submit" aria-label="Tutup poster QRIS" autofocus>×</button></form>
    </div>
    <img data-qris-poster width="1135" height="1600" alt="Poster QRIS Faisal dengan kode pembayaran utuh">
    <p>Pindai dari aplikasi pembayaran.</p>
  </dialog>
</section>
</details>'''
OSCE_SECTIONS = (
    ('goals', 'Tujuan belajar'),
    ('preparation', 'Persiapan'),
    ('steps', 'Langkah keterampilan'),
    ('checklist', 'Checklist latihan'),
)


def osce_pdf(block, topic):
    return f'{block["pdf_url"]}#page={topic["pdf_page"]}' if block.get('pdf_url') else ''


def render_ksi_atlas(e):
    groups = (
        ('primer', 'Efloresensi primer', (
            ('makula', 'Makula', 'Perubahan warna setempat. Permukaan tetap datar.'),
            ('papul', 'Papul', 'Tonjolan padat, diameter < 0,5 cm.'),
            ('plak', 'Plak', 'Lesi terangkat berpuncak datar, diameter > 0,5 cm.'),
            ('vesikel', 'Vesikel', 'Lepuh berisi cairan serum, diameter < 0,5 cm.'),
            ('bula', 'Bula', 'Lepuh berisi cairan, diameter > 0,5 cm.'),
            ('pustul', 'Pustul', 'Tonjolan berbatas dengan isi nanah.'),
            ('nodul', 'Nodul', 'Tonjolan padat, diameter > 0,5 cm.'),
            ('urtika', 'Urtika', 'Tonjolan sementara akibat edema di dermis superfisial.'),
            ('kista', 'Kista', 'Rongga berdinding dengan isi cair atau semipadat.'),
            ('purpura', 'Purpura', 'Bercak merah keunguan yang tidak memucat saat ditekan.'),
        )),
        ('pembanding', 'Pembanding', (
            ('patch', 'Patch', 'Area perubahan warna yang lebih luas dan tetap datar.'),
            ('angioedema', 'Angioedema', 'Pembengkakan pada lapisan lebih dalam. Bandingkan dengan urtika.'),
        )),
        ('sekunder', 'Efloresensi sekunder', (
            ('skuama', 'Skuama', 'Serpihan lapisan tanduk yang terlepas dari permukaan.'),
            ('krusta', 'Krusta', 'Serum, darah, atau nanah yang mengering di permukaan.'),
            ('likenifikasi', 'Likenifikasi', 'Kulit menebal dengan garis kulit makin jelas.'),
            ('fisura', 'Fisura', 'Celah linier yang dapat masuk ke dermis.'),
            ('erosi', 'Erosi', 'Kehilangan lapisan epidermis secara superfisial.'),
            ('ekskoriasi', 'Ekskoriasi', 'Jejak garukan, sering linier. Dapat mencapai dermis papiler dan disertai bintik perdarahan.'),
            ('ulkus', 'Ulkus', 'Kehilangan jaringan yang mencapai dermis atau lebih dalam.'),
            ('skar', 'Skar', 'Jaringan parut. Bisa datar, cekung, atau menonjol.'),
        )),
    )
    sections = []
    for key, heading, entries in groups:
        cards = ''.join(
            f'<li><svg viewBox="0 0 136 78" width="136" height="78" aria-hidden="true" focusable="false">'
            f'<use href="/modul/ksi-efloresensi.svg#{slug}" width="136" height="78"/></svg>'
            f'<h3>{e(name)}</h3><p>{e(description)}</p></li>'
            for slug, name, description in entries
        )
        source = ('<p class="ksi-atlas-source">Menurut <a href="/dokumen/modul-skill-lab-4-ksi-2026.pdf#page=18">'
                  'Modul Skill Lab 4 Blok KSI, hlm. 13–16</a>.</p>') if key == 'primer' else ''
        sections.append(f'<section class="ksi-atlas-group" id="atlas-{key}" aria-labelledby="atlas-heading-{key}">'
                        f'<h2 id="atlas-heading-{key}">{heading}</h2>{source}'
                        f'<ul class="ksi-atlas-grid" role="list">{cards}</ul></section>')
    return f'''
    <div class="public-editorial editorial-forest ksi-atlas"><div class="editorial-inner">
      <a class="link-action" href="/modul/osce-ksi.html#topicContent">@@arrow-left@@ Anamnesis kulit dan interpretasi UKK</a>
      <p class="eyebrow">Semester 5 · Modul Skill Lab 4 · Blok KSI</p>
      <h1>Atlas efloresensi</h1>
      <p>Gunakan skema kulit untuk membandingkan elevasi, isi, dan kedalaman lesi. Gambar tidak berskala.</p>
      {''.join(sections)}
      <aside class="ksi-atlas-note" aria-labelledby="atlas-kedalaman">
        <h2 id="atlas-kedalaman">Erosi, ekskoriasi, dan ulkus</h2>
        <p>Erosi terbatas pada epidermis. Ekskoriasi dikenali dari jejak garukan dan kedalamannya dapat bervariasi.
        Ulkus mencapai dermis atau lebih dalam.</p>
      </aside>
      <section class="ksi-atlas-group" aria-labelledby="atlas-osce">
        <h2 id="atlas-osce">Cara mendeskripsikan lesi saat OSCE</h2>
        <dl class="ksi-atlas-tips">
          <dt>Anamnesis</dt><dd>Tanyakan gatal atau nyeri, kapan lesi mulai muncul, lokasi pertama, arah penyebaran, dan perubahan lesi.</dd>
          <dt>Pemeriksaan</dt><dd>Deskripsikan lokasi dan distribusi, jenis, jumlah, ukuran, warna, bentuk atau susunan, batas, dan permukaan.</dd>
          <dt>Palpasi</dt><dd>Jika diperiksa, sebutkan konsistensi lesi, misalnya lunak atau padat.</dd>
        </dl>
        <blockquote class="ksi-atlas-note"><strong>Contoh ucapan</strong>
          <p>“Pada lengan bawah kanan tampak tiga papul kemerahan, bulat, berbatas tegas, berdiameter sekitar 3 mm,
          tersusun berkelompok, tanpa skuama yang tampak.”</p>
        </blockquote>
      </section>
    </div></div>'''


def render_osce_materials(catalogue, materials, write, e, render_article, preview):
    known = set()
    for entry in catalogue:
        semester = entry['semester']
        module = f'Modul Skill Lab {semester - 1}'
        for block in entry['blocks']:
            for topic in block['topics']:
                key = topic['id']
                if not SLUG_PATTERN.fullmatch(key) or key in known:
                    raise ValueError(f'ID topik OSCE tidak valid atau ganda: {key}')
                known.add(key)
                material = materials.get(key, {})
                status = material.get('status', 'draft')
                if status not in ('draft', 'published'):
                    raise ValueError(f'Status materi OSCE tidak valid: {key}')
                sections = []
                for field, label in OSCE_SECTIONS:
                    body = material.get(field, '').strip()
                    if body and (status == 'published' or preview):
                        sections.append(f'<section><h3>{label}</h3><div class="prose">'
                                        + render_article({'article': body}) + '</div></section>')
                if status == 'published' and not sections:
                    raise ValueError(f'Isi materi OSCE belum diisi: {key}')
                content = ''.join(sections) or '<p>Materi topik ini belum tersedia.</p>'
                if key == 'ksi-1':
                    content = (f'<p><a class="link-action" href="{KSI_ATLAS_PATH}">Buka atlas efloresensi @@arrow-right@@</a></p>'
                               '<p><a href="/modul/osce-ksi.html#topicContent">Buka ringkasan dan galeri modul KSI</a></p>'
                               + ''.join(sections))
                title = e(topic['title'])
                page = topic['page']
                if type(page) is not int or page < 1:
                    raise ValueError(f'Halaman cetak Skill Lab tidak valid: {topic["title"]}')
                source = f'{module} · Hal. {page}'
                pdf = osce_pdf(block, topic)
                if pdf:
                    source += f'<br><a href="{e(pdf)}">Buka halaman modul</a>'
                elif block.get('material_url'):
                    source += f'<br><a href="{e(block["material_url"])}">Lihat materi Skill Lab</a>'
                write(f'{OSCE_PATH}{key}/', topic['title'], f'{module} · {block["title"]} · Hal. {page}', f'''
                <div class="public-editorial study-osce osce-material">
                  <div class="editorial-forest"><div class="editorial-inner">
                    <a class="link-action" href="{OSCE_PATH}?semester={semester}">@@arrow-left@@ Belajar OSCE</a>
                    <p class="osce-material-block">{e(block["title"])}</p>
                    <h1>{title}</h1>
                    <p>Semester {semester} · {module} · Hal. {page}</p>
                    <div class="osce-material-layout">
                      <section class="osce-material-body"><h2>Materi</h2>{content}</section>
                      <aside class="osce-material-source"><h2>Sumber belajar</h2><p>{source}</p></aside>
                    </div>
                  </div></div>
                </div>''', 'study')
    if unknown := materials.keys() - known:
        raise ValueError(f'ID materi OSCE tidak ditemukan di katalog: {", ".join(sorted(unknown))}')


def render_osce(catalogue, e, output):
    root = Path(__file__).parent
    cases = (root / 'content/osce-anamnesis.json').read_text(encoding='utf-8')
    blocks_data = json.loads(cases)
    counts = [(block['code'], len(block['scenarios'])) for block in blocks_data]
    total_cases = sum(count for _, count in counts)
    block_counts = ', '.join(f'{code} ({count})' for code, count in counts)

    def picker_button(label, panel, selected, available=True):
        if not available:
            return (f'<button type="button" disabled aria-controls="{panel}" aria-pressed="false">'
                    f'<span>{e(label)}</span><small>Segera hadir</small></button>')
        return (f'<button type="button" data-semester-label="{e(label)}" aria-controls="{panel}" '
                f'aria-pressed="{str(selected).lower()}"><span>{e(label)}</span><small>Aktif</small></button>')

    semesters = []
    panels = []
    active_label = 'Semester 5'
    for entry in catalogue:
        semester = entry['semester']
        active = semester == 5
        panel = f'osce-semester-{semester}'
        has_content = any(block.get('interactive_url') for block in entry['blocks'])
        label = f'Semester {semester}'
        if active:
            active_label = label
        semesters.append(picker_button(label, panel, active, has_content))
        hidden = '' if active else ' hidden'
        blocks = []
        for block in entry['blocks']:
            title = e(block['title'])
            block_id = e(block['id'])
            if url := block.get('interactive_url'):
                blocks.append(f'<li data-osce-block="{block_id}"><a href="{e(url)}"><span>{title}'
                              f'<small>{len(block["topics"])} topik</small></span> @@arrow-right@@</a></li>')
            else:
                blocks.append(f'<li data-osce-block="{block_id}"><span>{title}</span>'
                              '<small>Modul belum tersedia</small></li>')
        content = (f'<ul class="osce-block-list" aria-label="Blok">{"".join(blocks)}</ul>'
                   if blocks else '<p class="osce-unavailable">Modul belum tersedia</p>')
        if semester == 5:
            content += f'''<ul class="osce-block-list osce-bento-row" aria-label="Latihan dan Feedback">
                <li id="skenario-anamnesis" class="osce-bento-feature"><a href="#skenario-anamnesis" id="openAnamnesisBtn" role="button" aria-haspopup="dialog" aria-controls="anamnesisReader">
                  <span><em class="osce-bento-badge">Paling sering dibuka</em><strong>Skenario Belajar Anamnesis</strong><small>{total_cases} kasus lengkap lintas {e(block_counts)} dengan tabel, MSE, dan foto klinis.</small></span>
                  @@arrow-right@@
                </a></li>
                <li class="osce-bento-secondary"><a href="/ruang-belajar/belajar-osce/feedback/">
                  <span><strong>Feedback OSCE</strong><small>Angkatan 2023 · Hari 1 dan 2</small></span>
                  @@arrow-right@@
                </a></li></ul>'''
        panels.append(f'<div id="{panel}" data-osce-semester{hidden}>'
                      f'<p class="osce-module">Modul Skill Lab {semester - 1}</p>{content}</div>')

    reader = (root / 'osce-anamnesis.html').read_text(encoding='utf-8').replace('@@ANAMNESIS_COUNT@@', str(total_cases))
    data = json.dumps(blocks_data, ensure_ascii=False, separators=(',', ':')).encode()
    filename = 'osce-anamnesis-' + hashlib.sha256(data).hexdigest()[:16] + '.json'
    script_version = hashlib.sha256((root / 'public/osce-anamnesis.js').read_bytes()).hexdigest()[:12]
    css_version = hashlib.sha256((root / 'public/osce-anamnesis.css').read_bytes()).hexdigest()[:12]
    (output / 'generated').mkdir(exist_ok=True)
    (output / 'generated' / filename).write_bytes(data)
    chevron = ('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
               'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
               '<path d="m6 9 6 6 6-6"/></svg>')
    return f'''
    <link rel="stylesheet" href="/osce-anamnesis.css?v={css_version}">
    <div class="public-editorial study-osce" data-study-osce>
      <div class="celestial-hero">
        <div class="editorial-inner">
          <div class="osce-hero-toolbar">
            <a class="link-action osce-back-btn" href="{BASE}">@@arrow-left@@ Ruang Belajar</a>
            <details class="osce-semester-dropdown" data-osce-semester-picker>
              <summary aria-label="Pilih semester OSCE">
                <span>Semester</span>
                <strong data-osce-active-label>{e(active_label)}</strong>
                {chevron}
              </summary>
              <div class="osce-semester-panel" role="group" aria-label="Semester">
                <p>Pilih semester OSCE</p>
                <div class="osce-semester-buttons">{"".join(semesters)}</div>
              </div>
            </details>
          </div>
          <div class="osce-hero-heading">
            <h1>Belajar OSCE</h1>
            <p class="osce-hero-meta" data-osce-active-module>Modul aktif: <strong>Skill Lab 4</strong></p>
          </div>
        </div>
      </div>
      <div class="editorial-forest">
        <div class="editorial-inner">
          {"".join(panels)}
        </div>
      </div>
    </div>
    {reader}
    <meta id="anamnesis-data" data-source="/generated/{filename}">
    <script src="/osce-anamnesis.js?v={script_version}" defer></script>'''


def block_selector(blocks, current, e):
    links = []
    courses = []
    current_title = next(block['title'] for block in blocks if block['id'] == current)
    for block in blocks:
        selected = ' aria-current="page"' if current == block['id'] else ''
        course = block.get('kind') == 'course'
        status = None if course else {'active': 'Aktif', 'archived': 'Arsip', 'coming-soon': 'Segera hadir'}[block['status']]
        badge = f' <span>{status}</span>' if status else ''
        if block['status'] == 'coming-soon':
            links.append(f'<span class="study-selector-disabled" aria-disabled="true">{e(block["title"])}{badge}</span>')
        else:
            group = courses if course else links
            destination = block_path(block["id"])
            if destination == '/ruang-belajar/':
                destination = BASE + 'materi/'
            group.append(f'<a href="{destination}"{selected}>{e(block["title"])}{badge}</a>')
    content = f'<div class="study-selector-group"><div>{"".join(links)}</div></div>'
    if courses:
        content += ('<div class="study-selector-group"><p>Jadwal mata kuliah</p>'
                    f'<div>{"".join(courses)}</div></div>')
    return ('<details class="study-block-picker"><summary>'
            f'<span>Ganti blok</span><strong>{e(current_title)}</strong></summary>'
            '<span class="study-picker-backdrop" aria-hidden="true"></span>'
            '<div class="study-picker-panel"><div class="study-picker-heading"><h2 id="study-picker-title">Pilih blok</h2>'
            '<button type="button" data-close-block-picker aria-label="Tutup pemilih blok">×</button></div>'
            '<nav class="study-block-selector" aria-label="Pilih blok belajar">' + content + '</nav></div></details>')


def render_unified_search(groups, e):
    sections = []
    for label, entries in groups:
        links = []
        for title, detail, keywords, url in entries:
            pdf_link = ' target="_blank" rel="noopener"' if url.startswith('/dokumen/') else ''
            detail_text = detail + (' · Tab baru' if pdf_link else '')
            links.append(f'<li data-terms="{e(detail + " " + keywords)}">'
                         f'<a href="{e(url)}"{pdf_link}><strong>{e(title)}</strong>'
                         f'<span>{e(detail_text)}</span></a></li>')
        if links or label == "Resep Penyakit":
            sections.append(f'<section data-search-group="{e(label)}" hidden><h2>{e(label)}</h2>'
                            f'<ul></ul><details hidden><summary></summary><ul></ul></details>'
                            f'<template>{"".join(links)}</template></section>')
    return ('<div class="study-search" role="search" aria-label="Pencarian Ruang Belajar" hidden>'
            '<label for="study-search">Cari di Ruang Belajar</label>'
            '<input id="study-search" type="search" placeholder="Nama dosen, topik, atau modul" '
            'autocomplete="off" aria-controls="study-search-results">'
            '<p class="study-search-status" role="status"></p>'
            '<div id="study-search-results" hidden>' + ''.join(sections) + '</div></div>')


def render_pending_block(block, selector, guidelines, write, e):
    title = e(block['title'])
    body = ('<div class="study-block"><div class="study-heading"><h1>Ruang Belajar</h1></div>'
            + selector + '<section class="study-section study-guidelines" aria-labelledby="block-pending">'
            f'<h2 id="block-pending">{title}</h2>'
            '<p>Dashboard, jadwal kuliah, daftar dosen, dan materi blok ini sedang disiapkan.</p>'
            '<a class="text-link" href="#guideline">Lihat kumpulan guideline</a></section>'
            + '<p><a class="text-link" href="/ruang-belajar/skdi/">Buka Database SKDI</a></p>'
            + guidelines + '</div>')
    write(block_path(block['id']), block['title'] + ' · Ruang Belajar',
          'Jadwal, dosen, dan materi blok ini sedang disiapkan.', body, 'study')


def render_guidelines(guidelines, e, *, compact=False):
    documents = []
    portals = []
    statuses = {'berlaku': 'Berlaku', 'perlu-dicek': 'Perlu dicek', 'digantikan': 'Digantikan'}
    for item in guidelines:
        issuer = f'<p>{e(item["issuer"])}</p>' if item.get('issuer') else ''
        status = statuses.get(item.get('review_status'))
        review_meta = [e(status)] if status else []
        if item.get('reviewed_on'):
            day = date.fromisoformat(item['reviewed_on'])
            review_meta.append(f'Ditinjau <time datetime="{day.isoformat()}">'
                               f'{day.day} {MONTHS[day.month - 1]} {day.year}</time>')
        review = f'<p class="meta">{" · ".join(review_meta)}</p>' if review_meta else ''
        icon = ' @@external-link@@' if compact else ''
        entry = f'<li><a href="{e(item["url"])}">{e(item["title"])}{icon}</a>{issuer}{review}</li>'
        if compact:
            block = item.get('block', '')
            label = 'Untuk blok ini' if block == DEFAULT_BLOCK else 'Umum'
            entry = (f'<li data-block="{e(block)}"><a href="{e(item["url"])}">{e(item["title"])}{icon}</a>'
                     f'<small class="material-state">{label}</small>{issuer}{review}</li>')
            group = documents if block == DEFAULT_BLOCK else portals
        else:
            group = portals if item.get('kind') == 'portal' else documents
        group.append(entry)
    body = ''
    if compact and (documents or portals):
        if documents:
            body = '<h3>Untuk blok ini</h3><ul class="study-guideline-list">' + ''.join(documents) + '</ul>'
        if portals:
            body += ('<details><summary>Guideline umum</summary><ul class="study-guideline-list">'
                     + ''.join(portals) + '</ul></details>')
    elif documents:
        body += '<h3>Pedoman dan dokumen</h3><ul class="study-guideline-list">' + ''.join(documents) + '</ul>'
    if portals and not compact:
        body += '<h3>Portal rujukan profesi</h3><ul class="study-guideline-list">' + ''.join(portals) + '</ul>'
    if not body:
        body = '<p class="study-guideline-empty">Belum ada guideline yang ditambahkan.</p>'
    return ('<section class="study-section study-guidelines" id="guideline" aria-labelledby="guideline-heading">'
            '<h2 id="guideline-heading">Kumpulan Guideline</h2>' + body + '</section>')


# Paket CBT per departemen blueprint: (label tombol, id paket di halaman latihan soal).
EXAM_PRACTICE = {
    'Ilmu Penyakit Kulit dan Kelamin': (('Latihan Kulit dan Kelamin', 'ksi-kulit-kelamin'),),
    'Ilmu Penyakit Mata': (('Latihan Mata', 'ksi-mata'),),
    'Ilmu Bedah': (('Latihan Ilmu Bedah', 'ksi-bedah'),),
    'Farmakologi': (('Latihan Farmakologi', 'ksi-farmakologi'),),
    'Parasitologi': (('Latihan Parasitologi (Teori)', 'ksi-parasitologi-teori'),
                     ('Latihan Praktikum Parasitologi', 'ksi-parasitologi')),
    'Patologi Anatomi': (('Latihan Praktikum PA', 'ksi-praktikum-pa'),
                         ('Latihan Ujian Praktikum PA', 'ksi-uprak-pa'),
                         ('Latihan Pretest PA', 'ksi-pretest-pa')),
}


def render_exam_priorities(blueprint, lectures, teachers, base, e, *, compact=False):
    departments = sorted(blueprint['departments'], key=lambda item: -item['questions'])
    total = sum(item['questions'] for item in departments)
    highest = departments[:3]
    combined = sum(item['questions'] for item in highest)
    names = ', '.join(item.get('label', item['name']) for item in highest)
    materials = defaultdict(list)
    for lecture in lectures:
        people = ', '.join(
            f'<a href="{base}pengajar/{e(key)}/">{e(teachers[key]["title"])}</a>'
            for key in (lecture.get('teachers') or [])
        )
        materials[lecture['department']].append(
            f'<a href="{base}#{e(lecture["id"])}">{e(lecture["title"])}</a>'
            f' <span class="study-exam-lecturers">· {people or "Dosen belum tercantum"}</span>')
    rows = []
    for item in departments:
        count = item['questions']
        percent = f'{count / total:.1%}'.replace('.', ',')
        topics = materials[item['name']]
        links = ''
        if topics:
            links = ''.join(f'<li>{topic}</li>' for topic in topics)
        packs = EXAM_PRACTICE.get(item['name'], ())
        practice = ('<p class="study-exam-practice">' + ' '.join(
            f'<a class="link-action" href="{base}latihan-soal/?blok=ksi&amp;paket={pack}">{e(label)} @@arrow-right@@</a>'
            for label, pack in packs) + '</p>' if packs
            else '<p class="study-exam-practice meta">Paket belum tersedia</p>')
        if item['name'] == 'Patologi Anatomi':
            practice = ('<p class="meta">Paket teori belum tersedia. Gunakan latihan praktikum dan pretest berikut.</p>'
                        + practice)
        rows.append(
            '<details class="study-topic" name="exam-department">'
            f'<summary><span>{e(item["name"])}</span>'
            f'<span class="study-exam-weight">{count} soal · {percent}'
            f'<progress aria-label="Bobot soal" value="{count}" max="{total}"></progress></span></summary>'
            f'<div class="study-topic-body"><h4>{e(item["name"])}</h4><p><strong>Fokus latihan</strong> {e(item["focus"])}</p>'
            + (f'<ul>{links}</ul>' if links else '') + practice + '</div></details>'
        )
    share = f'{combined / total:.0%}'
    title = 'Prioritas Ujian CBT KSI'
    heading = '' if compact else f'<h2 id="study-exam-heading">{title}</h2>'
    summary = (f'<span id="study-exam-heading">{title}</span><small>Bobot soal dan fokus latihan</small>' if compact else
               '<span class="exam-panel-show">Tampilkan daftar prioritas</span>'
               '<span class="exam-panel-hide">Sembunyikan daftar prioritas</span>')
    return ('<section class="study-section study-agenda study-exam" id="prioritas-ujian" '
            f'aria-labelledby="study-exam-heading">{heading}'
            f'<details class="study-exam-panel" name="study-materials"><summary>{summary}</summary>'
            f'<div class="exam-distribution" style="--departments: {len(rows)}"><div class="exam-overview">'
            f'<p><strong>{combined} dari {total} soal ({share})</strong> dialokasikan untuk {e(names)}.'
            ' Buka departemen untuk melihat fokus latihan dan topik kuliah.</p>'
            '</div><div class="exam-departments"><h3>Alokasi per departemen</h3>'
            + ''.join(rows) + '</div>'
            + f'<p class="meta">Alokasi soal per departemen mengikuti {e(blueprint["source"])}. '
            'Pembagian per materi belum diketahui; fokus sesuai bobot departemen.</p></div></details></section>')


def render_block(block, selector, guidelines, lectures, tutorials, teachers, roster,
                 output, write, head, e, render_article, preview, *, icon, comments=(),
                 prescriptions=(), combined_schedule=None):
    block_id = block['id']
    editorial = block_id == DEFAULT_BLOCK
    base = block_path(block_id)
    block_name = block['title']
    course = block.get('kind') == 'course'
    schedule_note = block.get('schedule_note')
    subtitle = ' · '.join(value for value in (block_name, block.get('semester'), block.get('period')) if value)
    session_name = 'sesi' if course else 'kuliah'
    module = block.get('module_label') or 'Modul ' + block_name
    schedule_source = block.get('schedule_source') or 'Sumber jadwal'
    active = sorted((x for x in lectures.values() if preview or x['status'] == 'published'),
                    key=lambda x: x['number'])
    scheduled = combined_schedule
    if scheduled is None:
        scheduled = sorted(((item, block) for item in active if item.get('lecture_date')),
                           key=lambda row: (row[0]['lecture_date'], row[0].get('lecture_start') or '99:99', row[0]['number']))
    schedule_path = 'jadwal-lengkap/' if scheduled else '#jadwal-kuliah'
    published = {x['id'] for x in active}
    sessions = sorted((x for x in tutorials.values() if preview or x['status'] == 'published'),
                      key=lambda x: x['number'])
    counts = Counter(key for item in active for key in (item.get('teachers') or []))
    calendar_ids = write_calendar(output, active, teachers, base, block_id, block_name, schedule_source)
    roster = {**roster, **{key: teachers[key] for key in counts}}

    def link(path, title, *, css_class=''):
        class_attr = f' class="{e(css_class)}"' if css_class else ''
        url = path if path.startswith("/") else base + path
        return f'<a{class_attr} href="{e(url)}">{e(title)}</a>'

    def page(path, title, intro, body):
        write(base + path, title, intro,
              f'<div class="study-block study-block--{block_id}">{body}</div>', 'study',
              item={'schema_type': 'Course'} if not path and not editorial else None)

    def date_label(day):
        return f'{day.day} {MONTHS[day.month - 1]} {day.year}'

    def confirmation_badge(item):
        confirmation = item.get('schedule_confirmation')
        if not item.get('lecture_date'):
            confirmation = 'missing'
        elif confirmation != 'confirmed':
            confirmation = 'tentative'
        label = {'confirmed': 'Pasti', 'tentative': 'Sesuai jadwal awal', 'missing': 'Belum dijadwalkan'}[confirmation]
        return f'<span class="study-confirmation" data-schedule-confirmation="{confirmation}">{label}</span>'

    def room_icon(room):
        return icon('video' if re.search(r'zoom|online|daring|meet', room, re.I) else 'pin')

    def schedule(item, show_source=True):
        location = f' · {e(item["lecture_location"])}' if item.get('lecture_location') else ''
        if not show_source and location:
            room = item['lecture_location']
            location = f' <span>{room_icon(room)}{e(room)}</span>'
        if not item.get('lecture_date'):
            note = ('Belum terlaksana · Belum ada jadwal' if item.get('class_not_held')
                    else item.get('schedule_note') or 'Jadwal belum terverifikasi')
            return f'<span class="study-date">{e(note)}{location}{confirmation_badge(item)}</span>'
        day = date.fromisoformat(item['lecture_date'])
        label = date_label(day)
        hours = lecture_hours(item)
        if hours:
            hours = f' · {e(hours)} WITA'
        elif item['department'] == 'Ujian':
            hours = ' · Jam ujian belum tercantum'
        calendar = ''
        if not show_source:
            calendar = icon('calendar-day')
            if hours:
                hours = f' <span>{icon("clock")}{hours.removeprefix(" · ")}</span>'
        return (f'<span class="study-date"><time datetime="{day.isoformat()}">{calendar}{label}</time>{hours}'
                f'{location}{confirmation_badge(item)}'
                + (f'<small class="study-schedule-source"> · {e(schedule_reference(item, schedule_source))}</small>' if show_source else '')
                + '</span>')

    def lecture_hours(item):
        start = item.get('lecture_start')
        return f'{start}–{item["lecture_end"]}' if start else ''

    def remaining_classes(past_classes=''):
        pending = []
        for item in active:
            if item.get('lecture_date') or item['department'] == 'Ujian':
                continue
            name = ', '.join(teachers[key]['title'] for key in item.get('teachers') or [])
            pending.append(f'<li><h5>{link("#" + item["id"], item["title"])}</h5>'
                           f'<p>{e(name or "Dosen belum tercantum")}</p>{schedule(item)}</li>')
        pending_html = ('<h4>Tanpa jadwal terverifikasi</h4><ul class="study-remaining-pending">'
                        + ''.join(pending) + '</ul>') if pending else ''
        return f'''
        <section id="sisa-kelas" class="study-remaining" aria-labelledby="study-remaining-heading">
          <h3 id="study-remaining-heading">Sisa Kelas</h3>
          <p class="meta">Kuliah blok ini yang belum mulai menurut jadwal WITA, serta topik yang belum punya jadwal terverifikasi.</p>
          <div class="study-schedule-disclosures">
          <details class="study-full-schedule" data-remaining-details hidden>
            <summary>Jadwal mendatang <span data-remaining-count></span></summary>
            <p data-remaining-empty hidden>Tidak ada kelas mendatang di jadwal blok ini.</p>
            <div data-remaining-list></div>
          </details>
          {past_classes}
          </div>
          {pending_html}
        </section>'''

    def schedule_dashboard(controls=''):
        entries = defaultdict(list)
        for item, source_block in scheduled:
            session_url = (BASE + 'materi/' if source_block['id'] == DEFAULT_BLOCK else block_path(source_block['id'])) + '#' + item['id']
            source = source_block.get('schedule_source') or 'Sumber jadwal'
            reference = schedule_reference(item, source)
            if combined_schedule is not None:
                reference = source_block['title'] + ' · ' + reference
            hours = lecture_hours(item) or ('Jam ujian belum tercantum' if item['department'] == 'Ujian' else 'Jam belum tercatat')
            people = ', '.join(teachers[key]['title'] for key in (item.get('teachers') or [])) or item.get('schedule_instructor') or ''
            location = item.get('lecture_location') or ''
            location_html = f'<p class="study-slot-location">{room_icon(location)}{e(location)}</p>' if location else ''
            remaining = 'data-remaining-class ' if source_block['id'] == block_id and item['department'] != 'Ujian' else ''
            calendar = (block_path(source_block['id']) + 'kalender/kuliah-' + item['id'] + '.ics'
                        if item.get('lecture_start') or item['department'] == 'Ujian' else '')
            entries[item['lecture_date']].append(
                f'<li class="study-slot" {remaining}data-day="{e(item["lecture_date"])}" '
                f'data-start="{e(item.get("lecture_start") or "")}" data-end="{e(item.get("lecture_end") or "")}" '
                f'data-people="{e(people)}" data-location="{e(location)}" data-hours="{e(hours)}" data-calendar="{e(calendar)}" '
                f'data-schedule-note="{e(item.get("schedule_note") or "")}">'
                f'<p class="study-slot-time">{icon("clock")}{e(hours)}<span data-session-state hidden></span></p>'
                f'<div><h3 class="study-slot-title"><a href="{e(session_url)}">{e(item["title"])}</a></h3>{confirmation_badge(item)}'
                f'<p>{icon("person")}{e(people or "Dosen belum tercantum")}</p>{location_html}'
                f'<details class="study-slot-reference"><summary>Catatan dan sumber</summary>'
                f'<p>{e(reference)}</p></details></div></li>'
            )
        days = ''.join(
            f'<section class="study-agenda-day"><div class="study-agenda-day-head">'
            f'<div><h3>{title}</h3>{icon("calendar-day")}<time data-agenda-date></time></div><span data-agenda-count></span></div>'
            f'<ul class="study-agenda-list" data-agenda-list></ul><p class="study-agenda-empty" data-agenda-empty hidden>'
            f'Tidak ada sesi di jadwal hari ini.</p></section>'
            for title in ('Hari ini', 'Besok')
        )
        calendar_link = (f'<a href="{base}kalender/{block_id}.ics" download>'
                         f'Unduh kalender {e(block_name)} (.ics)</a>' if calendar_ids else '')
        archived = block['status'] == 'archived'
        schedule_days = []
        for key, slots in entries.items():
            day = date.fromisoformat(key)
            schedule_days.append(f'<h2 id="jadwal-{key}" tabindex="-1"><time datetime="{key}">{icon("calendar-day")}{date_label(day)}</time></h2>'
                                 f'<ul class="study-agenda-list">{"".join(slots)}</ul>')
        schedule_link = ''
        if schedule_days:
            schedule_markup = ''.join(schedule_days)
            serialized = json.dumps({'markup': schedule_markup}, ensure_ascii=False, separators=(',', ':')).encode()
            filename = 'study-agenda-' + hashlib.sha256(serialized).hexdigest()[:16] + '.json'
            (output / 'generated').mkdir(exist_ok=True)
            (output / 'generated' / filename).write_bytes(serialized)
            page('jadwal-lengkap/', 'Jadwal lengkap · ' + block_name,
                 f'Daftar sesi {block_name} dalam WITA beserta status konfirmasi yang diketahui.',
                 f'<section class="study-section" data-full-schedule>'
                 f'<a class="link-action" href="{base}#jadwal-kuliah">@@arrow-left@@ Kembali ke ringkasan jadwal</a>'
                 '<h1>Jadwal lengkap</h1>'
                 f'<p>{e(block_name)} · WITA · {e(schedule_source)}</p>'
                 f'<div class="study-agenda-links study-schedule-nav">'
                 '<a class="btn" data-schedule-jump hidden>Lompat ke jadwal berikutnya @@arrow-right@@</a></div>'
                 + schedule_markup
                 + '</section>')
            schedule_link = (f'<a class="link-action" href="{base}jadwal-lengkap/" data-schedule-source="/generated/{filename}">'
                             f'Lihat jadwal lengkap ({sum(map(len, entries.values()))} sesi)</a>')
        if archived:
            note = f'<p>{e(schedule_note)}</p>' if schedule_note else ''
            return (f'<section class="study-section study-agenda" id="jadwal-kuliah">'
                    f'<h2>Arsip Jadwal Kuliah</h2><p>WITA · {e(schedule_source)}</p>' + note
                    + f'<div class="study-agenda-links">{schedule_link}{calendar_link}{link("#kuliah", "Lihat katalog kuliah")}</div></section>')
        note = schedule_note or f'Tanggal dan jam mengikuti {schedule_source}. Lokasi mengikuti pembaruan Ruang Belajar.'
        if combined_schedule is not None:
            note = 'Jadwal gabungan blok dan mata kuliah aktif dalam WITA. ' + note
        past_classes = '''
          <details class="study-full-schedule study-past-classes" id="arsip-kelas" hidden>
            <summary>Arsip kelas <span data-past-count></span></summary>
            <p class="meta">Berdasarkan waktu selesai di jadwal WITA. Untuk sesi yang hanya mencantumkan tanggal, entri muncul mulai hari berikutnya.</p>
            <p data-past-empty hidden>Belum ada kelas yang jadwalnya sudah lewat.</p>
            <div data-past-list></div>
            <button class="btn" type="button" data-past-more hidden>Tampilkan kelas sebelumnya</button>
          </details>''' if not course else ''
        return f'''
        <section class="study-section study-agenda" id="jadwal-kuliah" aria-labelledby="study-agenda-heading">
          <div class="study-agenda-heading">
            <h2 id="study-agenda-heading">Jadwal Kuliah</h2>
            <p class="study-agenda-clock" data-agenda-clock hidden><time></time> WITA</p>
          </div>
          {controls}
          <div class="study-agenda-grid" data-agenda-days hidden>{days}</div>
          <div data-schedule-error role="alert" hidden>Ringkasan jadwal belum bisa dimuat.
            <button type="button" class="btn">Coba lagi</button>
            {'<a href="' + base + 'jadwal-lengkap/">Lihat jadwal lengkap</a>' if schedule_link else ''}
          </div>
          <p class="study-key">Status jadwal
            {confirmation_badge({'lecture_date': True, 'schedule_confirmation': 'confirmed'})}
            {confirmation_badge({'lecture_date': True})}
            {confirmation_badge({})}
          </p>
          <noscript><p>Aktifkan JavaScript untuk melihat jadwal hari ini dan besok dalam WITA. Jadwal lengkap tetap bisa dibuka lewat tautan di bawah.</p></noscript>
          <div class="study-agenda-foot">
            <p>{e(note)}</p>
            <div class="study-agenda-links">{schedule_link}{calendar_link}{link('#kuliah', 'Lihat katalog ' + session_name)}</div>
          </div>
          {remaining_classes(past_classes if editorial else '')}
          {'' if editorial else past_classes}
        </section>'''

    def exam_section():
        cards = ''.join(f'<li><h3>{link("#" + item["id"], item["title"])}</h3>{schedule(item)}</li>'
                        for item in active if item['department'] == 'Ujian')
        return ('<section id="ujian" class="study-section study-guidelines"><h2>Jadwal Ujian</h2>'
                f'<ul class="study-guideline-list">{cards}</ul></section>')

    def skill_lab_section(items):
        cards = []
        for index, item in enumerate(items, start=1):
            days = ' dan '.join(f'<time datetime="{day}">{date_label(date.fromisoformat(day))}</time>'
                                 for day in item['dates'])
            cards.append(f'<article class="card study-row" id="skill-lab-{index}">'
                         f'<h3>{e(item["title"])}</h3><p>{days}</p>'
                         f'<p>{e(item["focus"])}</p><p class="meta">Modul Skill Lab 4, hlm. {e(item["page"])}'
                         f' · Materi terpisah {e(item["source"])}</p></article>')
        return ('<section class="study-section" id="skill-lab"><h2>Skill Lab 4</h2>'
                '<p>Tiga materi, masing-masing terdiri atas dua pertemuan.</p>'
                '<div class="study-list">' + ''.join(cards) + '</div></section>')

    def skill_lab_module(filename, chapters):
        pdf = f'/dokumen/{e(filename)}'
        size = (output / 'dokumen' / filename).stat().st_size / 1_000_000
        file_size = f'{size:.2f}'.replace('.', ',')
        chapter_links = ''.join(
            f'<li><a class="link-action" href="{pdf}#page={chapter["pdf_page"]}" target="_blank" rel="noopener">'
            f'<span>{e(chapter["title"])}</span><span class="meta">hlm. {chapter["pdf_page"]}</span>'
            '<span class="visually-hidden"> (PDF, tab baru)</span>@@external-link@@</a></li>'
            for chapter in chapters)
        chapter_list = ('<details class="study-module-chapters"><summary>Daftar bab</summary>'
                        f'<ol>{chapter_links}</ol></details>') if chapter_links else ''
        return f'''
        <section class="study-section" id="skill-lab" aria-labelledby="skill-lab-heading">
          <div class="study-module">
            <div>
              <h2 id="skill-lab-heading">Skill Lab 4</h2>
              <h3>{e(block_name)}</h3>
              <p>FKIK Universitas Lambung Mangkurat · 2026 · PDF {file_size} MB</p>
            </div>
            <div class="study-module-actions">
              <a class="btn" href="{pdf}" target="_blank" rel="noopener"
                 aria-label="Pratinjau PDF Modul Skill Lab 4 (tab baru)">Pratinjau PDF @@external-link@@</a>
              <a class="btn study-module-download" href="{pdf}" download>Unduh PDF</a>
            </div>
          {chapter_list}
          </div>
        </section>'''

    def back():
        return '<p>' + link('', '@@arrow-left@@ Ruang Belajar', css_class='link-action') + '</p>'

    def tutorial_topics(item):
        entries = ''.join(
            f'<details class="study-topic"><summary>{e(topic["title"])}</summary>'
            f'<div class="prose study-topic-body">{render_article({"article": topic["body"]})}</div></details>'
            for topic in item.get('topics') or []
        )
        if not entries:
            return ''
        heading = 'Pembahasan tutorial' if block_id in {'neuropsikiatri', 'kms'} else 'Persiapan Tutorial 2'
        return ('<section class="study-tutorial-topics" aria-labelledby="tutorial-topics">'
                f'<h2 id="tutorial-topics">{heading}</h2>'
                '<p>Pilih judul untuk membuka atau menutup topik.</p>'
                + entries + '</section>')

    def listing(entries, categories, label, catalogue=False):
        options = ''.join(f'<option>{e(category)}</option>' for category in sorted(categories))
        sort_control = ('<label for="study-sort">Urutkan</label><select id="study-sort">'
                        '<option value="module">Urutan modul</option><option value="date">Tanggal kuliah</option>'
                        '<option value="material">Materi tersedia</option></select>'
                        '<label><input type="checkbox" id="has-material"> Ada materi</label>') if catalogue else ''
        filters = (f'<p>{available} dari {len(active)} kuliah punya materi</p>'
                   '<div class="study-chips" data-filter-chips></div>'
                   '<button type="button" class="btn" data-filter-reset hidden>Reset filter</button>') if catalogue else ''
        page_size = (6 if editorial else 12) if catalogue else 9
        pagination = f' data-page-size="{page_size}"'
        more = ('<button type="button" class="btn study-more" id="study-more" hidden>'
                'Tampilkan lebih banyak</button>')
        category_label = 'Jenis sesi' if course and catalogue else 'Departemen'
        return f'''
        <div class="toolbar">
          <label for="search">{e(label)}</label><input id="search" type="search">
          <label for="category">{category_label}</label><select id="category">
            <option value="">Semua {category_label.lower()}</option>{options}
          </select>{sort_control}
        </div>
        {filters}<p id="count" role="status" aria-live="polite"></p><div id="results" class="study-list"{pagination}>{entries}</div>
        <p id="empty" hidden>Tidak ada hasil. Coba kata kunci atau departemen lain.</p>
        {more}'''

    def card(category, query, body, anchor='', sort_date=''):
        attr = f' id="{e(anchor)}" data-sort-date="{e(sort_date)}"' if anchor else ''
        return f'<article class="card study-row"{attr} data-category="{e(category)}" data-search="{e(query)}">{body}</article>'

    def lecture_material(item):
        objectives = ''.join(f'<li>{e(text)}</li>' for text in item.get('objectives') or [])
        resources = [
            f'<a href="{e(entry["url"])}" rel="external">{e(entry["label"])}</a>'
            for entry in item.get('materials') or []
        ]
        resources.extend(link('tutorial/' + tutorial['id'] + '/', tutorial['title'])
                         for tutorial in sessions if item['id'] in tutorial.get('related', []))
        keywords = ', '.join(item.get('keywords') or [])
        notes = (item.get('notes') or '').strip()
        content = []
        if objectives:
            content.append(f'<p><strong>Target belajar</strong></p><ul>{objectives}</ul>')
        if resources:
            content.append('<p><strong>Bacaan dan tutorial</strong></p><ul>'
                           + ''.join(f'<li>{resource}</li>' for resource in resources) + '</ul>')
        if keywords:
            content.append(f'<p><strong>Kata kunci</strong> {e(keywords)}</p>')
        if notes:
            content.append('<div class="prose">' + render_article({'article': notes}) + '</div>')
        return ''.join(content)

    available = 0
    cards = []
    for item in active:
        people = [teachers[key] for key in (item.get('teachers') or [])]
        instructor = item.get('schedule_instructor') or ''
        names = ', '.join(person['title'] for person in people) or instructor
        links = ', '.join(link('pengajar/' + person['id'] + '/', person['title']) for person in people) or e(instructor)
        calendar_link = (f'<a class="study-calendar-link" aria-label="Tambah ke kalender: {e(item["title"])}" href="{base}kalender/kuliah-{e(item["id"])}.ics" download>'
                         f'@@calendar-day@@</a>'
                         if item['id'] in calendar_ids else '')
        date_key = (item['lecture_date'] + 'T' + (item.get('lecture_start') or '99:99')
                    if item.get('lecture_date') else '')
        query = ' '.join([item['title'], names, *(item.get('keywords') or [])])
        if item.get('source_page'):
            module_ref = f'{module}, hlm. {item["source_page"]}'
        else:
            module_ref = schedule_reference(item, schedule_source) if item.get('lecture_date') else module
        content = lecture_material(item)
        available += bool(content)
        badge = 'Ada materi' if content else 'Materi menyusul'
        refs = [module_ref]
        if item.get('lecture_date') and item.get('source_page'):
            refs.append(schedule_reference(item, schedule_source))
        cards.append(card(item['department'], query,
                          calendar_link + f'<p class="eyebrow">{e(item["department"])}</p><h3>{e(item["title"])}</h3>'
                          f'{schedule(item, False)}<p class="study-lecturers">{icon("person")}{links or "Dosen belum tercantum"}</p>'
                          f'<small class="material-state" data-available="{int(bool(content))}">{icon("file-text") if content else icon("clock")}{badge}</small>'
                          f'<details class="{"study-material" if content else "study-reference"}"><summary>Detail</summary>'
                          + content + f'<p class="meta">Sumber: {e(" · ".join(refs))}</p></details>', item['id'], date_key))
    intro = (f'Jadwal kuliah, praktikum, dan ujian {block_name}.' if course else
             f'Katalog kuliah, daftar dosen pengajar, dan catatan tutorial {block_name}.')
    study_title = 'Katalog Sesi' if course else 'Katalog Kuliah'
    catalogue_hint = (f'Jadwal dan pengajar mengikuti {schedule_source}.' if course else
                      f'Topik mengacu pada modul. Jadwal dan pengajar sesi mengikuti {schedule_source}.')
    tutorial_cards = ''.join(
        f'<article class="card study-row"><p class="eyebrow">Skenario {e(item["number"])}</p>'
        f'<h3>{link("tutorial/" + item["id"] + "/", item["title"])}</h3><p>{e(item["short"])}</p></article>'
        for item in sessions)
    resources = f'''
    <details class="study-section study-collapsible" id="sumber-belajar">
      <summary><h2 id="study-resources-heading">Sumber Belajar</h2></summary>
      {guidelines if editorial else ''}
      <div class="study-resource-grid">
        <article class="card study-resource">
          <div class="study-resource-preview study-resource-osce">
            <p class="eyebrow">Latihan OSCE</p>
            <h3>PhaseMed</h3>
            <ul aria-label="Materi dan fitur">
              <li>Daftar tilik</li><li>Peragaan interaktif</li><li>Simulasi ujian</li>
            </ul>
          </div>
          <div class="study-resource-body">
            <p>Coba pemeriksaan fisik paru dan latihan mengenali bunyi paru tanpa akun.</p>
            <div class="study-resource-links">
              <a class="btn" href="https://phasemed.id/coba" rel="external">Coba latihan PhaseMed @@external-link@@</a>
              <a href="https://phasemed.id/" rel="external">Buka beranda PhaseMed @@external-link@@</a>
            </div>
          </div>
        </article>
        <article class="card study-resource">
          <div class="study-resource-preview study-resource-materi">
            <p class="eyebrow">Materi kedokteran</p>
            <h3>Klinik Belajar Kedokteran</h3>
            <p class="meta">klinikbelajarkedokteran.site</p>
          </div>
          <div class="study-resource-body">
            <p>Bacaan pendamping untuk meninjau materi kuliah.</p>
            <a class="btn" href="https://klinikbelajarkedokteran.site/" rel="external">Buka Klinik Belajar Kedokteran @@external-link@@</a>
          </div>
        </article>
        <article class="card study-resource">
          <div class="study-resource-preview">
            <p class="eyebrow">AI untuk belajar</p>
            <h3>Gizmo</h3>
            <ul aria-label="Fitur Gizmo">
              <li>Flashcard</li><li>Kuis</li><li>Pengulangan berjeda</li>
            </ul>
          </div>
          <div class="study-resource-body">
            <p>Ubah catatan kuliah atau PDF menjadi flashcard dan kuis untuk menguji ingatan.</p>
            <a class="btn" href="https://gizmo.ai/" rel="external">Buka Gizmo @@external-link@@</a>
          </div>
        </article>
        <article class="card study-resource">
          <div class="study-resource-preview study-resource-materi">
            <p class="eyebrow">Permainan medis harian</p>
            <h3>Zebra</h3>
            <p class="meta">playzebra.io</p>
          </div>
          <div class="study-resource-body">
            <p>Jawab tujuh pertanyaan medis setiap hari. Jawaban benar yang lebih jarang mendapat poin lebih tinggi.</p>
            <a class="btn" href="https://www.playzebra.io/" rel="external">Main Zebra @@external-link@@</a>
          </div>
        </article>
      </div>
    </details>'''
    blueprint = block.get('exam_blueprint')
    skill_labs = block.get('skill_labs') or []
    skill_lab_pdf = block.get('skill_lab_pdf')
    skill_lab_chapters = block.get('skill_lab_chapters') or []
    skill_lab = (skill_lab_module(skill_lab_pdf, skill_lab_chapters) if skill_lab_pdf
                 else skill_lab_section(skill_labs) if skill_labs else '')
    primary_shortcuts = () if editorial else (
        ('#jadwal-kuliah', 'Jadwal'),
        ('#kuliah', 'Katalog'),
        *([('#skill-lab', 'Modul PDF Skill Lab 4')] if skill_lab else []),
        *([('#prioritas-ujian', 'Prioritas Ujian')] if blueprint else []),
        *([('#ujian', 'Jadwal Ujian')] if course else []),
    )
    secondary_shortcuts = (
        *([('#arsip-kelas', 'Arsip Kelas')] if editorial else []),
        ('pengajar/', 'Direktori dosen'),
        *([('/ruang-belajar/latihan-soal/?blok=' + ('knp' if block_id == 'neuropsikiatri' else 'metpen') + '&masuk=1', 'Latihan Soal / CBT')]
          if block_id in {'neuropsikiatri', 'metodologi-riset-ii'} else []),
        *([] if course or editorial else [('#tutorial', 'Tutorial')]),
        *([] if editorial else [('#guideline', 'Guideline')]),
        *([] if editorial else [('#sumber-belajar', 'Sumber belajar')]),
        ('#beri-masukan', 'Beri masukan'),
    )
    upcoming = f"""
    <section class="study-next" id="ringkasan-jadwal" data-study-next aria-label="Ringkasan Jadwal">
      <div class="study-next-body">
        <div class="study-next-lead">
          <h2 id="study-next-heading">Ringkasan Jadwal</h2>
          <p data-next-status>Memuat jadwal…</p>
          <noscript><p>Buka jadwal lengkap atau unduh kalender untuk melihat jadwal.</p></noscript>
          <h3 data-next-title hidden></h3>
          <div data-next-confirmation hidden></div>
        </div>
        <div class="study-next-row">
        <dl class="study-next-facts" data-next-details hidden>
          <div><dt>Waktu</dt><dd><span>{icon("calendar-day")}<time data-next-date></time></span>
            <span>{icon("clock")}<strong data-next-hours></strong></span></dd></div>
          <div><dt>Lokasi</dt><dd>{icon("pin")}{icon("video")}<span data-next-room></span></dd></div>
          <div><dt>Pengajar</dt><dd>{icon("person")}<span data-next-people></span></dd></div>
        </dl>
      <div class="study-next-actions">
        <a class="btn" data-next-material hidden>Buka materi</a>
        <a class="text-link study-next-agenda" href="#jadwal-kuliah">{'Lihat agenda' if editorial else 'Jadwal lengkap'}</a>
        <a class="text-link study-next-agenda" href="#sisa-kelas">Sisa Kelas</a>
        {f'<a class="text-link study-next-agenda" href="{base}kalender/{block_id}.ics" download>Kalender (.ics)</a>' if calendar_ids and not editorial else ''}
      </div>
        </div>
      </div>
    </section>""" if block['status'] == 'active' else ''
    primary_links = (''.join(link(path, label) for path, label in primary_shortcuts)
                     + ('' if editorial else '<a href="/ruang-belajar/skdi/">Database SKDI</a>'))
    shortcuts = ('<nav class="study-shortcuts" aria-label="Pintasan Ruang Belajar">'
                 + (f'<div class="study-shortcuts-primary">{primary_links}</div>' if primary_links else '')
                 + '<details class="study-shortcuts-more"><summary>Pintasan</summary><div>'
                 + ''.join(link(path, label) for path, label in secondary_shortcuts)
                 + '</div></details></nav>')
    visible_teachers = [x for x in roster.values() if block_id != DEFAULT_BLOCK or counts[x['id']]]
    module_results = [(item['title'], 'Tutorial', item['short'], base + 'tutorial/' + item['id'] + '/')
                      for item in sessions]
    if skill_lab_pdf:
        module_results.append((f'Modul Skill Lab 4 · Blok {block_name}', 'PDF', '', base + '#skill-lab'))
        for chapter in skill_lab_chapters:
            module_results.append((chapter['title'], 'Modul Skill Lab 4 · PDF', chapter.get('keywords', ''),
                                   f'/dokumen/{skill_lab_pdf}#page={chapter["pdf_page"]}'))
    else:
        module_results.extend((item['title'], 'Skill Lab 4', item['focus'], base + f'#skill-lab-{index}')
                              for index, item in enumerate(skill_labs, start=1))
    unified_search = render_unified_search([
        ('Dosen', [(person['title'], person['department'], '', base + 'pengajar/' + person['id'] + '/')
                   for person in sorted(visible_teachers, key=lambda p: p['title'].casefold())]),
        ('Topik', [(item['title'], item['department'], ' '.join(item.get('keywords') or []), base + '#' + item['id'])
                   for item in active]),
        ('Modul dan tutorial', module_results),
        *([('Resep Penyakit', list(prescriptions))] if editorial else []),
    ], e)
    tutorial_title = 'Skenario tutorial' if editorial else f'Tutorial {e(block_name)}'
    tutorial_section = (f'<section class="study-section" id="tutorial"><h2>{tutorial_title}</h2>'
                        + (f'<div class="grid">{tutorial_cards}</div>' if tutorial_cards else '<p>Belum ada tutorial.</p>')
                        + '</section>')
    comment_items = ''.join(
        f'<li><strong>{e(comment["name"])}</strong><p>{e(comment["message"])}</p></li>'
        for comment in reversed(comments)
    )
    comment_history = (
        '<section class="study-comments" data-study-comments aria-labelledby="study-comments-heading">'
        '<h2 id="study-comments-heading">Komentar publik</h2>'
        + (f'<ul data-comment-list>{comment_items}</ul>' if comment_items else
           '<ul data-comment-list hidden></ul><p data-no-comments>Belum ada komentar yang diterbitkan.</p>')
        + '</section>'
    )
    feedback_heading = (
        '<summary>@@message-circle@@<h2 id="study-feedback-heading">Beri masukan</h2>'
        '<small>Kirim kritik atau saran.</small>@@chevron-right@@</summary>'
        if editorial else '<summary><h2 id="study-feedback-heading">Beri masukan</h2></summary>'
    )
    feedback = f"""
    <details class="study-section study-collapsible" id="beri-masukan">
      {feedback_heading}
      <div class="study-feedback-layout">
      <div class="study-feedback-panel">
        <div class="study-feedback-intro">
          <p>Laporkan kendala atau usulkan materi baru.</p>
          <div class="study-feedback-links">
            <button class="btn" type="button" data-feedback-toggle aria-controls="study-feedback-form" aria-expanded="false">Tulis masukan</button>
            <a href="mailto:abanggfaisal@gmail.com">Lewat email @@external-link@@</a>
          </div>
        </div>
        <form id="study-feedback-form" class="study-feedback-form" action="https://formspree.io/f/xrpqaorq" method="post" data-study-feedback hidden>
          <div class="study-feedback-pair">
          <div class="study-feedback-field">
            <label for="study-feedback-category">Topik masukan</label>
            <select id="study-feedback-category" name="category" required>
              <option value="" disabled selected>Pilih topik</option>
              <option>Jadwal dan ujian</option>
              <option>Materi belajar</option>
              <option>Tautan atau fitur bermasalah</option>
              <option>Saran lainnya</option>
            </select>
          </div>
          <div class="study-feedback-field">
            <label for="study-feedback-name">Nama <span>(wajib)</span></label>
            <input id="study-feedback-name" name="name" autocomplete="name" required maxlength="100" placeholder="Nama kamu">
          </div>
          </div>
          <div class="study-feedback-field">
            <label for="study-feedback-message">Pesan <span>(wajib)</span></label>
            <textarea id="study-feedback-message" name="message" rows="3" required maxlength="1200" placeholder="Tulis masukan kamu" aria-describedby="feedback-length"></textarea>
            <small id="feedback-length">0 / 1200 karakter</small>
          </div>
          <div class="study-feedback-field">
            <label for="study-feedback-email">Email balasan <span>(opsional)</span></label>
            <input id="study-feedback-email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="nama@contoh.com">
          </div>
          <label class="study-feedback-consent" data-public-comment-option hidden>
            <input type="checkbox" name="public_comment" value="yes">
            <span>Komentar publik <small>Nama dan pesan tampil setelah disetujui. Email tetap pribadi.</small></span>
          </label>
          <div data-comment-challenge hidden></div>
          <div class="study-trap" aria-hidden="true"><label>Situs perusahaan<input name="company_website" type="text" tabindex="-1" autocomplete="off"></label></div>
          <input type="hidden" name="subject" value="Masukan Ruang Belajar">
          <div class="study-feedback-actions">
            <button class="btn" type="submit">Kirim masukan</button>
            <p data-feedback-status role="status"></p>
            <p data-feedback-error role="alert"></p>
          </div>
        </form>
      </div>
    """ + comment_history + "</div></details>"
    heading = (f'<div class="study-heading"><p class="eyebrow">{e(subtitle)}</p>'
               '<h1>Ruang Belajar</h1></div>')
    if editorial:
        sections = [('jadwal-kuliah', 'Jadwal'), ('prioritas-ujian', 'Prioritas Ujian'),
                    ('kuliah', 'Katalog'), ('tutorial', 'Tutorial'), ('skill-lab', 'Modul PDF Skill Lab 4'),
                    ('sumber-belajar', 'Sumber')]
        nav = '<nav class="study-index" aria-label="Bagian Ruang Belajar">' + ''.join(
            f'<a href="#{key}">{label}</a>' for key, label in sections
            if (key != 'prioritas-ujian' or blueprint) and (key != 'skill-lab' or skill_lab)
        ) + '</nav>'
        day_filter = ('<select aria-label="Filter jadwal" data-day-filter hidden>'
                      '<option value="">Filter jadwal</option><option value="0">Hari ini</option>'
                      '<option value="1">Besok</option></select>')
        agenda = schedule_dashboard('<div class="agenda-tools">' + unified_search + day_filter + shortcuts + '</div>')
        practice_path = 'latihan-soal/'
        features = (
            (schedule_path, 'calendar-day', 'Jadwal Kuliah', 'Cek waktu, lokasi, dan pengajar dalam WITA.'),
            ('belajar-osce/', 'stethoscope', 'Belajar OSCE', 'Pelajari materi keterampilan klinis dan persiapan OSCE.'),
            *([('osce-live/', 'message-circle', 'OSCE Live', 'Latih anamnesis dengan suara dalam 53 skenario.')] if base == BASE else []),
            *([('simulasi-station-osce/', 'timer', 'Simulasi Station OSCE',
                'Latih 6 station dengan bel asli, soal A4, dan checklist.')]
              if base == BASE else []),
            *([('#prioritas-ujian', 'target', 'Prioritas Ujian', 'Lihat topik dan distribusi soal dari blueprint ujian.')] if blueprint else []),
            *([('resep/', 'file-text', 'Resep Penyakit', 'Pelajari obat, dosis dewasa, dan contoh resep per penyakit.')] if prescriptions else []),
            *([('generator-resep/', 'file-text', 'Generator Resep', 'Susun dan cetak resep latihan dengan katalog obat e-Fornas.')] if base == BASE else []),
            (practice_path + '?blok=ksi&amp;masuk=1', 'checklist', 'Latihan Soal / CBT', 'Kerjakan latihan soal atau simulasi CBT.'),
            ('skdi/', 'database', 'Database SKDI', 'Cari kompetensi dokter dan tandai progres belajar.'),
        )
        feature_badges = {
            'simulasi-station-osce/': 'Fitur baru',
            'osce-live/': 'Fitur baru',
            'generator-resep/': 'Fitur baru',
        }
        feature_ids = {
            'generator-resep/': 'rx-generator',
            'simulasi-station-osce/': 'simulasi-station-osce',
        }
        feature_rows = ''.join(
            '<li>'
            + (f'<span class="study-feature-badge">{e(feature_badges[target])}</span>' if target in feature_badges else '')
            + f'<a class="study-feature-link" href="{base}{target}">'
            f'<span class="study-feature-title" id="study-feature-{feature_ids.get(target, icon)}">@@{icon}@@ {e(label)}</span>'
            f'<span class="study-feature-description">{e(description)}</span>@@arrow-right@@</a></li>'
            for target, icon, label, description in features
        )
        update_dialog = (
            '<dialog class="study-update-dialog" data-study-update="2026-12-29" aria-labelledby="study-update-title">'
            '<div class="study-update-header"><div><h2 id="study-update-title">Pembaruan Ruang Belajar</h2>'
            '<time class="meta" datetime="2026-12-29">29 Desember 2026</time></div>'
            '<form method="dialog"><button class="study-update-close" type="submit" aria-label="Tutup" autofocus>'
            '<span aria-hidden="true">×</span></button></form></div>'
            '<dl class="study-update-list">'
            '<div><dt>Fitur Baru: Simulasi Station OSCE</dt><dd>Latihan rotasi 6 station 2-2-2 ala ujian asli lengkap dengan audio bel, lembar depan pintu A4 Landscape (PNG/PDF/Fullscreen), kartu PF &amp; penunjang, serta checklist penguji NBL 70%.<div class="study-update-item-action"><a class="btn study-update-cta" href="/ruang-belajar/simulasi-station-osce/">Buka Simulasi Station</a></div></dd></div>'
            '<div><dt>Update Skenario Anamnesis: 60 Kasus</dt><dd>Diperluas menjadi 60 kasus lintas KMS (25), KSI (14), dan KNP (21) lengkap dengan foto klinis, X-Ray, CT, MRI, dan EEG.<div class="study-update-item-action"><a class="study-update-link study-update-cta" href="/ruang-belajar/belajar-osce/#skenario-anamnesis">Lihat skenario OSCE</a></div></dd></div>'
            '<div><dt>Prioritas Ujian</dt><dd>Buka latihan praktikum, ujian praktikum, dan pretest Patologi Anatomi dari satu tempat.</dd></div>'
            '<div><dt>Resep Penyakit</dt><dd>Buka Generator Resep dari halaman penyakit. Tautan panduan resmi Glaukoma juga sudah diperbarui.<div class="study-update-item-action"><a class="study-update-link study-update-cta" href="/ruang-belajar/generator-resep/">Buka Generator Resep</a></div></dd></div>'
            '</dl><div class="study-update-actions">'
            '<button class="study-update-dismiss" type="button" data-dismiss-study-update>'
            'Jangan tampilkan lagi</button></div></dialog>'
        ) if base == BASE else ''
        update_button = (
            '<button class="btn study-update-trigger" type="button" data-open-study-update aria-haspopup="dialog">'
            'Lihat pembaruan</button>'
        ) if update_dialog else ''
        block_meta = ''.join(f'<p>{e(value)}</p>' for value in (
            block.get('semester'), f'Tahun ajaran {block["period"]}' if block.get('period') else '') if value)
        heading = ('<section class="editorial-forest study-editorial-hero"><div class="celestial-hero">'
                   f'<div class="editorial-inner editorial-title-pair"><h1>Ruang Belajar</h1>'
                   f'<div class="study-editorial-context"><p>Blok aktif</p><strong>{e(block_name)}</strong>'
                   f'<div class="study-block-meta"><div>{block_meta}</div>{selector}</div></div>'
                   f'</div></div><div class="editorial-inner">{upcoming}<section class="study-features" aria-labelledby="study-features-title">'
                   '<h2 id="study-features-title">Fitur Ruang Belajar</h2>'
                   f'<ul class="study-feature-list">{feature_rows}</ul>{update_button}</section>{update_dialog}'
                   f'</div></section><div class="study-index-scope">{nav}'
                   '<div class="editorial-inner study-editorial-schedule">'
                   + agenda + '</div>')
    else:
        heading += selector + upcoming + unified_search + shortcuts + schedule_dashboard()
    catalogue_heading = '' if editorial else f'<h2>{study_title}</h2>'
    catalogue_summary = (f'<span>{study_title}</span><small>{len(active)} {session_name} · topik dan dosen</small>' if editorial else
                         f'<span class="catalogue-show">Tampilkan katalog · {len(active)} {session_name}</span>'
                         '<span class="catalogue-hide">Sembunyikan katalog</span>')
    catalogue_panel = (
         f'<section class="study-section" id="kuliah">{catalogue_heading}'
         + f'<details name="study-materials" id="study-catalogue" class="study-catalogue"><summary>{catalogue_summary}</summary>'
         + f'<p class="meta">{e(catalogue_hint)}</p>'
         + listing(''.join(cards), {x['department'] for x in active}, 'Cari materi atau dosen', catalogue=True)
         + '</details></section>')
    priorities = render_exam_priorities(blueprint, active, teachers, base, e, compact=editorial) if blueprint else ''
    material = priorities + catalogue_panel + ('' if course else tutorial_section) + skill_lab
    if editorial:
        material = ('<div class="editorial-forest study-editorial-material"><div class="editorial-inner">'
                    '<section class="study-material-block" aria-labelledby="study-material-heading">'
                    '<h2 id="study-material-heading">Materi blok</h2>'
                    f'<div class="study-material-disclosures">{priorities}{catalogue_panel}</div>'
                    + tutorial_section + skill_lab + '</section>' + resources + '</div></div></div>'
                    '<div class="editorial-inner">')
    page('', 'Ruang Belajar' if editorial else block_name + ' · Ruang Belajar', intro,
         ('<div class="public-editorial public-study">' if editorial else '') + heading
         + (exam_section() if course else '') + material
         + (('<div class="study-contact">' + feedback + STUDY_SUPPORT + '</div>' + STUDY_QUOTE + '</div></div>')
            if editorial else guidelines + resources + feedback + STUDY_QUOTE))

    directory = []
    for person in sorted(roster.values(), key=lambda x: x['title'].casefold()):
        key = person['id']
        url = 'pengajar/' + key + '/'
        if block_id != DEFAULT_BLOCK or counts[key]:
            directory.append(card(person['department'], person['title'],
                                  f'<h2>{link(url, person["title"])}</h2>'
                                  f'<p>{e(person["department"])} · {counts[key]} topik</p>'))
        topics = ''.join('<li>' + link('#' + item['id'], item['title']) + schedule(item) + '</li>'
                         for item in active if key in (item.get('teachers') or []))
        note = f'<p class="meta">{e(person["note"])}</p>' if person.get('note') else ''
        topic_list = (f'<ul class="study-topics">{topics}</ul>' if topics
                      else '<p>Belum ada sesi yang tercantum untuk pengajar ini.</p>')
        page(url, person['title'], f'Daftar kuliah {person["title"]} untuk {block_name}.',
             back() + head(e(person['department']), e(person['title']), e(subtitle)) + note
             + '<section class="section"><h2>Materi kuliah</h2>' + topic_list + '</section>')
    page('pengajar/', 'Direktori Pengajar', subtitle, back()
         + '<div class="study-heading"><h1>Direktori Pengajar</h1><p>' + e(subtitle) + '</p></div>'
         + (listing(''.join(directory), {x['department'] for x in visible_teachers}, 'Cari dosen')
            if directory else '<p>Belum ada pengajar.</p>'))

    for item in sessions:
        related = [lectures[key] for key in item.get('related') or [] if key in published]
        related_links = ''.join('<li>' + link('#' + x['id'], x['title']) + '</li>' for x in related)
        page('tutorial/' + item['id'] + '/', item['title'], item['short'],
             '<article class="reading study-tutorial">' + back()
             + head(f'{e(block_name)} · SKENARIO {e(item["number"])}', e(item['title']), e(item['short']))
             + '<p class="meta">Catatan belajar Faisal</p>'
             + ('<p><a class="btn" href="/modul/pbl-corpus-alienum-kornea.html">Buka modul PBL kornea</a></p>'
                if item['id'] == 'benda-asing-kornea' else '')
             + '<div class="tutorial-columns"><div class="prose study-tutorial-intro">'
             + render_article(item) + '</div>' + tutorial_topics(item)
             + ('<section><h2>Kuliah terkait</h2><ul>' + related_links + '</ul></section>' if related else '')
             + '</div></article>')
