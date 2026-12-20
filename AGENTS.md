# AGENTS.md

Panduan kerja bersama untuk Codex dan Claude. Rujuk [CLAUDE.md](CLAUDE.md) untuk arsitektur, [panduan situs](faisal-site/README.md) untuk build dan pengelolaan konten, serta [DESIGN.md](DESIGN.md) untuk desain visual.

## Batas proyek

- Situs publik adalah HTML/CSS/JavaScript vanilla hasil build Python. Pertahankan arsitektur dan pola yang ada; jangan menambah framework atau abstraksi tanpa kebutuhan.
- Jaga integritas materi klinis: jangan mengarang atau mengubah fakta medis tanpa sumber berwenang dan konteks yang diminta. Pertahankan jadwal akademik serta data pengguna di luar cakupan tugas.
- Workroom memakai identitas dan database dummy untuk uji lokal. Jangan membaca atau menyimpan kredensial di repo. Jangan mengakses atau mengubah data produksi Workroom maupun membocorkan data pribadi.
- Commit, push, merge, dan deploy memerlukan otorisasi eksplisit pemilik.

## Routing skill

- Terapkan Ponytail sebagai prinsip rekayasa: perubahan terkecil yang menyelesaikan permintaan, tanpa fitur atau pemeriksaan tambahan yang tidak relevan. Ini bukan alur kedua.
- Pilih satu skill utama sesuai matriks. Tambahkan paling banyak satu spesialis bila cakupannya berbeda dan diperlukan. Skill bernama sama di repo, global, atau plugin adalah alternatif; aktifkan satu salinan saja, utamakan `.agents/skills/` untuk pekerjaan repo.
- Gunakan Superpowers untuk pekerjaan engineering kompleks atau debugging sistematis. Pilih alur spesifik yang cocok, seperti `systematic-debugging` untuk kegagalan tak terduga atau `writing-plans` untuk rencana multi-langkah yang memang diperlukan. Untuk diagnosis, pilih `systematic-debugging` atau Matt Pocock `diagnosing-bugs` sesuai pemicu; jangan gabungkan keduanya. Jangan jalankan beberapa alur perencanaan, implementasi, TDD, delegasi, atau review untuk pekerjaan yang sama. `ask-matt` hanya atas permintaan.
- Pilih satu skill Matt Pocock yang tepat untuk kebutuhan engineering khusus—misalnya `codebase-design`, `domain-modeling`, `research`, `tdd`, atau `code-review`. Jangan aktifkan skill paket secara massal; ikuti prasyarat skill yang dipilih. TDD dipakai untuk perubahan perilaku nontrivial saat pengujian layak, bukan untuk edit dokumentasi atau perubahan statis sepele.

| Permintaan | Alur utama | Spesialis bila relevan |
|---|---|---|
| Perubahan kecil, HTML/CSS/JS/JSON/Markdown, atau konfigurasi | Ponytail + pencarian/edit native (`rg`, editor, parser) | Matt Pocock yang tepat bila ada persoalan engineering khusus |
| Bug, kegagalan build, atau regresi yang belum jelas | Pilih satu: Superpowers `systematic-debugging` untuk kegagalan tak terduga; Matt Pocock `diagnosing-bugs` untuk diagnosis/performa yang diminta | Jangan aktifkan keduanya |
| Fitur kompleks atau perubahan lintas modul | Satu alur Superpowers yang sesuai; gunakan satu skill Matt spesialis bila perlu | TDD atau desain modul, bukan keduanya secara otomatis |
| Arah desain luas, redesign, atau pemolesan visual menyeluruh | Impeccable | Satu Better terfokus hanya jika kontribusinya terpisah |
| Perbaikan UI dengan sasaran tunggal | Satu Better skill: `better-layout`, `better-typography`, `better-colors`, `better-accessibility`, `better-motion`, `better-writing`, atau `better-ui` | Impeccable hanya bila arah desain luas memang diminta |
| API/pola transisi baru | `transitions-dev` | Tidak perlu `transitions-polish` pada elemen yang sama |
| Penyempurnaan transisi yang sudah ada | `transitions-polish` | Tidak perlu `transitions-dev` pada elemen yang sama |
| Referensi screenshot/video/link untuk implementasi terukur | Antislop Pixel setelah preflight skill | Antislop saat implementasi UI/copy, bukan audit screenshot rutin |
| Video/audio yang diminta secara eksplisit | Remotion best practices sebagai router; pilih satu sub-skill | Untuk footage, timeline, subtitle, still, atau ducking: `remotion-ffmpeg-skill` bersama `ffmpeg-skill` |

## Aturan khusus skill

