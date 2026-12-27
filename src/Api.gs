/* ===== API untuk tampilan yang dihosting di luar Apps Script (GitHub Pages, agar kamera scan bisa dipakai) =====
 * Pasang: di editor Apps Script klik + di samping "File" > Script, beri nama "Api", tempel seluruh isi ini.
 * Jangan menimpa Code.gs. Lalu deploy ulang (New version).
 *
 * KODE AKSES PETUGAS: simpan di Project Settings > Script properties > nama API_PIN (jangan ditulis di file ini
 * bila kodenya ikut diunggah ke GitHub). Tanpa kode, semua fungsi petugas ditolak.
 * Fungsi siswa/guru boleh dipanggil tanpa kode karena sudah dijaga token anggota di dalamnya. */

const API_PIN_BAWAAN = ''; // cadangan bila tidak memakai Script property (jangan isi bila file ini dipublikasikan)

// Fungsi petugas: wajib kode akses
const API_FUNGSI = [
  'lookupIsbn', 'saveBook', 'saveBooks', 'getBooks', 'cekBuku', 'pinjam', 'kembali', 'kembaliById',
  'getRiwayat', 'hapusRiwayat', 'getLoans', 'ocrCover', 'cariBukuDariTeks', 'updateBook',
  'setCover', 'setCoverUrl', 'cariCover', 'deleteBook', 'getDashboard', 'buatPdfDaftar',
  'getMembers', 'saveMember', 'saveMembers', 'deleteMember',
  'getTrending', 'tambahKategori', 'editKategori', 'hapusKategori', 'terapkanKategoriSaran', 'resetKategori',
  'getFolderSumber', 'tambahFolderSumber', 'hapusFolderSumber', 'scanFolderDigital', 'linkFile', 'unlinkFile',
  'aturSembunyi', 'infoFileBaca', 'ambilPotongan', 'infoDigital'
];
// Fungsi siswa/guru: tanpa kode akses (dijaga token anggota)
const API_PUBLIK = ['loginSiswa', 'cekSesiSiswa', 'getBooksSiswa', 'getBacaan', 'getTrendingSiswa', 'getKategori', 'simpanProgres', 'terjemahkan', 'terjemahHalamanScan'];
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

  if (!publik) {
    if (API_FUNGSI.indexOf(fn) < 0) return jsonOut_({ ok: false, msg: 'Fungsi tidak dikenal: ' + fn });
    const pin = apiPin_();
    if (!pin) return jsonOut_({ ok: false, msg: 'Kode akses petugas belum diatur. Isi Script property API_PIN di Apps Script.' });
    if (String(req.pin || '') !== pin) return jsonOut_({ ok: false, auth: true, msg: 'Kode akses salah.' });
  }
  const f = globalThis[fn];
  if (typeof f !== 'function') return jsonOut_({ ok: false, msg: 'Fungsi "' + fn + '" belum ada di proyek Apps Script.' });

  try {
    const hasil = f.apply(null, args);
    return jsonOut_({ ok: true, result: hasil === undefined ? null : hasil });
  } catch (err) {
    return jsonOut_({ ok: false, msg: String((err && err.message) || err) });
  }
}
