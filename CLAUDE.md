# CLAUDE.md

Baca [AGENTS.md](AGENTS.md) untuk aturan kerja bersama, izin perubahan, dan pemilihan skill. Dokumen ini menjelaskan arsitektur `abanggfaisal.my.id`. Prosedur build dan pengelolaan konten ada di [panduan situs](faisal-site/README.md).

## Arsitektur

Situs statis murni: **build Python 3** (`build.py`) yang membaca JSON konten, merender HTML ke `dist/`, lalu dihosting di **Cloudflare Pages**. Tidak ada framework JS di sisi publik — HTML/CSS/vanilla JS.

- `faisal-site/build.py` — orkestrator build. Copy `public/` ke `dist/`, optimize gambar, render semua halaman, tulis `sitemap.xml` + `robots.txt`.
- `faisal-site/build_deps.py` — pasang dependency build yang di-pin ke `.build-deps/` (Pillow 12.3.0, Mistune 3.4.0) tanpa mengubah command Pages.
- `faisal-site/editorial.py` — normalisasi & validasi konten, render Markdown (mistune) dengan escape ketat; link hanya HTTPS, gambar hanya lokal `/uploads/`.
- `faisal-site/study.py` + `study_calendar.py` — fitur Ruang Belajar: dashboard per-blok, direktori dosen, katalog, tutorial, dan ekspor `.ics` WITA.
- `faisal-site/images.py` — generate varian WebP (480/960/1440) responsif; animasi GIF/WebP dipertahankan; output `dist/image-report.json`.

### Data

Semua konten hidup sebagai JSON di `faisal-site/content/`, dikelola lewat **Decap CMS** (`public/admin/`). Struktur utama:
- `journal/` (tulisan), `products/` (shop digital), `profile.json`,
- Ruang Belajar: `study-blocks/`, `study-lectures/`, `study-teachers/`, `study-tutorials/`, `study-guidelines.json`, `study-comments.json`.
- Skema CMS: `public/admin/config.yml`.

Build memvalidasi slug, URL HTTPS, status, jadwal, dan relasi antarblok. Prosedur penyuntingan klinis ada di [panduan Ruang Belajar](faisal-site/README.md#rujukan-ruang-belajar).

### Workroom Faysaruworks

Aplikasi terpisah di `/workroom/`, ditenagai **Cloudflare Worker** (`public/_worker.js`) + SQLite (D1) + Access (JWT owner). Halaman: Ringkasan, Hari Ini, Tugas, Catatan (editor Tiptap/blok), Proyek, Goals, Review, Drive, Pengaturan, Catatan Rahasia (enkripsi + 5-menit unlock).
- Integrasi Google Calendar (OAuth, refresh token di DB).
- Aset Workroom (`.js`/`.css`) di `public/`, di-bundle/replace path oleh `build.py`.
- `public/_routes.json` menentukan rute dasar Worker. `build.py` menambahkan rute akun, admin, dan materi dinamis ke `dist/_routes.json`.
- Editor blok: `workroom-block-editor.js` dibundle esbuild saat build (dependensi di `package.json`/`package-lock.json`, Tiptap).
- Runtime secrets (jangan commit): `WORKROOM_PRIVATE_NOTES_PASSWORD`, `WORKROOM_PRIVATE_NOTES_KEY`. Lihat [Catatan Rahasia](faisal-site/README.md#catatan-rahasia).

### Konfigurasi statis

- `public/_headers` — header keamanan global; `noindex` untuk `/admin/*`; `text/calendar` untuk `.ics`.
- `public/style.css` — design system utama. `public/workroom.css` — khusus Workroom.
- Font lokal di `public/fonts/` (Inter, Poppins, Amiri, dll.).
- `public/app.js` — vanilla JS publik: tema gelap, menu, back-to-top, dll.
- `public/_worker.js` — Worker Workroom (sumber; `build.py` men-rewrite path aset-nya).
