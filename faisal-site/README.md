# abanggfaisal.my.id

Website HTML, CSS, dan JavaScript yang dibangun dengan Python 3 untuk Cloudflare Pages. Konten dikelola lewat Ruang Admin. Baca [AGENTS.md](../AGENTS.md) untuk aturan kerja dan izin perubahan.

## Build dan preview lokal

Jalankan perintah dari direktori `faisal-site`. Hasil build ada di `dist/`. Build pertama memerlukan Node.js/npm dan akses ke PyPI serta npm. Dependensi Python dikunci di [requirements.txt](requirements.txt) dan dipasang ke `.build-deps` bila belum tersedia. Dependensi editor dikunci di [package-lock.json](package-lock.json).

- **Build Cloudflare Pages** memakai `python3 build.py`.
- **Build Windows** dapat dijalankan langsung dari PowerShell. Build memilih `npm.cmd` dan `esbuild.cmd` di Windows. Jika Python milikmu dikelola oleh `uv` dan Python 3.13 sudah tersedia, gunakan:

  ```powershell
  uv run --no-python-downloads --no-project --python 3.13 python -X utf8 build.py
  ```

- **Preview draf lokal** memakai `PREVIEW_CONTENT=1`. Di shell POSIX jalankan `PREVIEW_CONTENT=1 python3 build.py`. Di PowerShell set `$env:PREVIEW_CONTENT = '1'`, jalankan build, lalu hapus variabel untuk build biasa dengan `Remove-Item Env:PREVIEW_CONTENT`. Jalankan build produksi dengan variabel tersebut kosong.
- **Preview Pages** dari branch selain `main` mendapat `noindex` melalui `CF_PAGES_BRANCH`. Gunakan kontrol akses untuk konten yang perlu dilindungi. Saat meninjau PR, periksa origin dan binding sebelum menyimpan perubahan di Ruang Admin.

## Mengelola tulisan

1. Buka `/admin/`, login seperti biasa, pilih Journal.
2. Isi judul, slug, tanggal, kategori, ringkasan. Jangan mengganti slug artikel terbit karena slug menentukan URL.
3. Artikel lama tetap memakai Paragraf lama. Untuk memakai editor baru, salin isi ke Isi tulisan lalu format sesuai toolbar. Jika editor baru terisi, ia menjadi sumber tampilan; data paragraf lama tetap tersimpan. Kosongkan editor baru untuk kembali ke paragraf lama.
4. Gunakan baris kosong antarparagraf, heading, quote dan bullet list. Heading 2–4, bold, italic, dicoret, link HTTPS, daftar bernomor/bertingkat, quote, code inline, blok kode, tabel dan gambar lokal didukung. HTML mentah di-escape; embed pihak ketiga tidak dijalankan.
5. Pilih cover opsional dan isi deskripsi gambar. Gunakan nama file tanpa spasi, JPG/PNG/WebP/AVIF/GIF lokal. Disarankan rasio 3:2 dan unggahan <10 MB. Build menghasilkan WebP otomatis; tidak perlu mengompres setiap file secara manual. Gambar diunggah ke folder publik, bukan penyimpanan produk berbayar.
6. SEO opsional: kosong memakai judul dan ringkasan. Waktu baca dihitung otomatis.
7. Pilih draft atau published lalu simpan. Di Ruang Admin, simpan draf untuk ditinjau dan gunakan tindakan terbitkan untuk mengantrekan publikasi. Draf yang tersimpan di repo publik tetap bisa dibaca lewat GitHub meski tidak ditampilkan di website. Tidak ada penjadwalan terbit otomatis.

## Mengelola produk

Pilih Produk → isi nama, kategori, deskripsi, format, lisensi dan harga rupiah. Nol berarti Gratis. Thumbnail dan daftar preview opsional. Pilih Produk unggulan agar prioritas tampil lebih tinggi di Home.