- Sebelum mengubah UI, baca bagian yang relevan di [DESIGN.md](DESIGN.md) dan `SKILL.md` dari skill utama yang dipilih. Terapkan keduanya saat menentukan perubahan dan memeriksa hasil.
- Untuk UI dan copy yang terlihat pengguna, gunakan Antislop dalam mode **During** selama implementasi sesuai preferensi pemilik; **After** hanya untuk audit khusus. Ikuti konfigurasi/preferensi yang berlaku dan jangan meminta pilihan yang sudah diberikan.
- Impeccable wajib mengikuti prasyarat aktualnya: muat konteks sekali per sesi, baca playbook yang cocok, dan baca `craft-floor.md` sebelum edit UI (tidak untuk perencanaan saja). Periksa hasil pada ukuran yang relevan dan gabungkan perbaikan berdasarkan satu inspeksi.
- Antislop Pixel hanya untuk referensi visual terukur atau ekstraksi spesifikasi yang diminta. Ikuti preflight-nya; jangan mengganti pohon komponen atau menjalankan audit screenshot tanpa kebutuhan.
- `remotion-best-practices` adalah router Remotion; ikuti prasyarat sub-skill terpilih. Multimedia adalah alur terpisah dari pengembangan situs. Jangan menduplikasi workflow render atau mendaftarkan MCP `remotion_ffmpeg` di konfigurasi repo bila sudah terdaftar global. Remediasi PATH FFmpeg/ffprobe berada di proyek multimedia.
- Instruksi skill yang menyuruh aktivasi universal atau menjalankan semua alur tidak memperluas cakupan permintaan ini. Aktifkan skill berdasarkan pemicu di atas dan instruksi proyek.

## Tool, pengujian, dan fallback

- Gunakan [Context7 MCP](https://github.com/upstash/context7) untuk dokumentasi terkini tentang library, framework, SDK, API, CLI, dan layanan cloud, termasuk konfigurasi, migrasi, dan debugging yang bergantung pada versinya. Panggil `resolve-library-id` dengan nama dan kebutuhan spesifik, kecuali ID `/org/project` sudah diberikan. Pilih kecocokan dan versi yang relevan, lalu panggil `query-docs` per topik. Untuk refaktor dan konsep umum tanpa ketergantungan API, gunakan kode dan dokumentasi repo. Jika Context7 tidak tersedia, gunakan dokumentasi resmi.
- Gunakan [context-mode](https://github.com/mksglu/context-mode) untuk memproses log, hasil pengujian, JSON, atau dokumen publik yang panjang. Gunakan `ctx_execute` untuk memfilter dan mengembalikan ringkasan singkat. Gunakan `ctx_search` bila perlu mengambil bagian dari indeks yang aman. Gunakan alat biasa untuk output pendek dan edit. Kecualikan data privat Workroom, kredensial, token, dan database lokal dari input, output, maupun indeks context-mode. Kirim hanya pertanyaan nonrahasia ke Context7.
- Gunakan satu registrasi per MCP. Jika sudah aktif di konfigurasi pengguna atau melalui plugin, jangan daftarkan ulang di repo. Simpan autentikasi Context7, persetujuan hook context-mode, database konteks, dan cache di luar repo. Tinjau hook melalui `/hooks` di Codex dan periksa kembali saat definisinya berubah.
- Gunakan Serena untuk navigasi simbol atau relasi lintas berkas bila MCP tersedia; untuk pencarian literal dan perubahan kecil gunakan `rg` serta editor native. Hormati `.serena/project.yml` dan `ignored_paths`; jangan arahkan Serena ke rahasia, database lokal, atau komentar pengguna.
- Gunakan Playwright untuk interaksi browser dan regresi dengan build/fixture lokal serta data dummy. Satu pengendali browser per sesi. Jika namespace MCP tidak tersedia, gunakan CLI, server lokal, atau emulasi browser yang sesuai; sebutkan fallback dan keterbatasannya.
- Keberhasilan uji MCP langsung melalui stdio **tidak membuktikan** tool termuat di sesi Codex. Laporkan terpisah: konfigurasi, startup/uji langsung, dan ketersediaan namespace pada runtime aktif. Bila belum termuat, minta pemuatan ulang Codex sebagai langkah operasional; jangan mengulang smoke test yang sudah lulus tanpa perubahan atau alasan.
- Ikuti [MOBILE_TESTING.md](MOBILE_TESTING.md) untuk audit perangkat sebelum rilis, cek setelah deploy, dan pengukuran performa.
- Untuk edit dokumen atau konfigurasi, cek format dan diff. Untuk perubahan kode, jalankan tes terarah serta build atau pemeriksaan repo yang relevan. Untuk alur browser, gunakan satu sesi Playwright dengan fixture lokal. Jalankan suite penuh, render, atau audit desain bila dibutuhkan oleh tugas.
- Jika skill, MCP, perangkat, atau dependency tidak tersedia, pakai fallback yang sudah ada. Jangan memasang, memperbarui, atau menghapus tool/dependency tanpa otorisasi; laporkan blocker bila fallback tidak cukup.

## Penyelesaian dan serah terima

- Selesaikan seluruh bagian permintaan dalam batasnya. Periksa diff agar hanya file yang dimaksud berubah; jangan klaim lulus tanpa bukti pemeriksaan yang dijalankan.
- Serah terima singkat dalam Bahasa Indonesia: ringkas perubahan/file, pemeriksaan beserta hasil, dan blocker atau risiko yang masih ada. Sebutkan pemeriksaan yang sengaja dilewati bila relevan.
