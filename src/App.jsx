import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Pencil, Trash2, Upload } from 'lucide-react';
import {
  CATEGORIES,
  fromCsv,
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

const today = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD, waktu lokal
const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const digits = (v) => v.replace(/[^\d]/g, '');
const thousands = (v) => (v === '' ? '' : Number(v).toLocaleString('id-ID'));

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

/* ---------- Grafik harian ---------- */

function DailyChart({ daily, month }) {
  const max = Math.max(...daily, 1);
  const isCurrent = month === monthOf(today());
  const todayIdx = isCurrent ? Number(today().slice(8, 10)) - 1 : -1;
  const W = daily.length * 12;
  return (
    <div>
      <svg viewBox={`0 0 ${W} 100`} className="h-32 w-full" preserveAspectRatio="none" role="img" aria-label="Pengeluaran per hari">
        {daily.map((v, i) => {
          const h = v ? Math.max((v / max) * 96, 2) : 0;
          return (
            <rect
              key={i}
              x={i * 12 + 2}
              y={100 - h}
              width="8"
              height={h}
              rx="1.5"
              className={i === todayIdx ? 'fill-signal' : 'fill-ink/70'}
            >
              <title>{`${i + 1}: ${rupiah(v)}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
        <span>1</span>
        <span>{Math.ceil(daily.length / 2)}</span>
        <span>{daily.length}</span>
      </div>
    </div>
  );
}

/* ---------- Aplikasi ---------- */

export default function App() {
  const [data, setData] = useState(load);
  const [month, setMonth] = useState(() => monthOf(today()));
  const [form, setForm] = useState(emptyForm);
  const [editBudget, setEditBudget] = useState(false);
  const [notice, setNotice] = useState('');
  const fileRef = useRef(null);
  const amountRef = useRef(null);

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
  const list = txs.filter((t) => monthOf(t.date) === month).sort((a, b) => b.date.localeCompare(a.date));

  const save = (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!amount || !form.date) return;
    const tx = { ...form, id: form.id ?? makeId(), amount, note: form.note.trim() };
    setData((d) => ({ ...d, txs: form.id ? d.txs.map((t) => (t.id === form.id ? tx : t)) : [...d.txs, tx] }));
    setMonth(monthOf(tx.date));
    setForm({ ...emptyForm(), type: form.type, category: form.category, date: form.date });
    amountRef.current?.focus();
  };

  const startEdit = (t) => {
    setForm({ ...t, amount: String(t.amount) });
    amountRef.current?.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = (id) => setData((d) => ({ ...d, txs: d.txs.filter((t) => t.id !== id) }));

  const importCsv = async (file) => {
    const { txs: added, errors } = fromCsv(await file.text(), makeId);
    if (added.length) setData((d) => ({ ...d, txs: [...d.txs, ...added] }));
    setNotice(
      `${added.length} transaksi diimpor.${errors.length ? ` ${errors.length} baris dilewati: ${errors.slice(0, 3).join(' ')}` : ''}`,
    );
  };

  const groups = list.reduce((m, t) => m.set(t.date, [...(m.get(t.date) ?? []), t]), new Map());

  return (
    <div className="min-h-screen">
      <header className="border-b border-rule">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <p className="flex items-center gap-2 font-medium">
            <span aria-hidden className="block h-2 w-2 rotate-45 bg-signal" />
            Catatan Keuangan
          </p>
          <nav className="flex items-center gap-4 text-sm text-muted">
            <a href={REPO} target="_blank" rel="noreferrer" className="hover:text-ink">
              Kode sumber
            </a>
            <a href={AUTHOR} target="_blank" rel="noreferrer" className="hover:text-ink">
              Pembuat
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Catatan Keuangan</h1>
            <p className="mt-2 text-muted">Data tersimpan di browser ini saja. Ekspor ke CSV untuk cadangan.</p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-rule p-1">
            <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Bulan sebelumnya" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-raised">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-36 text-center font-medium" aria-live="polite">
              {monthLabel(month)}
            </span>
            <button onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Bulan berikutnya" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-raised">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ---------- Ringkasan ---------- */}
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            ['Pemasukan', s.income, 'text-ok'],
            ['Pengeluaran', s.expense, 'text-signal'],
            ['Sisa', s.balance, s.balance < 0 ? 'text-signal' : ''],
          ].map(([k, v, tone]) => (
            <div key={k} className="card p-5">
              <p className="font-mono text-xs text-muted">{k}</p>
              <p className={`mt-1 text-2xl font-medium tracking-tight ${tone}`}>{rupiah(v)}</p>
              {k === 'Pengeluaran' && prev.expense > 0 && (
                <p className="mt-1 text-xs text-muted">
                  {monthLabel(shiftMonth(month, -1))}: {rupiah(prev.expense)}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
          {/* ---------- Form ---------- */}
          <form onSubmit={save} className="card h-fit space-y-4 p-5 sm:p-6" aria-label="Tambah transaksi">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-rule p-1">
              {[
                ['out', 'Pengeluaran'],
                ['in', 'Pemasukan'],
              ].map(([v, l]) => (
                <button
                  type="button"
                  key={v}
                  aria-pressed={form.type === v}
                  onClick={() => setForm((f) => ({ ...f, type: v, category: CATEGORIES[v][0] }))}
                  className={`rounded-lg py-1.5 text-sm ${form.type === v ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}
                >
                  {l}
                </button>
              ))}
            </div>
            <label className="block text-sm">
              <span className="font-medium">Jumlah</span>
              <span className="field mt-1.5 flex items-center gap-1.5 focus-within:border-signal">
                <span className="text-muted">Rp</span>
                <input
                  ref={amountRef}
                  className="w-full min-w-0 bg-transparent text-base outline-none"
                  inputMode="numeric"
                  value={thousands(form.amount)}
                  onChange={(e) => setForm((f) => ({ ...f, amount: digits(e.target.value) }))}
                  required
                />
              </span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-medium">Tanggal</span>
                <input
                  type="date"
                  className="field mt-1.5"
                  value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                  required
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium">Kategori</span>
                <select
                  className="field mt-1.5 font-sans"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                >
                  {CATEGORIES[form.type].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-sm">
              <span className="font-medium">Catatan</span>
              <input
                className="field mt-1.5 font-sans"
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="Opsional"
              />
            </label>
            <div className="flex gap-2">
              <button className="flex-1 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-paper hover:bg-signal">
                {form.id ? 'Simpan perubahan' : 'Tambah'}
              </button>
              {form.id && (
                <button type="button" onClick={() => setForm(emptyForm())} className="rounded-xl border border-rule px-4 text-sm">
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="min-w-0 space-y-6">
            {txs.length === 0 ? (
              <div className="card p-6 text-center sm:p-10">
                <p className="text-lg font-medium">Belum ada catatan.</p>
                <p className="mt-1 text-muted">Tambahkan transaksi pertama, atau lihat dulu dengan data contoh.</p>
                <button
                  onClick={() => setData((d) => ({ ...d, txs: sampleData(today(), makeId) }))}
                  className="mt-5 rounded-xl border border-rule px-4 py-2.5 text-sm hover:border-ink/40"
                >
                  Isi data contoh
                </button>
              </div>
            ) : (
              <>
                {/* ---------- Grafik ---------- */}
                <div className="card p-5 sm:p-6">
                  <h2 className="mb-4 font-mono text-xs text-muted">Pengeluaran per hari</h2>
                  <DailyChart daily={s.daily} month={month} />
                </div>

                {/* ---------- Kategori & anggaran ---------- */}
                <div className="card p-5 sm:p-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-mono text-xs text-muted">Pengeluaran per kategori</h2>
                    <button onClick={() => setEditBudget((v) => !v)} className="text-xs text-muted hover:text-ink">
                      {editBudget ? 'Selesai' : 'Atur anggaran'}
                    </button>
                  </div>

                  {editBudget ? (
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                      {CATEGORIES.out.map((c) => (
                        <li key={c}>
                          <label className="block text-sm">
                            <span>{c}</span>
                            <span className="field mt-1 flex items-center gap-1.5 focus-within:border-signal">
                              <span className="text-muted">Rp</span>
                              <input
                                className="w-full min-w-0 bg-transparent outline-none"
                                inputMode="numeric"
                                value={thousands(String(budgets[c] ?? ''))}
                                onChange={(e) =>
                                  setData((d) => ({ ...d, budgets: { ...d.budgets, [c]: Number(digits(e.target.value)) || 0 } }))
                                }
                                placeholder="Tanpa batas"
                              />
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  ) : s.categories.length === 0 ? (
                    <p className="mt-4 text-sm text-muted">Belum ada pengeluaran di bulan ini.</p>
                  ) : (
                    <ul className="mt-4 space-y-4">
                      {s.categories.map((c) => {
                        const width = c.budget ? Math.min(c.used, 1) : c.share;
                        return (
                          <li key={c.category}>
                            <div className="flex items-baseline justify-between gap-3 text-sm">
                              <span className="font-medium">{c.category}</span>
                              <span className="font-mono text-xs text-muted">
                                {rupiah(c.amount)}
                                {c.budget ? ` dari ${rupiah(c.budget)}` : ` · ${Math.round(c.share * 100)}%`}
                              </span>
                            </div>
                            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised">
                              <div
                                className={`h-full rounded-full ${c.over ? 'bg-signal' : 'bg-ink/80'}`}
                                style={{ width: `${width * 100}%` }}
                              />
                            </div>
                            {c.over && <p className="mt-1 text-xs text-signal">Lewat anggaran {rupiah(c.amount - c.budget)}.</p>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* ---------- Transaksi ---------- */}
                <div className="card p-5 sm:p-6">
                  <h2 className="font-mono text-xs text-muted">Transaksi ({list.length})</h2>
                  {list.length === 0 ? (
                    <p className="mt-4 text-sm text-muted">Tidak ada transaksi di {monthLabel(month)}.</p>
                  ) : (
                    <div className="mt-3 space-y-5">
                      {[...groups].map(([date, items]) => (
                        <div key={date}>
                          <p className="font-mono text-xs text-muted">
                            {new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
                          </p>
                          <ul className="mt-1 divide-y divide-rule">
                            {items.map((t) => (
                              <li key={t.id} className="group flex items-center gap-3 py-2.5">
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium">{t.category}</p>
                                  {t.note && <p className="truncate text-xs text-muted">{t.note}</p>}
                                </div>
                                <p className={`font-mono text-sm ${t.type === 'in' ? 'text-ok' : ''}`}>
                                  {t.type === 'in' ? '+' : '−'}
                                  {rupiah(t.amount)}
                                </p>
                                <button onClick={() => startEdit(t)} aria-label="Ubah" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink">
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button onClick={() => remove(t.id)} aria-label="Hapus" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-raised hover:text-signal">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ---------- Data ---------- */}
            <div className="card flex flex-wrap items-center gap-2 p-5 sm:p-6">
              <h2 className="w-full font-mono text-xs text-muted">Data</h2>
              <button
                onClick={() => download(`catatan-keuangan-${today()}.csv`, toCsv(txs))}
                disabled={!txs.length}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rule px-3 py-2 text-sm hover:border-ink/40 disabled:opacity-50"
              >
                <Download className="h-4 w-4" /> Ekspor CSV
              </button>
              <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-rule px-3 py-2 text-sm hover:border-ink/40">
                <Upload className="h-4 w-4" /> Impor CSV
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
              {txs.length > 0 && (
                <button
                  onClick={() => {
                    if (window.confirm('Hapus semua catatan di browser ini?')) setData({ txs: [], budgets: {} });
                  }}
                  className="ml-auto text-xs text-muted hover:text-signal"
                >
                  Hapus semua
                </button>
              )}
              {notice && (
                <p className="w-full text-xs text-muted" role="status">
                  {notice}
                </p>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-5 font-mono text-xs text-muted sm:px-6">
          <span>Catatan Keuangan · Khadi Akbar Mulyadi</span>
          <span>Semua data tersimpan di browser, tidak ada yang dikirim.</span>
        </div>
      </footer>
    </div>
  );
}
