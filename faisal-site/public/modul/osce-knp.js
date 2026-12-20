const NEURO_BANK = {
      sefalgia: {
        label: "Sakit Kepala",
        items: [
          {
            name: "Perdarahan Subarachnoid (SAH)",
            skdi: "3B",
            skdiTier: "3B",
            patog: "Thunderclap headache: nyeri kepala sangat hebat mendadak sejak detik pertama, memberat saat batuk/bersin.",
            anamnesis: "Gali onset detik pertama, skala nyeri ekstrem, kaku kuduk, mual-muntah, dan penurunan kesadaran."
          },
          {
            name: "Migren (Dengan / Tanpa Aura)",
            skdi: "4A",
            skdiTier: "4A",
            patog: "Nyeri berdenyut unilateral (bisa berpindah sisi), durasi 4 jam–3 hari, didahului aura visual (kilatan cahaya zigzag ±20 menit).",
            anamnesis: "Tanyakan fotofobia, fonofobia, mual-muntah, pemicu (coklat, keju, haid, kurang kafein), dan riwayat migren keluarga."
          },
          {
            name: "Tension Headache",
            skdi: "4A",
            skdiTier: "4A",
            patog: "Rasa terikat/ditekan di kedua sisi kepala (temporal/dahi), durasi 30 menit–1 minggu, sering muncul sore hari.",
            anamnesis: "Gali intensitas nyeri ringan–sedang, hubungan dengan stres/kelelahan sore hari, dan tidak ada aura."
          },
          {
            name: "Cluster Headache",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Nyeri tajam/ditusuk di retroorbital unilateral, muncul 1–4x/hari (khas jam 2–3 pagi), disertai gejala otonom.",
            anamnesis: "Tanyakan mata berair, mata merah, hidung tersumbat/rinore, ptosis, miosis pada sisi sakit, serta pemicu alkohol."
          },
          {
            name: "Tumor / Abses Otak",
            skdi: "2",
            skdiTier: "2",
            patog: "Nyeri kepala kronis progresif, memberat di pagi hari saat bangun tidur atau saat manuver Valsalva.",
            anamnesis: "Gali muntah proyektil, kejang baru, defisit fokal (hemiparesis/afasia), penurunan berat badan, atau riwayat keganasan."
          },
          {
            name: "Meningitis / Ensefalitis",
            skdi: "3B",
            skdiTier: "3B",
            patog: "Nyeri kepala hebat disertai demam, kaku kuduk, fotofobia, dan konfusio/letargi.",
            anamnesis: "Tanyakan riwayat demam, infeksi sebelumnya, perubahan kesadaran, dan riwayat bedah otak/shunt."
          }
        ]
      },
      vertigo: {
        label: "Pusing (Vertigo)",
        items: [
          {
            name: "BPPV (Benign Paroxysmal Positional Vertigo)",
            skdi: "4A",
            skdiTier: "4A",
            patog: "Sensasi berputar berat berdurasi sangat pendek (beberapa detik), kambuhan, dipicu perubahan posisi kepala.",
            anamnesis: "Tanyakan apakah pusing memburuk saat membungkuk lalu tegak, mendongakkan kepala, atau berguling di tempat tidur."
          },
          {
            name: "Meniere's Disease",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Vertigo berat berlangsung berjam-jam + rasa penuh di telinga + tinnitus + tuli fluktuatif unilateral.",
            anamnesis: "Gali trias telinga (tinnitus, penuh di telinga, gangguan dengar fluktuatif) serta mual-muntah hebat."
          },
          {
            name: "Neuronitis Vestibular / Labirintitis",
            skdi: "Labirintitis: 2",
            skdiTier: "2",
            patog: "Vertigo berat memuncak setelah 1 hari dan berlangsung > 1 hari, sering didahului infeksi virus.",
            anamnesis: "Tanyakan riwayat ISPA/penyakit virus sebelumnya, apakah lebih berat di pagi hari, dan ada/tidaknya gangguan pendengaran."
          },
          {
            name: "TIA / Insufisiensi Vertebrobasilar",
            skdi: "3B",
            skdiTier: "3B",
            patog: "Vertigo akut berdurasi < 30 menit disertai gejala batang otak (diplopia, disartria, kebas/lemah sesisi).",
            anamnesis: "Wajib gali diplopia, bicara pelo, kelemahan/kebas sesisi tubuh, serta faktor risiko vaskular."
          },
          {
            name: "Disekuilibrium vs Presinkop",
            patog: "Disekuilibrium: tidak stabil hanya saat berdiri/berjalan; Presinkop: rasa mau pingsan (etiologi kardiovaskular).",
            anamnesis: "Bedakan sejak awal: dunia berputar (vertigo) vs kepala ringan mau pingsan vs goyah saat berjalan (gangguan visual/saraf perifer/serebelum)."
          }
        ]
      },
      pingsan: {
        label: "Pingsan (Sinkop)",
        items: [
          {
            name: "Sinkop Vasovagal (Vasodepresor)",
            patog: "Didahului pemicu (berdiri lama, tempat panas/berdesakan, nyeri hebat, emosi) dengan tanda warning (pucat, mual, flushing).",
            anamnesis: "Gali situasi pencetus, gejala prodromal sebelum jatuh, dan kecepatan sadar kembali."
          },
          {
            name: "Sinkop Kardiak (Aritmia)",
            skdi: "Aritmia: 2 / Takikardi: 3B",
            skdiTier: "3B",
            patog: "Onset mendadak tanpa warning pada lansia dan cepat bangun kembali, sering disertai palpitasi/nyeri dada.",
            anamnesis: "Tanyakan riwayat penyakit jantung, kematian mendadak di keluarga, nyeri dada, sesak napas, atau berdebar."
          },
          {
            name: "Sinkop Sinus Karotis",
            patog: "Pingsan pada lanjut usia segera sesudah gerakan leher mendadak atau tekanan pada leher.",
            anamnesis: "Gali aktivitas menoleh mendadak, kerah baju ketat, atau mencukur area leher."
          },
          {
            name: "Epilepsi Generalisata (vs Sinkop)",
            skdi: "Epilepsi: 3A",
            skdiTier: "3A",
            patog: "Aktivitas motorik tonik-klonik, lidah tergigit, mengompol/BAB, dan kondisi bingung/somnolen postiktal.",
            anamnesis: "Tanyakan kepada saksi (heteroanamnesis) apakah ada kejang, sianosis, ngompol, dan kebingungan setelah sadar."
          },
          {
            name: "Sinkop Akibat Obat / Hipotensi Ortostatik",
            patog: "Pingsan saat bangkit dari duduk/berbaring atau setelah konsumsi obat kardiovaskular/SSP.",
            anamnesis: "Gali daftar obat: antihipertensi (beta/alfa-bloker, ACEi, diuretik), antidepresan, antipsikotik, atau obat pemanjang QT."
          }
        ]
      },
      paresis: {
        label: "Lumpuh / Paresis",
        items: [
          {
            name: "Stroke / TIA",
            skdi: "3B",
            skdiTier: "3B",
            patog: "Kelemahan fokal (hemiparesis/wajah sesisi) muncul mendadak dan terus konstan.",
            anamnesis: "Gali onset mendadak, afasia/diplopia, serta faktor risiko: hipertensi, diabetes, hiperkolesterolemia, dan merokok."
          },
          {
            name: "Myasthenia Gravis",
            skdi: "3B",
            skdiTier: "3B",
            patog: "Kelemahan episodik (hilang-timbul) yang bertambah berat dengan aktivitas berulang dan membaik saat istirahat.",
            anamnesis: "Tanyakan kelemahan otot proksimal (menyisir rambut, naik tangga), gejala memburuk sore hari, serta riwayat hipertiroid atau obat pemicu."
          },
          {
            name: "Neuropati Perifer / Mononeuropati",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Pola distal simetris (polineuropati DM) atau defisit 1 saraf spesifik: wrist drop (N. radialis) / foot drop (N. peroneus).",
            anamnesis: "Gali riwayat diabetes melitus, posisi duduk/menekan saraf terlalu lama, atau kesulitan membuka tutup kaleng/memakai gunting."
          },
          {
            name: "Amyotrophic Lateral Sclerosis (ALS)",
            skdi: "1",
            skdiTier: "1",
            patog: "Kelemahan otot progresif mengenai UMN dan LMN disertai kedutan otot (fasikulasi).",
            anamnesis: "Tanyakan progresivitas kelemahan yang terus memberat serta adanya twitching/kedutan otot."
          },
          {
            name: "Myopati / Paralisis Periodik",
            skdi: "Polimiositis: 1",
            skdiTier: "1",
            patog: "Kelemahan bilateral proksimal (sulit bangun dari duduk/angkat kepala) atau paralisis kedua sisi tubuh bersamaan.",
            anamnesis: "Gali riwayat konsumsi obat penurun kolesterol (statin/rhabdomiolisis), steroid, obat penurun kalium, atau penyakit ginjal/tiroid."
          }
        ]
      },
      kejang: {
        label: "Kejang (Konvulsi)",
        items: [
          {
            name: "Epilepsi Generalisata Tonik-Klonik",
            skdi: "Epilepsi: 3A / Kejang: 3B",
            skdiTier: "3A",
            patog: "Mendadak tidak sadar → kaku ekstensi & sianotik (tonik) → kelojotan (klonik) + hipersalivasi/ngompol + amnesia postiktal.",
            anamnesis: "Gali dari saksi mata fase kaku-kelojotan, luka gigitan lidah, ngompol, dan nyeri otot/kantuk setelah sadar."
          },
          {
            name: "Petit Mal / Absence",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Hilang kesadaran sesaat (menatap kosong/mengejap mata) tanpa jatuh, langsung kembali normal setelah episode.",
            anamnesis: "Tanyakan episode bengong singkat berulang, kedipan mata atau gerakan bibir tanpa jatuh."
          },
          {
            name: "Epilepsi Parsial Kompleks",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Kesadaran terganggu saat kejang disertai otomatism (mengunyah, mengecap bibir, berjalan, membuka kancing baju).",
            anamnesis: "Tanyakan adanya aura (deja vu/jamais vu), gerakan berulang tanpa sadar, serta amnesia/sakit kepala postiktal."
          },
          {
            name: "Epilepsi Parsial Sederhana (Jacksonian)",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Kesadaran tetap baik saat kejang; gerakan tonik-klonik menyebar bertahap di satu sisi tubuh (tangan → kaki → wajah).",
            anamnesis: "Pastikan pasien sadar penuh selama serangan dan catat pola penjalaran kejang unilateral atau halusinasi sensorik."
          }
        ]
      },
      tremor: {
        label: "Tremor",
        items: [
          {
            name: "Penyakit Parkinson",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Resting tremor frekuensi rendah (3–6 Hz) dimulai unilateral + bradikinesia + rigiditas + instabilitas postural.",
            anamnesis: "Tanyakan apakah gemetar muncul saat diam/istirahat, kesulitan menyikat gigi/memutar gagang pintu, atau sulit berdiri dari sofa dalam."
          },
          {
            name: "Tremor Esensial (Familial)",
            skdi: "Ggn Gerak Lain: 1",
            skdiTier: "1",
            patog: "Action/postural tremor bilateral frekuensi 6–14 Hz mengenai tangan, kadang kepala dan suara, tanpa defisit neurologis lain.",
            anamnesis: "Gali munculnya tremor saat menulis/makan/minum atau memegang benda, serta riwayat tremor serupa di keluarga."
          },
          {
            name: "Intention Tremor (Serebelum)",
            patog: "Amplitudo tremor meningkat semakin dekat target yang dituju saat gerakan volunter.",
            anamnesis: "Tanyakan riwayat kelainan koordinasi, gaya berjalan sempoyongan, atau gejala multiple sclerosis."
          },
          {
            name: "Tremor Sekunder (Obat & Toksin)",
            patog: "Resting tremor akibat antipsikotik, atau postural tremor akibat kafein/beta-agonis, atau tremor akut akibat toksin.",
            anamnesis: "Gali paparan pestisida (organofosfat), logam berat, alkohol kronis, hipertiroidisme, serta obat (SSRI, asam valproat, teofilin, steroid)."
          }
        ]
      }
    };

    const MSE_BANK = {
      mood: {
        label: "Mood & Afek",
        items: [
          {
            name: "Mood (Suasana Perasaan Internal)",
            patog: "Emosi pervasif yang bertahan lama dan mewarnai persepsi hidup pasien (sedih, depresi, manik, cemas, mudah tersinggung, labil).",
            anamnesis: "Nilai langsung dari cerita pasien selama wawancara mengenai suasana hatinya beberapa waktu terakhir."
          },
          {
            name: "Afek & Keserasian (Ekspresi Sesaat)",
            patog: "Ekspresi emosi yang tampak dari wajah, gerak tubuh, dan nada suara; kunci utamanya adalah keserasian dengan isi pikir.",
            anamnesis: "Amati apakah ekspresi serasi (contoh tidak serasi: menceritakan pacar meninggal sambil tersenyum dan tertawa)."
          }
        ]
      },
      persepsi: {
        label: "Gangguan Persepsi",
        items: [
          {
            name: "Halusinasi vs Ilusi",
            skdi: "Skizofrenia / Psikotik: 3A",
            skdiTier: "3A",
            patog: "Halusinasi: persepsi tanpa rangsang nyata (mendengar suara perintah/melihat naga); Ilusi: salah menafsirkan rangsang nyata (bantal dikira naga).",
            anamnesis: "Tanyakan: 'Apakah Anda mendengar suara saat tidak ada orang lain?' atau 'Melihat hal yang tidak dilihat orang lain?'"
          },
          {
            name: "Depersonalisasi vs Derealisasi",
            patog: "Depersonalisasi: merasa tubuh/dirinya sendiri aneh/berubah; Derealisasi: merasa lingkungan atau orang di sekitarnya berubah (ibu dikira pacar).",
            anamnesis: "Gali perasaan asing terhadap tubuh sendiri maupun lingkungan sekitar."
          }
        ]
      },
      arus: {
        label: "Arus & Bentuk Pikir",
        items: [
          {
            name: "Inkoherensi vs Asosiasi Longgar",
            patog: "Inkoherensi: kata/kalimat sama sekali tak berhubungan dan tak dapat dimengerti ('Malam, ayam, pergi, cari, uang'); Asosiasi longgar: ide melompat antar-subjek tanpa kaitan logis.",
            anamnesis: "Catat kutipan verbatim jawaban pasien untuk membedakan ketidaklogisan antar-kata vs antar-kalimat."
          },
          {
            name: "Sirkumstansial vs Tangensial",
            patog: "Sirkumstansial: berbelit-belit penuh detail namun akhirnya sampai tujuan; Tangensial: menyimpang dan tidak pernah sampai pada inti pertanyaan.",
            anamnesis: "Amati apakah pasien akhirnya menjawab pertanyaan awal atau terus melenceng keluar topik."
          },
          {
            name: "Flight of Ideas & Neologisme",
            patog: "Flight of ideas: gagasan bertubi-tubi melompat cepat antar-topik (sering pada mania); Neologisme: menciptakan kata baru yang hanya dimengerti pasien.",
            anamnesis: "Perhatikan kecepatan bicara (logorrhea) dan munculnya kata-kata ciptaan sendiri."
          }
        ]
      },
      waham: {
        label: "Isi Pikir & Waham",
        items: [
          {
            name: "Waham (Keyakinan Salah Tak Terkoreksi)",
            skdi: "Ggn Waham: 3A",
            skdiTier: "3A",
            patog: "Waham kejar (dimata-matai), kebesaran (punya kekuatan khusus), somatik (otak mencair), dosa, nihilistik (dunia hancur/sudah mati), pengaruh/penyisipan pikiran.",
            anamnesis: "Tanyakan: 'Apakah Anda merasa memiliki kekuasaan khusus?' atau 'Apakah TV/radio memberi pesan khusus untuk Anda?'"
          },
          {
            name: "Preokupasi, Obsesi & Pikiran Hubungan",
            skdi: "OCD: 2",
            skdiTier: "2",
            patog: "Obsesi: pikiran persisten tak dikehendaki yang memicu kompulsi; Ideas of reference: mengaitkan pembicaraan orang/kejadian dengan dirinya.",
            anamnesis: "Gali adanya pikiran berulang yang mengganggu, tindakan kompulsif (cek lemari berulang), atau ide bunuh diri."
          }
        ]
      },
      kognitif: {
        label: "Sensorium, Kognitif & Tilikan",
        items: [
          {
            name: "6 Tingkat Kesadaran",
            skdi: "Delirium: 3A / Koma: 3B",
            skdiTier: "3B",
            patog: "Compos mentis → Apatis (acuh) → Delirium (gelisah/disorientasi) → Somnolen (mudah dibangunkan lalu tidur lagi) → Stupor (respons nyeri) → Coma.",
            anamnesis: "Nilai respons pasien terhadap panggilan, rangsang suara, dan rangsang nyeri sejak awal pertemuan."
          },
          {
            name: "Uji Kognitif Khas (MSE)",
            skdi: "Demensia: 3A",
            skdiTier: "3A",
            patog: "Orientasi (waktu, tempat, orang), Memori (segera–panjang), Konsentrasi (Serial 7 dalam 1,5 menit ≤ 4 salah; eja mundur D-U-N-I-A), Visuospasial & Abstrak.",
            anamnesis: "Minta pasien menyebut beda/persamaan apel dan jeruk, menggambar bangun datar, serta menyentuh telinga kiri dengan tangan kanan."
          },
          {
            name: "Daya Nilai & 6 Derajat Tilikan",
            patog: "Tilikan 1 (menyangkal penuh) → 2 (ambivalen) → 3 (menyalahkan orang/faktor luar) → 4 (sadar ada sesuatu dalam diri) → 5 (intelektual) → 6 (emosional).",
            anamnesis: "Uji daya nilai dengan skenario surat berperangko di jalan, lalu nilai sejauh mana pasien sadar dirinya sakit dan butuh terapi."
          }
        ]
      },
      psiko_organik: {
        label: "Organik, Zat & Psikosis",
        items: [
          {
            name: "Delirium (Non-alkohol/zat & akibat zat)",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Kesadaran berkabut yang berfluktuasi (memburuk malam hari); disorientasi waktu, tempat, orang; gangguan perhatian dan siklus tidur-bangun akibat penyakit fisik, alkohol, atau zat psikoaktif.",
            anamnesis: "Tanya onset akut dalam hitungan jam-hari; riwayat demam, infeksi, gangguan metabolik, obat, atau konsumsi alkohol/zat psikoaktif."
          },
          {
            name: "Intoksikasi Akut Zat Psikoaktif",
            skdi: "3B",
            skdiTier: "3B",
            patog: "Kegawatdaruratan psikiatri akibat paparan zat akut; perubahan kesadaran, persepsi, afek, dan perilaku; tanda vital dapat tidak stabil (takikardia, hipertensi, depresi napas).",
            anamnesis: "Stabilisasi jalan napas, pernapasan, sirkulasi terlebih dahulu; gali jenis zat, dosis, waktu pemakaian terakhir dari pasien atau pengantar."
          },
          {
            name: "Adiksi / Ketergantungan Narkoba",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Keinginan kuat (craving) menggunakan zat berulang; toleransi dosis meningkat; gejala putus zat (withdrawal); mengabaikan fungsi kerja, studi, dan sosial.",
            anamnesis: "Gali pola pemakaian (jenis, frekuensi, lama), usaha berhenti sebelumnya, serta gejala putus zat yang dirasakan."
          },
          {
            name: "Skizofrenia",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Gejala positif (halusinasi auditorik, waham, inkoherensi, perilaku kacau); gejala negatif (afek tumpul, alogia, avolition, anhedonia); penurunan fungsi sosial dan pekerjaan.",
            anamnesis: "Gali isi waham, jenis halusinasi, tilikan (sering derajat 1-2), riwayat pengobatan, kepatuhan minum obat, dan faktor pencetus."
          },
          {
            name: "Gangguan Waham & Psikotik",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Gangguan waham: keyakinan salah menetap non-bizar tanpa halusinasi menonjol dan fungsi relatif terjaga; Gangguan psikotik: gejala psikotik akut/sementara (halusinasi, waham, disorganized).",
            anamnesis: "Bedakan durasi gejala dan ada tidaknya hendaya fungsi harian; singkirkan penyebab organik atau zat psikoaktif."
          },
          {
            name: "Gangguan Skizoafektif",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Kombinasi gejala skizofrenia (waham/halusinasi) dan episode mood mayor (mania atau depresi) yang muncul bersamaan secara menonjol dalam periode penyakit yang sama.",
            anamnesis: "Tanya urutan munculnya gejala mood dibanding waham/halusinasi, serta riwayat episode serupa sebelumnya."
          }
        ]
      },
      mood_afektif: {
        label: "Bipolar & Depresi",
        items: [
          {
            name: "Gangguan Bipolar, Episode Manik",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Mood elevasi/ekspansif atau iritabel; energi berlebih dan kebutuhan tidur menurun; logorrhea dan flight of ideas; grandiositas serta perilaku impulsif/berisiko.",
            anamnesis: "Gali lama peningkatan energi, pengurangan jam tidur, belanja/keputusan berisiko, dan riwayat episode depresi sebelumnya."
          },
          {
            name: "Gangguan Bipolar, Episode Depresif",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Mood sedih atau hampa hampir sepanjang hari; anhedonia (hilang minat); mudah lelah, gangguan tidur/makan, rasa bersalah, hingga ide bunuh diri; dengan riwayat episode manik/hipomanik.",
            anamnesis: "Wajib skrin risiko bunuh diri (ide, rencana, percobaan sebelumnya) dan pastikan ada tidaknya riwayat episode mania di masa lalu."
          },
          {
            name: "Depresi Endogen (Tunggal & Rekuran)",
            skdi: "2",
            skdiTier: "2",
            patog: "Gejala depresif berat (afek depresif, anhedonia, kehilangan energi, perlambatan psikomotor) yang muncul tanpa pencetus psikososial yang jelas atau berulang secara periodik.",
            anamnesis: "Nilai keparahan, durasi, gangguan fungsi harian, serta risiko menyakiti diri sendiri untuk menentukan urgensi rujukan."
          },
          {
            name: "Gangguan Siklotimia & Distimia",
            skdi: "2",
            skdiTier: "2",
            patog: "Siklotimia: fluktuasi kronis gejala hipomanik ringan dan depresif ringan; Distimia (depresi neurosis): mood depresif kronis derajat ringan namun menetap lama.",
            anamnesis: "Gali kronisitas suasana hati selama bertahun-tahun dan dampaknya pada relasi maupun produktivitas harian."
          },
          {
            name: "Baby Blues (Post-partum Depression)",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Mood sedih, mudah menangis, cemas, mudah tersinggung, dan kelelahan emosional setelah melahirkan; waspadai ide menyakiti diri atau bayi.",
            anamnesis: "Tanyakan waktu timbul pascapersalinan, dukungan pasangan/keluarga, pola tidur ibu, serta ikatan dengan bayi."
          }
        ]
      },
      cemas_somatoform: {
        label: "Cemas, Stres & Somatoform",
        items: [
          {
            name: "Gangguan Somatoform",
            skdi: "4A",
            skdiTier: "4A",
            patog: "Keluhan fisik berulang dan beragam tanpa temuan organik yang memadai; pasien tetap cemas dan meminta pemeriksaan berulang meski hasil normal.",
            anamnesis: "Tunjukkan empati bahwa keluhan dirasakan nyata; gali stresor psikososial tanpa langsung menyanggah keluhan fisik pasien."
          },
          {
            name: "Gangguan Panik",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Serangan cemas hebat mendadak yang memuncak dalam beberapa menit; palpitasi, sesak napas, pusing, berkeringat, dan rasa takut mati atau kehilangan kendali.",
            anamnesis: "Gali frekuensi serangan, pemicu, serta rasa takut menetap akan terjadinya serangan berikutnya (anticipatory anxiety)."
          },
          {
            name: "Gangguan Cemas Menyeluruh",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Kecemasan dan kekhawatiran berlebihan yang sulit dikendalikan tentang berbagai hal; disertai tegang otot, gelisah, mudah lelah, sulit konsentrasi, dan gangguan tidur.",
            anamnesis: "Tanyakan isi kekhawatiran utama, lama gejala, gejala otonom, serta gangguan aktivitas sehari-hari."
          },
          {
            name: "Gangguan Campuran Cemas Depresi",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Gejala cemas dan gejala depresi sama-sama ada secara bermakna, namun masing-masing tidak cukup berat untuk memenuhi diagnosis tunggal tersendiri.",
            anamnesis: "Gali mana gejala yang paling mengganggu (khawatir, sedih, sulit tidur, mudah lelah) serta stresor pekerjaan atau keluarga."
          },
          {
            name: "Post Traumatic Stress Disorder (PTSD)",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Riwayat paparan trauma berat; gejala intrusi (flashback, mimpi buruk), penghindaran pemicu trauma, dan kewaspadaan berlebih (mudah kaget, sulit tidur).",
            anamnesis: "Gali peristiwa traumatik dengan hati-hati tanpa memaksa detail yang menyakitkan; periksa gangguan tidur dan fungsi sosial."
          },
          {
            name: "Gangguan Obsesif-Kompulsif (OCD)",
            skdi: "2",
            skdiTier: "2",
            patog: "Obsesi: pikiran atau bayangan berulang yang intrusif dan menimbulkan cemas; Kompulsi: perilaku berulang (mencuci tangan, mengecek kunci) untuk meredakan cemas tersebut.",
            anamnesis: "Tanyakan berapa lama waktu yang habis untuk ritual harian dan apakah pasien menyadari pikiran tersebut berlebihan."
          },
          {
            name: "Fobia (Agorafobia, Sosial, Spesifik)",
            skdi: "2",
            skdiTier: "2",
            patog: "Ketakutan irasional dan menetap terhadap objek atau situasi tertentu (ruang terbuka/keramaian, situasi sosial, benda/hewan spesifik) sehingga pasien menghindarinya.",
            anamnesis: "Tanyakan objek/situasi pemicu, reaksi fisik saat terpapar, serta sejauh mana perilaku menghindar membatasi kehidupan pasien."
          },
          {
            name: "Reaksi Stres Berat & Penyesuaian",
            skdi: "2",
            skdiTier: "2",
            patog: "Gejala emosional atau perilaku (sedih, cemas, mudah marah) yang muncul sebagai respons terhadap stresor kehidupan nyata (kehilangan, konflik, perubahan besar).",
            anamnesis: "Identifikasi peristiwa pencetus dan waktu mulai gejala dibanding terjadinya stresor tersebut."
          },
          {
            name: "Gangguan Disosiasi (Konversi)",
            skdi: "2",
            skdiTier: "2",
            patog: "Defisit neurologis (lemas anggota gerak, kejang semu, hilang suara/sensasi) atau gangguan memori/identitas tanpa kelainan organik yang sesuai pada pemeriksaan.",
            anamnesis: "Lakukan pemeriksaan neurologis cermat untuk menyingkirkan kelainan organik; gali stresor emosional mendahului gejala."
          },
          {
            name: "Trikotilomania",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Dorongan berulang untuk mencabut rambut sendiri (kepala, alis, bulu mata) hingga tampak kebotakan tidak merata; diikuti rasa lega setelah mencabut.",
            anamnesis: "Tanyakan rasa tegang sebelum mencabut rambut, situasi pemicu (bosan/cemas), dan dampak terhadap kepercayaan diri pasien."
          }
        ]
      },
      tidur_lain: {
        label: "Tidur, Makan & Lainnya",
        items: [
          {
            name: "Insomnia",
            skdi: "4A",
            skdiTier: "4A",
            patog: "Kesulitan memulai tidur, mempertahankan tidur, atau bangun terlalu dini sehingga kualitas tidur tidak memulihkan; disertai lelah atau sulit fokus di siang hari.",
            anamnesis: "Gali sleep hygiene (kafein, gawai, jadwal tidur), durasi keluhan, serta kemungkinan kecemasan atau depresi penyerta."
          },
          {
            name: "Hipersomnia",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Kantuk berlebihan di siang hari atau durasi tidur sangat panjang meski sudah tidur malam cukup, yang mengganggu fungsi kerja maupun akademik.",
            anamnesis: "Tanyakan riwayat mendengkur/henti napas saat tidur, konsumsi obat sedatif, dan gangguan mood."
          },
          {
            name: "Gangguan Tidur Lainnya",
            skdi: "2",
            skdiTier: "2",
            patog: "Meliputi sleep-wake cycle disturbance (gangguan jadwal tidur-bangun), nightmare (mimpi buruk berulang), dan sleep walking (berjalan saat tidur).",
            anamnesis: "Gali waktu kejadian selama tidur, kesadaran pasien saat bangun, serta risiko cedera bila berjalan dalam tidur."
          },
          {
            name: "Anoreksia Nervosa, Bulimia & Pica",
            skdi: "2",
            skdiTier: "2",
            patog: "Anoreksia: pembatasan makan ekstrem dan takut gemuk; Bulimia: makan berlebih (binge) diikuti kompensasi (muntah/laksatif); Pica: konsumsi zat non-makanan berulang.",
            anamnesis: "Nilai status gizi, citra tubuh, tanda vital, serta riwayat muntah sengaja atau penggunaan pencahar."
          },
          {
            name: "Retardasi Mental",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Keterbatasan fungsi intelektual dan kemampuan adaptif (komunikasi, perawatan diri, sosial) yang bermula pada masa perkembangan.",
            anamnesis: "Gali riwayat kehamilan, persalinan, tumbuh kembang anak, serta tingkat kemandirian aktivitas sehari-hari dari orang tua/pengasuh."
          },
          {
            name: "Gangguan Anak & Remaja Lainnya",
            skdi: "2",
            skdiTier: "2",
            patog: "Meliputi ADHD (termasuk autisme dalam daftar SKDI 2012), gangguan perkembangan pervasif, dan gangguan tingkah laku (conduct disorder).",
            anamnesis: "Tanyakan perilaku di dua lingkungan (rumah dan sekolah), interaksi sosial, komunikasi, dan riwayat perkembangan bahasa."
          },
          {
            name: "Gangguan Kepribadian",
            skdi: "2",
            skdiTier: "2",
            patog: "Pola pikir, emosi, dan perilaku yang kaku serta bertahan lama lintas situasi, menyimpang dari norma budaya, dan menimbulkan distress atau konflik sosial.",
            anamnesis: "Gali pola hubungan interpersonal sejak remaja, kestabilan emosi, kontrol impuls, dan respons terhadap kritik."
          },
          {
            name: "Disfungsi Seksual (Gairah, Orgasmus, Nyeri)",
            skdi: "3A",
            skdiTier: "3A",
            patog: "Meliputi gangguan keinginan dan gairah seksual, gangguan orgasmus (termasuk ejakulasi dini), dan sexual pain disorder (vaginismus, dispareunia).",
            anamnesis: "Jaga privasi dan gunakan bahasa netral tidak menghakimi; gali durasi, kondisi pasangan, penyakit fisik, dan efek obat."
          }
        ]
      }
    };

    const NEURO_GUIDE = {
      gcs: {
        label: "1. Kesadaran (GCS)",
        fungsi: "Menilai tingkat kesadaran secara objektif (fungsi serebral umum) pada kesempatan pertama, memantau perbaikan atau perburukan pasien, serta menentukan kategori cedera kepala (Ringan 13-15, Sedang 9-12, Berat <= 8).",
        caraSingkat: "Nilai 3 komponen secara berurutan: Respons Mata (E1-E4), Percakapan/Verbal (V1-V5), dan Gerak/Motorik (M1-M6), lalu jumlahkan skor total (rentang 3-15) dan sebutkan rinciannya (misal: E2 V2 M4 = 8).",
        kasus: [
          "Cedera kepala (trauma kapitis) akibat kecelakaan lalu lintas atau jatuh",
          "Penurunan kesadaran akibat stroke, perdarahan otak, atau tumor/abses otak",
          "Infeksi sistem saraf pusat (meningitis, ensefalitis)",
          "Gangguan metabolik atau intoksikasi (hipoglikemia, keracunan, uremia)"
        ],
        edukasiPeriksa: "Minta izin terlebih dahulu kepada pasien atau anggota keluarga sebelum memberikan rangsang suara maupun nyeri. Jelaskan secara singkat tujuan pemeriksaan (\"Permisi Pak/Bu, saya akan memeriksa tingkat kesadaran dengan memanggil nama dan memberi sedikit tekanan bila belum merespons\").",
        edukasiHasil: "Sampaikan skor dan artinya kepada keluarga dengan bahasa sederhana. Pada GCS <= 8 (Severe Head Injury), jelaskan bahwa pasien memerlukan penanganan gawat darurat segera untuk menjaga jalan napas (airway) dan pemantauan ketat di IGD/ICU. Pada GCS 13-15 pascacedera kepala, edukasi tanda bahaya pulang (muntah berulang, mengantuk berat, nyeri kepala makin hebat, kejang, bingung).",
        tests: [
          {
            name: "Eye (E1-E4)",
            tag: "Mata",
            fungsi: "Menilai kesiagaan membuka mata terhadap lingkungan, panggilan suara, atau rangsang nyeri.",
            cara: "Amati apakah mata terbuka spontan (4). Jika tertutup, panggil dengan suara jelas (3). Jika belum membuka, beri rangsang nyeri terukur (2). Bila tetap tidak bereaksi terhadap stimulus apapun, nilai (1).",
            positif: "Catat respons terbaik yang berhasil muncul (bukan respons terburuk).",
            kasus: "Koma/cedera kepala berat sering menunjukkan E1-E2; somnolen umumnya E3.",
            edukasi: "Beritahu keluarga saat akan memberi rangsang nyeri agar keluarga tidak kaget atau mengira tindakan menyakiti pasien."
          },
          {
            name: "Verbal (V1-V5)",
            tag: "Percakapan",
            fungsi: "Menilai orientasi (orang, tempat, waktu) dan koherensi jawaban verbal pasien.",
            cara: "Tanyakan nama, lokasi sekarang, dan waktu/hari. Nilai: berorientasi baik (5), percakapan kacau/bingung (4), kata-kata tidak tepat konteks/tidak pantas (3), hanya mengerang/merintih (2), tidak ada suara (1).",
            positif: "Selalu catat faktor penghambat bicara bila ada (misal afasia atau intubasi).",
            kasus: "Delirium/ensefalopati metabolik sering V4; gangguan kesadaran berat V1-V2.",
            edukasi: "Gunakan pertanyaan sederhana dan beri jeda waktu bagi pasien untuk menjawab sebelum menyimpulkan skor."
          },
          {
            name: "Motorik (M1-M6)",
            tag: "Gerak",
            fungsi: "Menilai respons gerak tertinggi sekaligus memberi gambaran beratnya gangguan fungsi otak.",
            cara: "Minta pasien melakukan perintah sederhana seperti mengangkat tangan/menggenggam jari (6). Jika tidak ikut perintah, beri rangsang nyeri: melokalisasi nyeri (5), menghindar/withdrawal (4), fleksi abnormal/dekortikasi (3), ekstensi abnormal/deserebrasi (2), tidak ada gerak (1).",
            positif: "Fleksi abnormal (M3) dan ekstensi abnormal (M2) menandakan lesi otak yang serius.",
            kasus: "Herniasi/cedera batang otak dapat tampak sebagai M2 (deserebrasi).",
            edukasi: "Catat sisi gerak terbaik; jelaskan kepada keluarga bahwa evaluasi gerak akan diulang berkala untuk memantau perkembangan."
          }
        ],
        catatan: "Tips OSCE: Selalu mulai dengan meminta izin kepada pasien/keluarga, dan saat melaporkan hasil GCS sebutkan komponen sekaligus jumlahnya (misal: \"GCS 14, E4 V4 M6, kategori mild head injury\")."
      },
      patologis: {
        label: "2. Refleks Patologis",
        fungsi: "Mendeteksi adanya gangguan atau lesi pada traktus piramidalis (Upper Motor Neuron / UMN). Secara normal refleks patologis tidak ditemukan pada orang dewasa sehat.",
        caraSingkat: "Di modul ini ada 3 pemeriksaan inti: Hoffmann dan Tromner (untuk ekstremitas atas/tangan), serta Babinski (untuk ekstremitas bawah/telapak kaki).",
        kasus: [
          "Stroke iskemik (infark serebral) / hemoragik (hematom intraserebral) (SKDI 3B)",
          "Tumor otak (SKDI 2), abses otak (SKDI 2), atau cedera kepala dengan gangguan jalur motorik",
          "Mielopati (SKDI 2) atau trauma medula spinalis (SKDI 2)",
          "Multiple sclerosis (SKDI 1) dan ALS (SKDI 1)"
        ],
        edukasiPeriksa: "Jelaskan bahwa pemeriksaan dilakukan dengan ketukan/petikan ringan pada jari tangan dan goresan lembut di telapak kaki menggunakan ujung palu refleks. Minta pasien rileks dan tidak menahan jari atau menarik kaki secara sengaja.",
        edukasiHasil: "Jika positif pada orang dewasa (terutama bila hanya satu sisi tangan pada Hoffmann-Tromner), jelaskan dengan tenang bahwa temuan ini memberi petunjuk adanya gangguan pada jalur saraf pusat (otak atau tulang belakang), bukan sekadar pegal otot biasa. Edukasi perlunya pemeriksaan neurologis lanjutan, pencitraan (misal CT scan/MRI sesuai indikasi dokter), dan rujukan/kontrol dokter spesialis saraf. Jika ada tanda bahaya stroke (FAST: wajah mencong, lengan lemah, bicara pelo), segera ke IGD.",
        tests: [
          {
            name: "Refleks Hoffmann",
            tag: "Tangan (UMN)",
            fungsi: "Menilai adanya lesi traktus piramidalis pada ekstremitas atas (lesi di atas level servikal bawah).",
            cara: "Pegang tangan pasien dalam posisi rileks, lakukan ekstensi pada jari tengah pasien, lalu petik kuku jari tengah pasien dengan ibu jari pemeriksa (ke arah bawah/lepas cepat).",
            positif: "Positif bila timbul gerakan fleksi spontan pada jari jempol, telunjuk, atau jari-jari lain pada tangan tersebut. Bila hanya timbul pada satu tangan saja, dinyatakan patologis.",
            kasus: "Stroke hemisfer (SKDI 3B), mielopati servikal (SKDI 2), tumor otak (SKDI 2).",
            edukasi: "Instruksi: \"Lemaskan tangan dan jari-jarinya ya Pak/Bu, saya hanya memetik ringan kuku jari tengah.\""
          },
          {
            name: "Refleks Tromner",
            tag: "Tangan (UMN)",
            fungsi: "Pemeriksaan pasangan Hoffmann untuk mengonfirmasi lesi traktus piramidalis ekstremitas atas.",
            cara: "Tangan pasien dalam posisi rileks, lalu ujung jari telunjuk (sesuai daftar tilik modul) sisi dalam pasien dipetik ke atas dengan ujung jari pemeriksa.",
            positif: "Positif bila timbul gerakan fleksi involunter pada ibu jari, telunjuk, atau jari-jari lain di tangan tersebut. Temuan satu sisi saja bermakna patologis.",
            kasus: "Stroke (SKDI 3B), mielopati servikal (SKDI 2), multiple sclerosis (SKDI 1), ALS (SKDI 1).",
            edukasi: "Beritahu pasien bahwa sensasinya hanya jentikan ringan tanpa menimbulkan nyeri; minta pasien membandingkan bila dirasa berbeda antara kanan dan kiri."
          },
          {
            name: "Refleks Babinski",
            tag: "Kaki (UMN)",
            fungsi: "Tanda paling khas untuk lesi traktus piramidalis (UMN) pada ekstremitas bawah. Fisiologis hanya pada bayi usia < 1 tahun karena mielinisasi traktus piramidalis belum sempurna.",
            cara: "Minta pasien tidur telentang dengan kaki rileks. Goreskan ujung palu refleks pada telapak kaki pasien mulai dari tumit, menyusuri sisi lateral ke atas hingga pangkal kelingking, lalu belokkan ke medial sampai pangkal ibu jari kaki.",
            positif: "Positif bila tampak dorsofleksi ibu jari kaki disertai pemekaran jari-jari kaki lainnya (extensor plantar response). Normal pada dewasa: fleksi plantar semua jari atau tidak bergerak.",
            kasus: "Stroke (SKDI 3B), trauma medula spinalis (SKDI 2), tumor otak (SKDI 2), ensefalopati (SKDI 3B), multiple sclerosis (SKDI 1).",
            edukasi: "Instruksi: \"Saya akan menggores pelan telapak kaki dari tumit ke depan. Mungkin terasa geli, tolong usahakan kaki tetap rileks.\" Ingatkan orang tua bahwa pada bayi < 1 tahun respons ini masih normal."
          }
        ],
        catatan: "Catatan modul: Pada neonatus dan bayi usia < 1 tahun, refleks Babinski selalu positif karena proses mielinisasi traktus piramidalis belum sempurna. Pada daftar tilik modul hal. 29, Tromner ditulis memetik ujung jari telunjuk sisi dalam dengan ujung jari pemeriksa; ikuti langkah daftar tilik saat OSCE."
      },
      meningeal: {
        label: "3. Rangsang Meningeal",
        fungsi: "Mendeteksi iritasi selaput otak (meningen) yang timbul karena tertariknya radiks saraf tepi yang hipersensitif akibat peradangan (meningitis) atau perdarahan di ruang subarakhnoid (SAH).",
        caraSingkat: "Terdapat 3 pemeriksaan inti dalam modul: Tes Brudzinski I (Kaku Kuduk), Tanda Kernig, dan Tanda Tungkai Kontralateral (Brudzinski II).",
        kasus: [
          "Meningitis bakterial, viral, TB, atau jamur (SKDI 3B)",
          "Meningitis / Ensefalitis (SKDI 3B)",
          "Perdarahan Subarakhnoid / SAH (SKDI 3B), khas thunderclap headache",
          "Iritasi meningen akibat penyebaran keganasan atau perdarahan intrakranial lain"
        ],
        edukasiPeriksa: "Minta pasien berbaring telentang dengan rileks tanpa bantal tinggi bila memungkinkan. Jelaskan bahwa pemeriksa akan menggerakkan leher atau tungkai secara perlahan, dan minta pasien tidak menahan gerakan maupun langsung memberi tahu bila terasa nyeri.",
        edukasiHasil: "Bila ditemukan tanda rangsang meningeal positif, jelaskan kepada pasien/keluarga bahwa ini mengarah ke iritasi atau peradangan pada selaput otak yang merupakan kondisi serius dan perlu penanganan segera di rumah sakit (evaluasi dokter, pemeriksaan pencitraan otak/CT scan atau pungsi lumbal sesuai indikasi). Edukasi tanda bahaya: demam tinggi, nyeri kepala hebat mendadak, muntah proyektil, silau melihat cahaya (fotofobia), kejang, atau penurunan kesadaran.",
        tests: [
          {
            name: "Brudzinski I (Kaku Kuduk)",
            tag: "Leher",
            fungsi: "Menilai kekakuan otot leher dan iritasi selaput otak (positif pada sekitar 80% kasus iritasi meningen).",
            cara: "Pasien berbaring telentang. Letakkan tangan pemeriksa di belakang kepala (oksiput) pasien, lalu fleksikan kepala secara pasif ke arah dada.",
            positif: "Positif bila terdapat tahanan saat fleksi, keluhan nyeri leher, atau timbul fleksi involunter (spontan) pada sendi pinggul dan lutut. Kaku kuduk sangat keras dapat menimbulkan opistotonus.",
            kasus: "Meningitis (SKDI 3B), perdarahan subarakhnoid/SAH (SKDI 3B), tetanus (opistotonus, SKDI 4A).",
            edukasi: "Instruksi: \"Lehernya rileks saja ya Pak/Bu, saya bantu tekuk kepala perlahan ke arah dada. Bila terasa kaku atau nyeri langsung bilang.\" (Pastikan tidak ada kecurigaan fraktur servikal sebelum fleksi leher!)"
          },
          {
            name: "Tanda Kernig",
            tag: "Tungkai",
            fungsi: "Menilai iritasi meningen melalui peregangan radiks saraf lumbosakral dengan fleksi panggul dan ekstensi lutut.",
            cara: "Pasien berbaring telentang. Fleksikan sendi panggul dan sendi lutut hingga paha berdiri tegak lurus (90 derajat) terhadap tubuh. Setelah itu, lakukan ekstensi pasif pada sendi lutut hingga kaki menjadi lurus.",
            positif: "Positif bila ekstensi pasif mendapat tahanan sekaligus membangkitkan nyeri di otot biseps femoris (hamstring), disertai gerakan fleksi reflektoris di lutut dan panggul pada tungkai sisi kontralateral.",
            kasus: "Meningitis akut/kronis (SKDI 3B) dan perdarahan subarakhnoid (SKDI 3B).",
            edukasi: "Instruksi: \"Tungkai saya tekuk dulu lalu diluruskan perlahan. Tolong lemaskan kaki dan beri tahu jika terasa nyeri menarik di paha belakang.\""
          },
          {
            name: "Brudzinski II (Kontralateral)",
            tag: "Kontralateral",
            fungsi: "Menilai iritasi meningen melalui respons reflektoris tungkai sisi berlawanan saat satu tungkai diangkat lurus.",
            cara: "Pasien berbaring telentang. Angkat salah satu tungkai pasien dalam sikap lurus (ekstensi di sendi lutut), lalu fleksikan secara pasif pada sendi panggul.",
            positif: "Positif bila saat tungkai tersebut diangkat lurus, tungkai kontralateral secara involunter ikut menekuk (fleksi reflektoris) di sendi lutut dan sendi panggul.",
            kasus: "Meningitis (SKDI 3B) dan perdarahan subarakhnoid (SKDI 3B).",
            edukasi: "Bandingkan dengan Lasegue: pada Brudzinski II pemeriksa terutama mengamati kaki sebelahnya (ikut menekuk atau tidak), bukan sekadar nyeri menjalar di kaki yang diangkat."
          }
        ],
        catatan: "Peringatan keamanan klinis: Sebelum melakukan fleksi pasif leher (kaku kuduk/Brudzinski I), pastikan tidak ada riwayat atau kecurigaan trauma tulang leher (servikal)."
      },
      lbp: {
        label: "4. Nyeri Punggung Bawah",
        fungsi: "Menilai adanya regangan, iritasi, atau penekanan pada radiks saraf lumbosakral (terutama L4-S1 / nervus iskiadikus) pada pasien dengan keluhan nyeri punggung bawah (LBP).",
        caraSingkat: "Modul menetapkan 2 pemeriksaan inti: Tanda Lasegue (Straight Leg Raising Test / SLRT) dan Tes Bragard-Sicard sebagai manuver konfirmasi.",
        kasus: [
          "Hernia Nukleus Pulposus (HNP) lumbal (SKDI 3A) dengan nyeri menjalar (skiatika)",
          "Radikulopati lumbosakral / radicular syndrome (SKDI 3A)",
          "Stenosis kanal spinalis atau spondilolistesis yang menjepit akar saraf",
          "Nyeri punggung bawah mekanik/otot biasa (sebagai pembanding: Lasegue biasanya negatif)"
        ],
        edukasiPeriksa: "Minta pasien berbaring telentang dan melemaskan tungkai. Jelaskan bahwa tungkai akan diangkat perlahan dalam keadaan lurus; pasien diminta segera memberi tahu bila muncul rasa nyeri, kesemutan, atau rasa tertarik menjalar dari bokong ke tungkai.",
        edukasiHasil: "Edukasi perawatan awal & ergonomi tulang belakang: hindari mengangkat beban berat dengan membungkuk (tekuk lutut, punggung tetap lurus), hindari duduk terlalu lama tanpa jeda peregangan, tidur di alas yang menopang tulang belakang, dan kompres hangat/dingin sesuai keluhan. Sampaikan red flags sindrom cauda equina (harus segera ke IGD): kelemahan tungkai/kaki berat atau progresif (foot drop), mati rasa di area pelana/selangkangan, serta gangguan menahan BAK atau BAB.",
        tests: [
          {
            name: "Tanda Lasegue (SLRT)",
            tag: "Utama (< 60°)",
            fungsi: "Menarik nervus iskiadikus dan radiks saraf lumbosakral untuk membedakan nyeri otot lokal dari radikulopati/HNP.",
            cara: "Pasien berbaring telentang. Angkat tungkai pasien secara perlahan tanpa fleksi di sendi lutut. Pada sudut kurang dari 60 derajat, amati mimik wajah pasien atau tanyakan adanya rasa sakit menjalar.",
            positif: "Positif bila pada sudut < 60 derajat timbul nyeri menjalar mulai dari bokong sampai ke ujung kaki (distribusi dermatom radiks saraf). Catat sudut munculnya nyeri dan sisi tungkai.",
            kasus: "HNP lumbal (SKDI 3A), radikulopati L5/S1 (SKDI 3A), skiatika.",
            edukasi: "Instruksi: \"Lututnya tetap lurus ya Pak/Bu, saya angkat perlahan. Kalau mulai terasa nyeri menjalar dari bokong ke kaki, langsung bilang berhenti.\""
          },
          {
            name: "Tes Bragard-Sicard",
            tag: "Konfirmasi",
            fungsi: "Memperkuat temuan Lasegue untuk memastikan nyeri benar berasal dari tarikan radiks saraf, bukan sekadar ketegangan otot hamstring.",
            cara: "Dilakukan sama seperti Tanda Lasegue (angkat tungkai lurus tanpa fleksi lutut pada sudut < 60 derajat), lalu dilanjutkan dengan dorsofleksi telapak kaki (Bragard) atau dorsofleksi ibu jari kaki (Sicard).",
            positif: "Positif bila manuver dorsofleksi memicu atau memperberat nyeri menjalar dari bokong ke tungkai. Amati mimik wajah pasien dan tanyakan langsung.",
            kasus: "Konfirmasi HNP lumbal (SKDI 3A) dan radikulopati lumbosakral (SKDI 3A).",
            edukasi: "Jelaskan bahwa penekukan telapak/jempol kaki ke atas mungkin sedikit memicu nyeri sesaat untuk memastikan apakah saraf tulang belakang ikut terjepit."
          }
        ],
        catatan: "Pembeda wajib OSCE: Brudzinski II vs Lasegue/Bragard-Sicard sama-sama mengangkat tungkai lurus saat pasien telentang. Brudzinski II menilai fleksi tungkai kontralateral (iritasi meningen), sedangkan Lasegue/Bragard-Sicard menilai nyeri menjalar dari bokong ke ujung kaki pada sudut < 60° (radikulopati/HNP)."
      },
      cerebellum: {
        label: "5. Fungsi Cerebellum",
        fungsi: "Menilai koordinasi gerakan yang cepat, akurat, dan simetris (melibatkan pengaturan motorik, sensasi posisi/proprioseptif, dan serebelum) serta keseimbangan tubuh saat berdiri maupun berjalan.",
        caraSingkat: "Terdapat 5 tes berurutan: Sentuhan jari tangan, Tepukan tangan pada paha, Jari ke hidung ke jari, Romberg test, dan Tes gaya berjalan (+ tandem walking & lompat satu kaki).",
        kasus: [
          "Stroke/infark serebelum (SKDI 3B) atau tumor/abses otak (SKDI 2)",
          "Multiple sclerosis (SKDI 1), khas intention tremor dan gangguan koordinasi",
          "Intoksikasi akut zat psikoaktif / alkohol (SKDI 3B)",
          "Neuropati perifer DM / defisiensi B12 (SKDI 3A) atau vestibulopati (pada Tes Romberg positif)"
        ],
        edukasiPeriksa: "Berikan contoh gerakan terlebih dahulu agar pasien paham. Untuk Tes Gaya Berjalan, minta pasien melepas alas kaki dan kaus kaki. Untuk Tes Romberg dan tandem walking, pastikan area aman dan berdiri cukup dekat di samping pasien untuk menopang bila pasien goyah atau jatuh.",
        edukasiHasil: "Jika ditemukan gangguan koordinasi, ataksia, atau goyah saat mata tertutup (Romberg positif), edukasi pasien dan keluarga mengenai pencegahan risiko jatuh: pasang pegangan di kamar mandi, singkirkan karpet licin/kabel di lantai, pastikan pencahayaan cukup saat malam hari, gunakan alas kaki tidak licin, hindari mengemudi atau bekerja di ketinggian sementara waktu, serta segera periksa lanjut ke dokter/spesialis saraf untuk mencari penyebabnya.",
        tests: [
          {
            name: "1. Sentuhan Jari Tangan",
            tag: "Koordinasi",
            fungsi: "Menilai kelancaran, irama, dan kecepatan gerakan motorik halus berurutan pada tangan.",
            cara: "Minta pasien menyentuh secara berurutan ujung dari keempat jari tangannya dengan ibu jari pada tangan yang sama. Amati tingkat kecepatan dan keteraturannya.",
            positif: "Terganggu bila gerakan lambat, tidak beraturan, atau tidak akurat pada satu/kedua sisi.",
            kasus: "Lesi serebelum ipsilateral, bradikinesia (pembanding: penyakit Parkinson).",
            edukasi: "Instruksi: \"Sentuh ujung keempat jari secara berurutan memakai jempol ya Pak/Bu, makin lama sedikit lebih cepat. Saya contohkan dulu.\""
          },
          {
            name: "2. Tepukan Tangan pada Paha",
            tag: "Disdiadokokinesis",
            fungsi: "Menilai kemampuan melakukan gerakan cepat bergantian (diadokokinesia); kelainannya disebut disdiadokokinesis.",
            cara: "Minta pasien menepuk punggung tangan pada paha, lalu melakukan supinasi dan pronasi telapak kedua tangan bergantian terhadap paha dekat lutut. Tingkatkan kecepatan progresif sampai maksimal.",
            positif: "Disdiadokokinesis: gerakan menjadi lambat, canggung, tidak ritmis, atau tidak mampu bergantian cepat pada sisi lesi.",
            kasus: "Stroke serebelum (SKDI 3B), tumor serebelum (SKDI 2), intoksikasi alkohol akut (SKDI 3B), multiple sclerosis (SKDI 1).",
            edukasi: "Instruksi: \"Tepuk paha memakai telapak lalu punggung tangan bergantian, mulai pelan lalu dipercepat sampai semampunya.\""
          },
          {
            name: "3. Jari ke Hidung ke Jari",
            tag: "Dismetria",
            fungsi: "Menilai ketepatan dan kesimetrisan koordinasi lengan (mendeteksi dismetria dan intention tremor).",
            cara: "Minta pasien menyentuh hidungnya dengan ujung jari telunjuk, lalu menunjuk ujung jari pemeriksa. Lakukan berulang sambil menggerakkan jari pemeriksa ke berbagai arah.",
            positif: "Terganggu bila pasien melewati/kurang mencapai target (dismetria) atau tremor makin hebat saat mendekati target (intention tremor).",
            kasus: "Stroke serebelum (SKDI 3B), multiple sclerosis (SKDI 1), tremor serebelar akibat obat/toksin.",
            edukasi: "Instruksi: \"Sentuh ujung hidung Bapak/Ibu lalu sentuh ujung jari saya ya. Tidak perlu terburu-buru, fokus pada ketepatan.\""
          },
          {
            name: "4. Romberg Test",
            tag: "Keseimbangan",
            fungsi: "Menilai keseimbangan tubuh saat informasi visual dihilangkan (membedakan ketergantungan pada propriosepsi/vestibular).",
            cara: "Minta pasien berdiri tegak dengan kedua kaki rapat dan kedua lengan di samping badan. Awalnya mata terbuka, lalu minta menutup mata. Pemeriksa berdiri dekat untuk menopang bila jatuh. Amati selama 30 detik.",
            positif: "Romberg positif bila pasien stabil saat mata terbuka tetapi kehilangan keseimbangan dan mengayun/mau jatuh saat mata tertutup (menunjukkan defisit proprioseptif/vestibular). Jika sudah goyah sejak mata terbuka, pikirkan ataksia serebelum.",
            kasus: "Neuropati perifer diabetik/defisiensi vitamin B12, gangguan labirin/vestibular, lesi serebelum (goyah bahkan saat mata terbuka).",
            edukasi: "Instruksi: \"Rapatkan kaki, tangan di samping badan. Awalnya buka mata dulu, lalu pejamkan mata selama 30 detik. Jangan khawatir, saya berdiri di dekat Bapak/Ibu untuk menjaga.\""
          },
          {
            name: "5. Gaya Berjalan & Tandem Walking",
            tag: "Gait & Ataksia",
            fungsi: "Menilai kelancaran, simetri, keseimbangan dinamis, dan tanda kelemahan satu sisi saat berjalan.",
            cara: "Pasien melepas alas kaki dan kaus kaki. Amati kelancaran, lebar langkah, kesimetrisan gerak tungkai-lengan, langkah diseret/tinggi, sempoyongan, serta jumlah langkah saat berputar. Bila curiga kelainan, minta tandem walking (tumit ke jari kaki) atau melompat satu kaki (sesuai catatan modul bila curiga hemiparesis).",
            positif: "Ataksia serebelar (langkah melebar, sempoyongan), tidak mampu tandem walking, atau tidak kuat melompat pada satu tungkai (curiga hemiparesis/kelemahan).",
            kasus: "Stroke serebelum (SKDI 3B), tumor serebelum (SKDI 2), neuropati (SKDI 3A), intoksikasi alkohol (SKDI 3B).",
            edukasi: "Pastikan lantai kering dan tidak licin sebelum berjalan tanpa alas kaki. Bila pasien sangat goyah, dampingi di samping agar aman dan edukasi penggunaan alat bantu jalan di rumah bila diperlukan."
          }
        ],
        catatan: "Catatan tambahan dari PDF Modul Skill Lab 4 (hal. 31 & 36): Manuver tepukan tangan pada paha menilai disdiadokokinesis, sedangkan loncat satu kaki bermanfaat khususnya bila mencurigai hemiparesis."
      }
    };

    const TOPIC_DATA = {
      anamnesis: {
        title: "Anamnesis pada Gangguan Sistem Neurologi",
        summaryHtml: `
          <div class="callout-warn">
            <strong>Prinsip Penting Neurologi:</strong> Keluhan neurologis bisa bersumber dari luar sistem saraf (kardiovaskular, metabolik, atau efek obat). Pada pasien penurunan kesadaran, kejang, atau psikiatri, wajib lakukan <strong>heteroanamnesis/alloanamnesis</strong> kepada keluarga atau saksi mata.
          </div>
          <div class="grid-2">
            <div class="mini-box">
              <h4>9 Poin Wajib RPS + Riwayat Relevan</h4>
              <ul>
                <li>Onset, durasi, frekuensi, &amp; sifat muncul (akut/kronis/intermiten)</li>
                <li>Sifat keluhan (skala 0–10, kualitas, aura, pemberat/peringan)</li>
                <li>Lokasi pasti &amp; penjalaran (sesisi vs bilateral)</li>
                <li>Gangguan fungsi fisiologis (tidur, nafsu makan) &amp; aktivitas harian</li>
                <li>Upaya pengobatan (dokter, obat bebas, herbal) &amp; hasilnya</li>
                <li>Riwayat obat (antihipertensi, statin, antipsikotik, kafein/alkohol)</li>
              </ul>
            </div>
            <div class="mini-box">
              <h4>Urutan Resume Anamnesis Neurologi</h4>
              <ul>
                <li>Waktu &amp; tanggal anamnesis + Identitas lengkap</li>
                <li>Keluhan Utama (KU)</li>
                <li>Riwayat Penyakit Sekarang (RPS) secara kronologis</li>
                <li>Riwayat Penyakit Dahulu (RPD) &amp; riwayat obat</li>
                <li>Riwayat Penyakit Keluarga (RPK) / Lingkungan (RPL)</li>
                <li>Anamnesis sistem + dugaan Diagnosis Banding</li>
              </ul>
            </div>
          </div>
          <div class="disease-bank-wrap">
            <div class="visual-section-title" style="margin-top:14px;">Bank Penyakit, Tanda Patognomonik &amp; Anamnesis Khas (Sesuai Modul)</div>
            <div class="skdi-legend" aria-label="Keterangan Tingkat Kemampuan SKDI 2012">
              <strong>SKDI 2012:</strong>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-4a">4A</span> Tuntas mandiri</span>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-3b">3B</span> Gawat darurat, tata laksana awal + rujuk</span>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-3a">3A</span> Non-darurat, tata laksana awal + rujuk</span>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-2">2</span> Diagnosis + rujuk</span>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-1">1</span> Kenali + rujuk</span>
            </div>
            <div id="neuroBankContainer"></div>
          </div>
        `,
        checklistGroups: [
          {
            groupName: "Aspek Komunikasi",
            items: [
              { id: "nk1", text: "Mengucapkan salam dan memperkenalkan diri" },
              { id: "nk2", text: "Mendengarkan secara aktif" },
              { id: "nk3", text: "Tidak memotong pembicaraan pasien selama masih relevan" },
              { id: "nk4", text: "Menggunakan bahasa yang bisa dipahami pasien" },
              { id: "nk5", text: "Mempertahankan kontak mata dengan pasien" },
              { id: "nk6", text: "Menunjukkan empati" }
            ]
          },
          {
            groupName: "Aspek Anamnesis Neurologi",
            items: [
              { id: "na1", text: "Menanyakan identitas pasien", sub: "Nama, umur, jenis kelamin, alamat, pekerjaan" },
              { id: "na2", text: "Menanyakan keluhan utama" },
              { id: "na3", text: "Menggali Riwayat Penyakit Sekarang (RPS)", sub: "Onset, frekuensi, sifat muncul, durasi, sifat keluhan, lokasi, fungsi fisiologis, aktivitas harian, upaya pengobatan, riwayat pribadi relevan" },
              { id: "na4", text: "Menanyakan keluhan penyerta berdasarkan sistem" },
              { id: "na5", text: "Menggali riwayat penyakit dahulu", sub: "Penyakit serupa sebelumnya & penyakit lain yang pernah diderita" },
              { id: "na6", text: "Menggali riwayat penyakit keluarga (ada tidaknya penyakit serupa)" },
              { id: "na7", text: "Membuat resume anamnesis secara kronologis" }
            ]
          }
        ],
        cases: [
          {
            title: "Kasus 1: Sakit Kepala Mendadak Hebat (Thunderclap)",
            prompt: "Laki-laki 52 tahun dibawa ke IGD karena sakit kepala hebat mendadak sejak 1 jam lalu saat mengangkat beban berat, disertai muntah dan kaku di leher.",
            focus: "Dugaan Utama: SAH (SKDI 3B) vs Meningitis (SKDI 3B)",
            steps: [
              { label: "Konfirmasi Onset & Karakteristik Nyeri", detail: "Pastikan nyeri mencapai puncak sangat hebat dalam detik pertama (thunderclap headache), skala nyeri 9–10, dan memberat saat mengejan/batuk." },
              { label: "Gali Gejala Penyerta Iritasi Meningeal", detail: "Tanyakan kaku kuduk, fotofobia, mual-muntah, demam (singkirkan meningitis), kejang baru, atau penurunan kesadaran." },
              { label: "Gali Faktor Risiko Vaskular", detail: "Tanyakan riwayat hipertensi tidak terkontrol, riwayat merokok, atau riwayat aneurisma/stroke di keluarga." },
              { label: "Resume & Rencana Pemeriksaan", detail: "Susun resume kronologis dan arahkan ke pemeriksaan GCS serta rangsang meningeal (Kaku kuduk, Kernig, Brudzinski II)." }
            ]
          },
          {
            title: "Kasus 2: Pusing Berputar Saat Bangun Tidur",
            prompt: "Perempuan 45 tahun mengeluh pusing berputar setiap kali bangun dari tempat tidur atau menoleh ke kanan sejak 3 hari terakhir.",
            focus: "Dugaan Utama: BPPV (SKDI 4A) vs Meniere's Disease (SKDI 3A) vs TIA (SKDI 3B)",
            steps: [
              { label: "Bedakan Subtipe Pusing", detail: "Pastikan pasien merasakan sensasi dunia/dirinya berputar (vertigo sejati), bukan rasa mau pingsan (presinkop) atau sekadar goyah (disekuilibrium)." },
              { label: "Gali Durasi & Pencetus Posisi", detail: "Konfirmasi durasi serangan sangat singkat (beberapa detik) dan dipicu oleh perubahan posisi kepala." },
              { label: "Singkirkan Keluhan Telinga & Sentral", detail: "Tanyakan tinnitus/tuli fluktuatif/telinga penuh (Meniere), riwayat infeksi virus (labirintitis), serta diplopia/disartria/kebas sesisi (TIA vertebrobasilar)." },
              { label: "Nilai Dampak & Upaya Pengobatan", detail: "Gali apakah disertai mual-muntah, gangguan aktivitas kerja, serta obat yang sudah diminum." }
            ]
          }
        ]
      },
      neuro: {
        title: "GCS, Refleks Patologis, Rangsang Meningeal & Cerebellum",
        summaryHtml: `
          <div class="callout-warn">
            <strong>Batas Interpretasi Kunci:</strong> GCS 13-15 (<em>Mild</em>), 9-12 (<em>Moderate</em>), &le; 8 (<em>Severe Head Injury</em>). Refleks Babinski fisiologis hanya pada bayi usia &lt; 1 tahun; pada orang dewasa menandakan lesi traktus piramidalis (UMN).
          </div>
          <div class="gcs-grid">
            <div class="gcs-card">
              <div class="gcs-card-title">Eye (E1-E4)</div>
              <ul class="gcs-list">
                <li class="gcs-row"><span class="gcs-pill">4</span><span>Spontan</span></li>
                <li class="gcs-row"><span class="gcs-pill">3</span><span>Terhadap suara / panggilan</span></li>
                <li class="gcs-row"><span class="gcs-pill">2</span><span>Terhadap rangsang nyeri</span></li>
                <li class="gcs-row"><span class="gcs-pill">1</span><span>Tidak bereaksi</span></li>
              </ul>
            </div>
            <div class="gcs-card">
              <div class="gcs-card-title">Verbal (V1-V5)</div>
              <ul class="gcs-list">
                <li class="gcs-row"><span class="gcs-pill">5</span><span>Berorientasi baik (orang, tempat, waktu)</span></li>
                <li class="gcs-row"><span class="gcs-pill">4</span><span>Kacau / bingung</span></li>
                <li class="gcs-row"><span class="gcs-pill">3</span><span>Kata-kata tidak tepat konteks</span></li>
                <li class="gcs-row"><span class="gcs-pill">2</span><span>Mengerang / merintih</span></li>
                <li class="gcs-row"><span class="gcs-pill">1</span><span>Tidak ada suara</span></li>
              </ul>
            </div>
            <div class="gcs-card">
              <div class="gcs-card-title">Motorik (M1-M6)</div>
              <ul class="gcs-list">
                <li class="gcs-row"><span class="gcs-pill">6</span><span>Ikut perintah</span></li>
                <li class="gcs-row"><span class="gcs-pill">5</span><span>Melokalisasi nyeri</span></li>
                <li class="gcs-row"><span class="gcs-pill">4</span><span>Menghindar (<em>withdrawal</em>)</span></li>
                <li class="gcs-row"><span class="gcs-pill">3</span><span>Fleksi abnormal (dekortikasi)</span></li>
                <li class="gcs-row"><span class="gcs-pill">2</span><span>Ekstensi abnormal (deserebrasi)</span></li>
                <li class="gcs-row"><span class="gcs-pill">1</span><span>Tidak ada gerakan</span></li>
              </ul>
            </div>
          </div>

          <div class="guide-wrap">
            <div class="visual-section-title" style="margin-top:18px;">Panduan Inti Masing-Masing Daftar Tilik (Fungsi, Cara Tes, Kasus &amp; Edukasi)</div>
            <p class="guide-intro">Pilih sub-topik di bawah ini untuk melihat daftar tes, fungsi klinis, cara pemeriksaan, interpretasi positif, contoh kasus, serta edukasi ke pasien. Pilihan tab di sini otomatis terhubung dengan Checklist Penilaian OSCE di bawah.</p>
            <div id="neuroGuideContainer"></div>
          </div>
          <div class="visual-section-title">Galeri Visual Pemeriksaan Neurologis (Klik untuk perbesar)</div>
          <div class="visual-grid">
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Refleks Hoffmann–Tromner" data-zoom-desc="Kiri: Hoffmann (ekstensi jari tengah lalu petik kuku); Kanan: Tromner (petik ujung dalam jari telunjuk). Positif bila timbul fleksi jempol/jari lain.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Refleks Hoffmann-Tromner" loading="lazy" /></div>
              <div class="visual-caption"><strong>Refleks Hoffmann–Tromner</strong><span>Positif bila timbul fleksi ibu jari atau jari lain saat kuku/ujung jari dipetik.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Refleks Babinski" data-zoom-desc="Gores telapak kaki dari tumit menyusuri sisi lateral ke pangkal kelingking lalu belok medial ke pangkal jempol. Positif: dorsofleksi ibu jari + pemekaran jari lain.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Refleks Babinski" loading="lazy" /></div>
              <div class="visual-caption"><strong>Refleks Babinski</strong><span>Gores tumit → lateral → belok medial. Positif: dorsofleksi ibu jari + jari mekar.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Tes Kaku Kuduk (Brudzinski I)" data-zoom-desc="Fleksi pasif kepala ke arah dada sambil memegang oksiput. Positif bila ada tahanan, nyeri leher, atau fleksi involunter pinggul dan lutut.">
              <div class="visual-thumb"><img src="data:image/webp;base64,UklGRswgAABXRUJQVlA4IMAgAADQlwCdASpkAfAAPmEqkkckIiGhJPML8IAMCWdu3rAOLPbt8fXT1KGA7Jznd8H13lR+8cfP+E9CP16enSwAKwH0+8LfOh8hlyeLWpr3n/xuJH5Qah35T/Nf9T/cvVmj9dZpPf7h/x/8d68fbD1b/kvJt/3PJceeewX+d/+h/gPdr/xv/h6Df0L/W/+D/WfAz/NP7Z/z96jK8g39fAl3L//FTLRLOUJq27GuTXbZI+qKfZ1xgDdzHOL6/0UmpBQyyIW5hJcq2ioOBGxoSbfswd7+lgc+Xfw+vr14tuomEypHo+En77jvCoXhHaGWkIvPy1dLVyy5R+o1rZO623yXoUt11j2adzhqW2S+vS4jVATSe4tj6PRatdHLoQZX5bNMMdXHg6NUAnTA6pRlQxnfUdokv4KQ8YHztwSW4np4kPGYo3u4f27rwTmT87jg/+4SAofue3m/YZDCe9ihkuY9X7crq1XrtJeJ/W8O6+mxbehwJBAPA94M9ez6HsJGG7OrFE5lDXnHIngG89SJ7ll4w4ASABPGyAKUqOu+Lkm0O8P0oBggWyX6yrb1GNWcorD7KQ3IO8nGZMNrby6Cy5/Q8L4lq0DED6zWClfmEv72ffuU2Z43YV4R7/x6t6oIifmzI2/QTZntkCxP4JHwVpvq1DYi9ODZxr2qKock50mwQG/azhWE1r2fiB9h5t6710iOdKplSPOPEYjUgViOBGHA/0aPjKKMtOan53jdiWvXHEOY47/IB9ngc6PIOolWTpOnhLWpeFFOt/g+UITKnNfkiXj1iApSNn+YUGGjyDqJVk6Tp4Oa/auNHhruEGh7DTv90UeKskynR5gWJl8WcdINtgBNLGavwT870L4wl8O6ZVxvbS2z32ZXuCi6mqgPR7dNjBx7b0qU+34eNkzdBM1ICanlmF97OxMUBUgXJoYN2Jaml3y1XbR+N4LE9k9bFekx/V4tx7NrFNzCadS8XFmO2XGETqikjr//8tAjNbhDuIv2+gtzIMTkoQB0R8rHPKY8kPwKqWBRQN612nzZVluoyiF7Ka1B37Y8GdjUnH1fPIvHr55eIQM194eUpi3CjZjFToIQGygl42fQFt+V4NgAc+Fws+YJA5RhqpW7yAi7py7wmphfJetfKhzVgkEzuGduy1o7T8cw+DBqkIU7X825K3zEQh7zzMoZMswrqqqQrT+SgebdK1z+hNu7zpTPBsXHo3KNO0FVY3dKqpOadWycHwd8GRl5G8/ugnMK8kjpKQ/+39t7QYgaLz/yfcemAOJ+zFmQGvdUM9HNwxaO2RanC7QuP3ISaNyS5f0CWtJHgmOWW0pynSoJf5TI7Wd8vIEhWkdvKVj6cYLAlknMyL2aiINGdIWBZ/BGu31naetDqWvQRhUJkCKSsnvm9Ym6Tsa8Y44dTz81E2M4cDUELqIn3WeoQmbDFN4h9ay3FiV/no0003tH6RMMFxhz2hZYsHxD59XpH1PqVgkYXqDXZetNzY/XY+aVhqcmaT6TO9cfc1Eq03oBdJP7+973HyDw4Z6yECZ/sgLWHcEf+HdJnWGpuB5sad1+P5VHd3jdiWvXIPLkmRQDips1miEscL/afLdOtOOnRy7f9y26bUJWKHgtvXUlkmmgaeRrYAD+/xIorPqrUnait8Y9u3Qr5CobQNjXfqt/NyHzFWwn25fmYWPoCRMlih7I4jFUIvjfYefr67yQ/wFbL1DQGbf29mK4v2iLjsrwpX2IIuSl3p8AiP4Be6eWmyZTgdOZA0Cp6YDKy3t3Wg9a431/P6uSf+9Ws1sPI6rEDjFLVe7ssvJNEFWmiAd3c8S9dRuCcguQNULArl0ENidiQQ5aM89BiWhht/dgx9RPO9goXbk89hJS612TVzq2AmFI9+NCZebqGxx4El5p0fWtfHyVbl2Tzyk5NKilovJ7GmAnDfc0C8e84Zq8Sw9YRsbHAC2kTtEPEBslyiYbY/YNxOreq5upc7wSS3iNtaGTwF4t7HSQsrW4lIcl+aaD2QU8S+gTRi5x3oS4X9OC0rRf0iYvy+H+oXEPpEOXv71b8npVljSoF262cxWJOCrNHIS7rZxqYeNNFk+5nFMfx40to2JwbCNgWyTDolJS973kkkKQfk+E4n90qffeGW5XApvSygiY/27bOedpNzRyux5QxgB8m261VPB/orDf+0JuMrlLe+O0bsDUW7jYGaupv2JYpb5VcPw2bBKodhpVk9S/+lPVCOPVif9Rd1JzTdYV5lWcJ+GI1X49E31QR9jh3tBmPkJhnhLZoT9qXdHUsnfqy5kAgnEHOPSAbaO6osrHGJ9y53tIQaQrPt62wQafvU2i3KVrRIAttW0ypdWxJmD9fBn4MwGMIxi9Wa40+fdGmUwvGEN3gZxT70rVNu8RtNuIAvdvHIuGCt0CgOAje0e8/4KExrMUzzLiBn47EZuO6R19pjx+Z0so7VfO7k5iibt97R6ZzFg6GTkUJOuYLhbtpkn8LLJGsge6h9TWy1O7EyElAuSkyvUQ6R8WExh/6rqAWMACBVxKsWoxL1TGQVe3Xf+3wZIj67zqqn/uOIkUHg3bFvoZ+cKdbyNHQ5jeSWORyCpw59ONt3ZHsY2baDk4irYT2dEZfEZtWZpHH3fURR6kPOPjZuB9Z+N0X3luZwZStvZPPkw6Z4lnRWSQNCY7Izv0fcXDeapXIFMjLXxITriI41kl2KXuzACRgkIpG7HaRpd9kzS3vwZ8Cwe+dl5Sa+Z57CgiZuiak6akhcPe7oUqwBUsx0t6gV8QbHWA1AvZVlrOLVedzFHIzyK/lwTAMU0fuBw+Jrxlen0gou+SkonR625bXs5cVIZ7ru+brILJ9T0DwwHimzn+T6inATzzvfdYhoSunvad0TEVQk4IIZUH5IAE0Te4suqbvnB4fEjoCRiANFFxGM9W2oAuw4EJmOBGETX7+3ZA2HhzLhtgk4zYcP+u9/0BxFPXcswYeloQx+omy5droiIqejYLxoQRO1HFLmUekXvJ4/6tdUHNLn1QTAKeB2ELyngLn9Ydi9IOZishf2fNoxZvydQWt4pxRywvgHJ4KBjStMzQeHXiI9MRX65MIu10pIGMyurrT6PEbhSZOwfeD0ncvRdjQwx34z4/ifwdCFvDddbng/78nu5W8vhK88STurbxgv+jK3uWMB9awCLTrnJ6oS6tGccQQj08Ja7kOy00CM3J5SlvTrVs4ryi8C4FlfY+gHZQ30OLRS6C1TYDAOd38JvqMFYekaACxKFE20LeMnVEDISOcLfk/TQryxd8WxEvsxpin9QaRBQBI3/T0amgKJUoQ3NKszGwoAhG0hyfoLZ7EyJKwVlG/VU8b7TKJ+BfEQWYndRMm9eSh9jkcC++8f3Ax32Q6rvIk2IsVUvWl1oMBZlgA+phA2niTHpG4oj9HZYfvTep9K90mPrDiqw54rzI0rACPiNGYwLK4H5c6DChu5tveUUcfWaE/Z6N60Fkf+6guKUhS2bgx35gWmhUe4DPABMCZ3r7gdJljhDJi4kbiA0RBfuAyfsePztKHO4mFqmOHw5Xp/0UDfid6FZSx/n3HpIGoFNabp49YMKCoJOPQhMyTW7LYrQ3gcCffbbMsfPT1dSF6xL1BGl8b8UPmk/7CLF4j3J/CoqPHU1tMODgsNWi3bIrLcjGAF+BcPQzdqePpyvjpYpmPIa07/OR4CNjMXWSIQd1u5mx/ILT/hpCMy27GKhlQjRX+N+m377AZJARzKe0WXSjPzchAFpYfCipqIKDg4uWvAEhb/YM2arbMGAfexBcoJvXie5OIGUSCeRKo9jrfEInVGuQZHCIZXmM1s5dFQmcGqRUkMu5Hyl1M2xWt0mjOnsYEdprAlvIKpsIctA6WXLvz9e1kZBwxnzywhDoR70qzporQ4MAU23LhhpbaYzLS+WSFi4+9lsB9cSgW6RL5VuKv0AIOP786RUQIU5XJu97HgQqvrIBmI/AchHsl9hKvFKB0Ove9/VLquwekv4aIAq60zbBMJsQT3efSvURPF93Tvy9r8V/u9zc+Uv6Th8P/dPWf02Kfn1bOJO/xDBXJaS9JaFY5lMfDMjx5HnHu9j+5xueBXfBPMs0+B7/sZCuQdpKtgcGc3Tg5M0W2bZraxluEdHEEkCC+HJgz9khdcviD2LjgisI+1I+Af4X5JmoYs+r76H+RfN1is3cdDw0/EfwNooW7r7mQETF46URhDq+qOfDCdqGmRMoImjSo6iZsQ5q8smO5bo/mqbuNGv/DWG1OXL3y5lb2cmTim+MxKK2ltsvxeyVsFjvVxNPO8MI4shfhHb58g5V2UXXP9uvzMn3+iI/Lvd03y3mz+gw+fR9FI91ZrSKxg6P5NEIuHDWTMvLVpBFgC5ZTvkr4Mk+u4rBij5ViHcAmkf6dYmJD8tHQcN+kZZPEnWIyGCRR1CcX9I0G9H/e5Hj51DHVbpRsvaaLD9JVgF0d1xWr2yiDN5FDMytbOdm8Vpd14qpAQd03ijCBQmQhPOP5EfHUAquE54ZElCFRr2EwuEEKH3ehKDiEFZWD2gKCrpD5t7VQpwM9GlrJVud6gKIPOnap8WgRWItoylvoKS2337yAAlMDrAgzIp9Ssbl+VWWZ26l4TlJjq8dlxG1hM4eCHvJPgxRWuoz+bGoYy3obWIekxX/NjgSh3gdqExXIbgR1a9ADW49YAARkLKek0LL2y3g3j1gH/JwlUTkA/MO5Fh/p9NvzZ0MQikXtZNAAAAASYRXmRC2SLjmKZ/vXJU9USGBFnKbTSEKkiZDukbGW14t5NwAAAACMjtJAcpCqU6Bywi/NQAOhl0drP+tHXyUgIymy9P4fgK1CwW2HD1FAct4Q23FYAzm4QxmK25PZOgOLtD079lq8pN+kHqNHRNbC7LZCoUjMZNaH9jA+FX+eh4u49LD7VZ/Ft9zQqMjdFJrdFARususSCglAAAADRf8KR1+c5G7Y9CH5V8jW+DvFjfPnK9Gy34mK/BOXicccsokZ2s9grPwYel8pdljkRS2mYBGXbTLZIu0803/U/Ln+p1RB7f9DKAmaIPngEAyitOXyb8kww4RUyjliX/Omy9WiNEZLiqzBFD7eZRAj/tx8A7cYbhbZ2Xgw9LXKn9Oj18Sv2lYdkuajDsoM0dpYfm2jHG7E9+Hg+/FziuVbxDmLnzcABg+KeZDHOwpdrA7U8eZYSy7QrpXNI775CPFzcCeNqHcUYzLL6avO2tWp38H5AQMdODc+uj/9NWClf4+t4eDIMFGAwqeVzX72hLAiD+ZQH16CytWHXO3I9cYSPeP/E0e4bI9C4aXwK8Nqdm6SNggC8quBqPmOfiubc3wYvdInt/hr7UTRoLmWE4CvhfC4yMGBZf68b+Kz+v6QDd+aEfl9e1G3bMIFCyLFbY2PeUVmrwDnh1n3/XnKhccLsMD9j8rSWbAT2Vnf5FCcP2VtUr23n2T89sQjomy7s8Y1/JeSSn4yzsS5p+dR2Rpstl1HsHSxuG/+Rc1zzmYPQ7JxYfZGFnN1WdHfA235NPnsuSSFwElh3ExXie/gBed6o2hEYx1x7xNHwLtKV0xyfDCyDpDbH///AJoZ7rzWSnQZx10Ojtk3xsGvOq77PIe2jsJpnZgub/CZ1VDyJPcyb+L2DfP/Cjij6BLiwYtwwQN+EpBFwr7zx7GhZtqYZTX/bfwWPfRMJTHRzX2fNP2Pxye9YrQyVc/aqumX7Ja3Zkx/kDUrj4XpTwskEpB2zf+Ot359wnec6q7Qb23ZpRata6jJuSg9TkRf3/FyH4U/FWRnXcWJY/7m7OsJhPpF/OjHu/y3IRyVWkRJ7LCnQu5lUGOqcQxwleH4GDDr+PeB7Ner+CH+BG+OZbJWEvRxjsGnCS6HLUkP/afv5i7xQiwTPkQFL4jmZaaFFq/+Vt/H8+obHw3WRKFiU3JfNcbSrR/3INQ83ktdZ2Di7Hb+IweJbYwJVfENe7CvqVWkYSTYstDwiaOmVtM0GKNCJPDUGJ+EdNw3XCIc42nWQityjLuzOXT35LSxhefp0i5r6bL0wOXWk64+e92sVC99rce/hu7wOR0rpb0Zh+/655sulB7nM/n1i1yq5VKF/hZ6nWVE1lcdfgFbcCSEtUu/qg3tgsXkJ9CbVHhH7jlpNFqhxhMd2CehfIR4vtz8R9m3tj8vw4BL4JhseZA90ORE+gCnmP10j24bC/jUDaCF/ykYsFeQGEFrNxuE2m+HzH3Mclv2fi9irytWHaxz3HFzIfeIj5sv14Xw4E/3hbsLdYT9/X16A4EJDJ7MHuMHfW92Ich3pktK5/PQ4DNdI+Zf7TT7acSeBGdR/VX+YQW6zBzcf02bFog/kKN7g5fQzJpQMoH36nRsyuMqiMS1VEZyCxFMX2dfTyaoysR3Uped2NNEmSpGpG920f3kTfhn9G9r3d/0zcmTdmsw7nwD5H4MHwydl0CPjUyk+K6ew7jQOQLSROW/g1vTgAUT8cKhOFhNfuNHozQj18nNdLtklcgBFzhn7As1x5O7JVFHG01OpxjOKmhB8t4X5FJ7z7X/inkTujTRevxA7gIQY2TdpeNqlkcMTku7jAf0pJv1m24592vZi3l08XtNQZMWzMbyfJVtjlI/geUZ0T7zVcLyI+f6eFaSFzQc3zQat+9FrDIWnqPG0OwrC/oDpQpmjwqinoYNPm48tRpXue6YxKnQQ0BJrS8VBUNIipmD3lCkWd27IaZmEQandwKVIPJl+d5mfRHzc+eRBVbv9QiS8rHCSCBJ6VBKR64/1fnlRNjjU3zF/7cUqBbDc//c/N9mctBR83mMO+KaR1AVo4d7Ecqrh7SjdIVBMHiIosqlgAImY8cyuS7FUg9gYczV/BcS3Tpkp0uAdi1mln0BO0+7x7WrCRqU0ddXAU4He6Z1Pd6fKqvTnJ1lf5nSy3YEnKqC9skY03qyWi8OAWRUNKh1mXLhk1w7SvL0sThdknOMSxDn/JN9uTF6Y/KvQIz3yf+R5tV3CeWcXXS6pi/0PftBUiyFd1KuecGHjCblM+n4YXjFHD5ucBV/YkQ9mwRhbH+Cl49JRW2DjwIvFYfHNC1t2WyE4/pQn/IhVO8Nq6cUxuZ3OJjEWUeFqdZBHSwmf7ns9+thg12ERaE6n1onBytlqE3Wz4FJSK4yTHLpll+r/YDTmoqRp0JNmiHqNgMg0Pp4178rY+yAD/IKDxDb4anGpIDxKZNmOFBNeASWojGUipJsslRp+oCz4LrgvB7Uz4iwFPtes2EB017tJQbZFeXYklEm5TLHD2wAlAQ6S1jYUrd+MmCtSRiCYhpHryPHX2mU+xWPY73eNCibMPCXgOgoLrwH1S4NfjEAJAc/+PhsCWnmma2FtGfM+wAF2fa7LanBodAbc0l0iuaGxJDrlRy+RYuy9WChU2s62fKlW7UJ0jv9ld9uWOeUHUZrrW8ziY7ZAeJEa9SRzv78u6JGYv5rWeO1OEVGUeLhLlWU4uN+kG7+o5oZ4JP/HW0BnzO6tOM1IBHipFYsaIO3BMAQG6KVWUgHj8f1oTClhga9qsJVRlSfvCSDfR44QddeGgAmitXO5fPbipWWSUDWbZZI73qvJRSkxOH5ZU02i58eYyTiOLuBGMf5EhYgsxShmMCI4dqAYHs9sSH+Og+RSSjLJYCKgBu5RVWyeXszQmjqW7pEdSy20oyiquiwvy4GYlUUITqcD/WFfoBBqFRqisrBTMqxHWuB3U6NQv0Kh10+AhETtMdal0xXscyLPCwQj1xSP7ZFFBRQ+T6yu2GMBtxioLNaGIodY+6vQ3OpGHPHzf4jp8kR5qNaxv6k4fd6nwJMMb3qyLVuccferPyV3+hJErI0cy2MCWXxQgfn3Q8EYDRR7VfIiQb1UyXifJrU4UwHavVOY9QFlSceHOY3RmExxuN69U/AcVFJbYRKTKZwTvhtOt8PQdh/vloSMYgWnHh6JBSiXf0Hq4BZ0rysIOSPETTm63UiS1DioH9zPKXhLc8ify8Rbc12uN2fCCAEAsJhFi0shGniSgTaHDxXdzt0xU3e5MO7OkC/Pd6iH7xs2tF0lRevAuVc3EVlAXe4MPjTPFqZRuE88Wwm/6gOfnCA+/PXMeSlvBDXqKD97HXz42UFOm4ih3pGaN+p7Wl6zE+zD2ABWdx7CE1XY/WprEqTGlWEPVHZxdr9gmJteaDLqRXKiDKF+lRL4TiUDPax/fnXXuBMB0N5lVWhLz5kxIWujv9fZirwRRVaaCvWuTvs5TE9jXWEbqGXEcoSm/6ddJgd/zYLuBgB+oOqngnfV9IEEyUt1Ei3R+M/CT5ik72Sy3zpDPn0ixlmnZY4ITlUro/LVkkKHHAGcz3311zy8BzhGAe+bagzH1jekGhqXbpIK1SZl9XuHPwCdvDt5kRWmaxThdKvOqNEljpRgMvnPdmhfKdLs1wqh/9JO7YHKWbW0ZupGheaLTpOqpcgFyk/YhdHXYhsqnocfRB44FHVk1dpW2JTxvB5QKMWWBCgaKAjFbquq24lLxpYiA1nwkrufBgyFDFfXlJAaHijaX2thxOgNXG22bDEqvlfaTLHkmnFRYsIcEcM++Ov+sRdbm3NkWPSD83hmKhhHoVYz7WKbjAbcPXWozT7t0nNVDLhzdH1VWRemQlx2trB+nw8jvQ5gnGqtunN8S6HU3QnmmyQ1li7LH6u0rJwbAhP6UzSH43nrsJACXLInndIr1DabofAeUlHdS2Ex9UYPLM4XIphHRLQV7mZPNftSMY5VLBqcIdPv3EHN24ZhKd9VsG2rnOc7sagW0JKAgpECxiWnk4H0FPkH+F5kesuY+J8Rv5OuxF9uViqEcR/7qbs//celm5GoxzWgPQR7YWiB4YDj2UJYrYwE/Ivzh92zask4ZF6AgHvumedXL6QJlaqmvZM0emErugcggaoDiucYRPDu8bP5uk/xaIpAc0ZCJne0hQK91npLln2qTZkQqX00Dw2cYt8EAj6kwrXzWuT/wzNz2jvG/fNW4RZtstARqfg9PtU1TDuLTKqRes4lr9vFY5A2McY4/OQ/izDHPgCT4C0GP3uq+f7qCkqaNIskGwgkRblHlwCLQkYg6PXzgtw7aoJyaSTSfFk7alGNlBqG6qxCxYuReZ1YdVC71kg5/LTRRkJefTLeKO5B3uuS7AKJWfz5wJs5nYWqvMJLuKMr2IInilSTmlDdAwM74gaZL/YGOirb81oCeNL/K4fWJFNUG3PUruEPC+IjPyzu7IO7DJi+9v8nZlHi7LUOlmSFX+1lEHDyh0XPa1ixOIEEVmdYKHTyTV3oqrygpSet6wkdd8o5jhbaQyP+yg2yscLNvmLZPougv7f3EKtAWjmJKrasoAtnkJ3klt4arqHBmIuxI2YD6rbArMq3LdeiTMYgrMIJFRUWl8lfpnR3PZcPEgnQ/owtyt9ENAtCv7DyEkPpQsuor/EovNHdQ15p67K4lW79MhBI/4eFgbf/i1xaV3t/KFjTaQb/sE/nYlhs8ehDDTq3Qk5F0O2GUDxVz+O+v39abMhrp9ZXubg8ALtFnSwcDZdJfHAK7vKgObCcayD92ho9EwE3uNlWRonYxXc+L4GsC4JUR/vpXXdnK1ih+KsxX4AgcUM2G/Ap2/HII4yUHGe9TYGIzgI4L/VtWyDGcV+VxjZ45vfZvnFUPQKhOgSHKTdFs0ax+R+ZFyddl1bXAAXo1EdPyUe17WHvjPP+OniRTDdCQzdraTuYNdZnxQQwOH5EcNdxSgV7ztK9Yc2f+vr18SHg4ePfyIjMGNmn+UGhVwJCX2SMO9u2yyZ1+gPhA7jqW3tGF7PPffV7Xlq3OWEM90ujTlKdr23MUls08ueQl68E1FuaErL6bT6cM1ShfRN1wbXKQM9LpN8l3HS0b/LyY5A0q8b8lH3des0iHZ50uFS4v0yQ5tlIcpQvi9FXz17tE6e9pFG6FscWKAZcI+dfTqhD4iU8Nk2Omxb+oNQ3MkUz6gMEQ04k508L0hYZqsNj1lIuh/9+Fm8HafjiHpA7l5yiYEr6N2H/6ucfdIWXx266RzUQeB3Cv0Y4oVkPekFDXVTo2maET7aalzIgdGoiUlaXwnvdzyPnZZg/R2hS2jgB0AQvfO8WT0MTRxAAZXuinJxrsS7rGYUp/LxbiUrhbpT9wlNSxcQO8gqlTqtXWRgMrYLQR8RQO1Y/6C8w35pJ3DT+rUFKNgiE2F0qw441M8vqWVs3fwGY0ErYqkmFzjNQqOccTQ4hzSSWneuRwcnL53YE5VIZ72STG0id6AAATe9224Am+0AiFidQSVWy0Qn3hITlQPmwDpJUVCpAsexyQmYGcLv6pp00tRdyXjez7kARxA2tbE3qhdQQJYfbIvmPkJeQdZL3NAArYgT1ieLoMMInpDitSkR6JBF4xWoy/V49LWFmayE8Gm7lyi6HOZA+hDbsQUvBoJLi537Q8t2jyBDi4O1UQp13ofVSIIUICqArsIFmn9dkpTARaw+KVZvlg/YSvmiqHB2wyUEMWtXEeRhOiRtxOAVsDFmsFh0uHA8x5Gjqr1pltzKv+nKRcAAacik+phIITl5Xq/8EO4Nm7AYPDAAAou7EbLDqgDfzP9UEsNUP9hrP20/la0kcCvQeOYs5/NEATnScZv+Lpad0oUwleV3E2/5B2bKYhMmpe0eYKhzdGGQBOTUXGW6HABa5EbTD//Gu/FhrxH/AFtTX/JvdLkA7zwoYkfoRiEE1yzxCd9KJCHnSstTZ7jpxzuJwLfqhhk+oylHTzXeRk5v/Tpu8LaepqwXNtI26d/b8LDegx/p/WPmSFHVsFEgG2S+/zmd4fh8zdJCjf7AMOfifCt8lDUBF2Xc2UX0e6gVl2Q2fSku2kR+h0zp1Yu9j+VUMxmFSG4m3yh/gZLwA6gR2w9U9VgUpyOUMq0KjGJh8utzuQBeeUW5trIoNYLbr/MYOjjuS6dibDJGCE24f1A2cQccZnzCLyprJjc5j6xxTgXulAhGMuYrkkCk+MejW/o3Z3Gzo9Yl5bzFm1ZdztWX+Hqgd97QL3HmBs8EV0RaFKarcUQf1AjquEnxUYRf+RUmYH7hkFL4GFP2ZMYebhw8R154+BTn3Rvva3c2bnofxyh7hx55+1Yl5rUbnAHwnAc3y8pY+tCaQ/SPBI1+o2fhO28NajX8I3YXYzBAPWPE31M4mKs0aV8CAnN4e+Yf569JoPghp7/pAAAAA==" alt="Tes Kaku Kuduk" loading="lazy" /></div>
              <div class="visual-caption"><strong>Kaku Kuduk / Brudzinski I</strong><span>Fleksi pasif leher → tahanan leher atau fleksi spontan pinggul &amp; lutut.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Tanda Kernig" data-zoom-desc="Fleksi sendi panggul dan lutut 90°, lalu ekstensi pasif lutut. Positif bila ada tahanan/nyeri di otot biseps femoris serta fleksi reflektoris tungkai kontralateral.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Tanda Kernig" loading="lazy" /></div>
              <div class="visual-caption"><strong>Tanda Kernig</strong><span>Ekstensi lutut dari posisi fleksi 90° memicu tahanan &amp; nyeri hamstring.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Tanda Brudzinski II (Kontralateral)" data-zoom-desc="Angkat salah satu tungkai dalam posisi lurus (ekstensi lutut) dan fleksikan panggul. Positif bila tungkai kontralateral ikut fleksi reflektoris.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Tanda Brudzinski II" loading="lazy" /></div>
              <div class="visual-caption"><strong>Tanda Brudzinski II</strong><span>Angkat 1 tungkai lurus → tungkai kontralateral ikut fleksi involunter.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Tanda Lasegue (SLRT)" data-zoom-desc="Angkat tungkai lurus tanpa fleksi lutut. Positif bila pada sudut &lt; 60° timbul nyeri menjalar dari bokong ke ujung kaki.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Tanda Lasegue" loading="lazy" /></div>
              <div class="visual-caption"><strong>Tanda Lasegue (SLRT)</strong><span>Angkat tungkai lurus &lt; 60° menimbulkan nyeri menjalar dari bokong ke kaki.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Tes Bragard–Sicard" data-zoom-desc="Dilakukan seperti Lasegue lalu dilanjutkan dorsofleksi telapak kaki (Bragard) atau dorsofleksi ibu jari kaki (Sicard).">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Tes Bragard-Sicard" loading="lazy" /></div>
              <div class="visual-caption"><strong>Tes Bragard–Sicard</strong><span>Lasegue + dorsofleksi telapak kaki (Bragard) atau ibu jari kaki (Sicard).</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Manuver Tepukan &amp; Sentuhan Jari" data-zoom-desc="Pronasi-supinasi cepat di paha dengan kecepatan meningkat progresif, serta sentuh 4 ujung jari berurutan dengan ibu jari.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Manuver Tepukan dan Sentuhan Jari" loading="lazy" /></div>
              <div class="visual-caption"><strong>Tepukan Paha &amp; Sentuh Jari</strong><span>Menilai kecepatan, kelancaran, dan koordinasi gerakan cepat bergantian.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Manuver Jari ke Hidung ke Jari" data-zoom-desc="Pasien menyentuh hidung dengan telunjuk lalu menunjuk jari pemeriksa yang digerakkan ke berbagai arah.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Manuver Jari ke Hidung" loading="lazy" /></div>
              <div class="visual-caption"><strong>Tes Jari–Hidung–Jari</strong><span>Mengamati ketepatan dan kesimetrisan koordinasi ekstremitas atas.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Tes Romberg" data-zoom-desc="Berdiri tegak dengan kedua kaki rapat dan lengan di samping badan, mata terbuka lalu tertutup selama 30 detik. Pemeriksa siap menopang.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Tes Romberg" loading="lazy" /></div>
              <div class="visual-caption"><strong>Tes Romberg</strong><span>Amati 30 detik saat mata tertutup; positif bila pasien goyah/kehilangan keseimbangan.</span></div>
            </div>
            <div class="visual-card" role="button" tabindex="0" data-zoom-title="Tandem Walking" data-zoom-desc="Berjalan tanpa alas kaki dengan menempatkan tumit langsung di depan jari kaki (heel-to-toe) sepanjang garis lurus.">
              <div class="visual-thumb"><img src="data:image/webp;base64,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" alt="Tandem Walking" loading="lazy" /></div>
              <div class="visual-caption"><strong>Tandem Walking</strong><span>Berjalan tumit-ke-jari tanpa alas kaki untuk menilai keseimbangan gaya berjalan.</span></div>
            </div>
          </div>
        `,
        subChecklists: {
          gcs: {
            label: "1. Kesadaran (GCS)",
            items: [
              { id: "g1", text: "Meminta izin kepada pasien / anggota keluarga", sub: "Jelaskan tujuan pemeriksaan dan bila perlu akan memberi rangsang nyeri ringan." },
              { id: "g2", text: "Melakukan pemeriksaan terhadap respons mata (E1-E4)", sub: "4 spontan, 3 suara, 2 nyeri, 1 tidak bereaksi." },
              { id: "g3", text: "Melakukan pemeriksaan terhadap respons verbal (V1-V5)", sub: "5 orientasi baik, 4 bingung, 3 kata tak tepat, 2 mengerang, 1 tak ada suara." },
              { id: "g4", text: "Melakukan pemeriksaan terhadap respons motorik (M1-M6)", sub: "6 perintah, 5 lokalisasi nyeri, 4 withdrawal, 3 dekortikasi, 2 deserebrasi, 1 tak bergerak." },
              { id: "g5", text: "Memberikan dan menjumlahkan nilai GCS dengan tepat", sub: "Sebutkan rincian E-V-M, total, kategori (13-15 mild, 9-12 moderate, <=8 severe), dan edukasi keluarga." }
            ]
          },
          patologis: {
            label: "2. Refleks Patologis",
            items: [
              { id: "rp1", text: "Melakukan ekstensi pada jari tengah penderita (Hoffmann)", sub: "Tangan pasien rileks; bertujuan menilai lesi traktus piramidalis (UMN) ekstremitas atas." },
              { id: "rp2", text: "Memetik kuku jari tengah penderita dengan ibu jari pemeriksa", sub: "Petikan cepat ke bawah pada kuku jari tengah." },
              { id: "rp3", text: "Memetik ujung jari telunjuk penderita sisi dalam dengan ujung jari pemeriksa (Tromner)", sub: "Pasangan uji Hoffmann sesuai daftar tilik modul." },
              { id: "rp4", text: "Mengamati gerakan fleksi pada jari jempol, telunjuk, atau jari lainnya", sub: "Positif bila muncul fleksi involunter; satu sisi saja sudah bermakna patologis." },
              { id: "rp5", text: "Meminta pasien untuk tidur terlentang (Babinski)", sub: "Edukasi: kaki rileks, goresan terasa geli ringan dan tidak melukai." },
              { id: "rp6", text: "Menggoreskan ujung palu refleks pada telapak kaki penderita (tumit ke lateral ke medial)", sub: "Dari tumit menyusuri sisi lateral ke pangkal kelingking lalu belok ke pangkal jempol." },
              { id: "rp7", text: "Mengamati dorsofleksi ibu jari disertai pemekaran jari-jari kaki", sub: "Positif pada dewasa = lesi UMN (stroke, tumor, mielopati); fisiologis pada bayi < 1 tahun." }
            ]
          },
          meningeal: {
            label: "3. Rangsang Meningeal",
            items: [
              { id: "rm1", text: "Meminta penderita berbaring telentang di tempat tidur (Brudzinski I)", sub: "Pastikan tidak ada kecurigaan trauma servikal; minta pasien rileks." },
              { id: "rm2", text: "Memfleksikan kepala pasif ke arah dada dengan memegang oksiput", sub: "Lakukan perlahan sambil menanyakan apakah terasa nyeri leher." },
              { id: "rm3", text: "Mengamati tahanan, nyeri leher, serta fleksi sendi pinggul dan lutut", sub: "Positif pada ~80% kasus iritasi meningen; kasus berat dapat opistotonus." },
              { id: "rm4", text: "Memastikan pasien masih berbaring telentang (Kernig)", sub: "Minta tungkai rileks sebelum ditekuk." },
              { id: "rm5", text: "Memfleksikan sendi panggul dan lutut hingga paha tegak lurus 90 derajat", sub: "Paha membentuk sudut 90° terhadap batang tubuh." },
              { id: "rm6", text: "Melakukan ekstensi pada sendi lutut hingga kaki lurus", sub: "Amati tahanan dan nyeri pada otot biseps femoris (hamstring)." },
              { id: "rm7", text: "Mengamati gerakan fleksi tungkai sisi kontralateral", sub: "Positif bila terdapat tahanan/nyeri disertai fleksi reflektoris tungkai kontralateral." },
              { id: "rm8", text: "Mengangkat salah satu tungkai lurus ekstensi di lutut (Brudzinski II)", sub: "Fleksikan sendi panggul secara pasif dengan lutut tetap lurus." },
              { id: "rm9", text: "Mengamati gerakan fleksi involunter pada tungkai kontralateral", sub: "Positif bila kaki sebelahnya ikut menekuk di lutut dan panggul." }
            ]
          },
          lbp: {
            label: "4. Nyeri Punggung Bawah",
            items: [
              { id: "nl1", text: "Mengangkat tungkai perlahan tanpa fleksi di lutut (Lasegue)", sub: "Jelaskan agar pasien rileks dan segera beri tahu jika nyeri menjalar." },
              { id: "nl2", text: "Pada sudut < 60°, amati mimik/tanyakan adanya nyeri menjalar", sub: "Positif bila nyeri menjalar dari bokong sampai ke ujung kaki (radikulopati/HNP)." },
              { id: "nl3", text: "Mencatat hasil pemeriksaan Lasegue", sub: "Catat sisi tungkai dan sudut munculnya nyeri." },
              { id: "nl4", text: "Mengangkat tungkai perlahan tanpa fleksi di lutut (Bragard-Sicard)", sub: "Konfirmasi apakah nyeri berasal dari radiks saraf." },
              { id: "nl5", text: "Pada sudut < 60°, lanjutkan dorsofleksi telapak kaki / ibu jari kaki", sub: "Bragard: dorsofleksi telapak kaki; Sicard: dorsofleksi ibu jari kaki." },
              { id: "nl6", text: "Mengamati mimik/menanyakan rasa sakit menjalar", sub: "Sertakan edukasi ergonomi dan red flags cauda equina bila positif." }
            ]
          },
          cerebellum: {
            label: "5. Fungsi Cerebellum",
            items: [
              { id: "cb1", text: "Meminta pasien menyentuh berurutan ujung 4 jari dengan ibu jari", sub: "Beri contoh gerakan terlebih dahulu." },
              { id: "cb2", text: "Mengamati tingkat kecepatan sentuhan jari", sub: "Nilai keteraturan, kelancaran, dan kesimetrisan kanan-kiri." },
              { id: "cb3", text: "Meminta pasien menepuk punggung tangan pada paha", sub: "Bagian dari uji disdiadokokinesis." },
              { id: "cb4", text: "Meminta pasien pronasi-supinasi telapak kedua tangan bergantian di paha", sub: "Pastikan kedua tangan aktif bergerak bergantian." },
              { id: "cb5", text: "Meminta meningkatkan kecepatan progresif sampai kecepatan maksimal", sub: "Terganggu (disdiadokokinesis) bila gerakan lambat, canggung, atau tak ritmis." },
              { id: "cb6", text: "Meminta pasien menyentuh hidungnya dengan ujung jari telunjuk", sub: "Minta fokus pada ketepatan gerakan." },
              { id: "cb7", text: "Melanjutkan dengan menunjuk ujung jari pemeriksa", sub: "Amati apakah muncul tremor saat mendekati target (intention tremor)." },
              { id: "cb8", text: "Menggerakkan jari pemeriksa ke berbagai arah secara bergantian", sub: "Uji jangkauan dan adaptasi koordinasi." },
              { id: "cb9", text: "Mengamati ketepatan dan kesimetrisan manuver jari-hidung", sub: "Deteksi dismetria (lewat/kurang target)." },
              { id: "cb10", text: "Meminta pasien berdiri tegak dengan kedua kaki dirapatkan (Romberg)", sub: "Pastikan area sekitar aman dari benda tajam." },
              { id: "cb11", text: "Memposisikan lengan di samping badan dengan mata terbuka", sub: "Amati apakah pasien sudah goyah sejak mata terbuka (serebelar)." },
              { id: "cb12", text: "Meminta pasien menutup mata (pemeriksa bersiap menopang)", sub: "Berdiri dekat di samping pasien untuk mencegah jatuh." },
              { id: "cb13", text: "Mengamati keseimbangan selama 30 detik", sub: "Positif bila goyah/kehilangan keseimbangan hanya saat mata tertutup." },
              { id: "cb14", text: "Mencatat dan melaporkan hasil Tes Romberg", sub: "Laporkan apakah positif saat mata tertutup atau tidak stabil sejak terbuka." },
              { id: "cb15", text: "Meminta pasien melepas alas kaki dan kaus kaki (Gaya Berjalan)", sub: "Pastikan lantai tidak licin." },
              { id: "cb16", text: "Mengamati kelancaran, lebar langkah, kesimetrisan, dan sempoyongan", sub: "Termasuk penempatan kaki dan langkah tinggi/diseret." },
              { id: "cb17", text: "Mengamati saat berputar dan jumlah langkah untuk berputar", sub: "Langkah berputar banyak/goyah menandakan gangguan keseimbangan." },
              { id: "cb18", text: "Meminta pasien melakukan tandem walking (tumit ke jari kaki)", sub: "Dampingi di dekat pasien agar aman." },
              { id: "cb19", text: "Meminta pasien melompat dengan satu kaki", sub: "Terutama bila curiga hemiparesis (catatan modul)." },
              { id: "cb20", text: "Mencatat hasil dan melaporkannya", sub: "Edukasi risiko jatuh di rumah dan perlunya evaluasi lanjut bila abnormal." }
            ]
          }
        },
        cases: [
          {
            title: "Kasus 1 (GCS): Pasien Cedera Kepala",
            prompt: "Pasien kecelakaan membuka mata hanya saat dicubit, mengeluarkan suara mengerang tanpa kata jelas, dan menarik tangannya menjauhi rangsang nyeri (withdrawal). Berapa skor GCS, kategorinya, dan apa edukasi awalnya?",
            focus: "Skor GCS: E2 V2 M4 = 8 (Severe Head Injury)",
            steps: [
              { label: "Minta Izin & Jelaskan Prosedur", detail: "Sampaikan kepada keluarga bahwa pemeriksaan melibatkan rangsang suara dan tekanan nyeri ringan untuk menilai kesadaran secara objektif." },
              { label: "Hitung E, V, M", detail: "Mata E2 (terhadap nyeri), Verbal V2 (mengerang/merintih), Motorik M4 (menghindar/withdrawal)." },
              { label: "Interpretasi Total", detail: "Total GCS = 8, termasuk Severe Head Injury (GCS <= 8)." },
              { label: "Edukasi & Tindak Lanjut", detail: "Jelaskan kepada keluarga bahwa pasien dalam kondisi gawat darurat dan membutuhkan pengamanan jalan napas (airway) serta pemantauan ketat/pencitraan segera." }
            ]
          },
          {
            title: "Kasus 2 (Refleks Patologis): Kelemahan Tubuh Sesisi",
            prompt: "Laki-laki 60 tahun dengan riwayat hipertensi tiba-tiba mengalami kelemahan tangan dan kaki kanan. Pemeriksaan refleks patologis apa yang dilakukan, bagaimana interpretasinya, dan apa edukasinya?",
            focus: "Target: Hoffmann-Tromner (tangan) & Babinski (kaki) untuk lesi UMN",
            steps: [
              { label: "Lakukan Hoffmann & Tromner (Tangan)", detail: "Ekstensi jari tengah lalu petik kuku (Hoffmann), serta petik ujung jari telunjuk sisi dalam (Tromner). Positif bila timbul fleksi jempol/jari lain, apalagi bila hanya satu sisi." },
              { label: "Lakukan Babinski (Kaki)", detail: "Gores telapak kaki dari tumit ke lateral lalu belok ke pangkal jempol. Positif bila ibu jari dorsofleksi disertai jari lain mekar." },
              { label: "Interpretasi Kasus", detail: "Hasil positif pada sisi kanan menguatkan dugaan lesi traktus piramidalis (UMN), misalnya stroke iskemik atau hemoragik." },
              { label: "Edukasi Pasien & Keluarga", detail: "Jelaskan bahwa temuan ini menunjukkan gangguan jalur saraf pusat, sehingga pasien memerlukan evaluasi pencitraan otak (CT scan) dan penanganan segera di rumah sakit." }
            ]
          },
          {
            title: "Kasus 3 (Rangsang Meningeal): Demam & Sakit Kepala Hebat",
            prompt: "Perempuan 24 tahun datang dengan demam tinggi, nyeri kepala hebat, silau melihat cahaya, dan leher terasa kaku sejak 2 hari lalu. Tes apa saja yang dipilih dan apa edukasinya?",
            focus: "Target: Brudzinski I (Kaku Kuduk), Kernig & Brudzinski II",
            steps: [
              { label: "Pastikan Keamanan & Posisi", detail: "Pastikan tidak ada trauma leher, baringkan pasien telentang, dan minta leher/tungkai rileks." },
              { label: "Brudzinski I (Kaku Kuduk)", detail: "Fleksi pasif kepala ke dada; positif bila ada tahanan, nyeri leher, atau fleksi spontan panggul dan lutut." },
              { label: "Kernig & Brudzinski II", detail: "Kernig: fleksi panggul-lutut 90° lalu ekstensi lutut (tahanan/nyeri hamstring + fleksi kontralateral). Brudzinski II: angkat 1 tungkai lurus (tungkai sebelahnya ikut fleksi)." },
              { label: "Edukasi & Tanda Bahaya", detail: "Sampaikan kecurigaan radang/iritasi selaput otak (meningitis) atau perdarahan subarakhnoid bila onset mendadak hebat; pasien perlu segera dirawat untuk pemeriksaan lanjut (misal CT scan/pungsi lumbal sesuai indikasi)." }
            ]
          },
          {
            title: "Kasus 4 (Nyeri Punggung Bawah): Nyeri Menjalar Setelah Angkat Berat",
            prompt: "Laki-laki 42 tahun mengeluh nyeri pinggang bawah yang menjalar ke bokong, paha belakang, hingga betis kanan setelah mengangkat galon air. Apa tesnya, bagaimana membedakannya dari Brudzinski II, dan apa edukasinya?",
            focus: "Target: Lasegue & Bragard-Sicard (Radicular syndrome / HNP, SKDI 3A)",
            steps: [
              { label: "Tanda Lasegue (SLRT)", detail: "Angkat tungkai kanan lurus perlahan; positif bila nyeri menjalar dari bokong ke ujung kaki pada sudut < 60° (berbeda dari Brudzinski II yang mengamati fleksi tungkai kontralateral)." },
              { label: "Konfirmasi Bragard-Sicard", detail: "Pada sudut < 60°, tambahkan dorsofleksi telapak kaki (Bragard) atau ibu jari kaki (Sicard) untuk memperkuat tarikan radiks saraf." },
              { label: "Edukasi Ergonomi", detail: "Anjurkan hindari mengangkat beban sambil membungkuk (tekuk lutut), jaga postur duduk, selingi peregangan, dan evaluasi nyeri lebih lanjut bila tidak membaik." },
              { label: "Edukasi Red Flags (Cauda Equina)", detail: "Wajib segera ke IGD bila muncul kelemahan kaki progresif (foot drop), kebas area pelana/selangkangan, atau gangguan menahan BAK/BAB." }
            ]
          },
          {
            title: "Kasus 5 (Cerebellum): Berjalan Sempoyongan",
            prompt: "Laki-laki 58 tahun mengeluh sering goyah dan sempoyongan saat berjalan sejak 1 minggu terakhir, terutama ketika berbalik arah. Urutkan 5 tes cerebellum dan edukasinya!",
            focus: "Target: 5 Tes Koordinasi, Romberg & Gaya Berjalan",
            steps: [
              { label: "Sentuhan Jari & Tepukan Paha", detail: "Uji ketangkasan ibu jari menyentuh 4 jari berurutan, lalu pronasi-supinasi cepat di paha untuk menilai disdiadokokinesis." },
              { label: "Jari ke Hidung ke Jari", detail: "Minta sentuh hidung lalu jari pemeriksa yang berpindah arah untuk mendeteksi dismetria atau intention tremor." },
              { label: "Romberg Test (Aman 30 Detik)", detail: "Kaki rapat, lengan di samping, mata terbuka lalu tutup 30 detik sambil pemeriksa berdiri dekat siap menopang." },
              { label: "Gaya Berjalan, Tandem Walking & Edukasi", detail: "Lepas alas kaki, amati lebar langkah, berputar, tandem walking, dan lompat satu kaki (bila curiga hemiparesis). Edukasi pencegahan risiko jatuh di rumah dan konsultasi lanjut ke dokter saraf." }
            ]
          }
        ]
      },
      mse: {
        title: "Pemeriksaan Status Mental (MSE)",
        summaryHtml: `
          <div class="callout-warn">
            <strong>Etika &amp; Hukum Pemeriksaan Psikiatri:</strong> Bangun raport dengan tenang tanpa memburu-buru pasien agar tidak terasa seperti interogasi. Pemeriksaan status mental memerlukan <strong>izin keluarga</strong> (bila pasien tidak kompeten) atau dokumentasi darurat.
          </div>
          <div class="grid-2">
            <div class="mini-box">
              <h4>Alur Anamnesis Psikiatri</h4>
              <ul>
                <li><strong>Identitas:</strong> Nama panggilan disukai, pendidikan, status nikah, agama, pekerjaan</li>
                <li><strong>KU:</strong> Catat verbatim ucapan pasien &amp; alasan utama pengantar</li>
                <li><strong>RGS:</strong> Mulai pertanyaan terbuka; gali pencetus (dipecat, di-bully) &amp; gejala prodromal</li>
                <li><strong>RGS Sebelumnya:</strong> Riwayat RSJ, kepatuhan obat, trauma kepala, zat psikoaktif</li>
                <li><strong>Riwayat Pribadi:</strong> Perinatal, sekolah, kerja, hukum, keagamaan, genogram</li>
              </ul>
            </div>
            <div class="mini-box">
              <h4>9 Komponen Pemeriksaan Mental</h4>
              <ul>
                <li>1. Deskripsi umum (penampilan, psikomotor, sikap)</li>
                <li>2. Mood, afek &amp; keserasiannya</li>
                <li>3. Gangguan persepsi (halusinasi, ilusi, depersonalisasi)</li>
                <li>4. Pembicaraan (spontanitas, irama, logorrhea, blocking)</li>
                <li>5. Pikiran (bentuk, arus, &amp; isi pikir/waham)</li>
                <li>6. Sensorium &amp; kognitif (kesadaran, orientasi, memori, Serial 7)</li>
                <li>7. Kemampuan mengendalikan impuls</li>
                <li>8. Daya nilai &amp; tilikan (derajat 1–6)</li>
                <li>9. Taraf dapat dipercaya</li>
              </ul>
            </div>
          </div>
          <div class="disease-bank-wrap">
            <div class="visual-section-title" style="margin-top:14px;">Bank Konsep, Tanda Patognomonik &amp; Pertanyaan Khas MSE (Sesuai Modul)</div>
            <div class="skdi-legend" aria-label="Keterangan Tingkat Kemampuan SKDI 2012">
              <strong>SKDI 2012:</strong>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-4a">4A</span> Tuntas mandiri</span>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-3b">3B</span> Gawat darurat, tata laksana awal + rujuk</span>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-3a">3A</span> Non-darurat, tata laksana awal + rujuk</span>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-2">2</span> Diagnosis + rujuk</span>
              <span class="skdi-legend-item"><span class="skdi-badge skdi-1">1</span> Kenali + rujuk</span>
            </div>
            <div id="mseBankContainer"></div>
          </div>
        `,
        checklistGroups: [
          {
            groupName: "Aspek Anamnesis Psikiatri",
            items: [
              { id: "m1", text: "Menanyakan identitas pasien" },
              { id: "m2", text: "Menanyakan keluhan utama (pasien dan/atau pengantar)" },
              { id: "m3", text: "Menggali riwayat penyakit/gangguan sekarang", sub: "Onset, durasi, frekuensi, pencetus, gejala prodromal, upaya pengobatan" },
              { id: "m4", text: "Menggali riwayat gangguan sebelumnya", sub: "Riwayat gangguan jiwa, penyakit fisik/trauma kepala, zat psikoaktif, kepribadian" },
              { id: "m5", text: "Menggali riwayat kehidupan pribadi", sub: "Perinatal, anak-remaja, pendidikan, pekerjaan, perkawinan, keagamaan, keluarga/genogram" }
            ]
          },
          {
            groupName: "Aspek Pemeriksaan Mental",
            items: [
              { id: "m6", text: "Melakukan pemeriksaan Deskripsi umum", sub: "Penampilan, perilaku & aktivitas psikomotor, sikap terhadap pemeriksa" },
              { id: "m7", text: "Melakukan pemeriksaan Mood dan afek serta keserasiannya" },
              { id: "m8", text: "Melakukan pemeriksaan Gangguan persepsi", sub: "Halusinasi, ilusi, depersonalisasi, derealisasi" },
              { id: "m9", text: "Melakukan pemeriksaan Bicara", sub: "Spontanitas, kelancaran, irama/volume, produktivitas, blocking" },
              { id: "m10", text: "Melakukan pemeriksaan Pikiran", sub: "Proses pikir (bentuk & arus) dan isi pikir (waham, obsesi, ide bunuh diri)" },
              { id: "m11", text: "Melakukan pemeriksaan Sensorium dan kognitif", sub: "Kesadaran, orientasi, daya ingat 4 tingkat, Serial 7 / D-U-N-I-A, abstrak, visuospasial" },
              { id: "m12", text: "Melakukan pemeriksaan Kemampuan mengendalikan impuls" },
              { id: "m13", text: "Melakukan pemeriksaan Daya nilai dan tilikan (derajat 1–6)" },
              { id: "m14", text: "Melakukan pemeriksaan Taraf dapat dipercaya" }
            ]
          }
        ],
        cases: [
          {
            title: "Kasus 1: Pasien Mendengar Suara &amp; Merasa Dimata-matai",
            prompt: "Laki-laki 26 tahun dibawa keluarga karena sering marah-marah dan bicara sendiri. Saat ditanya, ia yakin tetangga memasang kamera untuk mencelakainya dan menolak berobat karena merasa sehat.",
            focus: "MSE: Halusinasi + Waham Kejar (Skizofrenia / Ggn Waham, SKDI 3A) + Tilikan 1",
            steps: [
              { label: "Gali Gangguan Persepsi", detail: "Tanyakan apakah mendengar suara-suara saat tidak ada orang lain (halusinasi auditorik) serta apakah ada isi perintah dari suara tersebut." },
              { label: "Identifikasi Isi Pikir (Waham)", detail: "Keyakinan salah yang tak dapat dikoreksi bahwa tetangga memata-matai dan mencelakainya termasuk Waham Kejar / Penganiayaan." },
              { label: "Nilai Mood, Afek & Pengendalian Impuls", detail: "Catat afek (curiga/bermusuhan atau labil), keserasiannya, dan nilai risiko agresi/impulsivitas." },
              { label: "Tentukan Derajat Tilikan", detail: "Karena pasien menolak berobat dan merasa dirinya sehat sepenuhnya, nilainya adalah Tilikan Derajat 1 (penyangkalan penuh)." }
            ]
          },
          {
            title: "Kasus 2: Uji Sensorium, Kognitif &amp; Daya Nilai di Stasiun MSE",
            prompt: "Bagaimana cara menguji konsentrasi, pikiran abstrak, visuospasial, dan uji daya nilai secara cepat dan standar sesuai modul?",
            focus: "Urutan Uji Kognitif Standar Modul KNP",
            steps: [
              { label: "Konsentrasi (Serial 7 / Eja Mundur)", detail: "Minta hitung 100 dikurang 7 terus-menerus (normal selesai dalam 1,5 menit dengan ≤ 4 salah), atau eja kata D-U-N-I-A dari belakang." },
              { label: "Visuospasial & Baca-Tulis", detail: "Minta pasien menggambar segitiga/segiempat/lingkaran serta menyentuh telinga kiri dengan tangan kanan (melewati garis tengah)." },
              { label: "Pikiran Abstrak", detail: "Tanyakan persamaan dan perbedaan buah apel dan jeruk, atau makna peribahasa tertentu." },
              { label: "Uji Daya Nilai Sosial", detail: "Ajukan skenario: apa yang akan dilakukan bila menemukan sepucuk surat di jalan yang sudah ada perangko dan alamat lengkapnya." }
            ]
          }
        ]
      }
    };

    let currentTopic = "anamnesis";
    let currentNeuroCat = "sefalgia";
    let currentNeuroSub = "gcs";
    let currentMseCat = "mood";
    let scores = {};

    const progress = osceModuleProgress("osce_knp_scores_v1", saved => {
      scores = saved;
      renderTopic(true);
    });

    function saveScores() {
      progress.save(scores);
    }

    function getActiveItems() {
      const topic = TOPIC_DATA[currentTopic];
      if (currentTopic === "neuro") {
        return topic.subChecklists[currentNeuroSub].items;
      }
      return topic.checklistGroups.flatMap((g) => g.items);
    }

    function updateScorePanel() {
      const items = getActiveItems();
      const maxScore = items.length * 2;
      const total = items.reduce((acc, item) => acc + (scores[item.id] ?? 0), 0);
      const pct = maxScore > 0 ? Math.round((total / maxScore) * 100) : 0;

      document.querySelector("[data-score-percent]").textContent = `${pct}%`;
      document.getElementById("scorePercent").title = `${total}/${maxScore}`;
      document.getElementById("progressFill").style.width = `${pct}%`;

      const badge = document.getElementById("nblBadge");
      if (pct >= 70) {
        badge.textContent = "Lulus · NBL 70%";
        badge.classList.add("passed");
      } else {
        badge.textContent = "Belum lulus · NBL 70%";
        badge.classList.remove("passed");
      }
    }

    function renderBank(mountId, bankData, activeKey, tabClass) {
      const mount = document.getElementById(mountId);
      if (!mount) return;
      const tabsHtml = Object.entries(bankData)
        .map(
          ([key, val]) =>
            `<button class="sub-tab ${tabClass} ${key === activeKey ? "active" : ""}" aria-pressed="${key === activeKey}" data-key="${key}" type="button">${val.label}</button>`
        )
        .join("");
      const formatPoints = (str, pillClass) => {
        const parts = str.split(/;\s*/).map((p) => p.trim()).filter(Boolean);
        if (parts.length <= 1 && !str.includes(":")) {
          return `<span>${str}</span>`;
        }
        return `<ul class="bank-list">${parts
          .map((p) => {
            const colonIdx = p.indexOf(":");
            if (colonIdx > 0 && colonIdx < 32) {
              const label = p.slice(0, colonIdx).trim();
              const rest = p.slice(colonIdx + 1).trim();
              return `<li><span class="bank-bullet">•</span><span><span class="${pillClass}">${label}</span>${rest}</span></li>`;
            }
            return `<li><span class="bank-bullet">•</span><span>${p}</span></li>`;
          })
          .join("")}</ul>`;
      };

      const cardsHtml = bankData[activeKey].items
        .map(
          (d) => `
            <div class="disease-card">
              <div class="disease-card-head">
                <h5>${d.name}</h5>
                ${d.skdi ? `<span class="skdi-badge skdi-${d.skdiTier.toLowerCase()}" title="Tingkat Kemampuan SKDI 2012">SKDI ${d.skdi}</span>` : ""}
              </div>
              <div class="patog-badge">
                <strong>Patognomonik / Kunci:</strong>
                ${formatPoints(d.patog, "bank-key-pill")}
              </div>
              <div class="anamnesis-khas">
                <strong>Anamnesis / Uji Khas:</strong>
                ${formatPoints(d.anamnesis, "bank-ask-pill")}
              </div>
            </div>
          `
        )
        .join("");
      const hadFocus = mount.contains(document.activeElement);
      mount.innerHTML = `<div class="sub-tabs">${tabsHtml}</div><div class="disease-grid">${cardsHtml}</div>`;
      if (hadFocus) mount.querySelector(".sub-tab.active").focus({ preventScroll: true });
    }

    function renderChecklistItem(item) {
      const val = scores[item.id] ?? null;
      const stateClass = val === 2 ? "done-2" : val === 1 ? "done-1" : "";
      return `
        <div class="checklist-item ${stateClass}" data-item-id="${item.id}">
          <div class="check-text">
            ${item.text}
            ${item.sub ? `<span class="check-sub">${item.sub}</span>` : ""}
          </div>
          <div class="score-btn-group" role="group" aria-label="Nilai langkah">
            <button class="score-pill ${val === 0 ? "active-0" : ""}" data-id="${item.id}" data-val="0">0</button>
            <button class="score-pill ${val === 1 ? "active-1" : ""}" data-id="${item.id}" data-val="1">1</button>
            <button class="score-pill ${val === 2 ? "active-2" : ""}" data-id="${item.id}" data-val="2">2</button>
          </div>
        </div>
      `;
    }

    function renderNeuroGuide() {
      const mount = document.getElementById("neuroGuideContainer");
      if (!mount) return;
      const g = NEURO_GUIDE[currentNeuroSub];
      const tabsHtml = Object.entries(NEURO_GUIDE)
        .map(
          ([key, val]) =>
            `<button class="sub-tab neuro-guide-tab ${key === currentNeuroSub ? "active" : ""}" aria-pressed="${key === currentNeuroSub}" data-sub="${key}" type="button">${val.label}</button>`
        )
        .join("");
      const kasusHtml = g.kasus.map((k) => `<li>${k}</li>`).join("");
      const testsHtml = g.tests
        .map(
          (t) => `
            <div class="guide-test-card">
              <div class="guide-test-head">
                <h5>${t.name}</h5>
                <span class="guide-test-tag">${t.tag}</span>
              </div>
              <div class="guide-row"><strong>Fungsi:</strong> ${t.fungsi}</div>
              <div class="guide-row"><strong>Cara tes:</strong> ${t.cara}</div>
              <div class="guide-row-pos"><strong>Interpretasi / Positif bila:</strong> ${t.positif}</div>
              <div class="guide-row"><strong>Contoh kasus:</strong> ${t.kasus}</div>
              <div class="guide-row-edu"><strong>Edukasi / Instruksi:</strong> ${t.edukasi}</div>
            </div>
          `
        )
        .join("");
      const hadFocus = mount.contains(document.activeElement);
      mount.innerHTML = `
        <div class="sub-tabs" role="tablist" aria-label="Panduan inti daftar tilik neurologi">${tabsHtml}</div>
        <div class="guide-overview">
          <div class="guide-meta-box">
            <h4>Fungsi &amp; Tujuan</h4>
            <p>${g.fungsi}</p>
            <p style="margin-top:6px;"><strong>Ringkasan tes:</strong> ${g.caraSingkat}</p>
          </div>
          <div class="guide-meta-box warn">
            <h4>Kasus Klinis yang Sering Ditemukan</h4>
            <ul>${kasusHtml}</ul>
          </div>
        </div>
        <div class="guide-test-grid">${testsHtml}</div>
        <div class="guide-edu-grid">
          <div class="guide-meta-box edu">
            <h4>Edukasi Saat Pemeriksaan</h4>
            <p>${g.edukasiPeriksa}</p>
          </div>
          <div class="guide-meta-box warn">
            <h4>Edukasi Pasca-Temuan &amp; Tindak Lanjut</h4>
            <p>${g.edukasiHasil}</p>
          </div>
        </div>
        ${g.catatan ? `<div class="guide-note"><strong>Catatan Penting Modul:</strong> ${g.catatan}</div>` : ""}
      `;
      if (hadFocus) mount.querySelector(".neuro-guide-tab.active")?.focus({ preventScroll: true });
    }

    function renderTopic(preserve = false) {
      const topic = TOPIC_DATA[currentTopic];
      const container = document.getElementById("topicContent");

      let checklistHtml = "";
      if (currentTopic === "neuro") {
        const subTabsHtml = Object.entries(topic.subChecklists)
          .map(
            ([key, val]) =>
              `<button class="sub-tab neuro-sub-tab ${key === currentNeuroSub ? "active" : ""}" data-sub="${key}" type="button">${val.label}</button>`
          )
          .join("");
        const itemsHtml = topic.subChecklists[currentNeuroSub].items.map(renderChecklistItem).join("");
        checklistHtml = `
          <div class="sub-tabs">${subTabsHtml}</div>
          ${itemsHtml}
        `;
      } else {
        checklistHtml = topic.checklistGroups
          .map(
            (group) => `
              <div class="checklist-group-title">${group.groupName}</div>
              ${group.items.map(renderChecklistItem).join("")}
            `
          )
          .join("");
      }

      const casesHtml = topic.cases
        .map(
          (c, idx) => `
            <div class="case-box">
              <h4>${c.title}</h4>
              <p>${c.prompt}</p>
              <div style="margin-top:10px;">
                <button class="btn-ghost toggle-answer-btn" data-case-idx="${idx}">Lihat Urutan Jawaban</button>
              </div>
              <div class="case-answer" id="case-answer-${idx}">
                <div class="case-focus-tag">${c.focus}</div>
                <ol class="case-steps">
                  ${c.steps
                    .map(
                      (s, sIdx) => `
                        <li class="case-step-item" title="Klik untuk tandai sudah dipahami">
                          <span class="case-step-num">${sIdx + 1}</span>
                          <div class="case-step-body">
                            <strong>${s.label}</strong>
                            <span>${s.detail}</span>
                          </div>
                        </li>
                      `
                    )
                    .join("")}
                </ol>
              </div>
            </div>
          `
        )
        .join("");

      const open = preserve ? osceOpenSections(container) : [];
      container.innerHTML = `
        <h2 class="topic-title">${topic.title}</h2>
        <article class="section-card open">
          <button class="section-header" type="button">
            <span class="section-title-wrap">
              <span class="section-tag">Konsep &amp; DD</span>
              <span class="section-title">Ringkasan Materi Inti</span>
            </span>
            <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          <div class="section-body">${topic.summaryHtml}</div>
        </article>

        <article class="section-card open">
          <button class="section-header" type="button">
            <span class="section-title-wrap">
              <span class="section-tag">Interaktif</span>
              <span class="section-title">Checklist Penilaian OSCE</span>
            </span>
            <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          <div class="section-body"><p>Skor 0 = tidak dilakukan, 1 = kurang tepat, 2 = benar.</p>${checklistHtml}</div>
        </article>

        <article class="section-card">
          <button class="section-header" type="button">
            <span class="section-title-wrap">
              <span class="section-tag">Latihan</span>
              <span class="section-title">Mini Skenario Pasien Standar</span>
            </span>
            <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          <div class="section-body">${casesHtml}</div>
        </article>
      `;
      osceReadingLinks(container);

      if (currentTopic === "anamnesis") {
        renderBank("neuroBankContainer", NEURO_BANK, currentNeuroCat, "neuro-cat-tab");
      } else if (currentTopic === "neuro") {
        renderNeuroGuide();
      } else if (currentTopic === "mse") {
        renderBank("mseBankContainer", MSE_BANK, currentMseCat, "mse-cat-tab");
      }
      osceSyncSections(container, open);
      updateScorePanel();
    }

    document.querySelectorAll(".topic-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        osceSelectTopic(btn);
        btn.classList.add("active");
        currentTopic = btn.dataset.topic;
        renderTopic();
      });
    });

    const lightboxModal = document.getElementById("lightboxModal");
    const lightboxImg = document.getElementById("lightboxImg");
    const lightboxTitle = document.getElementById("lightboxTitle");
    const lightboxDesc = document.getElementById("lightboxDesc");

    document.getElementById("topicContent").addEventListener("click", (e) => {
      const header = e.target.closest(".section-header");
      if (header) {
        header.setAttribute("aria-expanded", String(header.closest(".section-card").classList.toggle("open")));
        return;
      }

      const neuroCatBtn = e.target.closest(".neuro-cat-tab");
      if (neuroCatBtn) {
        currentNeuroCat = neuroCatBtn.dataset.key;
        renderBank("neuroBankContainer", NEURO_BANK, currentNeuroCat, "neuro-cat-tab");
        return;
      }

      const mseCatBtn = e.target.closest(".mse-cat-tab");
      if (mseCatBtn) {
        currentMseCat = mseCatBtn.dataset.key;
        renderBank("mseBankContainer", MSE_BANK, currentMseCat, "mse-cat-tab");
        return;
      }

      const guideTabBtn = e.target.closest(".neuro-guide-tab");
      if (guideTabBtn) {
        currentNeuroSub = guideTabBtn.dataset.sub;
        renderTopic(true);
        document.querySelector(`.neuro-guide-tab[data-sub="${currentNeuroSub}"]`)?.focus({ preventScroll: true });
        return;
      }

      const subBtn = e.target.closest(".neuro-sub-tab");
      if (subBtn) {
        currentNeuroSub = subBtn.dataset.sub;
        renderTopic(true);
        return;
      }

      const pill = e.target.closest(".score-pill");
      if (pill) {
        const id = pill.dataset.id;
        const val = parseInt(pill.dataset.val, 10);
        scores[id] = val;
        saveScores();
        renderTopic(true);
        document.querySelector(`.score-pill[data-id="${id}"][data-val="${val}"]`)?.focus({ preventScroll: true });
        return;
      }

      const ansBtn = e.target.closest(".toggle-answer-btn");
      if (ansBtn) {
        const idx = ansBtn.dataset.caseIdx;
        const ansEl = document.getElementById(`case-answer-${idx}`);
        const isOpen = ansEl.classList.toggle("visible");
        ansBtn.textContent = isOpen ? "Sembunyikan Jawaban" : "Lihat Urutan Jawaban";
        return;
      }

      const stepItem = e.target.closest(".case-step-item");
      if (stepItem) {
        stepItem.classList.toggle("checked");
        return;
      }

      const cardEl = e.target.closest(".visual-card");
      if (cardEl) {
        const img = cardEl.querySelector("img");
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        lightboxTitle.textContent = cardEl.dataset.zoomTitle || "";
        lightboxDesc.textContent = cardEl.dataset.zoomDesc || "";
        lightboxModal.classList.add("open");
      }
    });

    document.getElementById("lightboxClose").addEventListener("click", () => {
      lightboxModal.classList.remove("open");
    });

    lightboxModal.addEventListener("click", (e) => {
      if (e.target === lightboxModal) lightboxModal.classList.remove("open");
    });

    document.getElementById("btnAllTwo").addEventListener("click", () => {
      getActiveItems().forEach((item) => {
        scores[item.id] = 2;
      });
      saveScores();
      renderTopic(true);
    });

    document.getElementById("btnReset").addEventListener("click", () => {
      getActiveItems().forEach((item) => {
        delete scores[item.id];
      });
      saveScores();
      renderTopic(true);
    });

    renderTopic();