Status publikasi dan ketersediaan berbeda: draft menyembunyikan halaman; published menampilkannya. Ketersediaan coming-soon/unavailable tidak menampilkan checkout. available wajib memiliki URL HTTPS checkout lengkap. Bila field belum ada (data lama), status mengikuti ada/tidaknya checkout. Memasukkan tautan tidak membuktikan pembayaran atau pengiriman file sudah bekerja. Periksa sandbox penyedia sebelum menjual. Jangan upload berkas berbayar ke folder public/uploads.

## Mengelola profil

Pilih Profil personal → About & kontak. Sunting pengantar, cerita dan bidang minat. Tautan kontak harus URL HTTPS milik Anda dan baru tampil setelah Anda mengaktifkan persetujuan publikasi. Tidak ada alamat kontak rekaan pada versi awal.

## Build dan pemeriksaan CI

- `python3 check.py` memeriksa build biasa dan preview, tautan internal, satu H1, metadata, serta isolasi draf. Jalankan di lingkungan yang menyediakan perintah `python3`.
- Jalankan unit test Python dengan `python3 -m unittest discover -p 'test_*.py' -v`. Gunakan `node --check public/app.js` untuk pemeriksaan sintaks JavaScript yang terarah.
- Untuk cek browser, gunakan `node check-mobile.cjs` atau `node check-workroom.cjs` sesuai fitur. Lihat [panduan uji perangkat](../MOBILE_TESTING.md) untuk server dan fixture lokal.
- [Workflow Website quality](../.github/workflows/website-quality.yml) menjadi sumber daftar perintah CI, versi runtime, dan ambang Lighthouse.
- [Catatan review 29 Oktober 2026](REVIEW-2026-10-29.md) menyimpan audit dan konteks pengujian historis.

## Kompresi gambar otomatis

Setiap build memproses raster pada public/uploads menjadi varian WebP 480, 960 dan 1440 px (tanpa memperbesar sumber). Browser memilih melalui srcset/sizes. Hanya varian lebih kecil dari sumber yang dipakai. Cover, thumbnail, preview produk dan gambar Markdown memakai pipeline yang sama. Animasi GIF/WebP dilewatkan agar tetap bergerak. File asli dalam repository dan public/uploads tidak diubah atau dihapus; metadata pada file asli masih dapat diakses publik. Salinan WebP membuang metadata dan mengikuti rotasi EXIF. Lihat dist/image-report.json untuk ukuran tiap varian. Kompresi bersifat lossy (quality 82); kualitas perlu ditinjau jika gambar berisi tulisan kecil/diagram presisi. Gambar rusak atau melewati batas decoding menyebabkan build gagal, bukan menerbitkan gambar rusak. Artikel/produk berbayar tetap jangan diunggah ke public/uploads.

## Editor lanjutan

- Gunakan tombol + pada editor untuk Image, Code block, atau Tabel. Tabel menyediakan input judul kolom dan baris; pisahkan kolom dengan tanda |.
- Untuk tabel: baris header, pemisah --- dan baris isi dapat pula ditulis pada mode Markdown. Tampilan visual tabel di editor dapat berbeda dari website; gunakan preview branch untuk memeriksa layout.
- Daftar bertingkat: indentasi subdaftar minimal 3–4 spasi di mode Markdown. Daftar bernomor tersedia di toolbar.
- Kode: gunakan backtick untuk inline atau tiga backtick untuk blok. Kode ditampilkan sebagai teks, tidak dieksekusi; syntax highlighting belum tersedia.
- Gambar inline: pilih gambar lokal dari Media. Format Markdown: ![Deskripsi](/uploads/nama.webp). Gambar jarak jauh ditolak build untuk mencegah permintaan tracking dan menjaga pipeline; unduh/unggah hanya gambar yang Anda berhak gunakan.
- Link mendukung HTTPS. Video/iframe pihak ketiga tidak disisipkan otomatis; gunakan tautan HTTPS biasa.
- Artikel JSON lama (body berupa daftar paragraf, atau article berupa teks Markdown) tetap didukung; tidak ada migrasi konten.

## Uji integrasi Mayar — aktivasi manual

Produk chatgpt-plus-1-bulan memakai published + coming-soon untuk menampilkan halaman tanpa tombol beli aktif. Harga Rp100.000 mengikuti katalog pada pemeriksaan 29 Oktober 2026; cek ulang sebelum membuka penjualan. Checkout saat pemeriksaan menampilkan akun belum terverifikasi.

