/**
 * =====================================================================
 *  LAPOR WAKIL IV — Server (Google Apps Script + Google Sheets)
 *  STAI As-Sunnah
 *
 *  Cara pakai singkat (detail ada di PANDUAN):
 *   1. Ganti KODE_AKSES_WAKIL4 di bawah.
 *   2. Pilih fungsi "setup" di toolbar lalu klik Jalankan, izinkan akses.
 *   3. Terapkan → Penerapan baru → Aplikasi web
 *      (Jalankan sebagai: Saya, Yang memiliki akses: Siapa saja).
 *   4. Salin URL Web App ke config.js (API_URL).
 * =====================================================================
 */

const PENGATURAN = {
  // Kode rahasia untuk mendaftar sebagai Anggota Wakil IV. WAJIB diganti.
  KODE_AKSES_WAKIL4: 'GANTI-KODE-INI',

  // Hak anggota Wakil IV atas spreadsheet laporan: 'lihat' (aman) atau 'edit'.
  AKSES_SPREADSHEET: 'lihat',

  NAMA_FOLDER_FOTO: 'LAPOR WAKIL IV - Foto',
  ZONA_WAKTU: 'Asia/Jakarta',
  MAKS_DATA_PANEL: 300
};

/* ===================================================== STRUKTUR TABEL
   [kunci, judul kolom, lebar, jenis]
   jenis: t=teks  w=waktu  d=tanggal  n=angka  k=golongan  p=dampak  f=link foto
          h=tersembunyi (teks)  hk=tersembunyi (golongan)                     */
const TABEL = {
  Kerusakan: { buku: 'laporan', terbaruDiAtas: true, kolom: [
    ['id', 'No. Laporan', 135, 't'], ['waktu', 'Waktu Lapor', 135, 'w'], ['kategori', 'Golongan', 145, 'k'], ['status', 'Status', 95, 't'],
    ['barang', 'Kerusakan', 220, 't'], ['lokasi', 'Lokasi', 200, 't'], ['dampak', 'Dampak', 185, 'p'], ['deskripsi', 'Keterangan', 260, 't'],
    ['foto', 'Foto', 105, 'f'], ['pelaporNama', 'Pelapor', 160, 't'], ['unit', 'Unit', 150, 't'], ['pelaporHp', 'No. WhatsApp', 125, 't'],
    ['catatan', 'Catatan Wakil IV', 230, 't'], ['petugas', 'Ditangani Oleh', 160, 't'], ['diupdate', 'Terakhir Diperbarui', 140, 'w'],
    ['kategoriOtomatis', 'Golongan Otomatis', 140, 'hk'], ['pelaporId', 'ID Pelapor', 100, 'h'], ['fotoId', 'ID Foto', 100, 'h']
  ] },
  Peminjaman: { buku: 'laporan', terbaruDiAtas: true, kolom: [
    ['id', 'No. Pengajuan', 135, 't'], ['waktu', 'Waktu Pengajuan', 135, 'w'], ['status', 'Status', 110, 't'],
    ['aset', 'Aset', 190, 't'], ['jumlah', 'Jumlah', 70, 'n'], ['tglPinjam', 'Tgl Pinjam', 105, 'd'], ['tglKembali', 'Tgl Kembali', 105, 'd'],
    ['keperluan', 'Keperluan', 260, 't'], ['nama', 'Peminjam', 160, 't'], ['unit', 'Unit / Lembaga', 170, 't'], ['hp', 'No. WhatsApp', 125, 't'],
    ['catatan', 'Catatan Wakil IV', 230, 't'], ['petugas', 'Ditangani Oleh', 160, 't'], ['diupdate', 'Terakhir Diperbarui', 140, 'w'],
    ['pemohonId', 'ID Pemohon', 100, 'h']
  ] },
  Spanduk: { buku: 'laporan', terbaruDiAtas: true, kolom: [
    ['id', 'No. Pengajuan', 135, 't'], ['waktu', 'Waktu Pengajuan', 135, 'w'], ['status', 'Status', 110, 't'],
    ['judul', 'Isi Spanduk', 240, 't'], ['ukuran', 'Ukuran', 120, 't'], ['posisi', 'Posisi Pemasangan', 190, 't'],
    ['tglPasang', 'Tgl Pasang', 105, 'd'], ['tglLepas', 'Tgl Dilepas', 105, 'd'], ['foto', 'Desain', 105, 'f'],
    ['nama', 'Pengaju', 160, 't'], ['unit', 'Unit / Panitia', 170, 't'], ['hp', 'No. WhatsApp', 125, 't'],
    ['catatan', 'Catatan Wakil IV', 230, 't'], ['petugas', 'Ditangani Oleh', 160, 't'], ['diupdate', 'Terakhir Diperbarui', 140, 'w'],
    ['pemohonId', 'ID Pemohon', 100, 'h'], ['fotoId', 'ID Foto', 100, 'h']
  ] },
  // Disimpan di file terpisah "Data Akun (RAHASIA)" — tidak dibagikan ke siapa pun.
  Pengguna: { buku: 'akun', kolom: ['id', 'waktu', 'nama', 'hp', 'unit', 'email', 'username', 'salt', 'hash', 'peran'].map(function (k) { return [k, k, 120, 't']; }) },
  Sesi: { buku: 'akun', kolom: ['token', 'userId', 'waktu'].map(function (k) { return [k, k, 160, 't']; }) },
  Langganan: { buku: 'akun', kolom: ['endpoint', 'userId', 'waktu', 'perangkat'].map(function (k) { return [k, k, 200, 't']; }) }
};

