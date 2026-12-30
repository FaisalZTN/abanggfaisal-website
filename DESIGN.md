# Celestial Blue

Sumber visual adalah [Art Direction 8:2](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=8-2), [Komponen publik 5:763](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=5-763), [Home 1440](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=6-2), [Home 400](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=6-2207), [Home 360](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=6-4116) dan [Tinjauan Phase 04B](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=8-4577). Pengukuran berasal dari panel Inspect dan papan spesifikasi di Figma Dev Mode. Nilai dinamis yang terlihat dalam konsep mengikuti konten terbit saat build.

## Fondasi Ruang Admin dan A Life in Frames

Sumber Figma [02 — Color & Themes](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=8-329), [03 — Typography & Layout](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=8-617), [05 — Motion System](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=8-726). [Token CSS](faisal-site/design-tokens.css) dimuat di admin dan arsip publik. Panduan halaman lama di bawah tetap berlaku untuk implementasi yang sudah tayang.

**Batas tema.** Public / Palette, Public / Theme dan Public / Metrics hanya untuk situs publik, termasuk `.public-editorial #arsip` di beranda. Gunakan `--public-*` dengan mode terang dan `:root.dark`. Editor Frames mengikuti Ruang Admin. Gunakan `--admin-*` tanpa alias publik. Nama memakai huruf kecil dan tanda hubung, misalnya `--admin-on-action`. Figma belum menyediakan tema admin. Ruang Admin menyimpan tema per akun. Gelap menjadi bawaan, Terang memakai palet Celestial, dan Ikuti sistem mengikuti perangkat. Papan 04 — Components menetapkan radius tombol 12px dan cincin fokus 2px. Gunakan radius yang sama untuk panel sementara, tanpa bayangan tambahan. Fokus langsung, hover 150 ms.

| Peran di kedua ruang | Penggunaan |
| --- | --- |
| Canvas, Surface, Raised, Wash, Shadow | Latar halaman, panel, lapisan atas, sorotan lembut, warna bayangan |
| Ink, Body, Muted | Judul, isi, keterangan |
| Line, Control | Line hanya pemisah dekoratif. Control hanya batas input dan tombol sekunder. |
| Action, OnAction, Hover, Pressed | Tombol utama dan teksnya, penunjuk di atas, keadaan ditekan |
| Focus, Selection, Disabled, Inactive | Fokus papan ketik, pilihan, latar nonaktif, teks nonaktif |
| Success, Warning, Error, OnStatus | Hasil, peringatan, galat dan teks di atas latar status |

Satu tindakan utama per halaman. Gunakan tombol sekunder bergaris dan tautan eksternal bertanda ↗. Draf, Terbit, Menunggu dan Gagal menyertakan ikon dan teks. Pil kompetensi selalu memuat ikon, label SKDI dan nomor 1, 2, 3A, 3B, 4 atau 4A. Pil hasil berbunyi **✓ Jawaban benar** atau **✕ Jawaban salah**. Warna hanya penguat. Papan 04 memperlihatkan isian 4 dan 4A yang sama. Teks dan mode gelap 4 mengikuti 4A sementara dengan label terpisah.

**Gerak.** Hover 150 ms untuk perubahan warna, tekan langsung pada layar sentuh. Chevron 250 ms berputar 180°. Dropdown 300 ms mengubah opasitas dan bergeser 4 px. Tema 300 ms. Dialog 400 ms bergeser 8 px dengan lapisan latar. Akordeon 500 ms mengikuti tinggi isi. Escape menutup menu atau dialog dan mengembalikan fokus ke pemicu. Fokus dialog berpindah ke dalam saat dibuka.

Gunakan kurva masuk `cubic-bezier(0.22, 1, 0.36, 1)`, keluar `cubic-bezier(0.4, 0, 1, 1)`, tema dan pembalikan `cubic-bezier(0.4, 0, 0.2, 1)`. Lanjutkan dari posisi terkini sesuai jarak tersisa. Papan 05 menjadi acuan kurva CSS meski prototipe dropdown dan akordeon memakai preset EASE_OUT. Durasi fokus, kurva khusus hover/fokus, radius per komponen dan parameter lengkap bayangan belum ditentukan. Saat `prefers-reduced-motion: reduce`, tampilkan keadaan akhir pada 0 ms dengan fokus, label dan status tetap terlihat.

## Brandmark Signum

