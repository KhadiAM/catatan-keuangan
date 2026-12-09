import { describe, expect, it } from 'vitest';
import { daysInMonth, fromCsv, ledger, monthLabel, sampleData, shiftMonth, summarize, toCsv } from './finance';

let n = 0;
const id = () => `t${n++}`;

const txs = [
  { id: 'a', date: '2026-12-01', type: 'in', category: 'Gaji', amount: 5000000, note: '' },
  { id: 'b', date: '2026-12-02', type: 'out', category: 'Makan & minum', amount: 300000, note: '' },
  { id: 'c', date: '2026-12-02', type: 'out', category: 'Transportasi', amount: 100000, note: '' },
  { id: 'd', date: '2026-12-15', type: 'out', category: 'Makan & minum', amount: 100000, note: '' },
  { id: 'e', date: '2026-11-30', type: 'out', category: 'Belanja', amount: 999999, note: '' },
];

describe('bulan', () => {
  it('menggeser bulan melewati tahun', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });

  it('menghitung jumlah hari', () => {
    expect(daysInMonth('2028-02')).toBe(29);
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2026-12')).toBe(31);
  });

  it('memberi nama bulan dalam bahasa Indonesia', () => {
    expect(monthLabel('2026-08')).toBe('Agustus 2026');
  });
});

describe('summarize', () => {
  it('hanya menghitung transaksi di bulan itu', () => {
    const s = summarize(txs, '2026-12');
    expect(s).toMatchObject({ income: 5000000, expense: 500000, balance: 4500000, count: 4 });
  });

  it('mengurutkan kategori dan menghitung porsinya', () => {
    const s = summarize(txs, '2026-12');
    expect(s.categories.map((c) => [c.category, c.amount, c.share])).toEqual([
      ['Makan & minum', 400000, 0.8],
      ['Transportasi', 100000, 0.2],
    ]);
  });

  it('menjumlahkan pengeluaran per hari', () => {
    const s = summarize(txs, '2026-12');
    expect(s.daily).toHaveLength(31);
    expect(s.daily[1]).toBe(400000);
    expect(s.daily[14]).toBe(100000);
  });

  it('menandai kategori yang melewati anggaran', () => {
    const s = summarize(txs, '2026-12', { 'Makan & minum': 350000, Hiburan: 200000 });
    const makan = s.categories.find((c) => c.category === 'Makan & minum');
    const hiburan = s.categories.find((c) => c.category === 'Hiburan');
    expect(makan.over).toBe(true);
    expect(makan.used).toBeCloseTo(400000 / 350000);
    expect(hiburan).toMatchObject({ amount: 0, over: false, used: 0 });
  });
});

describe('CSV', () => {
  it('ekspor lalu impor menghasilkan data yang sama', () => {
    const tricky = [...txs, { id: 'f', date: '2026-12-20', type: 'out', category: 'Lainnya', amount: 12000, note: 'Kado "ulang tahun", untuk adik' }];
    const back = fromCsv(toCsv(tricky), id);
    expect(back.errors).toEqual([]);
    const strip = (list) => list.map(({ date, type, category, amount, note }) => ({ date, type, category, amount, note })).sort((a, b) => a.date.localeCompare(b.date) || a.amount - b.amount);
    expect(strip(back.txs)).toEqual(strip(tricky));
  });

  it('melaporkan baris yang tidak valid tanpa membatalkan semuanya', () => {
    const csv = ['tanggal,jenis,kategori,jumlah,catatan', '2026-12-01,pengeluaran,Makan & minum,25000,', '01/12/2026,pengeluaran,X,1,', '2026-12-02,transfer,X,1,', '2026-12-03,pemasukan,Gaji,0,'].join('\n');
    const r = fromCsv(csv, id);
    expect(r.txs).toHaveLength(1);
    expect(r.errors).toHaveLength(3);
  });

  it('menolak file dengan kolom yang salah', () => {
    expect(fromCsv('a,b,c\n1,2,3', id).errors[0]).toMatch(/Kolom harus/);
  });
});

describe('sampleData', () => {
  it('tidak membuat transaksi setelah hari ini', () => {
    const data = sampleData('2026-12-04', id);
    expect(data.every((t) => t.date <= '2026-12-04')).toBe(true);
    expect(data.some((t) => t.date.startsWith('2026-11'))).toBe(true);
  });
});

describe('ledger', () => {
  it('membawa saldo bulan lalu dan menghitung saldo berjalan', () => {
    const l = ledger(txs, '2026-12');
    expect(l.opening).toBe(-999999);
    expect(l.rows.map((r) => [r.id, r.saldo])).toEqual([
      ['a', 4000001],
      ['b', 3700001],
      ['c', 3600001],
      ['d', 3500001],
    ]);
    expect(l.closing).toBe(3500001);
  });

  it('bulan tanpa transaksi hanya berisi saldo awal', () => {
    expect(ledger(txs, '2027-01')).toEqual({ opening: 3500001, rows: [], closing: 3500001 });
  });
});

describe('BOM', () => {
  it('file hasil ekspor (diawali BOM untuk Excel) bisa diimpor kembali', () => {
    const { txs: back, errors } = fromCsv('﻿' + toCsv(txs), id);
    expect(errors).toEqual([]);
    expect(back).toHaveLength(txs.length);
  });
});