const KATEGORI = { DARURAT: 'Darurat / Bencana', SEGERA: 'Segera Diperbaiki', DITUNDA: 'Bisa Ditunda' };
const EMOJI = { DARURAT: '🔴', SEGERA: '🟠', DITUNDA: '🟢' };
const DAMPAK = { bahaya: 'Membahayakan keselamatan', ganggu: 'Mengganggu kegiatan', ringan: 'Masih bisa dipakai' };
const STATUS = {
  kerusakan: ['Baru', 'Diproses', 'Selesai'],
  peminjaman: ['Menunggu', 'Disetujui', 'Ditolak', 'Dikembalikan'],
  spanduk: ['Menunggu', 'Disetujui', 'Ditolak', 'Terpasang', 'Dilepas']
};
const WARNA_STATUS = {
  Baru: ['#FBEAE8', '#B8322A'], Diproses: ['#E7EFF7', '#2B5C8A'], Selesai: ['#E6F2EA', '#1F7A45'],
  Menunggu: ['#FCF1DF', '#A8661A'], Disetujui: ['#E6F2EA', '#1F7A45'], Ditolak: ['#EEF1EF', '#5E6B64'],
  Dikembalikan: ['#EEF1EF', '#5E6B64'], Terpasang: ['#E7EFF7', '#2B5C8A'], Dilepas: ['#EEF1EF', '#5E6B64']
};
const SHEET_JENIS = { kerusakan: 'Kerusakan', peminjaman: 'Peminjaman', spanduk: 'Spanduk' };

/* ===================================================== PENGGOLONGAN */
const KW_DARURAT = ['kebakaran', 'terbakar', 'api', 'asap', 'korsleting', 'korslet', 'konslet', 'percikan', 'kesetrum', 'setrum', 'tersetrum', 'sengatan', 'kabel terkelupas', 'kabel putus', 'kabel terbuka', 'banjir', 'tergenang', 'gas bocor', 'bocor gas', 'bau gas', 'roboh', 'runtuh', 'ambruk', 'ambles', 'tumbang', 'longsor', 'jebol', 'plafon jatuh', 'retak besar', 'gempa', 'petir', 'tersambar', 'terluka', 'meledak', 'ledakan'];
const KW_SEGERA = ['bocor', 'mati lampu', 'listrik mati', 'padam', 'air mati', 'pompa', 'ac', 'toilet', 'wc', 'kloset', 'mampet', 'tersumbat', 'pintu', 'kunci', 'jendela', 'pecah', 'proyektor', 'sound', 'speaker', 'mic', 'wifi', 'internet', 'kipas', 'lampu', 'keran', 'kran', 'saluran', 'genteng', 'plafon', 'atap', 'stop kontak', 'colokan', 'cctv', 'tidak berfungsi', 'tidak bisa', 'mati', 'macet'];
function adaKata_(t, list) {
  return list.some(function (k) { return new RegExp('(^|[^a-z])' + k.replace(/ /g, '\\s+') + '([^a-z]|$)').test(t); });
}
function klasifikasi_(teks, dampak) {
  const t = String(teks || '').toLowerCase();
  if (dampak === 'bahaya' || adaKata_(t, KW_DARURAT)) return 'DARURAT';
  if (dampak === 'ganggu') return 'SEGERA';
  if (dampak === 'ringan') return 'DITUNDA';
  return adaKata_(t, KW_SEGERA) ? 'SEGERA' : 'DITUNDA';
}

/* ============================================================ ROUTER */
function doGet() { return json_({ ok: true, data: 'Server LAPOR WAKIL IV aktif ✅' }); }

function doPost(e) {
  let out;
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = { ok: true, data: proses_(b) };
  } catch (err) {
    out = { ok: false, error: err && err.message ? err.message : String(err), code: (err && err.code) || '' };
  }
  return json_(out);
}