Field CMS Halaman informasi Mayar menampilkan tautan katalog meskipun belum tersedia. Instruksi pembayaran dan aktivasi menggantikan keterangan pengiriman file; produk lama tetap kompatibel. Redirect Telegram @Faysaruu memerlukan pembeli mengirim pesan sendiri. Aktivasi manual. Tidak ada bot, webhook, API aktivasi atau pengiriman file otomatis.

Setelah KYC disetujui: periksa checkout, harga dan biaya, metode dan estimasi aktivasi serta ketentuan layanan. Transaksi uji memerlukan persetujuan pemilik. Periksa invoice/email, status lunas di dashboard dan redirect Telegram; baru ubah ketersediaan ke available. Penerbitan konten melalui Ruang Admin mengikuti alur draf dan publikasi di atas. Gunakan hasil transaksi uji untuk memverifikasi pembayaran aktif.

## Rujukan Ruang Belajar

- Transkripsikan skenario dari modul secara utuh. Cantumkan halaman sumber dan letakkan panduan analisis di panel terpisah.
- Untuk materi klinis, periksa PNPK atau Panduan Praktik Klinis Kementerian Kesehatan RI yang berlaku terlebih dahulu, lalu pedoman organisasi profesi Indonesia. Periksa apakah dokumen memang membahas kondisi dan keputusan klinis yang ditulis. Gunakan pedoman internasional atau tinjauan ilmiah untuk melengkapi bagian yang belum dicakup.
- Cantumkan nomor sitasi Vancouver dalam kurung sesuai urutan kemunculan pertama. Gunakan kembali nomor yang sama untuk sumber yang sama. Susun panel Referensi sesuai nomor dan beri tautan ke dokumen atau DOI jika tersedia.

## Menyunting materi OSCE

Untuk menulis materi OSCE, buka `/admin/` → **Materi OSCE**. Salin ID dari bagian terakhir URL detail topik, misalnya `ksi-1`. Edit entri dengan ID tersebut atau buat entri baru. Isi bagian Tujuan belajar, Persiapan, Langkah keterampilan, dan Checklist latihan sesuai kebutuhan. Pilih `draft` untuk menyembunyikan isi dari situs publik dan `published` saat materi siap ditayangkan. Judul, blok, dan halaman cetak diambil dari katalog.

