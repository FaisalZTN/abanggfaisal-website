from html import escape
import json


def structured_data(kind, canonical, title, description, image, item):
    schema = {
        '@context': 'https://schema.org', '@type': kind,
        'url': canonical, 'name': title, 'description': description, 'inLanguage': 'id',
        'image': image,
    }
    if kind == 'Article':
        schema.update(headline=title, datePublished=item['iso_date'],
                      author={'@type': 'Person', 'name': 'Faisal', 'url': 'https://abanggfaisal.my.id/about/'},
                      mainEntityOfPage=canonical)
    if kind == 'Course':
        schema['provider'] = {'@type': 'Person', 'name': 'Faisal', 'url': 'https://abanggfaisal.my.id/about/'}
    if kind == 'Product':
        schema.pop('inLanguage')
        schema['sku'] = item['id']
        # A voucher can discount a paid service, so its free code is not a product offer.
        if item.get('availability') == 'available' and item.get('checkout') and not item.get('coupon_code'):
            schema['offers'] = {
                '@type': 'Offer', 'url': item['checkout'], 'price': item['price'],
                'priceCurrency': 'IDR', 'availability': 'https://schema.org/InStock',
            }
    payload = json.dumps(schema, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return f'<script type="application/ld+json">{payload}</script>'


TRUST_PAGES = {
    'privasi': (
        'Privasi',
        'Data yang disimpan peramban, statistik pengunjung, dan layanan yang menerima masukan atau pesanan.',
        (
            ('Yang tersimpan di perangkat', 'Tema, sesi dan riwayat latihan, serta status belajar dapat tersimpan di peramban. Data itu bisa hilang saat penyimpanan situs dihapus atau perangkat diganti.'),
            ('Statistik dan diagnostik', 'Penghitung pengunjung memakai penanda acak dari peramban untuk menghitung browser unik. Jika Cloudflare Web Analytics aktif, layanan tersebut mengukur penggunaan situs tanpa cookie analitik. Diagnostik interaksi di bawah hanya menghitung jenis aksi. Kata kunci, isi jawaban, dan identitas tidak dicatat atau dikirim oleh diagnostik ini.'),
            ('Saat kamu memakai layanan lain', 'Formulir masukan dapat diteruskan ke Formspree. Komentar publik mengikuti pilihan persetujuan dan moderasi. Tautan checkout dan Telegram membawa kamu ke layanan dengan kebijakan mereka sendiri. Workroom memiliki akses terpisah.'),
        ),
    ),
    'disclaimer': (
        'Disclaimer',
        'Batas penggunaan materi akademik dan referensi klinis di Ruang Belajar.',
        (
            ('Materi untuk belajar', 'Materi di Ruang Belajar disediakan untuk belajar, bukan nasihat medis. Materi tidak menggantikan pemeriksaan, diagnosis, atau perawatan dari tenaga kesehatan.'),
            ('Periksa sumber', 'Jadwal dan rujukan dapat berubah. Untuk kegiatan akademik, cocokkan dengan pengumuman resmi. Laporkan soal atau materi yang perlu dikoreksi lewat formulir masukan Ruang Belajar.'),
        ),
    ),
    'kebijakan-afiliasi': (
        'Kebijakan afiliasi',
        'Cara mengenali tautan afiliasi dan memeriksa syarat voucher sebelum membeli.',
        (
            ('Tautan afiliasi', 'Tautan yang ditandai afiliasi dapat memberi imbalan kepada pengelola situs jika kamu bertransaksi melalui tautan tersebut. Keterangan afiliasi tersedia di dekat voucher yang terkait.'),
            ('Sebelum checkout', 'Periksa harga akhir, diskon, masa berlaku, serta syarat pembelian pada layanan tujuan.'),
        ),
    ),
    'hak-cipta-sumber': (
        'Hak cipta & sumber',
        'Panduan penggunaan tulisan, produk digital, dan rujukan pihak ketiga di situs.',
        (
            ('Tulisan dan produk', 'Saat mengutip, sertakan nama penulis dan tautan ke halaman asli. Untuk memakai ulang tulisan, ilustrasi, atau produk digital, periksa lisensi yang tercantum atau hubungi Faisal.'),
            ('Rujukan pihak ketiga', 'Buku, slide, gambar, dan pedoman yang dirujuk mengikuti ketentuan pemegang hak masing-masing. Gunakan catatan sumber yang tersedia untuk menemukan dokumen asli.'),
        ),
    ),
}


def trust_links():
    return ''.join(f'<a href="/{slug}/">{escape(title)}</a>' for slug, (title, _, _) in TRUST_PAGES.items())


def write_trust_pages(write):
    privacy_controls = """
    <section data-site-diagnostics hidden>
      <h2>Diagnostik di perangkat ini</h2>
      <label><input type="checkbox" data-diagnostics-enabled> Catat jumlah interaksi di perangkat ini</label>
      <dl data-diagnostics-counts></dl>
      <button type="button" data-diagnostics-clear>Hapus hitungan</button>
      <p role="status" data-diagnostics-status></p>
    </section>"""
    for slug, (title, description, sections) in TRUST_PAGES.items():
        details = ''.join(f'<section><h2>{escape(heading)}</h2><p>{escape(text)}</p></section>'
                          for heading, text in sections)
        body = (f'<article class="trust-page"><header class="page-hero"><h1>{escape(title)}</h1>'
                f'<p class="intro">{escape(description)}</p></header>{details}'
                + (privacy_controls if slug == 'privasi' else '')
                + '<a class="link-action" href="/about/">Kontak Faisal</a></article>')
        write(f'/{slug}/', title, description, body, 'about')