Pena, inisial A, orbit, dan bintang membentuk identitas abanggfaisal. Gunakan versi utama di About dan siluet dengan detail yang disederhanakan untuk favicon. Varian terang, gelap, dan monokrom tersedia di `faisal-site/public/signum/`. Kontur vektor menjadi sumber favicon ICO 16/32/48 px dan ikon PNG 180/192/512 px. Tagline identitas adalah “Learn · Create · Share”.

## Celestial Faded Grid

Grid dekoratif memakai garis 1 px setiap 48 px. Garis vertikal tetap diam. Tema terang memakai biru #2B5C92 dengan opasitas 12% dan cahaya #6FB1FF 20%. Tema gelap memakai #7FAEDC 15% dan cahaya #316FDA 27%. Mask horizontal menurunkan intensitas hingga 14% dari nilai awal di kolom baca.

Satu grid mengikuti panjang dokumen dari hero hingga footer. Saat gerak diizinkan, garis horizontal #5A8FC6 pada opasitas 16% membentuk riak setinggi ±5 px. Satu gelombang sepanjang 288 px bergerak ke kanan selama 18 detik. Preferensi pengurangan gerak mengembalikan grid statis dengan garis lurus sesuai warna tema. Teks, kartu, dan cahaya tetap diam.

Lapisan dekoratif `.celestial-grid` memotong kelebihan satu periode riak dan menjaga mask tetap diam. Gerakkan hanya `::after` dengan `transform` agar perubahan posisi garis tidak memicu pengecatan ulang seluruh latar saat menggulir.

Gambar gelombang di bawah grid memudar hingga 48 px setelah akhir hero. Tema terang menggunakan luminans gambar untuk membentuk gelombang biru muda, tema gelap memakai warna asli dengan intensitas lebih rendah di belakang navigasi. Footer dimulai transparan dan menggelap bertahap hingga #CCDEF5 pada tema terang atau #040923 pada tema gelap.

## Tipografi dan grid

Newsreader untuk judul editorial publik, Inter untuk antarmuka admin, label dan isi, Amiri untuk tulisan Arab. Ukuran dalam piksel.

| Gaya | Huruf | Ukuran / tinggi baris (px) |
| --- | --- | --- |
| Hero | Newsreader 400 | 76 / 80, spasi huruf −3% |
| Display | Newsreader | 60 / 66 |
| Title | Newsreader 400 | 46 / 52, spasi huruf −2,5% |
| Narrow title | Newsreader | 42 / 48 |
| Section dan Story | Newsreader | 36 / 42 dan 28 / 34 |
| Heading dan Lead | Inter | 20 / 28 dan 18 / 28 |
| Body, Label, Meta | Inter | 16 / 26, 14 / 20, 13 / 20 |
| Arabic | Amiri | 40 / 68 |

Gunakan langkah 4, 8, 12, 16, 24, 32, 48 dan 64 px. Jarak label lebih kecil daripada jarak antarbagian. Batasi prosa hingga 680 px. Biarkan nama blok, judul dan status turun baris tanpa terpotong.

Pada 1440 px gunakan 12 kolom dalam 1152 px dengan sela 24 px. Pada 400 dan 360 px gunakan empat kolom dalam 360 dan 328 px dengan sela 12 px. Dahulukan tombol utama, susun fitur dalam dua kolom, jadwal dan materi dalam satu kolom. Pertahankan semua tujuan navigasi.

## Beranda

- Frame terang berukuran 1440 × 2475, 400 × 2817 dan 360 × 2853. Tinggi tersebut menjadi acuan pemeriksaan visual. Panjang konten dan status penghitung pengunjung bisa berubah.
- Latar asli Pembuka · Home 1792 × 768 memakai posisi tengah dan ukuran cover. Lapisan Midnight Blue vertikal di desktop memiliki opasitas 74%, 56%, 4%, 9% pada 0%, 12%, 34%, 100%. Pada ponsel gunakan 74%, 60%, 53%, 9% pada 0%, 20%, 48%, 100%.
- Di desktop, lebar pengantar 1152 px, padding atas 66 px dan bawah 56 px, sela 22 px. Judul dua baris selebar maksimum 660 px dan paragraf 530 px. Jelajahi Ruang Belajar menjadi aksi utama, diikuti Baca Journal.
- Empat pintasan menghubungkan Ruang Belajar, Journal, Shop dan About. Pada ponsel susun 2 × 2 dengan tautan jadwal tersendiri. Ikon buku, pena, tas dan profil mengikuti pustaka Tabler. Panah menandai tautan.
- Sesudah pembuka, tampilkan tiga tulisan terkini, voucher bila tersedia, produk, perkenalan dan penutup. Gunakan sampul terbit dan data situs asli. Pertahankan akses ke detail, tautan afiliasi, salin kode dan statusnya.

