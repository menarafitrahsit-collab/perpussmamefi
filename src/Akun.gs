/* ===== Akun & password (petugas, guru, siswa) =====
 * Pasang: tambah file Script baru bernama "Akun", tempel seluruh isi ini.
 * - Password disimpan sebagai hash + salt di sheet "Akun" (tidak pernah disimpan polos).
 * - Petugas: username + password. Akun petugas pertama dibuat setelah masuk awal dengan username "admin" dan
 *   password = Script property API_PIN (hanya berlaku selama belum ada akun petugas).
 * - Guru/siswa: masuk dengan Nomor Anggota + password. Password pertama dibuat sendiri di web (verifikasi No. Induk),
 *   atau petugas mereset agar anggota membuat password baru.
 * - 5 kali salah berturut-turut mengunci akun tersebut 15 menit. */
const SH_AKUN = 'Akun';
const H_AKUN = ['ID', 'Peran', 'Nama', 'Salt', 'Hash', 'Dibuat', 'Diubah'];
const PTG_TTL_ = 12 * 3600 * 1000;   // sesi petugas 12 jam
const PW_MIN_ = 6, PW_MAX_ = 100, PW_ITER_ = 500, GAGAL_MAKS_ = 5, KUNCI_DETIK_ = 900;
let API_DISPATCH_ = false;           // diisi true oleh Api.gs saat memanggil fungsi lewat API
let API_USER_ = '';                  // username petugas yang sedang memanggil lewat API

/* ---------- dasar ---------- */
function akunSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SH_AKUN);
  if (!s) {
    s = ss.insertSheet(SH_AKUN);
    s.getRange(1, 1, 1, H_AKUN.length).setValues([H_AKUN]).setFontWeight('bold');
    s.setFrozenRows(1);
    s.getRange('A:G').setNumberFormat('@'); // semua teks
  }
  return s;
}
function akunRows_() {
  const s = akunSheet_(), n = s.getLastRow();
  if (n < 2) return [];
  return s.getRange(2, 1, n - 1, H_AKUN.length).getValues().map(function (r, i) {
    return { row: i + 2, id: String(r[0]), peran: String(r[1]), nama: String(r[2]), salt: String(r[3]), hash: String(r[4]), dibuat: String(r[5]), diubah: String(r[6]) };
  });
}
function cariAkun_(id, peran) {
  const k = String(id).toUpperCase();
  return akunRows_().filter(function (a) { return a.peran === peran && a.id.toUpperCase() === k; })[0] || null;
}
function jumlahPetugas_() { return akunRows_().filter(function (a) { return a.peran === 'petugas'; }).length; }
function hashPw_(salt, pw) {
  let d = Utilities.computeHmacSha256Signature(String(pw), String(salt));
  for (let i = 0; i < PW_ITER_; i++) d = Utilities.computeHmacSha256Signature(d, String(salt));
  return Utilities.base64Encode(d);
}
function sama_(a, b) { // perbandingan waktu-tetap
  a = String(a); b = String(b);
  let r = a.length === b.length ? 0 : 1;
  for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return r === 0;
}
function pwSah_(pw) {
  pw = String(pw || '');
  if (pw.length < PW_MIN_) return 'Password minimal ' + PW_MIN_ + ' karakter.';
  if (pw.length > PW_MAX_) return 'Password terlalu panjang.';
  return '';
}
function simpanAkun_(id, peran, nama, pw, barisLama) {
  const salt = Utilities.getUuid(), now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  const hash = hashPw_(salt, pw), s = akunSheet_();
  if (barisLama) {
    s.getRange(barisLama, 3, 1, 5).setValues([[nama, salt, hash, s.getRange(barisLama, 6).getValue(), now]]);
  } else {
    s.appendRow([id, peran, nama, salt, hash, now, now]);
  }
}
function cekPw_(akun, pw) { return !!akun && sama_(hashPw_(akun.salt, pw), akun.hash); }