function proses_(b) {
  switch (b.action) {
    case 'register': return daftar_(b);
    case 'login': return masuk_(b);
    case 'logout': hapusSesi_(b.token); return true;
    case 'kunciPush': return kunciVapid_().pub;
  }
  const me = cekSesi_(b.token);
  const hanyaWakil = function () { if (me.peran !== 'wakil') gagal_('Khusus anggota Wakil IV.'); };

  switch (b.action) {
    case 'kirimKerusakan': return kirimKerusakan_(b, me);
    case 'kirimPinjam': return kirimPinjam_(b, me);
    case 'kirimSpanduk': return kirimSpanduk_(b, me);
    case 'milikSaya': return {
      kerusakan: baca_('Kerusakan').filter(function (x) { return x.pelaporId === me.id; }),
      peminjaman: baca_('Peminjaman').filter(function (x) { return x.pemohonId === me.id; }),
      spanduk: baca_('Spanduk').filter(function (x) { return x.pemohonId === me.id; })
    };
    case 'cekVersi': hanyaWakil(); return { versi: versi_() };
    case 'semuaData': {
      hanyaWakil();
      const n = PENGATURAN.MAKS_DATA_PANEL;
      return { versi: versi_(), kerusakan: baca_('Kerusakan').slice(0, n), peminjaman: baca_('Peminjaman').slice(0, n), spanduk: baca_('Spanduk').slice(0, n) };
    }
    case 'perbarui': hanyaWakil(); return perbarui_(b, me);
    case 'simpanLangganan': hanyaWakil(); return simpanLangganan_(b, me);
    case 'hapusLangganan': return hapusLangganan_(b.endpoint);
    case 'notifBaru': hanyaWakil(); return notifBaru_(b.sejak);
  }
  gagal_('Aksi tidak dikenal.');
}

/* ============================================================== AKUN */
function daftar_(b) {
  const nama = teks_(b.nama, 100), username = teks_(b.username, 30).toLowerCase(), pw = String(b.password || '');
  const email = teks_(b.email, 120).toLowerCase();
  if (!nama) gagal_('Nama lengkap wajib diisi.');
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) gagal_('Username 3–30 karakter: huruf, angka, titik, atau garis bawah.');
  if (pw.length < 6) gagal_('Kata sandi minimal 6 karakter.');
  const peran = b.peran === 'wakil' ? 'wakil' : 'pengguna';
  if (peran === 'wakil') {
    if (PENGATURAN.KODE_AKSES_WAKIL4 === 'GANTI-KODE-INI') gagal_('Admin belum mengganti kode akses Wakil IV di server.');
    if (teks_(b.kodeAkses, 60).toUpperCase() !== String(PENGATURAN.KODE_AKSES_WAKIL4).toUpperCase()) gagal_('Kode akses Wakil IV salah.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) gagal_('Isi email Google (Gmail) yang valid untuk akses spreadsheet.');
  }
  const u = kunci_(function () {
    if (baca_('Pengguna').some(function (x) { return x.username === username; })) gagal_('Username sudah dipakai, coba yang lain.');
    const salt = Utilities.getUuid();
    const baru = { id: buatId_('U'), waktu: sekarang_(), nama: nama, hp: teks_(b.hp, 20), unit: teks_(b.unit, 100), email: email, username: username, salt: salt, hash: hash_(salt, pw), peran: peran };
    tambah_('Pengguna', baru);
    return baru;
  });
  if (peran === 'wakil') bagikanSpreadsheet_(email);
  return { token: buatSesi_(u.id), user: publik_(u) };
}

function masuk_(b) {
  const username = teks_(b.username, 30).toLowerCase();
  const u = baca_('Pengguna').filter(function (x) { return x.username === username; })[0];
  if (!u || u.hash !== hash_(u.salt, String(b.password || ''))) gagal_('Username atau kata sandi salah.');
  if (b.mode === 'wakil' && u.peran !== 'wakil') gagal_('Akun ini bukan anggota Wakil IV. Silakan pilih mode Pengguna.');
  return { token: buatSesi_(u.id), user: publik_(u) };
}

function bagikanSpreadsheet_(email) {
  if (!email) return;
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (PENGATURAN.AKSES_SPREADSHEET === 'edit') ss.addEditor(email); else ss.addViewer(email);
  } catch (e) { console.warn('Gagal membagikan spreadsheet ke ' + email + ': ' + e); }
}

function buatSesi_(userId) {
  const token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  tambah_('Sesi', { token: token, userId: userId, waktu: sekarang_() });
  return token;
}

function cekSesi_(token) {
  token = String(token || '');
  if (!token) gagal_('Silakan masuk terlebih dahulu.', 'AUTH');
  const cache = CacheService.getScriptCache();
  const c = cache.get('s_' + token);
  if (c) return JSON.parse(c);
  const s = baca_('Sesi').filter(function (x) { return x.token === token; })[0];
  if (!s) gagal_('Sesi berakhir, silakan masuk lagi.', 'AUTH');
  const u = baca_('Pengguna').filter(function (x) { return x.id === s.userId; })[0];
  if (!u) gagal_('Akun tidak ditemukan.', 'AUTH');
  const p = publik_(u);
  cache.put('s_' + token, JSON.stringify(p), 21600);
  return p;
}

function hapusSesi_(token) {
  if (!token) return;
  CacheService.getScriptCache().remove('s_' + token);
  kunci_(function () { hapusBaris_('Sesi', 'token', token); });
}

