// Logika catatan keuangan: ringkasan bulanan, anggaran, dan CSV.

export const CATEGORIES = {
  out: ['Makan & minum', 'Transportasi', 'Tagihan & pulsa', 'Belanja', 'Hiburan', 'Kesehatan', 'Pendidikan', 'Lainnya'],
  in: ['Gaji', 'Uang saku', 'Freelance', 'Lainnya'],
};

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const monthOf = (date) => String(date).slice(0, 7);

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const daysInMonth = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

export const rupiah = (n) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Math.round(n));

/** Ringkasan satu bulan: total, per kategori, per hari, dan pemakaian anggaran. */
export function summarize(txs, month, budgets = {}) {
  const list = txs.filter((t) => monthOf(t.date) === month);
  const income = list.filter((t) => t.type === 'in').reduce((s, t) => s + t.amount, 0);
  const expense = list.filter((t) => t.type === 'out').reduce((s, t) => s + t.amount, 0);

  const byCat = new Map();
  for (const t of list) if (t.type === 'out') byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount);
  for (const c of Object.keys(budgets)) if (budgets[c] > 0 && !byCat.has(c)) byCat.set(c, 0);

  const categories = [...byCat.entries()]
    .map(([category, amount]) => {
      const budget = Number(budgets[category]) || 0;
      return {
        category,
        amount,
        share: expense ? amount / expense : 0,
        budget,
        used: budget ? amount / budget : null,
        over: budget > 0 && amount > budget,
      };
    })
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));

  const daily = Array.from({ length: daysInMonth(month) }, () => 0);
  for (const t of list) if (t.type === 'out') daily[Number(t.date.slice(8, 10)) - 1] += t.amount;

  return { month, income, expense, balance: income - expense, categories, daily, count: list.length };
}

/**
 * Mutasi satu bulan seperti buku tabungan: saldo awal dari semua transaksi
 * sebelum bulan itu, lalu saldo berjalan setelah tiap baris. Urutannya
 * menurut tanggal, transaksi di tanggal yang sama mengikuti urutan dicatat.
 */
export function ledger(txs, month) {
  const opening = txs
    .filter((t) => monthOf(t.date) < month)
    .reduce((s, t) => s + (t.type === 'in' ? t.amount : -t.amount), 0);
  let saldo = opening;
  const rows = txs
    .map((t, i) => [t, i])
    .filter(([t]) => monthOf(t.date) === month)
    .sort(([a, i], [b, j]) => a.date.localeCompare(b.date) || i - j)
    .map(([t]) => {
      saldo += t.type === 'in' ? t.amount : -t.amount;
      return { ...t, saldo };
    });
  return { opening, rows, closing: saldo };
}

/* ---------- CSV ---------- */

const HEADER = ['tanggal', 'jenis', 'kategori', 'jumlah', 'catatan'];
const esc = (v) => (/[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

export function toCsv(txs) {
  const rows = [...txs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [t.date, t.type === 'in' ? 'pemasukan' : 'pengeluaran', t.category, t.amount, t.note ?? '']);
  return [HEADER, ...rows].map((r) => r.map(esc).join(',')).join('\n');
}

// Pemecah CSV sederhana yang paham tanda kutip dan baris baru di dalam kutip.
function parseRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Membaca CSV hasil ekspor. Baris yang tidak valid dilewati dan dilaporkan. */
export function fromCsv(text, makeId) {
  const rows = parseRows(String(text).replace(/^\uFEFF/, ''));
  if (!rows.length) return { txs: [], errors: ['File kosong.'] };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  if (HEADER.some((h, i) => head[i] !== h)) {
    return { txs: [], errors: [`Kolom harus: ${HEADER.join(', ')}.`] };
  }
  const txs = [];
  const errors = [];
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const [date, kind, category, amount, note = ''] = r.map((c) => c.trim());
    const type = kind === 'pemasukan' ? 'in' : kind === 'pengeluaran' ? 'out' : null;
    const value = Number(String(amount).replace(/[^\d]/g, ''));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return errors.push(`Baris ${line}: tanggal harus YYYY-MM-DD.`);
    if (!type) return errors.push(`Baris ${line}: jenis harus pemasukan atau pengeluaran.`);
    if (!value) return errors.push(`Baris ${line}: jumlah harus lebih dari 0.`);
    txs.push({ id: makeId(), date, type, category: category || 'Lainnya', amount: value, note });
  });
  return { txs, errors };
}

/* ---------- Data contoh ---------- */

// Data contoh untuk bulan ini dan bulan lalu, supaya tampilan langsung berisi.
export function sampleData(today, makeId) {
  const cur = monthOf(today);
  const prev = shiftMonth(cur, -1);
  const lastDay = Number(today.slice(8, 10));
  const plan = [
    [prev, 1, 'in', 'Gaji', 4500000, 'Gaji bulanan'],
    [prev, 3, 'out', 'Tagihan & pulsa', 150000, 'Paket data'],
    [prev, 5, 'out', 'Makan & minum', 420000, 'Makan siang seminggu'],
    [prev, 9, 'out', 'Transportasi', 260000, 'Bensin dan parkir'],
    [prev, 14, 'out', 'Belanja', 380000, 'Kebutuhan bulanan'],
    [prev, 20, 'out', 'Hiburan', 120000, 'Nonton'],
    [prev, 24, 'out', 'Makan & minum', 510000, 'Makan siang dua minggu'],
    [cur, 1, 'in', 'Gaji', 4500000, 'Gaji bulanan'],
    [cur, 2, 'out', 'Tagihan & pulsa', 150000, 'Paket data'],
    [cur, 2, 'out', 'Makan & minum', 65000, 'Makan siang'],
    [cur, 3, 'out', 'Transportasi', 90000, 'Bensin'],
    [cur, 4, 'out', 'Makan & minum', 48000, 'Kopi dan roti'],
    [cur, 5, 'out', 'Belanja', 310000, 'Kebutuhan bulanan'],
    [cur, 6, 'in', 'Freelance', 750000, 'Desain poster'],
    [cur, 6, 'out', 'Hiburan', 85000, 'Langganan musik'],
    [cur, 7, 'out', 'Makan & minum', 72000, 'Makan bareng'],
    [cur, 8, 'out', 'Kesehatan', 55000, 'Vitamin'],
  ];
  return plan
    .filter(([m, d]) => m !== cur || d <= lastDay)
    .map(([m, d, type, category, amount, note]) => ({
      id: makeId(),
      date: `${m}-${String(d).padStart(2, '0')}`,
      type,
      category,
      amount,
      note,
    }));
}