/* ---------- pembatas percobaan salah ---------- */
function kunciKey_(k) { return 'lk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, k)); }
function terkunci_(k) { return Number(CacheService.getScriptCache().get(kunciKey_(k)) || 0) >= GAGAL_MAKS_; }
function gagal_(k) { const c = CacheService.getScriptCache(), key = kunciKey_(k); c.put(key, String(Number(c.get(key) || 0) + 1), KUNCI_DETIK_); }
function bersih_(k) { CacheService.getScriptCache().remove(kunciKey_(k)); }
const PESAN_KUNCI_ = 'Terlalu banyak percobaan salah. Coba lagi dalam 15 menit.';

/* ---------- token petugas (bertanda tangan, sama gayanya dengan token siswa) ---------- */
function tokenPetugas_(user) {
  const p = 'PTG:' + user + '|' + (Date.now() + PTG_TTL_);
  return Utilities.base64EncodeWebSafe(p) + '.' + sign_(p);
}
/* Mengembalikan username bila token petugas sah dan akunnya masih ada; selain itu '' */
function cekTokenPetugas_(tok) {
  try {
    const parts = String(tok || '').split('.');
    if (parts.length !== 2) return '';
    const p = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString();
    if (!sama_(sign_(p), parts[1])) return '';
    const x = p.split('|');
    if (x[0].indexOf('PTG:') !== 0 || Number(x[1]) < Date.now()) return '';
    const user = x[0].slice(4);
    if (jumlahPetugas_() === 0) return user === 'admin' ? 'admin' : '';
    return cariAkun_(user, 'petugas') ? user : '';
  } catch (e) { return ''; }
}
function perluPetugas_() {
  if (!API_USER_) throw new Error('Fitur ini hanya bisa dipakai setelah masuk sebagai petugas lewat alamat petugas (GitHub).');
  return API_USER_;
}

/* ---------- login petugas ---------- */
function akunStatus() { return { ok: true, adaPetugas: jumlahPetugas_() > 0 }; }
function loginPetugas(username, password) {
  const u = norm_(username).toLowerCase(), key = 'P|' + u;
  if (!u || !password) return { ok: false, msg: 'Isi nama pengguna dan password.' };
  if (terkunci_(key)) return { ok: false, msg: PESAN_KUNCI_ };
  if (jumlahPetugas_() === 0) { // masuk awal
    const pin = apiPin_();
    if (!pin) return { ok: false, msg: 'Belum ada akun petugas dan Script property API_PIN belum diisi.' };
    if (u === 'admin' && sama_(password, pin)) { bersih_(key); return { ok: true, token: tokenPetugas_('admin'), username: 'admin', nama: 'Admin (masuk awal)', awal: true }; }
    gagal_(key); return { ok: false, msg: 'Nama pengguna atau password salah.' };
  }
  const a = cariAkun_(u, 'petugas');
  if (!cekPw_(a, password)) { gagal_(key); return { ok: false, msg: 'Nama pengguna atau password salah.' }; }
  bersih_(key);
  return { ok: true, token: tokenPetugas_(a.id), username: a.id, nama: a.nama };
}

/* ---------- kelola akun petugas (hanya petugas) ---------- */
function daftarAkunPetugas() {
  perluPetugas_();
  return { ok: true, saya: API_USER_, awal: jumlahPetugas_() === 0,
    list: akunRows_().filter(function (a) { return a.peran === 'petugas'; }).map(function (a) { return { username: a.id, nama: a.nama, dibuat: a.dibuat, diubah: a.diubah }; }) };
}
function buatAkunPetugas(username, nama, password) {
  perluPetugas_();
  const u = norm_(username).toLowerCase();
  if (!/^[a-z0-9_.-]{3,30}$/.test(u)) return { ok: false, msg: 'Nama pengguna 3-30 karakter: huruf kecil, angka, titik, garis bawah atau minus.' };
  if (u === 'admin' && jumlahPetugas_() === 0) return { ok: false, msg: 'Pilih nama pengguna selain "admin".' };
  const e = pwSah_(password); if (e) return { ok: false, msg: e };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (cariAkun_(u, 'petugas')) return { ok: false, msg: 'Nama pengguna sudah dipakai.' };
    simpanAkun_(u, 'petugas', norm_(nama) || u, password);
  } finally { lock.releaseLock(); }
  return { ok: true, msg: 'Akun petugas "' + u + '" dibuat.' };
}
function hapusAkunPetugas(username) {
  perluPetugas_();
  const u = norm_(username).toLowerCase();
  if (u === API_USER_) return { ok: false, msg: 'Tidak bisa menghapus akun yang sedang dipakai.' };
  if (jumlahPetugas_() <= 1) return { ok: false, msg: 'Harus ada minimal satu akun petugas.' };
  const a = cariAkun_(u, 'petugas'); if (!a) return { ok: false, msg: 'Akun tidak ditemukan.' };
  akunSheet_().deleteRow(a.row);
  return { ok: true, msg: 'Akun "' + u + '" dihapus.' };
}
function ubahPasswordSaya(lama, baru) {
  const u = perluPetugas_();
  if (jumlahPetugas_() === 0) return { ok: false, msg: 'Buat akun petugas dulu, lalu ubah password akun itu.' };
  const key = 'P|' + u, a = cariAkun_(u, 'petugas');
  if (terkunci_(key)) return { ok: false, msg: PESAN_KUNCI_ };
  if (!cekPw_(a, lama)) { gagal_(key); return { ok: false, msg: 'Password lama salah.' }; }
  const e = pwSah_(baru); if (e) return { ok: false, msg: e };
  bersih_(key); simpanAkun_(a.id, 'petugas', a.nama, baru, a.row);
  return { ok: true, msg: 'Password diubah.' };
}
/* Petugas mereset password anggota: anggota diminta membuat password baru saat masuk berikutnya */
function resetPasswordAnggota(kode) {
  perluPetugas_();
  const m = cariAnggota_(kode); if (!m) return { ok: false, msg: 'Nomor anggota tidak ditemukan.' };
  const a = cariAkun_(m.id, 'anggota');
  if (!a) return { ok: true, msg: m.nama + ' (' + m.id + ') belum punya password. Minta ia membuat sendiri di halaman siswa.' };
  akunSheet_().deleteRow(a.row); bersih_('A|' + m.id.toUpperCase());
  return { ok: true, msg: 'Password ' + m.nama + ' (' + m.id + ') direset. Ia akan diminta membuat password baru saat masuk.' };
}