function publik_(u) {
  const p = { id: u.id, nama: u.nama, hp: u.hp, unit: u.unit, username: u.username, peran: u.peran };
  if (u.peran === 'wakil') p.sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  return p;
}
function hash_(salt, pw) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8));
}

/* ========================================================= PENGAJUAN */
function kirimKerusakan_(b, me) {
  const barang = teks_(b.barang, 120), lokasi = teks_(b.lokasi, 150), dampak = DAMPAK[b.dampak] ? b.dampak : '';
  if (!barang || !lokasi || !dampak) gagal_('Lengkapi data laporan (apa yang rusak, lokasi, dampak).');
  if (!b.foto) gagal_('Foto kerusakan wajib dilampirkan.');
  const deskripsi = teks_(b.deskripsi, 600);
  const kat = klasifikasi_(barang + ' ' + deskripsi, dampak);
  const id = buatId_('K');
  const fotoId = simpanFoto_(b.foto, id + ' ' + barang);
  const r = {
    id: id, waktu: sekarang_(), pelaporId: me.id, pelaporNama: me.nama, pelaporHp: me.hp, unit: me.unit,
    barang: barang, deskripsi: deskripsi, lokasi: lokasi, dampak: dampak, kategori: kat, kategoriOtomatis: kat,
    status: 'Baru', fotoId: fotoId, catatan: '', diupdate: sekarang_(), petugas: ''
  };
  kunci_(function () { tambah_('Kerusakan', r); naikkanVersi_(); });
  kirimPush_();
  r.fotoUrl = urlFoto_(fotoId);
  return r;
}

function kirimPinjam_(b, me) {
  const r = {
    id: buatId_('P'), waktu: sekarang_(), pemohonId: me.id, nama: teks_(b.nama, 100) || me.nama, hp: teks_(b.hp, 20), unit: teks_(b.unit, 100),
    aset: teks_(b.aset, 100), jumlah: Math.max(1, Math.min(999, parseInt(b.jumlah, 10) || 1)), keperluan: teks_(b.keperluan, 400),
    tglPinjam: tanggal_(b.tglPinjam), tglKembali: tanggal_(b.tglKembali), status: 'Menunggu', catatan: '', diupdate: sekarang_(), petugas: ''
  };
  if (!r.aset || !r.keperluan || !r.tglPinjam || !r.tglKembali) gagal_('Lengkapi data peminjaman.');
  if (r.tglKembali < r.tglPinjam) gagal_('Tanggal kembali tidak boleh sebelum tanggal pinjam.');
  kunci_(function () { tambah_('Peminjaman', r); naikkanVersi_(); });
  kirimPush_();
  return r;
}

function kirimSpanduk_(b, me) {
  const id = buatId_('S');
  const fotoId = b.foto ? simpanFoto_(b.foto, id + ' desain spanduk') : '';
  const r = {
    id: id, waktu: sekarang_(), pemohonId: me.id, nama: teks_(b.nama, 100) || me.nama, hp: teks_(b.hp, 20), unit: teks_(b.unit, 100),
    judul: teks_(b.judul, 150), ukuran: teks_(b.ukuran, 50), posisi: teks_(b.posisi, 150),
    tglPasang: tanggal_(b.tglPasang), tglLepas: tanggal_(b.tglLepas), fotoId: fotoId,
    status: 'Menunggu', catatan: '', diupdate: sekarang_(), petugas: ''
  };
  if (!r.judul || !r.posisi || !r.tglPasang || !r.tglLepas) gagal_('Lengkapi data pengajuan spanduk.');
  if (r.tglLepas < r.tglPasang) gagal_('Tanggal dilepas tidak boleh sebelum tanggal pasang.');
  kunci_(function () { tambah_('Spanduk', r); naikkanVersi_(); });
  kirimPush_();
  r.fotoUrl = urlFoto_(fotoId);
  return r;
}

function perbarui_(b, me) {
  const nama = SHEET_JENIS[b.jenis];
  if (!nama) gagal_('Jenis data tidak dikenal.');
  return kunci_(function () {
    const hit = cariBaris_(nama, 'id', b.id);
    if (!hit) gagal_('Data tidak ditemukan.');
    const patch = { catatan: teks_(b.catatan, 500), diupdate: sekarang_(), petugas: me.nama };
    if (b.jenis === 'kerusakan' && KATEGORI[b.kategori]) patch.kategori = b.kategori;
    if (STATUS[b.jenis].indexOf(b.status) > -1) patch.status = b.status;
    ubahBaris_(nama, hit.baris, patch);
    naikkanVersi_();
    return Object.assign(hit.data, patch);
  });
}

