# Akun Google Ruang Belajar

Latihan dan CBT dapat dikerjakan sebagai tamu dengan progres lokal atau setelah masuk dengan Google untuk menyinkronkan progres. Login menggunakan cakupan OpenID. Aplikasi menyimpan pengenal akun turunan dan progres, termasuk XP, sesi terakhir per paket, serta sepuluh ringkasan hasil terakhir. Hasil adalah catatan belajar pribadi.

## Aktivasi

1. Di Google Auth Platform, buat klien OAuth bertipe Web application dengan audiens External. Daftarkan URI callback `https://abanggfaisal.my.id/api/study-account/callback`. Gunakan klien dan origin preview yang terpisah untuk menguji. Publikasikan konfigurasi OAuth ke status In production saat siap membuka akses untuk semua akun.
2. Buat database D1 terpisah. Terapkan file SQL di `migrations/study-accounts/` secara berurutan dan pasang binding `STUDY_ACCOUNTS_DB` pada Cloudflare Pages. Pada database yang sudah menggunakan migrasi 0001, jalankan 0002 saja.
3. Konfigurasikan `STUDY_GOOGLE_CLIENT_ID`, `STUDY_GOOGLE_CLIENT_SECRET` sebagai secret, dan `STUDY_GOOGLE_ORIGIN` sebagai origin HTTPS tanpa garis miring di akhir. Gunakan panel penyimpanan rahasia Cloudflare.
4. Aktifkan `STUDY_ACCOUNTS_ENABLED=1` di preview. Uji login dengan akun uji, pindah antardua browser, logout, akses latihan sebagai tamu, dan penolakan akses progres akun tanpa sesi. Terapkan konfigurasi produksi setelah hasil ditinjau.

Progres browser yang lama tidak diunggah otomatis. Timer CBT memakai waktu akhir sesi yang sama di semua perangkat. Saat ada perubahan yang bersaing, server menerima penulisan pertama dan meminta perangkat yang tertinggal memuat ulang. Untuk mengembalikan akses lama, nonaktifkan flag dan terbitkan ulang konfigurasi Pages. Data akun akan tersedia lagi setelah fitur diaktifkan.

## Akses privat Ruang Belajar

1. Gunakan preview yang dilindungi Cloudflare Access sebelum mengirim build berisi materi. Gunakan D1 uji, klien Google Web application uji, dan akun uji yang berbeda dari produksi. Daftarkan callback `https://<origin-preview>/api/study-account/callback` untuk peserta dan `https://<origin-preview>/api/study-account/admin-preview/callback` untuk Ruang Admin preview. Origin tetap harus cocok dengan konfigurasi Pages.
2. Terapkan migrasi yang belum terpasang, termasuk `0007_private_study.sql`, pada binding peserta `STUDY_ACCOUNTS_DB`. Konfigurasi Ruang Admin yang sudah ada tetap memakai binding dan sesi admin sendiri. Verifikasi bahwa akun pemilik bisa membuka Ruang Admin sebelum mengaktifkan proteksi produksi.
3. Atur `STUDY_GOOGLE_ORIGIN`, `STUDY_GOOGLE_CLIENT_ID`, dan secret `STUDY_GOOGLE_CLIENT_SECRET` di lingkungan yang sesuai. Atur `STUDY_ACCOUNTS_ENABLED=1` dan `STUDY_PRIVATE_ENABLED=1` untuk lingkungan yang siap. Jangan menyalin data atau secret produksi ke preview.
4. Uji dua akun Google, antrean dan indikator setelah reload, persetujuan, penolakan, pemblokiran sesi aktif, login ulang akun terblokir, dan permintaan ulang setelah buka blokir. Pada situs yang sama, periksa progres browser lama setelah login dan reload. Akun tanpa progres sinkron tetap memakai progres lokal jika browser sudah menyimpannya. Unduhan CBT privat tidak disalin ke cache bank lokal.
5. Uji akses tanpa sesi ke halaman, PDF, bank soal dan aset terkait, SKDI, kalender, endpoint, serta link lama. Uji hostname `pages.dev` dan deployment preview yang bisa dijangkau. Pastikan normalisasi URL masuk dan aturan cache Cloudflare tidak melewati Worker atau menyimpan respons materi. Uji halaman pribadi dan Ruang Admin secara terpisah.

Repo publik dan deployment lama perlu ditangani sebelum rilis. Verifikasi ulang akses Codex, instalasi GitHub App Cloudflare, workflow deploy, serta proses publikasi Ruang Admin sebelum atau segera setelah perubahan visibilitas yang telah disetujui. Inventarisasi unggahan Pages yang lama, termasuk URL deployment unik. Proteksi Worker baru berlaku pada deployment baru. Pertahankan satu jalur rollback yang aksesnya terkontrol dan tutup salinan publik lama sebelum menyatakan materi privat. Salinan yang sudah diunduh pengguna tidak dapat dicabut melalui Worker.

Untuk kegagalan login atau akses admin, pulihkan deployment terakhir yang berfungsi dan verifikasi kondisi akses materi pada versi tersebut. Menonaktifkan `STUDY_PRIVATE_ENABLED` di domain utama mengembalikan akses lama yang terbuka. Pertahankan migrasi dan riwayat keputusan selama rollback.
