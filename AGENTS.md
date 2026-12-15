# AGENTS.md

Ikuti panduan arsitektur, build dan keamanan di [CLAUDE.md](CLAUDE.md).

## Skill wajib untuk agen coding

Codex dan agen coding lain wajib membaca panduan berikut sebelum mengerjakan perubahan. Gunakan skill dari plugin jika tersedia, atau baca langsung `SKILL.md` di repo.

- [Ponytail](.agents/skills/ponytail/SKILL.md) untuk setiap tugas coding dan review. Pilih perubahan terkecil yang menyelesaikan seluruh kebutuhan.
- [Antislop](.agents/skills/antislop/SKILL.md) untuk membuat, mengubah, atau meninjau UI, halaman web, teks yang dibaca pengguna, dan komentar kode.
- [Antislop Pixel](.agents/skills/antislop-pixel/SKILL.md) untuk pekerjaan UI yang memakai screenshot, rekaman layar, atau tautan sebagai referensi visual. Jalankan pemeriksaan awal dan ukur referensi sebelum implementasi.

Instruksi pengguna serta aturan keamanan dan pengujian repo tetap berlaku.

## Pengujian perangkat asli

- Uji setiap perubahan signifikan pada UI/UX, CSS, JavaScript, navigasi, atau performa di Samsung Galaxy A16 melalui Faysaru Android Toolkit jika perangkat tersedia. Lakukan build lokal dan simpan bukti audit sebelum serta sesudah perubahan. Desktop mobile emulation melengkapi pengujian perangkat asli.
- Jika Galaxy A16 tidak tersedia, jalankan tes alternatif yang relevan dan laporkan keterbatasannya.
- Ikuti [MOBILE_TESTING.md](MOBILE_TESTING.md) untuk profil rute, CLI, dan cara membandingkan hasil. Simpan screenshot dan laporan di folder lokal `qa/`.
- Workroom diuji dengan Worker lokal, identitas dummy, dan database dummy. Jangan membaca kredensial atau mengubah data produksi. Commit, push, merge, dan deploy memerlukan persetujuan pemilik.

## Pekerjaan UI/UX dan frontend

- Skill [faysaru-ux-design](.agents/skills/faysaru-ux-design/SKILL.md) opsional dan dapat dipakai sebagai referensi tambahan untuk pekerjaan UI/UX.
- Pilih Laws of UX sesuai kebutuhan pengguna dan bukti yang tersedia. Pertahankan fungsi, perilaku, alur, dan aksesibilitas website dalam lingkup perubahan yang diminta.
- Ikuti aturan arsitektur, keamanan, dan pengujian repository. Pertahankan mekanisme keamanan dan kontrol akses, serta patuhi otorisasi GitHub dan branch protection.

## Pemilihan server MCP

- Gunakan Serena untuk definisi, referensi, dan refaktor simbol lintas berkas. Gunakan `rg` dan alat edit bawaan untuk pencarian literal, HTML statis, JSON, Markdown, dan perubahan kecil. Selesaikan tiap perubahan dengan satu jalur edit.
- Gunakan Playwright MCP untuk uji interaksi berulang di build lokal dengan profil sementara. Pada Windows, pasang Chrome for Testing dengan `npx --yes @playwright/mcp@0.0.87 install-browser chrome-for-testing`. Gunakan browser Codex jika tugas bergantung pada tab atau sesi yang sudah dibuka pengguna. Pakai satu pengendali per sesi browser. Ikuti pengujian perangkat asli di atas dan gunakan data dummy untuk Workroom.
- Skill desain, proses, dan QA tetap menentukan cara kerja. Serena dan Playwright menyediakan alat eksekusi. Gunakan satu rangkaian pemeriksaan untuk bukti yang sama.
- Untuk Codex gunakan registrasi di `.codex/config.toml` dari akar proyek tepercaya. Hindari menambahkan registrasi yang sama ke konfigurasi global. Dependensi lokalnya adalah Git, `uvx`, Node.js/npm dan Chrome for Testing. Versi server dipatok di konfigurasi proyek.

## Produksi video Remotion dan FFmpeg

- Ikuti `.agents/skills/remotion-best-practices/SKILL.md` dan sub-skill relevan. Gunakan `.agents/skills/remotion-ffmpeg-skill/SKILL.md` bersama `.agents/skills/ffmpeg-skill/SKILL.md` untuk mengukur sumber, timeline SRT, sinkronisasi audio/subtitle, ekstraksi still, mixing/ducking, dan validasi frame.
- Terapkan `Impeccable` untuk estetika dan `Antislop Pixel` untuk screenshot referensi. Gunakan satu workflow render dan satu set bukti QA.
