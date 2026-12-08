# Catatan Keuangan

Aplikasi web untuk mencatat pemasukan dan pengeluaran harian, melihat ringkasan
bulanan per kategori, dan mengatur anggaran. Semua data tersimpan di browser,
tanpa akun dan tanpa server.

**Coba langsung:** https://khadiam.github.io/catatan-keuangan/
(klik "Isi data contoh" untuk melihat tampilannya dengan data)

![Tampilan Catatan Keuangan](docs/screenshot.png)

## Fitur

- Tambah, ubah, dan hapus transaksi: jumlah, tanggal, kategori, dan catatan.
- Ringkasan per bulan: pemasukan, pengeluaran, sisa, dan pengeluaran bulan lalu.
- Grafik pengeluaran per hari (SVG, tanpa library grafik).
- Pengeluaran per kategori beserta porsinya, dan anggaran per kategori dengan
  tanda kalau melewati batas.
- Ekspor ke CSV untuk cadangan atau dibuka di Excel, dan impor kembali. Baris
  yang tidak valid dilewati dan dilaporkan, bukan membatalkan semuanya.

## Cara kerja

Logikanya ada di [`src/lib/finance.js`](src/lib/finance.js), terpisah dari tampilan:

- `summarize(txs, month, budgets)` menyaring transaksi satu bulan, lalu
  menghitung total, pengeluaran per kategori, per hari, dan pemakaian anggaran.
- `toCsv` dan `fromCsv` menulis dan membaca CSV. Pembacanya paham tanda kutip,
  koma di dalam catatan, dan baris baru di dalam kutip, supaya catatan seperti
  `Kado "ulang tahun", untuk adik` tidak merusak file.
- Data disimpan di `localStorage` setiap kali berubah.

## Menjalankan

```bash
npm install
npm run dev     # http://localhost:5173/catatan-keuangan/
npm test        # unit test ringkasan, anggaran, dan CSV
npm run build
```

Setiap push ke `main` menjalankan test, build, lalu menerbitkan hasilnya ke
GitHub Pages lewat [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## Teknologi

React 19, Vite, Tailwind CSS, Vitest, ikon Lucide. Font: Manrope.