/* ============================================================== FOTO */
function simpanFoto_(base64, nama) {
  if (!base64) return '';
  if (String(base64).length > 8000000) gagal_('Ukuran foto terlalu besar.');
  const blob = Utilities.newBlob(Utilities.base64Decode(String(base64)), 'image/jpeg', nama.replace(/[\\/:*?"<>|]/g, '') + '.jpg');
  const file = folderFoto_().createFile(blob);
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { console.warn('Tidak bisa membagikan foto: ' + e); }
  return file.getId();
}
function urlFoto_(id) { return id ? 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1000' : ''; }
function folderFoto_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* folder terhapus, buat ulang */ } }
  const f = DriveApp.createFolder(PENGATURAN.NAMA_FOLDER_FOTO);
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

/* ================================================ NOTIFIKASI KE HP (Web Push)
   Server mengirim "sinyal" ke HP anggota Wakil IV yang sudah mengaktifkan notifikasi.
   HP lalu mengambil isi laporan terbaru dan menampilkannya sebagai notifikasi.     */
function simpanLangganan_(b, me) {
  const s = b.langganan || {};
  const endpoint = String(s.endpoint || '');
  if (!/^https:\/\//.test(endpoint)) gagal_('Data langganan notifikasi tidak valid.');
  kunci_(function () {
    hapusBaris_('Langganan', 'endpoint', endpoint);
    tambah_('Langganan', { endpoint: endpoint, userId: me.id, waktu: sekarang_(), perangkat: teks_(b.perangkat, 120) });
  });
  return true;
}
function hapusLangganan_(endpoint) {
  if (endpoint) kunci_(function () { hapusBaris_('Langganan', 'endpoint', String(endpoint)); });
  return true;
}

function kirimPush_() {
  let subs;
  try { subs = baca_('Langganan'); } catch (e) { return; }
  if (!subs.length) return;
  const k = kunciVapid_();
  const reqs = subs.map(function (s) {
    const aud = s.endpoint.match(/^https:\/\/[^\/]+/)[0];
    return {
      url: s.endpoint, method: 'post', muteHttpExceptions: true, payload: '',
      headers: { TTL: '86400', Urgency: 'high', Authorization: 'vapid t=' + jwtVapid_(aud, k) + ', k=' + k.pub }
    };
  });
  try {
    const res = UrlFetchApp.fetchAll(reqs);
    const mati = [];
    res.forEach(function (r, i) {
      const code = r.getResponseCode();
      if (code === 404 || code === 410) mati.push(subs[i].endpoint);
      else if (code >= 400) console.warn('Push gagal (' + code + '): ' + r.getContentText().slice(0, 200));
    });
    if (mati.length) kunci_(function () { mati.forEach(function (ep) { hapusBaris_('Langganan', 'endpoint', ep); }); });
  } catch (e) { console.error('Push gagal: ' + e); }
}

/** Dipanggil oleh HP setelah menerima sinyal: isi notifikasi laporan terbaru. */
function notifBaru_(sejak) {
  const t = sejak ? new Date(sejak).getTime() : 0;
  const items = [];
  const baru = function (x) { return new Date(x.waktu).getTime() > t; };
  baca_('Kerusakan').slice(0, 10).filter(baru).forEach(function (x) {
    items.push({ id: x.id, waktu: x.waktu, darurat: x.kategori === 'DARURAT',
      judul: EMOJI[x.kategori] + ' ' + KATEGORI[x.kategori].toUpperCase() + ': ' + x.barang, isi: x.lokasi + ' · dilaporkan ' + x.pelaporNama });
  });
  baca_('Peminjaman').slice(0, 10).filter(baru).forEach(function (x) {
    items.push({ id: x.id, waktu: x.waktu, darurat: false, judul: '📦 Pengajuan pinjam: ' + x.aset + ' × ' + x.jumlah, isi: x.nama + ' · ' + x.tglPinjam });
  });
  baca_('Spanduk').slice(0, 10).filter(baru).forEach(function (x) {
    items.push({ id: x.id, waktu: x.waktu, darurat: false, judul: '🏳️ Pengajuan spanduk: ' + x.judul, isi: x.nama + ' · ' + x.posisi });
  });
  items.sort(function (a, b) { return new Date(b.waktu) - new Date(a.waktu); });
  return { items: sejak ? items.slice(0, 5) : items.slice(0, 1), sekarang: sekarang_() };
}

/* ---- Kunci VAPID & tanda tangan ES256 (kurva P-256), tanpa layanan pihak ketiga ---- */
const EC_ = (function () {
  const B = BigInt, Z = B(0), ONE = B(1), TWO = B(2), THREE = B(3);
  const p = B('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff');
  const n = B('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
  const a = p - THREE;
  const G = [B('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
             B('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')];
  function mod(x, m) { const r = x % m; return r >= Z ? r : r + m; }
  function inv(x, m) {
    let r0 = mod(x, m), r1 = m, s0 = ONE, s1 = Z;
    while (r1 !== Z) { const q = r0 / r1; let t = r0 - q * r1; r0 = r1; r1 = t; t = s0 - q * s1; s0 = s1; s1 = t; }
    return mod(s0, m);
  }
  function dbl(P) {
    if (!P || P[1] === Z) return null;
    const l = mod((THREE * P[0] * P[0] + a) * inv(TWO * P[1], p), p);
    const x = mod(l * l - TWO * P[0], p);
    return [x, mod(l * (P[0] - x) - P[1], p)];
  }
  function add(P, Q) {
    if (!P) return Q; if (!Q) return P;
    if (P[0] === Q[0]) return mod(P[1] + Q[1], p) === Z ? null : dbl(P);
    const l = mod((Q[1] - P[1]) * inv(Q[0] - P[0], p), p);
    const x = mod(l * l - P[0] - Q[0], p);
    return [x, mod(l * (P[0] - x) - P[1], p)];
  }
  function mul(k, P) { let R = null, Q = P; while (k > Z) { if (k & ONE) R = add(R, Q); Q = dbl(Q); k >>= ONE; } return R; }
  function acak() {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
      Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random(), Utilities.Charset.UTF_8);
    return mod(keBig(bytes), n - ONE) + ONE;
  }
  function keBig(bytes) { return B('0x' + bytes.map(function (b) { return ((b & 255) + 256).toString(16).slice(1); }).join('')); }
  function keBytes(x, len) {
    const h = x.toString(16).padStart(len * 2, '0'), out = [];
    for (let i = 0; i < h.length; i += 2) { const v = parseInt(h.substr(i, 2), 16); out.push(v > 127 ? v - 256 : v); }
    return out;
  }
  function buatKunci() { const d = acak(); const Q = mul(d, G); return { d: d, pubBytes: [4].concat(keBytes(Q[0], 32), keBytes(Q[1], 32)) }; }
  function tandaTangan(pesan, d) {
    const h = keBig(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, pesan, Utilities.Charset.UTF_8));
    for (;;) {
      const k = acak(), R = mul(k, G), r = mod(R[0], n);
      if (r === Z) continue;
      const s = mod(inv(k, n) * (h + r * d), n);
      if (s === Z) continue;
      return keBytes(r, 32).concat(keBytes(s, 32));
    }
  }
  return { buatKunci: buatKunci, tandaTangan: tandaTangan, keBytes: keBytes };
})();

function b64url_(x) { return Utilities.base64EncodeWebSafe(x, Utilities.Charset.UTF_8).replace(/=+$/, ''); }

function kunciVapid_() {
  const props = PropertiesService.getScriptProperties();
  let d = props.getProperty('VAPID_D'), pub = props.getProperty('VAPID_PUB');
  if (!d || !pub) {
    const k = EC_.buatKunci();
    d = k.d.toString(16); pub = Utilities.base64EncodeWebSafe(k.pubBytes).replace(/=+$/, '');
    props.setProperty('VAPID_D', d); props.setProperty('VAPID_PUB', pub);
  }
  return { d: BigInt('0x' + d), pub: pub };
}

function jwtVapid_(aud, k) {
  const cache = CacheService.getScriptCache(), key = 'jwt_' + aud;
  const ada = cache.get(key);
  if (ada) return ada;
  let sub = 'mailto:admin@stai-assunnah.ac.id';
  try { const em = Session.getEffectiveUser().getEmail(); if (em) sub = 'mailto:' + em; } catch (e) { /* abaikan */ }
  const isi = b64url_(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' +
    b64url_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sub }));
  const jwt = isi + '.' + Utilities.base64EncodeWebSafe(EC_.tandaTangan(isi, k.d)).replace(/=+$/, '');
  cache.put(key, jwt, 11 * 3600);
  return jwt;
}

/* ============================================================= SETUP */
/** Jalankan SEKALI dari editor: menyiapkan spreadsheet, folder foto, kunci notifikasi, dan izin. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(PENGATURAN.ZONA_WAKTU);
  ['Kerusakan', 'Peminjaman', 'Spanduk'].forEach(sheet_);
  buatRingkasan_();
  ['Pengguna', 'Sesi', 'Langganan'].forEach(sheet_);
  const akun = buku_('akun');
  akun.getSheets().forEach(function (s) { if (!TABEL[s.getName()]) akun.deleteSheet(s); });
  ss.getSheets().forEach(function (s) {
    if (['Ringkasan', 'Kerusakan', 'Peminjaman', 'Spanduk'].indexOf(s.getName()) < 0 && s.getLastRow() === 0) ss.deleteSheet(s);
  });
  folderFoto_();
  kunciVapid_();
  try { Session.getEffectiveUser().getEmail(); } catch (e) { /* abaikan */ }
  UrlFetchApp.fetch('https://fcm.googleapis.com', { muteHttpExceptions: true }); // memicu izin koneksi luar
  if (!PropertiesService.getScriptProperties().getProperty('VERSI')) PropertiesService.getScriptProperties().setProperty('VERSI', '1');
  console.log('✅ Setup selesai. Spreadsheet laporan siap, folder foto "' + PENGATURAN.NAMA_FOLDER_FOTO + '" dan file "Data Akun (RAHASIA)" sudah dibuat di Drive Anda.');
  if (PENGATURAN.KODE_AKSES_WAKIL4 === 'GANTI-KODE-INI') console.warn('⚠️ Jangan lupa ganti KODE_AKSES_WAKIL4.');
}

