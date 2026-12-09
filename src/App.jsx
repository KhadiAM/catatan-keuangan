import { useEffect, useRef, useState } from 'react';
import {
  CATEGORIES,
  fromCsv,
  ledger,
  monthLabel,
  monthOf,
  rupiah,
  sampleData,
  shiftMonth,
  summarize,
  toCsv,
} from './lib/finance';

const REPO = 'https://github.com/KhadiAM/catatan-keuangan';
const AUTHOR = 'https://khadiam.netlify.app';
const STORE = 'catatan-keuangan:v1';
const MIN_LINES = 14; // halaman buku selalu terlihat penuh garis

const today = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD, waktu lokal
const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const digits = (v) => v.replace(/[^\d]/g, '');
const thousands = (v) => (v === '' ? '' : Number(v).toLocaleString('id-ID'));
const num = (n) => `${n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString('id-ID')}`;
const ddmm = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (d && Array.isArray(d.txs)) return { txs: d.txs, budgets: d.budgets ?? {} };
  } catch {
    /* data rusak atau storage diblokir */
  }
  return { txs: [], budgets: {} };
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

const emptyForm = () => ({ id: null, type: 'out', date: today(), amount: '', category: CATEGORIES.out[0], note: '' });

/* ---------- Halaman mutasi ---------- */

