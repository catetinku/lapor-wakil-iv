/* =====================================================================
   PENGATURAN APLIKASI LAPOR WAKIL IV
   Hanya file ini yang perlu Anda ubah.
   ===================================================================== */
window.LW4_CONFIG = {

  // 1) Tempel di sini URL Web App dari Google Apps Script (Langkah 3 di panduan).
  //    Selama masih kosong (''), aplikasi berjalan dalam MODE DEMO:
  //    data hanya tersimpan di HP/laptop yang sedang dipakai.
  API_URL: 'https://script.google.com/macros/s/AKfycbzjHuogJb_dqsdihHTiYVuXOY_QseVBkWCcgyAzv0Ymx8t13zSNO4CwXQedCMMYsMW7/exec',

  // 1b) (Opsional) Link file APK Android, kalau nanti Anda membuatnya (lihat panduan).
  //     Kalau diisi, muncul tombol "Unduh APK" di HP Android. Biarkan '' kalau belum ada.
  APK_URL: '',

  // 2) Seberapa sering panel Wakil IV mengecek laporan baru (detik).
  POLL_DETIK: 15,

  // 3) Daftar pilihan (boleh ditambah/diubah, pisahkan dengan koma).
  LOKASI: [
    'Gedung Kuliah Utama', 'Masjid Kampus', 'Perpustakaan', 'Kantor Rektorat / Ketua',
    'Ruang Dosen', 'Aula', 'Asrama Putra', 'Asrama Putri', 'Kantin', 'Lapangan',
    'Area Parkir', 'Toilet / Tempat Wudhu', 'Pos Satpam'
  ],

  ASET: [
    'Proyektor (LCD)', 'Layar proyektor', 'Sound system', 'Mic wireless', 'Speaker portabel',
    'Kursi lipat', 'Meja lipat', 'Tenda', 'Karpet', 'Kabel roll', 'Laptop', 'Podium / mimbar'
  ],

  POSISI_SPANDUK: [
    'Gerbang utama', 'Depan masjid', 'Depan gedung kuliah', 'Pagar depan kampus',
    'Aula', 'Papan pengumuman', 'Pertigaan jalan masuk'
  ],

  UNIT: [
    'Mahasiswa', 'Dosen', 'Tenaga Kependidikan', 'Prodi Hukum Ekonomi Syariah',
    'BEM / Organisasi Mahasiswa', 'Asrama', 'Lainnya'
  ]
};