function buatRingkasan_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Ringkasan');
  if (!sh) sh = ss.insertSheet('Ringkasan', 0);
  const col = function (tabel, kunci) {
    const i = TABEL[tabel].kolom.map(function (c) { return c[0]; }).indexOf(kunci);
    const L = String.fromCharCode(65 + i);
    return tabel + '!' + L + '2:' + L;
  };
  const K = col('Kerusakan', 'kategori'), S = col('Kerusakan', 'status');
  const rows = [
    ['🔴 Kerusakan darurat (belum selesai)', '=COUNTIFS(' + K + ',"' + KATEGORI.DARURAT + '",' + S + ',"<>Selesai")'],
    ['🟠 Kerusakan segera diperbaiki (belum selesai)', '=COUNTIFS(' + K + ',"' + KATEGORI.SEGERA + '",' + S + ',"<>Selesai")'],
    ['🟢 Kerusakan bisa ditunda (belum selesai)', '=COUNTIFS(' + K + ',"' + KATEGORI.DITUNDA + '",' + S + ',"<>Selesai")'],
    ['✅ Kerusakan selesai ditangani', '=COUNTIF(' + S + ',"Selesai")'],
    ['Total laporan kerusakan', '=COUNTA(' + col('Kerusakan', 'id') + ')'],
    ['📦 Peminjaman menunggu persetujuan', '=COUNTIF(' + col('Peminjaman', 'status') + ',"Menunggu")'],
    ['📦 Peminjaman sedang berjalan (disetujui)', '=COUNTIF(' + col('Peminjaman', 'status') + ',"Disetujui")'],
    ['🏳️ Spanduk menunggu persetujuan', '=COUNTIF(' + col('Spanduk', 'status') + ',"Menunggu")'],
    ['🏳️ Spanduk sedang terpasang', '=COUNTIF(' + col('Spanduk', 'status') + ',"Terpasang")']
  ];
  sh.clear();
  sh.getRange('A1').setValue('LAPOR WAKIL IV — Ringkasan').setFontSize(16).setFontWeight('bold').setFontColor('#0F5A31');
  sh.getRange('A2').setValue('STAI As-Sunnah · data diperbarui otomatis dari aplikasi').setFontColor('#66736B');
  sh.getRange(4, 1, rows.length, 2).setValues(rows);
  sh.getRange(4, 1, rows.length, 1).setFontWeight('bold');
  sh.getRange(4, 2, rows.length, 1).setFontSize(14).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#F0F6F2');
  sh.setColumnWidth(1, 360); sh.setColumnWidth(2, 120);
  sh.setHiddenGridlines(true);
}

