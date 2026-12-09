# Catatan Keuangan

Aplikasi web untuk mencatat pemasukan dan pengeluaran harian, melihat ringkasan
bulanan per kategori, dan mengatur anggaran. Tampilannya meniru buku tabungan:
transaksi dicatat lewat slip, lalu tercetak sebagai baris mutasi dengan saldo
berjalan. Semua data tersimpan di browser, tanpa akun dan tanpa server.

**Coba langsung:** https://khadiam.github.io/catatan-keuangan/
(klik "Isi data contoh" untuk melihat tampilannya dengan data)

![Tampilan Catatan Keuangan](docs/screenshot.png)

## Fitur

- Tambah, ubah, dan hapus transaksi lewat slip: jumlah, tanggal, kategori, dan
  keterangan. Klik baris mutasi untuk mengubahnya.
- Halaman mutasi per bulan: saldo awal yang dibawa dari bulan sebelumnya, lalu
  saldo setelah tiap transaksi (DB untuk keluar, CR untuk masuk).
- Ringkasan per bulan: saldo awal, masuk, keluar, saldo akhir, dan pengeluaran
  bulan lalu.
- Grafik pengeluaran per hari dari titik CSS, tanpa library grafik.
- Pengeluaran per kategori beserta porsinya, dan anggaran per kategori dengan
  tanda kalau melewati batas.
- Ekspor ke CSV untuk cadangan atau dibuka di Excel, dan impor kembali. Baris
  yang tidak valid dilewati dan dilaporkan, bukan membatalkan semuanya.

## Cara kerja

Logikanya ada di [`src/lib/finance.js`](src/lib/finance.js), terpisah dari tampilan:

- `summarize(txs, month, budgets)` menyaring transaksi satu bulan, lalu
  menghitung total, pengeluaran per kategori, per hari, dan pemakaian anggaran.
- `ledger(txs, month)` menghitung saldo awal dari semua transaksi sebelum bulan
  itu, lalu saldo berjalan setelah tiap baris, seperti buku tabungan.
- `toCsv` dan `fromCsv` menulis dan membaca CSV. Pembacanya paham tanda kutip,
  koma di dalam catatan, dan baris baru di dalam kutip, supaya catatan seperti
  `Kado "ulang tahun", untuk adik` tidak merusak file.
- Data disimpan di `localStorage` setiap kali berubah.

## Menjalankan

```bash
npm install
npm run dev     # http://localhost:5173/catatan-keuangan/
npm test        # unit test ringkasan, saldo berjalan, anggaran, dan CSV
npm run build
```

Setiap push ke `main` menjalankan test, build, lalu menerbitkan hasilnya ke
GitHub Pages lewat [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## Teknologi

React 19, Vite, Tailwind CSS, Vitest. Font: IBM Plex Sans Condensed untuk label
yang tercetak di halaman, dan Doto (huruf titik-titik) untuk isian yang meniru
hasil printer dot matrix buku tabungan. Pola pengaman di halaman dibuat dari
gradien CSS.
