# Akun Google Ruang Belajar

Latihan dan CBT dapat dikerjakan sebagai tamu dengan progres lokal atau setelah masuk dengan Google untuk menyinkronkan progres. Login menggunakan cakupan OpenID. Aplikasi menyimpan pengenal akun turunan dan progres, termasuk XP, sesi terakhir per paket, serta sepuluh ringkasan hasil terakhir. Hasil adalah catatan belajar pribadi.

## Aktivasi

1. Di Google Auth Platform, buat klien OAuth bertipe Web application dengan audiens External. Daftarkan URI callback `https://abanggfaisal.my.id/api/study-account/callback`. Gunakan klien dan origin preview yang terpisah untuk menguji. Publikasikan konfigurasi OAuth ke status In production saat siap membuka akses untuk semua akun.
2. Buat database D1 terpisah. Terapkan file SQL di `migrations/study-accounts/` secara berurutan dan pasang binding `STUDY_ACCOUNTS_DB` pada Cloudflare Pages. Pada database yang sudah menggunakan migrasi 0001, jalankan 0002 saja.
3. Konfigurasikan `STUDY_GOOGLE_CLIENT_ID`, `STUDY_GOOGLE_CLIENT_SECRET` sebagai secret, dan `STUDY_GOOGLE_ORIGIN` sebagai origin HTTPS tanpa garis miring di akhir. Gunakan panel penyimpanan rahasia Cloudflare.
4. Aktifkan `STUDY_ACCOUNTS_ENABLED=1` di preview. Uji login dengan akun uji, pindah antardua browser, logout, akses latihan sebagai tamu, dan penolakan akses progres akun tanpa sesi. Terapkan konfigurasi produksi setelah hasil ditinjau.

Progres browser yang lama tidak diunggah otomatis. Timer CBT memakai waktu akhir sesi yang sama di semua perangkat. Saat ada perubahan yang bersaing, server menerima penulisan pertama dan meminta perangkat yang tertinggal memuat ulang. Untuk mengembalikan akses lama, nonaktifkan flag dan terbitkan ulang konfigurasi Pages. Data akun akan tersedia lagi setelah fitur diaktifkan.

## Profil dan rekap nilai

Dashboard menggunakan sesi Google yang sama melalui GET dan PUT `/api/study-account?scope=dashboard`. D1 menyimpan satu salinan profil dan rekap semua blok pada kunci `dashboard:<hash pengguna>` di tabel `quiz_progress`. Kunci progres CBT tetap berupa hash pengguna tanpa prefiks. Kedua catatan memiliki revisi independen. Tidak ada migrasi atau variabel baru.

Saat masuk, browser memulihkan data akun atau mengunggah profil lokal lama jika akun masih kosong. Perubahan yang belum terkirim tetap di cache per akun bila penyimpanan browser tersedia. Jika revisi bertabrakan, pengguna memilih salinan akun atau perangkat untuk profil dan seluruh rekap. Simulasi nilai tidak ikut disimpan.

### My Calendar dan Rapor Akademik

GET dashboard juga mengembalikan `planner`. PUT `/api/study-account?scope=planner` memakai sesi Google Latihan Soal dan menyimpan agenda pribadi serta mata kuliah rapor di `quiz_progress` dengan kunci `planner:<hash pengguna>`. Revisi terpisah dari CBT dan profil. Batas satu permintaan 512 KiB. Tidak ada migrasi D1 untuk data agenda dan rapor. Jadwal kuliah tetap berasal dari blok aktif.

Saat perangkat pertama kali membuka versi ini, browser menggabungkan agenda dan rapor lokal milik akun tersebut dengan salinan server. Agenda tamu tetap lokal. Perubahan independen digabung berdasarkan ID agenda atau pasangan semester dan kode mata kuliah. Jika dua perangkat mengubah entri yang sama, pengguna memilih versi yang dipertahankan lewat Tinjau. Perubahan tertunda dicoba lagi saat jaringan kembali atau halaman dibuka ulang.


### Google Calendar

Di My Calendar, pengguna memilih Hubungkan Google Calendar dan memberikan izin `calendar.events.owned` untuk kalender utama. Gunakan akun Google yang sama dengan akun Ruang Belajar. Calendar API perlu aktif pada proyek OAuth dan layar izin perlu mengizinkan scope ini bagi pengguna yang dituju. Callback memakai URL yang sudah terdaftar. Server mengenkripsi refresh token dengan kunci dari secret OAuth dan menghapus token tersimpan saat koneksi diputus. Event yang sudah tersalin tetap ada.

Agenda Google pada rentang bulan yang sedang dibuka tampil di My Calendar dan bisa dibuka di Google untuk diedit. Agenda pribadi Ruang Belajar disalin ke kalender utama, termasuk perubahan waktu, judul, catatan, dan penghapusan. Perubahan Google pada salinan tersebut ditarik kembali saat sinkronisasi. Jika keduanya mengubah entri yang sama, edit Ruang Belajar yang belum terkirim diprioritaskan, kecuali Google sudah menghapus salinannya. Sinkronisasi berjalan saat Ruang Belajar dibuka, saat agenda tersimpan, dan saat tab aktif. Koneksi ini tidak menyalin kuliah bawaan blok.
