# AGENTS.md

Ikuti panduan arsitektur, build dan keamanan di [CLAUDE.md](CLAUDE.md).

## Pengujian perangkat asli

- Uji setiap perubahan signifikan pada UI/UX, CSS, JavaScript, navigasi, atau performa di Samsung Galaxy A16 melalui Faysaru Android Toolkit jika perangkat tersedia. Lakukan build lokal dan simpan bukti audit sebelum serta sesudah perubahan. Desktop mobile emulation melengkapi pengujian perangkat asli.
- Jika Galaxy A16 tidak tersedia, jalankan tes alternatif yang relevan dan laporkan keterbatasannya.
- Ikuti [MOBILE_TESTING.md](MOBILE_TESTING.md) untuk profil rute, CLI, dan cara membandingkan hasil. Simpan screenshot dan laporan di folder lokal `qa/`.
- Workroom diuji dengan Worker lokal, identitas dummy, dan database dummy. Jangan membaca kredensial atau mengubah data produksi. Commit, push, merge, dan deploy memerlukan persetujuan pemilik.

## Pekerjaan UI/UX dan frontend

- Gunakan skill [faysaru-ux-design](.agents/skills/faysaru-ux-design/SKILL.md) sebagai pedoman standar untuk desain UI/UX, redesign, implementasi frontend, audit aksesibilitas, dan review desain atau perubahan antarmuka. Baca modul referensi yang relevan dengan tugas.
- Pilih Laws of UX sesuai kebutuhan pengguna dan bukti yang tersedia. Pertahankan fungsi, perilaku, alur, dan aksesibilitas website dalam lingkup perubahan yang diminta.
- Ikuti aturan arsitektur, keamanan, dan pengujian repository. Pertahankan mekanisme keamanan dan kontrol akses, serta patuhi otorisasi GitHub dan branch protection.