/* ===================================================== TABEL / SHEET */
function buku_(jenis) {
  if (jenis === 'laporan') return SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('AKUN_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* buat ulang */ } }
  const ss = SpreadsheetApp.create('LAPOR WAKIL IV - Data Akun (RAHASIA)');
  props.setProperty('AKUN_ID', ss.getId());
  return ss;
}

function sheet_(nama) {
  const T = TABEL[nama], ss = buku_(T.buku);
  let sh = ss.getSheetByName(nama);
  if (sh) return sh;
  sh = ss.insertSheet(nama);
  const K = T.kolom, n = K.length;
  sh.getRange(1, 1, 1, n).setValues([K.map(function (c) { return c[1]; })])
    .setFontWeight('bold').setBackground('#0F5A31').setFontColor('#ffffff').setVerticalAlignment('middle').setWrap(true);
  sh.setRowHeight(1, 36);
  sh.setFrozenRows(1);
  K.forEach(function (c, i) {
    sh.setColumnWidth(i + 1, c[2]);
    sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat(formatKolom_(c[3]));
    if (c[3] === 'h' || c[3] === 'hk') sh.hideColumns(i + 1);
  });
  if (T.buku === 'laporan') {
    sh.setFrozenColumns(1);
    sh.getRange(2, 1, sh.getMaxRows() - 1, n).setVerticalAlignment('top').setWrap(true);
    const aturan = [];
    const iKat = K.map(function (c) { return c[0]; }).indexOf('kategori');
    const iSt = K.map(function (c) { return c[0]; }).indexOf('status');
    if (iKat > -1) {
      const rg = sh.getRange(2, iKat + 1, sh.getMaxRows() - 1, 1);
      [[KATEGORI.DARURAT, '#FBEAE8', '#B8322A'], [KATEGORI.SEGERA, '#FCF1DF', '#A8661A'], [KATEGORI.DITUNDA, '#E6F2EA', '#1F7A45']].forEach(function (w) {
        aturan.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(w[0]).setBackground(w[1]).setFontColor(w[2]).setBold(true).setRanges([rg]).build());
      });
    }
    const rs = sh.getRange(2, iSt + 1, sh.getMaxRows() - 1, 1);
    Object.keys(WARNA_STATUS).forEach(function (s) {
      aturan.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(s).setBackground(WARNA_STATUS[s][0]).setFontColor(WARNA_STATUS[s][1]).setBold(true).setRanges([rs]).build());
    });
    sh.setConditionalFormatRules(aturan);
  }
  return sh;
}
function formatKolom_(jenis) {
  return { w: 'dd/mm/yyyy hh:mm', d: 'dd/mm/yyyy', n: '0', f: 'General' }[jenis] || '@';
}

