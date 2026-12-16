# Celestial Blue

Sumber visual adalah [Art Direction 8:2](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=8-2), [Komponen publik 5:763](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=5-763), [Home 1440](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=6-2), [Home 400](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=6-2207), [Home 360](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=6-4116) dan [Tinjauan Phase 04B](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=8-4577). Pengukuran berasal dari panel Inspect dan papan spesifikasi di Figma Dev Mode. Nilai dinamis yang terlihat dalam konsep mengikuti konten terbit saat build.

## Identitas dan tema

[Warna dan tema](https://www.figma.com/design/fd2dQ7tOXLrh9Jxk3y5YXh?node-id=8-329) memakai Midnight Blue `#0C1446`, Deep Indigo `#1B2F7A`, Indigo Blue `#2B5C92`, Ice Blue `#7FAEDC`, Mist Blue `#D6E6F7` dan Off White `#F7FAFF`. Gunakan nama peran pada komponen. Padanan CSS di bawah memakai nama yang sudah dibaca situs.

| Peran publik | Token CSS | Terang | Gelap |
| --- | --- | --- | --- |
| Canvas | `--paper` | #F7FAFF | #0C1446 |
| Surface | `--surface` | #FFFFFF | #152354 |
| Raised | `--elevated` | #FFFFFF | #101B4C |
| Wash | `--wash` | #F7FAFF | #101B4C |
| Ink | `--ink` | #0C1446 | #F7FAFF |
| Body | `--body` | #263F62 | #D6E6F7 |
| Muted | `--muted` | #46617F | #B2C9E8 |
| Line | `--line` | #C7D9EF | #334B78 |
| Control | `--edge` | #66809F | #7FAEDC |
| Action | `--accent` | #1B2F7A | #B4D9FC |
| OnAction | `--on-accent` | #F7FAFF | #0C1446 |
| Hover | `--hover` | #2B5C92 | #D6E6F7 |
| Pressed | `--pressed` | #0C1446 | #7FAEDC |
| Focus | `--focus` | #2B5C92 | #7FAEDC |

Gunakan satu warna dasar dari navigasi hingga footer, Cloud pada tema terang dan Midnight Blue pada tema gelap. Bagian selebar halaman meneruskan latar ini. Kartu, formulir dan panel interaktif memakai `--surface`. Navigasi yang melekat saat digulir memakai latar dasar solid agar teks tidak bertumpuk. Pertahankan penanda teks untuk status, skor, dan tingkat kompetensi.

## Brandmark Signum

Pena, inisial A, orbit, dan bintang membentuk identitas abanggfaisal. Gunakan versi utama di About dan siluet dengan detail yang disederhanakan untuk favicon. Varian terang, gelap, dan monokrom tersedia di `faisal-site/public/signum/`. Kontur vektor menjadi sumber favicon ICO 16/32/48 px dan ikon PNG 180/192/512 px. Tagline identitas adalah “Learn · Create · Share”.

## Celestial Faded Grid

Grid dekoratif memakai garis 1 px setiap 48 px. Garis vertikal tetap diam. Tema terang memakai biru #2B5C92 dengan opasitas 12% dan cahaya #6FB1FF 20%. Tema gelap memakai #7FAEDC 15% dan cahaya #316FDA 27%. Mask horizontal menurunkan intensitas hingga 14% dari nilai awal di kolom baca.

Satu grid mengikuti panjang dokumen dari hero hingga footer. Saat gerak diizinkan, garis horizontal #5A8FC6 pada opasitas 16% membentuk riak setinggi ±5 px. Satu gelombang sepanjang 288 px bergerak ke kanan selama 18 detik. Preferensi pengurangan gerak mengembalikan grid statis dengan garis lurus sesuai warna tema. Teks, kartu, dan cahaya tetap diam.

Lapisan dekoratif `.celestial-grid` memotong kelebihan satu periode riak dan menjaga mask tetap diam. Gerakkan hanya `::after` dengan `transform` agar perubahan posisi garis tidak memicu pengecatan ulang seluruh latar saat menggulir.

Gambar gelombang di bawah grid memudar hingga 48 px setelah akhir hero. Tema terang menggunakan luminans gambar untuk membentuk gelombang biru muda, tema gelap memakai warna asli dengan intensitas lebih rendah di belakang navigasi. Footer dimulai transparan dan menggelap bertahap hingga #CCDEF5 pada tema terang atau #040923 pada tema gelap.

## Tipografi dan grid

| Gaya | Huruf | Ukuran / tinggi baris (px) |
| --- | --- | --- |
| Hero | Newsreader 400 | 76 / 80, spasi huruf −3% |
| Title | Newsreader 400 | 46 / 52, spasi huruf −2,5% |
| Narrow title | Newsreader | 42 / 48 |
| Section dan Story | Newsreader | 36 / 42 dan 28 / 34 |
| Heading dan Lead | Inter | 20 / 28 dan 18 / 28 |
| Body, Label, Meta | Inter | 16 / 26, 14 / 20, 13 / 20 |
| Arabic | Tulisan Arab | 40 / 68 |

Pada lebar 1440 px, gunakan 12 kolom dalam 1152 px dengan sela 24 px. Pada 400 dan 360 px, gunakan empat kolom dalam 360 dan 328 px dengan sela 12 px. Skala jarak utama adalah 4, 8, 12, 16, 24, 32, 48 dan 64 px. Biarkan teks dan tinggi halaman mengikuti isi. Gunakan Newsreader miring pada kutipan penutup.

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