function Mutasi({ month, book, onEdit }) {
  const blanks = Math.max(MIN_LINES - book.rows.length - 1, 0);
  return (
    <table className="rows w-full table-fixed text-sm">
      <thead>
        <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-print">
          <th className="w-7 text-right font-semibold sm:w-8">
            <span className="sr-only">Baris</span>
          </th>
          <th className="w-16 pl-2 font-semibold sm:w-20 sm:pl-3">Tgl</th>
          <th className="font-semibold">Keterangan</th>
          <th className="w-32 pr-2 text-right font-semibold sm:w-36">Mutasi</th>
          <th className="hidden w-32 pr-3 text-right font-semibold sm:table-cell">Saldo</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="text-right text-[11px] text-soft">1</td>
          <td className="dot pl-2 sm:pl-3">{`01/${month.slice(5, 7)}`}</td>
          <td className="dot truncate">SALDO AWAL</td>
          <td className="pr-2 text-right">
            <span className="dot sm:hidden">{num(book.opening)}</span>
          </td>
          <td className="dot hidden pr-3 text-right sm:table-cell">{num(book.opening)}</td>
        </tr>
        {book.rows.map((t, i) => (
          <tr key={t.id} onClick={() => onEdit(t)} className="cursor-pointer hover:bg-white/70">
            <td className="text-right text-[11px] text-soft">{i + 2}</td>
            <td className="dot pl-2 sm:pl-3">{ddmm(t.date)}</td>
            <td className="min-w-0 py-1">
              <button onClick={() => onEdit(t)} className="block w-full min-w-0 text-left" aria-label={`Ubah ${t.note || t.category}`}>
                <span className="dot block truncate uppercase">{t.note || t.category}</span>
                {t.note && <span className="block truncate text-[11px] leading-tight text-soft">{t.category}</span>}
              </button>
            </td>
            <td className="pr-2 text-right">
              <span className="dot whitespace-nowrap">
                {num(t.amount)} <span className={t.type === 'in' ? 'text-print' : ''}>{t.type === 'in' ? 'CR' : 'DB'}</span>
              </span>
              <span className={`dot block text-[11px] sm:hidden ${t.saldo < 0 ? 'text-red' : 'text-soft'}`}>{num(t.saldo)}</span>
            </td>
            <td className={`dot hidden pr-3 text-right sm:table-cell ${t.saldo < 0 ? 'text-red' : ''}`}>{num(t.saldo)}</td>
          </tr>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <tr key={`b${i}`} aria-hidden>
            <td className="text-right text-[11px] text-soft/60">{book.rows.length + i + 2}</td>
            <td />
            <td />
            <td />
            <td className="hidden sm:table-cell" />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------- Grafik keluar per hari ---------- */

function DailyDots({ daily, month }) {
  const max = Math.max(...daily, 1);
  const todayIdx = month === monthOf(today()) ? Number(today().slice(8, 10)) - 1 : -1;
  return (
    <div>
      <div className="flex h-24 items-end" role="img" aria-label="Pengeluaran per hari">
        {daily.map((v, i) => (
          <div
            key={i}
            title={`${i + 1}: ${rupiah(v)}`}
            className={`dots flex-1 ${i === todayIdx ? 'text-ribbon' : 'text-print/70'}`}
            style={{ height: v ? `${Math.max(Math.round(((v / max) * 96) / 5) * 5, 5)}px` : '0' }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between border-t border-print/40 pt-1 text-[11px] text-soft">
        <span>1</span>
        <span>{Math.ceil(daily.length / 2)}</span>
        <span>{daily.length}</span>
      </div>
    </div>
  );
}

/* ---------- Slip catat ---------- */

function Slip({ form, setForm, onSave, onDelete, onClose }) {
  const amountRef = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => amountRef.current?.focus(), 30);
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', esc);
    };
  }, [onClose]);

  const income = form.type === 'in';
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-ribbon/40 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <form
        onSubmit={onSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border-t-4 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4 shadow-xl sm:border-t-0 sm:border-l-8"
        style={{ background: income ? '#e2eef8' : '#f9e3e1', borderColor: income ? '#4a78a8' : '#c0574d' }}
        aria-label={form.id ? 'Ubah catatan' : 'Isi slip'}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-soft">{form.id ? 'Ubah catatan' : 'Slip baru'}</p>
            <h2 className="text-xl font-semibold uppercase tracking-wide">{income ? 'Slip pemasukan' : 'Slip pengeluaran'}</h2>
          </div>
          <button type="button" onClick={onClose} className="text-sm text-soft underline-offset-2 hover:underline">
            Tutup
          </button>
        </div>

        <fieldset className="mt-3 flex gap-4 text-sm">
          <legend className="sr-only">Jenis</legend>
          {[
            ['out', 'Pengeluaran (DB)'],
            ['in', 'Pemasukan (CR)'],
          ].map(([v, l]) => (
            <label key={v} className="flex items-center gap-1.5">
              <input
                type="radio"
                name="type"
                checked={form.type === v}
                onChange={() => setForm((f) => ({ ...f, type: v, category: CATEGORIES[v][0] }))}
                className="accent-[var(--ribbon)]"
              />
              {l}
            </label>
          ))}
        </fieldset>

        <div className="mt-3 grid grid-cols-[8.5rem_1fr] gap-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-soft">
            Tanggal
            <input type="date" className="box mt-1 text-sm font-normal normal-case tracking-normal text-ribbon" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required />
          </label>
          <label className="text-[11px] font-semibold uppercase tracking-wider text-soft">
            Jumlah (Rp)
            <input
              ref={amountRef}
              className="box dot mt-1 text-right text-lg tracking-normal text-ribbon"
              inputMode="numeric"
              placeholder="0"
              value={thousands(form.amount)}
              onChange={(e) => setForm((f) => ({ ...f, amount: digits(e.target.value) }))}
              required
            />
          </label>
        </div>

        <fieldset className="mt-3">
          <legend className="text-[11px] font-semibold uppercase tracking-wider text-soft">Kategori</legend>
          <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            {CATEGORIES[form.type].map((c) => (
              <label key={c} className="flex items-center gap-1.5">
                <input type="radio" name="category" checked={form.category === c} onChange={() => setForm((f) => ({ ...f, category: c }))} className="accent-[var(--ribbon)]" />
                {c}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="mt-3 block text-[11px] font-semibold uppercase tracking-wider text-soft">
          Keterangan
          <input className="box mt-1 text-sm font-normal normal-case tracking-normal text-ribbon" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="opsional, misalnya Makan siang" />
        </label>

        <div className="mt-4 flex items-center gap-3">
          {form.id && (
            <button type="button" onClick={() => onDelete(form.id)} className="text-sm text-red underline-offset-2 hover:underline">
              Hapus catatan
            </button>
          )}
          <button className="ml-auto bg-ribbon px-6 py-2.5 font-semibold text-white hover:bg-[#1d1b30]">{form.id ? 'Simpan perubahan' : 'Cetak ke buku'}</button>
        </div>
      </form>
    </div>
  );
}

/* ---------- Aplikasi ---------- */

const TABS = [
  ['mutasi', 'Mutasi'],
  ['kategori', 'Kategori & anggaran'],
  ['data', 'Data'],
];

export default function App() {
  const [data, setData] = useState(load);
  const [month, setMonth] = useState(() => monthOf(today()));
  const [view, setView] = useState('mutasi');
  const [form, setForm] = useState(null); // null = slip tertutup
  const [notice, setNotice] = useState('');
  const fileRef = useRef(null);
  const { txs, budgets } = data;

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(data));
    } catch {
      /* storage diblokir */
    }
  }, [data]);

  const s = summarize(txs, month, budgets);
  const prev = summarize(txs, shiftMonth(month, -1));
  const book = ledger(txs, month);

  const save = (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!amount || !form.date) return;
    const tx = { ...form, id: form.id ?? makeId(), amount, note: form.note.trim() };
    setData((d) => ({ ...d, txs: form.id ? d.txs.map((t) => (t.id === form.id ? tx : t)) : [...d.txs, tx] }));
    setMonth(monthOf(tx.date));
    setView('mutasi');
    setForm(null);
  };

  const remove = (id) => {
    setData((d) => ({ ...d, txs: d.txs.filter((t) => t.id !== id) }));
    setForm(null);
  };

  const importCsv = async (file) => {
    const { txs: added, errors } = fromCsv(await file.text(), makeId);
    if (added.length) setData((d) => ({ ...d, txs: [...d.txs, ...added] }));
    setNotice(`${added.length} transaksi diimpor.${errors.length ? ` ${errors.length} baris dilewati: ${errors.slice(0, 3).join(' ')}` : ''}`);
  };

  const editTx = (t) => setForm({ ...t, amount: String(t.amount) });
  const closeSlip = () => setForm(null);
  const spent = s.categories.filter((c) => c.amount > 0 || c.budget > 0);

  return (
    <div className="min-h-screen px-3 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl">
        {/* ---------- Sampul ---------- */}
        <header className="bg-cover px-5 pb-4 pt-5 text-[#e8efe6] sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.35em] text-[#e8efe6]/60">Buku</p>
              <h1 className="text-2xl font-semibold uppercase tracking-[0.18em] sm:text-3xl">Catatan Keuangan</h1>
            </div>
            <div className="flex items-center gap-1 text-sm">
              <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Bulan sebelumnya" className="px-2 py-1 hover:bg-white/10">
                ‹
              </button>
              <span className="min-w-32 text-center font-medium uppercase tracking-wider" aria-live="polite">
                {monthLabel(month)}
              </span>
              <button onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Bulan berikutnya" className="px-2 py-1 hover:bg-white/10">
                ›
              </button>
            </div>
          </div>
        </header>

        {/* ---------- Tab halaman ---------- */}
        <div className="flex items-end gap-1 bg-cover/90 px-3 pt-2 sm:px-6">
          {TABS.map(([v, l]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-current={view === v ? 'page' : undefined}
              className={`px-3 py-1.5 text-sm font-medium ${view === v ? 'bg-page text-ribbon' : 'text-[#e8efe6]/75 hover:text-white'}`}
            >
              {l}
            </button>
          ))}
          <button onClick={() => setForm(emptyForm())} className="mb-1.5 ml-auto bg-[#e8efe6] px-3 py-1 text-sm font-semibold text-cover hover:bg-white">
            + Isi slip
          </button>
        </div>

        <main className="page px-3 pb-6 pt-5 sm:px-8 sm:pt-6">
          {/* ---------- Mutasi ---------- */}
          {view === 'mutasi' && (
            <>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 px-1 text-[11px] uppercase tracking-wider text-print">
                <span>Mutasi {monthLabel(month)}</span>
                <span>{book.rows.length} transaksi</span>
              </div>
              <Mutasi month={month} book={book} onEdit={editTx} />

              {txs.length === 0 && (
                <div className="mt-5 border border-dashed border-print/50 bg-white/60 p-4 text-sm">
                  <p className="font-semibold">Buku ini masih kosong.</p>
                  <p className="mt-0.5 text-soft">Isi slip untuk mencatat pemasukan atau pengeluaran, atau lihat dulu dengan data contoh.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => setForm(emptyForm())} className="bg-ribbon px-4 py-2 font-semibold text-white">
                      Isi slip
                    </button>
                    <button
                      onClick={() => setData((d) => ({ ...d, txs: sampleData(today(), makeId) }))}
                      className="border border-ribbon px-4 py-2 font-semibold"
                    >
                      Isi data contoh
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_15rem]">
                <section>
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-print">Keluar per hari</h2>
                  <div className="mt-2">
                    <DailyDots daily={s.daily} month={month} />
                  </div>
                </section>
                <section className="text-sm">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-print">Ringkasan</h2>
                  <dl className="mt-2 space-y-1">
                    {[
                      ['Saldo awal', book.opening],
                      ['Masuk (CR)', s.income],
                      ['Keluar (DB)', s.expense],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3">
                        <dt className="text-soft">{k}</dt>
                        <dd className="dot">{num(v)}</dd>
                      </div>
                    ))}
                    <div className="flex justify-between gap-3 border-t border-ribbon/60 pt-1">
                      <dt className="font-semibold">Saldo akhir</dt>
                      <dd className={`dot text-base  ${book.closing < 0 ? 'text-red' : ''}`}>{num(book.closing)}</dd>
                    </div>
                    {prev.expense > 0 && (
                      <p className="pt-1 text-[12px] text-soft">
                        Keluar bulan lalu <span className="dot text-ribbon">{num(prev.expense)}</span>
                      </p>
                    )}
                  </dl>
                </section>
              </div>
            </>
          )}

          {/* ---------- Kategori & anggaran ---------- */}
          {view === 'kategori' && (
            <section>
              <div className="mb-3 px-1">
                <h2 className="text-lg font-semibold">Pengeluaran per kategori, {monthLabel(month)}</h2>
                <p className="text-sm text-soft">Isi anggaran per bulan kalau ingin dibatasi. Kosong berarti tanpa batas.</p>
              </div>
              <table className="rows w-full table-fixed text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-print">
                    <th className="font-semibold">Kategori</th>
                    <th className="w-24 text-right font-semibold sm:w-28">Keluar</th>
                    <th className="hidden w-16 text-right font-semibold sm:table-cell">Porsi</th>
                    <th className="w-28 pl-3 text-right font-semibold sm:w-36">Anggaran</th>
                  </tr>
                </thead>
                <tbody>
                  {CATEGORIES.out.map((c) => {
                    const row = spent.find((x) => x.category === c);
                    const amount = row?.amount ?? 0;
                    return (
                      <tr key={c}>
                        <td className="py-1.5">
                          <span className="block">{c}</span>
                          {row?.budget > 0 && (
                            <span className={`block text-[11px] ${row.over ? 'font-semibold text-red' : 'text-soft'}`}>
                              {row.over ? `LEWAT ${num(amount - row.budget)}` : `sisa ${num(row.budget - amount)}`}
                            </span>
                          )}
                        </td>
                        <td className={`dot text-right ${row?.over ? 'text-red' : ''}`}>{amount ? num(amount) : '-'}</td>
                        <td className="hidden text-right text-soft sm:table-cell">{amount && s.expense ? `${Math.round((amount / s.expense) * 100)}%` : ''}</td>
                        <td className="pl-3">
                          <input
                            className="box dot py-1 text-right tracking-normal placeholder:font-sans placeholder:text-xs placeholder:font-normal"
                            inputMode="numeric"
                            value={thousands(String(budgets[c] || ''))}
                            onChange={(e) => setData((d) => ({ ...d, budgets: { ...d.budgets, [c]: Number(digits(e.target.value)) || 0 } }))}
                            placeholder="tanpa batas"
                            aria-label={`Anggaran ${c}`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="font-semibold">
                    <td className="pt-2">Jumlah</td>
                    <td className="dot pt-2 text-right">{num(s.expense)}</td>
                    <td className="hidden sm:table-cell" />
                    <td />
                  </tr>
                </tfoot>
              </table>
            </section>
          )}

          {/* ---------- Data ---------- */}
          {view === 'data' && (
            <section className="max-w-lg space-y-5 px-1 text-sm">
              <div>
                <h2 className="text-lg font-semibold">Cadangan data</h2>
                <p className="text-soft">
                  Semua catatan hanya tersimpan di browser ini (localStorage), tanpa akun dan tanpa server. Simpan sebagai CSV supaya aman, atau buka
                  di Excel.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => download(`catatan-keuangan-${today()}.csv`, toCsv(txs))} disabled={!txs.length} className="bg-ribbon px-4 py-2 font-semibold text-white disabled:opacity-40">
                  Ekspor CSV
                </button>
                <button onClick={() => fileRef.current?.click()} className="border border-ribbon px-4 py-2 font-semibold">
                  Impor CSV
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) importCsv(e.target.files[0]);
                    e.target.value = '';
                  }}
                />
              </div>
              {notice && (
                <p className="border-l-2 border-print pl-3" role="status">
                  {notice}
                </p>
              )}
              <p className="text-soft">
                Kolom CSV: <code className="text-ribbon">tanggal, jenis, kategori, jumlah, catatan</code>. Baris yang tidak valid dilewati dan dilaporkan.
              </p>
              <div className="flex flex-wrap gap-4 border-t border-line pt-4">
                {txs.length === 0 && (
                  <button onClick={() => setData((d) => ({ ...d, txs: sampleData(today(), makeId) }))} className="text-print underline-offset-2 hover:underline">
                    Isi data contoh
                  </button>
                )}
                <button
                  onClick={() => {
                    if (window.confirm('Hapus semua catatan di browser ini?')) setData({ txs: [], budgets: {} });
                  }}
                  className="text-red underline-offset-2 hover:underline"
                >
                  Hapus semua catatan
                </button>
              </div>
            </section>
          )}
        </main>

        <p className="mt-4 text-center text-xs text-soft">
          Dibuat oleh{' '}
          <a href={AUTHOR} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-ribbon hover:underline">
            Khadi Akbar Mulyadi
          </a>
          {' · '}
          <a href={REPO} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-ribbon hover:underline">
            kode sumber
          </a>
        </p>
      </div>

      {form && <Slip form={form} setForm={setForm} onSave={save} onDelete={remove} onClose={closeSlip} />}
    </div>
  );
}
