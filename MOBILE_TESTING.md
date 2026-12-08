# Pengujian mobile pada Galaxy A16

Toolkit tersedia di `C:\Android-Storage-Manager`. Jalankan `device_lab.py audit --help` dan `device_lab.py compare --help` untuk melihat opsi yang tersedia. Pastikan `adb get-state` mengembalikan `device`; gunakan `--serial` jika ada lebih dari satu perangkat.

## Build dan server lokal

Dari `faisal-site`, jalankan `python3 build.py` dengan Node/npm dan dependency build repo. Output berada di `dist/`. Build standar berjalan di shell dengan `npm` dan `node_modules/.bin/esbuild` yang dapat dieksekusi. Di Windows, siapkan dependency dengan `npm.cmd ci` jika diperlukan; untuk build standar gunakan lingkungan yang mendukung launcher tersebut seperti WSL. Jalankan server preview dari Windows agar alamat loopback dapat diteruskan oleh ADB.

- Website publik memakai `python check-serve.py` dari `faisal-site`. Server mendengarkan di `127.0.0.1:8080`.
- Workroom memakai `node mobile-workroom-fixture.mjs 18682` dari `faisal-site` setelah build. Fixture menjalankan Worker dari `dist/_worker.js`, menggunakan klaim pemilik yang ditandatangani dengan kunci sementara dan SQLite dalam memori. Server hanya melayani GET dari loopback dan memblokir fetch eksternal dari Worker. Data kalender akademik kosong. Fixture ini ditujukan untuk audit tampilan; pengujian perubahan data memakai suite fixture repo.

## Profil dan contoh CLI

Lihat [mobile-testing-profiles.json](faisal-site/mobile-testing-profiles.json) untuk Homepage, Journal, Shop, About, Ringkasan, Hari Ini, Catatan, Tugas, Review, Goals, Kalender, Pengaturan, dan Pintasan Drive. `/workroom/` tanpa query mengalihkan ke Hari Ini. Ringkasan memakai `?view=overview`; Kalender adalah bagian Ringkasan dengan `calendar=full#agenda`.

~~~powershell
$lab = 'C:\Android-Storage-Manager\device_lab.py'
python $lab audit --profile faysaru --port 8080 --device-port 18080 --path / --selector main --out qa/home-before.json --screenshot qa/home-before.jpg
python $lab audit --profile workroom --port 18682 --device-port 18692 --path '/workroom/?view=overview' --selector '#agenda' --out qa/workroom-before.json --screenshot qa/workroom-before.jpg
# Sesudah rebuild homepage
python $lab audit --profile faysaru --port 8080 --device-port 18080 --path / --selector main --reload --out qa/home-after.json --screenshot qa/home-after.jpg
python $lab compare --before qa/home-before.json --after qa/home-after.json --out qa/home-diff.json
~~~

Gunakan perangkat, orientasi, rute, ukuran viewport, port Android, dan jeda audit yang sama. File output harus baru. ADB Reverse dan forward DevTools dilepas setelah setiap audit. Simpan JSON dan JPEG dalam `qa/`. Tinjau screenshot sebelum membagikannya.

## Evaluasi bukti

- Tinjau kandidat overflow dan target sentuh dengan screenshot, selector, rect, dan computed CSS. Kontrol utama perlu didahulukan. Tautan inline perlu dinilai bersama konteks dan jarak antartarget.
- Audit awal mengambil satu reload dengan cache dimatikan dan service worker dilewati. Gunakan Navigation Timing, FCP, LCP dan CLS sebagai sampel. Angka tersebut tidak memisahkan waktu backend dari jaringan dan browser. Respons melalui loopback/USB tidak mewakili produksi.
- CLI saat ini belum mengukur durasi navigasi SPA dalam keadaan warm cache, waktu eksekusi JS, long tasks, ukuran transfer resource, atau latensi interaksi. Ukur terpisah melalui Chrome Performance pada perangkat yang sama dengan fixture lokal, lalu ulangi beberapa kali. Target antarpanel di bawah 500 ms dievaluasi dari interaksi hingga panel siap, dengan kondisi cache dicatat.
- Untuk tema, sticky header, scroll, menu, modal, loading state, tumpang tindih, dan pemotongan, periksa interaksi di perangkat. Screenshot baseline hanya merekam keadaan saat pengambilan.

## Baseline Galaxy A16, 8 Desember 2026

Revisi website `f0a6539`, Chrome Android, viewport 400 × 758 CSS px, satu reload per halaman dengan cache dinonaktifkan. Empat rute publik dan sembilan profil Workroom mengembalikan HTTP 200 dari server lokal. Audit perangkat lengkap dilakukan pada Homepage dan Workroom Ringkasan.

| Halaman | FCP | LCP | CLS | Load | Overflow | Kandidat di bawah 44 CSS px |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | 548 ms | 548 ms | 0 | 738,4 ms | 0 | 2 |
| Workroom Ringkasan | 704 ms | 984 ms | 0,0894 | 1.438,7 ms | 0 | 1 |

Kedua audit mencatat nol exception JavaScript dan nol request gagal dalam jendela audit. Homepage memiliki tautan merek header setinggi 43,75 px dan footer 30 px. Workroom memiliki tautan merek header 32,23 px. Ketiganya kandidat untuk ditinjau sesuai keterjangkauan dan jarak antarkontrol. Periksa juga apakah navigasi bawah Workroom menutupi konten terakhir saat mencapai akhir scroll; screenshot menunjukkan posisi menumpuk, sementara perilaku scroll belum diuji. Prioritas pengujian berikutnya adalah mengulang CLS Workroom dan mengukur pergantian antarpanel sebelum menetapkan status target 500 ms. Belum ada perbaikan source UI pada baseline ini.

Artefak pada komputer ini tersedia di `qa/galaxy-a16-20261208-132711/`. Mereka mencakup JSON dan JPEG untuk kedua halaman. Build pengujian dibuat di salinan terisolasi. Pada Windows, salinan tersebut menggunakan `npm.cmd ci` dan esbuild Windows dari paket yang dikunci, tanpa mengubah `build.py` repo.
