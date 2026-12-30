/* ===== API untuk tampilan yang dihosting di luar Apps Script (GitHub Pages, agar kamera scan bisa dipakai) =====
 * Pasang: di editor Apps Script, file Script bernama "Api" (tempel seluruh isi ini). Butuh juga file "Akun".
 * Setelah itu deploy ulang (New version).
 *
 * Petugas masuk dengan username + password (lihat Akun.gs) dan mengirim token sesi di setiap permintaan.
 * Masuk awal: username "admin", password = Script property API_PIN (hanya sampai akun petugas pertama dibuat).
 * Fungsi guru/siswa boleh dipanggil tanpa login petugas karena dijaga token anggota di dalamnya. */

const API_PIN_BAWAAN = ''; // cadangan bila tidak memakai Script property (jangan isi bila file ini dipublikasikan)

// Fungsi petugas: wajib sesi petugas
const API_FUNGSI = [
  'lookupIsbn', 'saveBook', 'saveBooks', 'getBooks', 'cekBuku', 'pinjam', 'kembali', 'kembaliById',
  'getRiwayat', 'hapusRiwayat', 'getLoans', 'ocrCover', 'cariBukuDariTeks', 'updateBook',
  'setCover', 'setCoverUrl', 'cariCover', 'deleteBook', 'getDashboard', 'buatPdfDaftar',
  'getMembers', 'saveMember', 'saveMembers', 'deleteMember',
  'getTrending', 'tambahKategori', 'editKategori', 'hapusKategori', 'terapkanKategoriSaran', 'resetKategori',
  'getFolderSumber', 'tambahFolderSumber', 'hapusFolderSumber', 'scanFolderDigital', 'linkFile', 'unlinkFile',
  'aturSembunyi', 'petakanFolder', 'aturKelompok', 'isiOtomatis', 'bacaCover', 'isiCoverEpub', 'kembalikanJudul', 'infoFileBaca', 'ambilPotongan', 'infoDigital',
  'daftarAkunPetugas', 'buatAkunPetugas', 'hapusAkunPetugas', 'ubahPasswordSaya', 'resetPasswordAnggota'
];
// Fungsi tanpa sesi petugas (login, atau dijaga token anggota di dalamnya)
const API_PUBLIK = ['akunStatus', 'loginPetugas', 'loginAnggota', 'buatPasswordAnggota', 'ubahPasswordAnggota',
  'cekSesiSiswa', 'getBooksSiswa', 'getBacaan', 'getTrendingSiswa', 'getKategori', 'simpanProgres', 'terjemahkan', 'terjemahHalamanScan'];
// Boleh publik hanya bila argumen token pada posisi ini sah
const API_BACA = { infoFileBaca: 1, ambilPotongan: 3 };

function jsonOut_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function apiPin_() { return PropertiesService.getScriptProperties().getProperty('API_PIN') || API_PIN_BAWAAN; }

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); }
  catch (err) { return jsonOut_({ ok: false, msg: 'Permintaan tidak valid.' }); }

  const fn = String(req.fn || ''), args = Array.isArray(req.args) ? req.args : [];
  let publik = API_PUBLIK.indexOf(fn) >= 0;
  if (!publik && API_BACA[fn] && cekToken_(args[API_BACA[fn]])) publik = true;

  let user = '';
  if (!publik) {
    if (API_FUNGSI.indexOf(fn) < 0) return jsonOut_({ ok: false, msg: 'Fungsi tidak dikenal: ' + fn });
    user = cekTokenPetugas_(req.token);
    if (!user) return jsonOut_({ ok: false, auth: true, msg: 'Silakan masuk sebagai petugas.' });
  }
  const f = globalThis[fn];
  if (typeof f !== 'function') return jsonOut_({ ok: false, msg: 'Fungsi "' + fn + '" belum ada di proyek Apps Script.' });

  try {
    API_DISPATCH_ = true; API_USER_ = user;
    const hasil = f.apply(null, args);
    return jsonOut_({ ok: true, result: hasil === undefined ? null : hasil });
  } catch (err) {
    return jsonOut_({ ok: false, msg: String((err && err.message) || err) });
  }
}