function keSel_(c, obj) {
  const v = obj[c[0]], j = c[3];
  if (j === 'f') return obj.fotoId ? '=HYPERLINK("https://drive.google.com/file/d/' + obj.fotoId + '/view","📷 Lihat foto")' : '';
  if (v === undefined || v === null || v === '') return '';
  if (j === 'w') return new Date(v);
  if (j === 'd') return Utilities.parseDate(v, PENGATURAN.ZONA_WAKTU, 'yyyy-MM-dd');
  if (j === 'n') return Number(v);
  if (j === 'k' || j === 'hk') return KATEGORI[v] || v;
  if (j === 'p') return DAMPAK[v] || v;
  return aman_(v);
}
function dariSel_(c, v) {
  const j = c[3];
  if (v instanceof Date) return j === 'd' ? Utilities.formatDate(v, PENGATURAN.ZONA_WAKTU, 'yyyy-MM-dd') : v.toISOString();
  if (j === 'k' || j === 'hk') return balik_(KATEGORI, v);
  if (j === 'p') return balik_(DAMPAK, v);
  if (j === 'n') return Number(v) || 0;
  return v === null || v === undefined ? '' : String(v);
}
function balik_(peta, label) {
  for (const k in peta) if (peta[k] === label) return k;
  return label;
}

function baca_(nama) {
  const sh = sheet_(nama), last = sh.getLastRow();
  if (last < 2) return [];
  const K = TABEL[nama].kolom;
  return sh.getRange(2, 1, last - 1, K.length).getValues()
    .filter(function (r) { return r[0] !== ''; })
    .map(function (r) { return keObjek_(K, r); });
}
function keObjek_(K, r) {
  const o = {};
  K.forEach(function (c, i) { if (c[3] !== 'f') o[c[0]] = dariSel_(c, r[i]); });
  if (o.fotoId !== undefined) o.fotoUrl = urlFoto_(o.fotoId);
  return o;
}
function tambah_(nama, obj) {
  const T = TABEL[nama], sh = sheet_(nama), K = T.kolom;
  const row = K.map(function (c) { return keSel_(c, obj); });
  let r;
  if (T.terbaruDiAtas) {
    sh.insertRowAfter(1);
    r = 2;
    sh.getRange(r, 1, 1, K.length).setBackground(null).setFontColor('#16221A').setFontWeight('normal').setVerticalAlignment('top').setWrap(true);
    K.forEach(function (c, i) { sh.getRange(r, i + 1).setNumberFormat(formatKolom_(c[3])); });
  } else {
    r = sh.getLastRow() + 1;
    if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  }
  sh.getRange(r, 1, 1, K.length).setValues([row]);
}
function cariBaris_(nama, kunci, nilai) {
  const sh = sheet_(nama), last = sh.getLastRow();
  if (last < 2) return null;
  const K = TABEL[nama].kolom, i = K.map(function (c) { return c[0]; }).indexOf(kunci);
  const v = sh.getRange(2, 1, last - 1, K.length).getValues();
  for (let x = 0; x < v.length; x++) if (String(v[x][i]) === String(nilai)) return { baris: x + 2, data: keObjek_(K, v[x]) };
  return null;
}
function ubahBaris_(nama, baris, patch) {
  const sh = sheet_(nama), K = TABEL[nama].kolom;
  K.forEach(function (c, i) { if (patch.hasOwnProperty(c[0])) sh.getRange(baris, i + 1).setValue(keSel_(c, patch)); });
}
function hapusBaris_(nama, kunci, nilai) {
  const sh = sheet_(nama), last = sh.getLastRow();
  if (last < 2) return;
  const i = TABEL[nama].kolom.map(function (c) { return c[0]; }).indexOf(kunci);
  const v = sh.getRange(2, i + 1, last - 1, 1).getValues();
  for (let x = v.length - 1; x >= 0; x--) if (String(v[x][0]) === String(nilai)) sh.deleteRow(x + 2);
}
function aman_(v) { // cegah teks dianggap rumus
  v = String(v);
  return /^[=+@]/.test(v) ? "'" + v : v;
}
function kunci_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function versi_() { return Number(PropertiesService.getScriptProperties().getProperty('VERSI') || 1); }
function naikkanVersi_() { PropertiesService.getScriptProperties().setProperty('VERSI', String(versi_() + 1)); }

/* ============================================================== UTIL */
function gagal_(pesan, kode) { const e = new Error(pesan); e.code = kode || ''; throw e; }
function teks_(v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 300); }
function tanggal_(v) { v = teks_(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }
function sekarang_() { return new Date().toISOString(); }
function buatId_(p) { return p + '-' + Utilities.formatDate(new Date(), PENGATURAN.ZONA_WAKTU, 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
