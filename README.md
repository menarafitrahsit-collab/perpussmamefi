# Perpustakaan Sekolah

Aplikasi perpustakaan sekolah berbasis **Google Apps Script + Google Sheets**. Gratis, tanpa server.

![Dashboard admin](docs/img/admin-cerah.png)

## Fitur
- **Dashboard petugas**: ringkasan, peminjaman terbaru, kategori koleksi, statistik, buku terlambat, dan **buku trending**.
- **Dashboard siswa/guru** (`?mode=siswa`): login dengan nomor anggota, lanjut membaca, kategori, riwayat bacaan, perpustakaan digital, dan buku trending.
- Input buku lewat scan ISBN/QR/barcode, foto sampul (OCR), atau Excel; pinjam dan kembali dengan scan; kartu anggota dan label QR.
- Perpustakaan digital dari folder Google Drive (PDF/EPUB) dengan pembaca bawaan dan terjemahan.
- Tema **cerah dan gelap** (tombol di bilah atas).

| Mode gelap | Dashboard siswa |
|---|---|
| ![gelap](docs/img/admin-gelap.png) | ![siswa](docs/img/siswa.png) |

## Buku trending
Skor = pinjam 30 hari x3 + total pinjam + pembaca 30 hari x2 + total pembaca. Hasil di-cache 10 menit. Bila belum ada data, yang tampil buku terbaru.

## Pemasangan
1. Buat Google Spreadsheet baru, lalu **Extensions > Apps Script**.
2. Salin isi `src/Code.gs` dan `src/Index.html` (file HTML dengan nama `Index`). Aktifkan layanan **Drive API** (Services > +) untuk OCR.
3. Jalankan fungsi `setup()` sekali dan beri izin.
4. **Deploy > New deployment > Web app**. Isi Execute as: *Me*, lalu atur siapa yang boleh mengakses.
5. Dashboard siswa: tambahkan `?mode=siswa` di akhir URL. Daftar anggota ada di sheet `Anggota`.

Atau pakai [clasp](https://github.com/google/clasp): salin `.clasp.json.example` menjadi `.clasp.json`, isi `scriptId`, lalu `clasp push`.


## Publikasi lewat GitHub Pages
Data tetap di Google Sheets; GitHub Pages hanya menyajikan tampilannya (dan membuat kamera scan bisa dipakai) lalu memanggil Web App Apps Script.

1. Pasang **empat** file di Apps Script: `src/Code.gs`, `src/Api.gs`, `src/Akun.gs`, dan `src/Index.html`. Deploy Web App dengan **Who has access: Anyone**.
2. **Project Settings > Script properties > Add**: `API_PIN` = kode awal pilihan Anda (hanya untuk masuk pertama kali).
3. Edit `docs/config.js`, isi `window.PERPUS_API` dengan URL Web App (`.../exec`).
4. GitHub: **Settings > Pages > Deploy from a branch > main / docs > Save**.
5. Buka alamat petugas, masuk awal dengan nama pengguna `admin` dan password = `API_PIN`, lalu buat akun petugas di menu **Akun & password**.
6. (Disarankan) Script property `TUTUP_AKSES_LANGSUNG` = `1` agar fungsi petugas tidak bisa dipanggil langsung dari halaman Apps Script.

## Akun & password
- **Petugas**: nama pengguna + password masing-masing. Dikelola di menu *Akun & password*.
- **Guru & siswa**: masuk dengan Nomor Anggota (atau No. Induk) + password. Pertama kali, mereka membuat password sendiri (diverifikasi dengan No. Induk). Lupa password: petugas mereset di menu *Akun & password*.
- Password disimpan sebagai hash + salt di sheet `Akun`; 5 kali salah mengunci akun 15 menit.

Setelah mengubah `src/Index.html`, jalankan `python3 tools/build_pages.py`.

## Catatan keamanan
- Tampilan siswa hanya menyembunyikan menu petugas; **bukan pengaman**. Batasi akses Web App (mis. hanya akun sekolah) bila data sensitif.
- Kunci petugas (`API_PIN`) hanya disimpan di Script properties, jangan ditulis di repo.
- Jangan commit `.clasp.json`, data Spreadsheet, atau tautan deployment pribadi.
- Data dan file Drive tidak termasuk dalam repositori ini.

## Lisensi
MIT, lihat `LICENSE` (isi nama Anda di baris copyright).