## Adaptasi pilot OSCE

Tidak ada frame tersendiri untuk OSCE di daftar konsep desktop dan seluler. Keputusan implementasi berikut menerapkan pola Ruang Belajar. Gelombang berhenti pada judul katalog. Pilihan semester menampilkan ketersediaan dari data, dengan label Terpilih dan Segera hadir. Blok membuka modul yang tersedia. Pada layar sempit, daftar blok turun menjadi satu kolom.

Pertahankan materi, dokumen, atlas, tab topik, dialog gambar, akordeon, checklist dan panel nilai. Pada desktop panel skor tetap di samping materi. Pada ponsel panel berada sebelum materi. Label angka dan kelulusan tetap terbaca tanpa mengandalkan warna.

## Perilaku dan batas teknis

Gunakan durasi dari `public/motion.css` untuk hover 150 ms, chevron 250 ms, menu dan tema 300 ms, dialog 400 ms dan akordeon 500 ms. Pertahankan dukungan pengurangan gerak, pembalikan transisi, navigasi keyboard dan fokus setelah dialog ditutup.

`public/celestial.css` dimuat sekali di seluruh halaman publik dan dipertahankan saat navigasi. Modul mandiri OSCE dan PBL memuatnya langsung dan tetap memakai kontrol tema masing-masing. Preferensi situs publik tetap memakai `theme`. Workroom memakai Worker, tema, aset dan navigasi terpisah.