/* ---------- guru & siswa ---------- */
function cariAnggota_(kode) {
  const k = norm_(kode).replace(/\s/g, '').toUpperCase(); if (!k) return null;
  const list = memberList_();
  const ag = function (s) { const x = String(s).toUpperCase().match(/^AG-?(\d+)$/); return x ? 'AG-' + parseInt(x[1], 10) : String(s).toUpperCase(); };
  return list.filter(function (x) { return ag(x.id) === ag(k); })[0] ||
         list.filter(function (x) { return x.induk && x.induk.replace(/\s/g, '').toUpperCase() === k; })[0] || null;
}
function hasilMasuk_(m) { return { ok: true, token: buatToken_(m.id), nama: m.nama, id: m.id, kelas: m.kelas }; }
function loginAnggota(kode, password) {
  const m = cariAnggota_(kode);
  if (!m) return { ok: false, msg: 'Nomor tidak terdaftar sebagai anggota perpustakaan. Hubungi petugas perpustakaan untuk mendaftar.' };
  const key = 'A|' + m.id.toUpperCase();
  if (terkunci_(key)) return { ok: false, msg: PESAN_KUNCI_ };
  const a = cariAkun_(m.id, 'anggota');
  if (!a) return { ok: false, needSetup: true, id: m.id, nama: m.nama, msg: 'Kamu belum punya password. Buat password dulu.' };
  if (!password) return { ok: false, msg: 'Masukkan password.' };
  if (!cekPw_(a, password)) { gagal_(key); return { ok: false, msg: 'Nomor atau password salah.' }; }
  bersih_(key);
  return hasilMasuk_(m);
}
/* Pertama kali: anggota membuat password sendiri, diverifikasi dengan No. Induk yang tercatat */
function buatPasswordAnggota(kode, induk, password) {
  const m = cariAnggota_(kode);
  if (!m) return { ok: false, msg: 'Nomor tidak terdaftar sebagai anggota perpustakaan.' };
  const key = 'S|' + m.id.toUpperCase();
  if (terkunci_(key)) return { ok: false, msg: PESAN_KUNCI_ };
  if (cariAkun_(m.id, 'anggota')) return { ok: false, msg: 'Password sudah pernah dibuat. Lupa password? Minta petugas mereset.' };
  if (!m.induk) return { ok: false, msg: 'Datamu belum punya No. Induk, jadi password tidak bisa dibuat sendiri. Minta petugas.' };
  const bersihInduk = function (s) { return String(s || '').replace(/\s/g, '').toUpperCase(); };
  if (!sama_(bersihInduk(induk), bersihInduk(m.induk))) { gagal_(key); return { ok: false, msg: 'No. Induk tidak cocok dengan data anggota.' }; }
  const e = pwSah_(password); if (e) return { ok: false, msg: e };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (cariAkun_(m.id, 'anggota')) return { ok: false, msg: 'Password sudah pernah dibuat. Minta petugas mereset.' };
    simpanAkun_(m.id, 'anggota', m.nama, password);
  } finally { lock.releaseLock(); }
  bersih_(key);
  return hasilMasuk_(m);
}
function ubahPasswordAnggota(token, lama, baru) {
  const m = cekToken_(token);
  if (!m) return { ok: false, auth: true, msg: 'Sesi berakhir. Silakan masuk lagi.' };
  const key = 'A|' + m.id.toUpperCase(), a = cariAkun_(m.id, 'anggota');
  if (terkunci_(key)) return { ok: false, msg: PESAN_KUNCI_ };
  if (!cekPw_(a, lama)) { gagal_(key); return { ok: false, msg: 'Password lama salah.' }; }
  const e = pwSah_(baru); if (e) return { ok: false, msg: e };
  bersih_(key); simpanAkun_(m.id, 'anggota', m.nama, baru, a.row);
  return { ok: true, msg: 'Password diubah.' };
}