Jika mengedit lewat repositori, simpan satu berkas JSON per topik di `faisal-site/content/study-osce-materials/`. Gunakan contoh draft `ksi-1.json` sebagai format. Untuk melihat isi draf, ikuti [build preview lokal](#build-dan-preview-lokal).

## OSCE Live

Halaman `/ruang-belajar/osce-live/` memakai `templates/osce-live.html`, `osce-live.js`, dan 39 kasus di `osce-live.json`. Gunakan hanya skenario simulasi. Saat live, browser mengirim audio dan pertanyaan langsung ke Gemini. Mode browser memakai pengenal suara perangkat yang bisa menggunakan layanan daring.

1. Di Cloudflare Pages, buka proyek abanggfaisall → Settings → Production → Variables and secrets. Tambahkan **Secret** bernama `GEMINI_API_KEY` dari Google AI Studio. Simpan hanya di Cloudflare.
2. Model bawaan `gemini-live-1`. Untuk beralih secara manual, isi variabel `GEMINI_LIVE_MODEL` dengan `gemini-4-live`. Variabel `GEMINI_LIVE_VOICE` menerima `auto` (bawaan mengikuti narasumber skenario), `Kore`, `Puck`, `Charon`, `Aoede`, atau `Fenrir`.
3. Jalankan `python3 check.py` dan `node --test test-gemini-live.mjs` dari `faisal-site`. Setelah persetujuan rilis, gabungkan ke main dan periksa deployment Pages yang baru. Perubahan secret juga memerlukan deployment baru.
4. Hanya `https://abanggfaisal.my.id` yang bisa meminta token. Lokal dan subdomain Preview memakai simulasi browser. Di situs utama, tekan Mulai Konsultasi dan verifikasi status Gemini Live Aktif, dua giliran percakapan, penutupan, lalu ringkasan checklist.

Worker membatasi awal sesi secara ringan per IP di lokasi Cloudflare selama 15 detik. Ini bukan batas biaya global. Atur kuota proyek di Google AI Studio sesuai kebutuhan. Token berlaku sekali dengan batas waktu mulai 60 detik dan masa berlaku 16 menit. Endpoint tidak menerima pilihan model, instruksi, atau suara dari klien.

## Mengelola Resep Penyakit

Resep Penyakit (`/ruang-belajar/resep/`): satu JSON per penyakit di `faisal-site/content/study-prescriptions/` (CMS: **Resep Penyakit**; render di `study_prescriptions.py`). Hanya dosis dewasa. Entri `published` wajib punya sumber, `reviewed_on`, dan dosis tiap obat; `review_status` diganti `berlaku` hanya setelah dicek ke PNPK/pedoman profesi. Disclaimer di halaman bersifat permanen.

## Impor PDF CBT

Buka **Admin → Paket CBT / Impor PDF** dengan akun pemilik Workroom. Unggah PDF yang memiliki teks dan pilih blok paket. Buka halaman sumber dari tiap kandidat, lalu perbaiki soal atau keluarkan entri yang tidak dipakai. Simpan draf untuk melanjutkan pemeriksaan nanti. Pratinjau CBT memuat soal yang sudah lengkap. Setelah semua soal yang dipertahankan valid, pilih **Terbitkan** agar paket muncul di **Latihan Soal & CBT**.

Penyimpanan menggunakan binding `WORKROOM_DB` dan autentikasi Cloudflare Access Workroom untuk `/workroom/cbt/*`. Sumber PDF, draf, dan pratinjau hanya tersedia melalui rute pemilik. Untuk mencoba secara lokal, jalankan `python3 build.py` lalu `node mobile-workroom-fixture.mjs`. Buka `http://127.0.0.1:18682/admin/`. Fixture memakai identitas dummy dan SQLite dalam memori. Perubahan lokal hilang saat proses berhenti.

## Jadwal Kuliah Ruang Belajar

Isi tanggal dan halaman PDF Vorticosa pada koleksi Materi Kuliah KSI setelah memastikan padanan topiknya dengan katalog modul. Pilih pengajar sesuai jadwal Vorticosa. Masukkan jam berpasangan dalam format `HH:MM` WITA, dan isi Tempat kuliah jika lokasi diketahui. Lokasi seluruh sesi KSI ditetapkan ke RKB 4 sesuai pembaruan pemilik situs. Entri yang baru memiliki tanggal tetap dapat muncul pada dasbor dengan keterangan jam belum tercatat.

Dasbor memilih jadwal hari ini dan besok berdasarkan waktu Makassar dari jam perangkat. Keterangan sesi mengikuti rentang jam pada PDF. Untuk perubahan jadwal, perbarui datanya di CMS agar build berikutnya menyajikan informasi terbaru.

## Bahan belajar dan ekspor kalender KSI

- Di koleksi Materi Kuliah KSI, gunakan Target belajar dari modul untuk adaptasi Sub-CPMK, Kata kunci untuk sinonim dan singkatan, serta Tautan bahan belajar untuk dokumen HTTPS yang boleh dibagikan. Halaman tutorial muncul pada kartu kuliah terkait sesuai pilihan Kuliah terkait di koleksi Tutorial KSI.
- Katalog dilipat saat halaman dibuka. Pintasan katalog dan tautan ke kartu kuliah membukanya otomatis. Katalog dapat diurutkan berdasarkan tanggal dan jam. Kuliah yang tanggalnya belum terverifikasi ditampilkan setelah kuliah bertanggal.
- Dasbor menyediakan kalender blok (.ics), dan tiap kartu dengan jam lengkap menyediakan kalender sesi. Waktu dari jadwal WITA ditulis sebagai UTC agar kalender perangkat menampilkan waktu yang sesuai dengan zona waktunya. Berkas menyertakan pengingat 30 menit. Unduh ulang ketika jadwal diperbarui untuk memperoleh data terbaru.

## Kumpulan Guideline

Di Decap CMS, buka Kumpulan Guideline lalu Daftar guideline Ruang Belajar. Tambahkan judul dan tautan HTTPS untuk tiap entri. Kolom Penerbit dan tahun bersifat opsional. Saat daftar kosong, halaman menampilkan keterangan Segera hadir.

## Menambah blok Ruang Belajar

Buat atau perbarui entri di **Blok Ruang Belajar** dalam CMS. Isi nama, semester, periode, nama modul, dan sumber jadwal sesuai dokumen yang dipakai. Pertahankan ID setelah dibuat. KSI memakai alamat lama `/ruang-belajar/`. Blok lain memakai `/ruang-belajar/blok/<id>/`.

Pilih blok pada materi kuliah, tutorial, dan entri pengajar baru. Pengajar dapat dipakai kembali di blok lain lewat relasi pada kuliah. Tutorial hanya dapat menunjuk kuliah dalam bloknya sendiri. Entri lama tanpa pilihan blok dibaca sebagai KSI. Gunakan ID yang berbeda untuk topik atau skenario dengan judul sama.

Status **Segera hadir** menampilkan halaman persiapan. Setelah data diperiksa, pilih **Aktif**. Halaman akan menggunakan data blok tersebut untuk agenda WITA, direktori, katalog, tutorial, dan kalender. Kumpulan Guideline tampil di semua dashboard blok. Di CMS, pilih jenis **Portal rujukan profesi** untuk tautan ke direktori pedoman organisasi.

## Catatan Rahasia

Set the encrypted Cloudflare Pages runtime secrets `WORKROOM_PRIVATE_NOTES_PASSWORD`
and `WORKROOM_PRIVATE_NOTES_KEY` on the Workroom deployment. Use a unique password
of at least eight characters and generate a separate 32-byte hex encryption key
with `openssl rand -hex 32`. Keep a private backup of the key. Losing or changing it
makes existing notes unreadable. Never commit either secret.

The private notes route uses Workroom's owner authentication plus a separate
five-minute unlock. Notes use a dedicated encrypted table. The regular Notes API,
search and Review do not access it.

### Operasional audit situs

- **Komentar publik.** D1 `COMMENTS_DB` memakai skema di
  `migrations/comments/0001_moderation_and_limits.sql`. Jalankan SQL itu pada database
  komentar ketika mengelola migrasi secara manual. Build membundel SQL yang sama untuk
  pemulihan sekali saat tabel belum ada. Kiriman publik dibatasi lima percobaan per alamat
  IP per jendela 10 menit berdasarkan header Cloudflare. Antrean diterbitkan dari
  **Workroom → Pengaturan → Moderasi komentar Ruang Belajar**. Untuk tantangan tambahan,
  buat widget Turnstile untuk domain produksi dan isi runtime `STUDY_TURNSTILE_SITE_KEY`
  serta secret `STUDY_TURNSTILE_SECRET` di Cloudflare Pages. Uji pengiriman komentar dan
  moderasi setelah keduanya terpasang. Masukan privat tetap dikirim ke Formspree.
- **Core Web Vitals lapangan.** Gunakan Web Analytics otomatis dari dashboard Cloudflare Pages atau set
  `CF_WEB_ANALYTICS_TOKEN` ke token situs publik pada pengaturan build **Production** untuk penempatan
  manual. Gunakan satu metode agar beacon tidak terpasang dua kali. Build hanya memasang beacon
  manual pada halaman publik produksi, dengan Workroom dan preview tidak disertakan. Setelah ada
  kunjungan, cek LCP, INP, dan CLS per halaman di dashboard dan verifikasi beacon di produksi.
- **Pengecekan manual.** Pada Android dengan TalkBack, buka Beranda, hasil pencarian Ruang Belajar,
  formulir gagal kirim, dan Workroom. Periksa urutan fokus, pengumuman navigasi dan error, target
  kalender, serta alur skip link. Ulangi tema terang dan gelap. Uji CMS dengan JavaScript dimatikan
  dan saat skrip CDN gagal dimuat.