Aset lokal mencakup [Newsreader](https://fontsource.org/fonts/newsreader) dengan lisensi OFL dan [Tabler Icons](https://github.com/tabler/tabler-icons) dengan lisensi MIT. Gambar gelombang WebP berasal dari aset sumber Figma. Tidak ada permintaan font atau gambar ke Figma saat situs dibuka.

## Ruang Belajar V2 (Celestial Blue)

Berlaku khusus untuk aplikasi Ruang Belajar (`faisal-site/public/study-v3.js` dan `faisal-site/public/study-v3.css`); situs publik editorial dan Ruang Admin tetap mengikuti aturan di atas.

### Color & Typography
- **Seluruh antarmuka Ruang Belajar V2 memakai `Plus Jakarta Sans` dan token `--v2-*`: Malam `#081031` canvas / `#0f1b47` surface / `#142254` card / `#b4d9fc` accent; Awan `#f5f9ff` canvas / `#ffffff` surface / `#174da6` accent.**
  Why: menyatukan Landing, Auth, Dashboard Tamu/Akun, dan seluruh halaman dalam (`My Calendar`, `Rekap nilai`, `Peringkat`) dalam satu identitas Celestial Blue.
  <!-- 2026-12-30: "palet Celestial Blue V2" -->

### Iconography
- **Gunakan SVG Tabler monokrom (`stroke-width: 1.75`, `2px` saat aktif, `currentColor`) untuk seluruh ikon UI, termasuk indikator kunci `#lock`; jangan pernah memakai emoji (`🔒`, `🖥`, `🔥`) untuk kontrol atau status UI.**
  Why: emoji merender inkonsisten antar OS dan memutus kesatuan visual monokrom Celestial Blue.
  <!-- 2026-12-30: "ikon Tabler monokrom 1.75px tanpa emoji gembok" -->

### Surfaces
- **Setiap kartu `.sky` wajib memakai `overflow: hidden; background-clip: padding-box;`, dan `.dark .sky` wajib `background-image: none; background-color: #09143f;`.**
  Why: mencegah gambar awan terang (`study-clouds.webp`) bocor di tepi sub-pixel sudut rounded pada mode Malam.
  <!-- 2026-12-30: "ada box yang ada putihnya gitu di sekitar roundednya" -->

### Spacing & layout
- **Chevron dropdown/picker, ikon kunci, dan tombol fold sidebar selalu rata kanan dan simetris secara vertikal dengan label/logo; saat sidebar `.slim` (`68px`), tombol fold (`40×40px`) berada tepat di sumbu tengah ikon navigasi tanpa `position: absolute`.**
  Why: offset absolut dari ukuran lama (`44px`) membuat tombol fold meleset beberapa piksel saat sidebar terbuka maupun diciutkan.
  <!-- 2026-12-30: "posisi chevron dropdown rata kanan" & "bagian ini masih gak simetris" -->
- **Sidebar desktop Ruang Belajar lebar `224px` (`68px` `.slim`), selalu menampilkan 5 item nav di kedua mode, memindahkan 4 tool sekunder ke grup borderless di bawah hairline, mereset `padding: 0` pada `.v2-side-nav`, dan memaksa `margin-left: var(--side)` pada `main:not(.landing)` di `min-width: 901px`.**
  Why: mencegah teks nav terpotong oleh padding `<nav>` global dan mencegah sidebar menimpa `<main>` saat resize dari `900px` ke `1440px`.
  <!-- 2026-12-30: "sidebar 224px tanpa overlap" -->

### Interaction
- **Item terkunci di Mode Tamu tidak pernah memakai `<button disabled>`. Pertahankan tombol fokus-keyboard (`data-unlock`, `aria-label="[Nama Fitur] · Masuk dengan Google untuk membuka"`), kontras WCAG AA (`#d4e3f7` / `#23395d`), 1 lock pill pada header bagian, dan klik membuka `<dialog>` kontekstual Google (`Esc` menutup & mengembalikan fokus ke pemicu).**
  Why: tombol `disabled` mematikan akses keyboard, menurunkan kontras, dan terasa rusak dibanding modal 1-klik yang menjelaskan cara membuka fitur gratis.
  <!-- 2026-12-30: "mode Tamu terkunci tanpa disabled native" -->
- **Di `My Calendar`, hanya agenda pribadi (`Tugas`, `Kegiatan`) yang draggable (`⋮⋮` grip, threshold `>= 6px` agar klik tetap membuka modal); jadwal kuliah blok (`lecture48`) tetap terkunci.**
  Why: melindungi jadwal kuliah resmi agar tidak tergeser tidak sengaja sambil menjaga pengalaman penjadwalan ulang yang cepat.
  <!-- 2026-12-30: "drag-and-drop 1:1 untuk agenda pribadi saja" -->
- **Mobile Desktop-Mode Gate hanya tampil saat `innerWidth < 900 && matchMedia('(pointer: coarse)').matches`; jangan pernah mengunci desktop yang di-zoom (`pointer: fine`), jangan memakai `user-scalable=no`, dan selalu kecualikan `/ruang-belajar/privasi/`.**
  Why: memastikan pengguna desktop yang memperbesar halaman tetap dapat memakai aplikasi dan halaman kebijakan privasi selalu terbuka di HP.
  <!-- 2026-12-30: V2 Mobile Desktop-Mode Gate spec -->

### Motion
- **Drag-and-drop `My Calendar` memakai dua fase: track phase menulis `transform: translate3d(dx, dy, 0) scale(1.03)` langsung pada kartu (`transition: none`, guard `if (active) return` untuk multi-pointer, tanpa CSS variable di parent); release phase settle `220ms cubic-bezier(0.22, 1, 0.36, 1)` + undo toast + sinkron D1/Google, dan cancel snap-back `200ms cubic-bezier(0.165, 0.84, 0.44, 1)`.**
  Why: menjaga respons fisik 1:1 tanpa lag style recalc di parent dan tanpa ghost drag yatim.
  <!-- 2026-12-30: "drag-and-drop 1:1 untuk agenda pribadi saja" -->
- **Ikon api streak selalu memakai `.flame45` dengan animasi GPU `flick45` (`transform`, `transform-origin: center 88%`) di semua layar; tab indicator memakai `clip-path` GPU-only (bukan `width`); modal memakai `@starting-style` (`200ms var(--ease-out)`); `prefers-reduced-motion: reduce` menghapus pergerakan sambil mempertahankan fade `opacity 180ms ease`.**
  Why: api statis terasa mati sedangkan animasi `width` memicu layout/paint; mempertahankan fade opacity saat reduced-motion menjaga keterbacaan perubahan state.
  <!-- 2026-12-30: "api itu harusnya ada animasi geraknya" & "Ya apply semuanya" -->
