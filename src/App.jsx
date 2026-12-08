import { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Bus,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  Ellipsis,
  GraduationCap,
  HeartPulse,
  History,
  House,
  PiggyBank,
  Plus,
  ShoppingBag,
  Smartphone,
  Target,
  Trash2,
  Upload,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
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

// Ikon dan warna tiap kategori.
const ICON = {
  'Makan & minum': [Utensils, '#e8893a'],
  Transportasi: [Bus, '#3e7cc0'],
  'Tagihan & pulsa': [Smartphone, '#7a5cc7'],
  Belanja: [ShoppingBag, '#d65a48'],
  Hiburan: [Clapperboard, '#c2478f'],
  Kesehatan: [HeartPulse, '#1f9a8a'],
  Pendidikan: [GraduationCap, '#5b6bd6'],
  Gaji: [Wallet, '#1d8a57'],
  'Uang saku': [PiggyBank, '#2f9d6a'],
  Freelance: [Briefcase, '#0f4d36'],
};

function CatIcon({ category, size = 'h-10 w-10' }) {
  const [Icon, color] = ICON[category] ?? [Ellipsis, '#66776d'];
  return (
    <span className={`grid shrink-0 place-items-center rounded-2xl ${size}`} style={{ background: `${color}1f`, color }} aria-hidden>
      <Icon className="h-5 w-5" />
    </span>
  );
}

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
  const todayIdx = month === monthOf(today()) ? Number(today().slice(8, 10)) - 1 : -1;
  return (
    <div>
      <div className="flex h-28 items-end gap-[3px]" role="img" aria-label="Pengeluaran per hari">
        {daily.map((v, i) => (
          <div
            key={i}
            title={`${i + 1}: ${rupiah(v)}`}
            className={`flex-1 rounded-t-md ${i === todayIdx ? 'bg-forest' : v ? 'bg-forest/30' : 'bg-line'}`}
            style={{ height: v ? `${Math.max((v / max) * 100, 6)}%` : '4px' }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-soft">
        <span>1</span>
        <span>{daily.length}</span>
      </div>
    </div>
  );
}

/* ---------- Baris transaksi ---------- */

function TxRow({ t, onEdit }) {
  return (
    <li>
      <button onClick={() => onEdit(t)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-bg">
        <CatIcon category={t.category} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{t.note || t.category}</span>
          <span className="block truncate text-xs text-soft">
            {t.note ? `${t.category} · ` : ''}
            {new Date(`${t.date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
          </span>
        </span>
        <span className={`num font-semibold ${t.type === 'in' ? 'text-income' : ''}`}>
          {t.type === 'in' ? '+' : '−'}
          {rupiah(t.amount).replace('Rp', '').trim()}
        </span>
      </button>
    </li>
  );
}

/* ---------- Aplikasi ---------- */

export default function App() {
  const [data, setData] = useState(load);
  const [month, setMonth] = useState(() => monthOf(today()));
  const [view, setView] = useState('home'); // home | history | budget
  const [form, setForm] = useState(null); // null = lembar tambah tertutup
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

  useEffect(() => {
    if (form) setTimeout(() => amountRef.current?.focus(), 50);
  }, [form?.id, form === null]); // eslint-disable-line react-hooks/exhaustive-deps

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
    setForm(null);
  };

  const remove = (id) => {
    setData((d) => ({ ...d, txs: d.txs.filter((t) => t.id !== id) }));
    setForm(null);
  };

  const importCsv = async (file) => {
    const { txs: added, errors } = fromCsv(await file.text(), makeId);
    if (added.length) setData((d) => ({ ...d, txs: [...d.txs, ...added] }));
    setNotice(`${added.length} transaksi diimpor.${errors.length ? ` ${errors.length} baris dilewati.` : ''}`);
  };

  const editTx = (t) => setForm({ ...t, amount: String(t.amount) });

  return (
    <div className="mx-auto min-h-screen max-w-md pb-28">
      {/* ---------- Kartu saldo ---------- */}
      <header className="rounded-b-[2rem] bg-forest px-5 pb-6 pt-6 text-white">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-white/70">Catatan Keuangan</p>
          <div className="flex items-center gap-1 rounded-full bg-white/10 p-1">
            <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Bulan sebelumnya" className="grid h-7 w-7 place-items-center rounded-full hover:bg-white/15">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-28 text-center text-sm font-semibold" aria-live="polite">
              {monthLabel(month)}
            </span>
            <button onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Bulan berikutnya" className="grid h-7 w-7 place-items-center rounded-full hover:bg-white/15">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <p className="mt-6 text-sm text-white/70">Sisa bulan ini</p>
        <p className={`num text-4xl font-extrabold ${s.balance < 0 ? 'text-[#ffb4a8]' : ''}`}>{rupiah(s.balance)}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-xs text-white/70">Masuk</p>
            <p className="num font-bold">{rupiah(s.income)}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-xs text-white/70">Keluar</p>
            <p className="num font-bold">{rupiah(s.expense)}</p>
            {prev.expense > 0 && <p className="num text-[11px] text-white/60">bulan lalu {rupiah(prev.expense)}</p>}
          </div>
        </div>
      </header>

      <main className="space-y-4 px-4 pt-4">
        {txs.length === 0 && (
          <div className="tile p-6 text-center">
            <p className="text-lg font-extrabold">Dompetnya masih kosong</p>
            <p className="mt-1 text-sm text-soft">Tekan + untuk mencatat, atau lihat dulu dengan data contoh.</p>
            <button
              onClick={() => setData((d) => ({ ...d, txs: sampleData(today(), makeId) }))}
              className="mt-4 rounded-full bg-mint px-5 py-2.5 text-sm font-semibold text-forest"
            >
              Isi data contoh
            </button>
          </div>
        )}

        {/* ---------- Beranda ---------- */}
        {view === 'home' && txs.length > 0 && (
          <>
            <section className="tile p-5">
              <h2 className="font-extrabold">Pengeluaran harian</h2>
              <div className="mt-4">
                <DailyChart daily={s.daily} month={month} />
              </div>
            </section>

            <section className="tile p-5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-extrabold">Ke mana saja uangnya</h2>
                <button onClick={() => setView('budget')} className="text-sm font-semibold text-forest">
                  Anggaran
                </button>
              </div>
              {s.categories.filter((c) => c.amount > 0).length === 0 ? (
                <p className="mt-3 text-sm text-soft">Belum ada pengeluaran di bulan ini.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {s.categories
                    .filter((c) => c.amount > 0)
                    .map((c) => (
                      <li key={c.category} className="flex items-center gap-3">
                        <CatIcon category={c.category} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="truncate font-semibold">{c.category}</span>
                            <span className="num font-semibold">{rupiah(c.amount)}</span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg">
                            <div
                              className={`h-full rounded-full ${c.over ? 'bg-expense' : 'bg-forest'}`}
                              style={{ width: `${(c.budget ? Math.min(c.used, 1) : c.share) * 100}%` }}
                            />
                          </div>
                          {c.budget > 0 && (
                            <p className={`num mt-1 text-[11px] ${c.over ? 'text-expense' : 'text-soft'}`}>
                              {c.over ? `lewat ${rupiah(c.amount - c.budget)}` : `sisa ${rupiah(c.budget - c.amount)} dari ${rupiah(c.budget)}`}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </section>

            <section className="tile p-3">
              <div className="flex items-baseline justify-between px-2 pt-2">
                <h2 className="font-extrabold">Terakhir</h2>
                <button onClick={() => setView('history')} className="text-sm font-semibold text-forest">
                  Lihat semua
                </button>
              </div>
              <ul className="mt-1">
                {list.slice(0, 5).map((t) => (
                  <TxRow key={t.id} t={t} onEdit={editTx} />
                ))}
              </ul>
              {list.length === 0 && <p className="px-2 pb-2 text-sm text-soft">Belum ada transaksi di {monthLabel(month)}.</p>}
            </section>
          </>
        )}

        {/* ---------- Riwayat ---------- */}
        {view === 'history' && txs.length > 0 && (
          <>
            <section className="tile p-3">
              <h2 className="px-2 pt-2 font-extrabold">Riwayat {monthLabel(month)}</h2>
              {list.length === 0 ? (
                <p className="px-2 py-3 text-sm text-soft">Tidak ada transaksi.</p>
              ) : (
                <ul className="mt-1">
                  {list.map((t) => (
                    <TxRow key={t.id} t={t} onEdit={editTx} />
                  ))}
                </ul>
              )}
            </section>
            <section className="tile p-5">
              <h2 className="font-extrabold">Cadangan data</h2>
              <p className="mt-1 text-sm text-soft">Data hanya ada di browser ini. Simpan sebagai CSV supaya aman.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={() => download(`catatan-keuangan-${today()}.csv`, toCsv(txs))} className="inline-flex items-center gap-1.5 rounded-full bg-mint px-4 py-2 text-sm font-semibold text-forest">
                  <Download className="h-4 w-4" /> Ekspor CSV
                </button>
                <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-full bg-bg px-4 py-2 text-sm font-semibold">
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
                <button
                  onClick={() => {
                    if (window.confirm('Hapus semua catatan di browser ini?')) setData({ txs: [], budgets: {} });
                  }}
                  className="ml-auto text-sm text-soft hover:text-expense"
                >
                  Hapus semua
                </button>
              </div>
              {notice && (
                <p className="mt-3 text-sm text-soft" role="status">
                  {notice}
                </p>
              )}
            </section>
          </>
        )}

        {/* ---------- Anggaran ---------- */}
        {view === 'budget' && (
          <section className="tile p-5">
            <h2 className="font-extrabold">Anggaran per bulan</h2>
            <p className="mt-1 text-sm text-soft">Kosongkan kalau tidak ingin dibatasi.</p>
            <ul className="mt-4 space-y-3">
              {CATEGORIES.out.map((c) => (
                <li key={c} className="flex items-center gap-3">
                  <CatIcon category={c} />
                  <label className="min-w-0 flex-1 text-sm font-semibold">
                    {c}
                    <span className="field mt-1 flex items-center gap-1.5 py-2 font-normal focus-within:border-forest focus-within:bg-white">
                      <span className="text-soft">Rp</span>
                      <input
                        className="num w-full min-w-0 bg-transparent outline-none"
                        inputMode="numeric"
                        value={thousands(String(budgets[c] ?? ''))}
                        onChange={(e) => setData((d) => ({ ...d, budgets: { ...d.budgets, [c]: Number(digits(e.target.value)) || 0 } }))}
                        placeholder="Tanpa batas"
                      />
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="px-2 pt-2 text-center text-xs text-soft">
          Dibuat oleh{' '}
          <a href={AUTHOR} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
            Khadi Akbar Mulyadi
          </a>
          {' · '}
          <a href={REPO} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
            kode sumber
          </a>
        </p>
      </main>

      {/* ---------- Navigasi bawah ---------- */}
      <nav className="fixed inset-x-0 bottom-0 z-20" aria-label="Menu">
        <div className="mx-auto flex max-w-md items-center justify-around border-t border-line bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2">
          {[
            ['home', 'Beranda', House],
            ['history', 'Riwayat', History],
          ].map(([v, label, Icon]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-current={view === v ? 'page' : undefined}
              className={`flex w-16 flex-col items-center gap-0.5 text-[11px] font-semibold ${view === v ? 'text-forest' : 'text-soft'}`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
          <button
            onClick={() => setForm(emptyForm())}
            aria-label="Catat transaksi"
            className="-mt-8 grid h-14 w-14 place-items-center rounded-full bg-forest text-white shadow-lg shadow-forest/30"
          >
            <Plus className="h-6 w-6" />
          </button>
          <button
            onClick={() => setView('budget')}
            aria-current={view === 'budget' ? 'page' : undefined}
            className={`flex w-16 flex-col items-center gap-0.5 text-[11px] font-semibold ${view === 'budget' ? 'text-forest' : 'text-soft'}`}
          >
            <Target className="h-5 w-5" />
            Anggaran
          </button>
          <a href={REPO} target="_blank" rel="noreferrer" className="flex w-16 flex-col items-center gap-0.5 text-[11px] font-semibold text-soft">
            <Ellipsis className="h-5 w-5" />
            Tentang
          </a>
        </div>
      </nav>

      {/* ---------- Lembar catat ---------- */}
      {form && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40" onClick={() => setForm(null)}>
          <form
            onSubmit={save}
            onClick={(e) => e.stopPropagation()}
            className="sheet w-full max-w-md space-y-4 rounded-t-[2rem] bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4"
            aria-label={form.id ? 'Ubah transaksi' : 'Catat transaksi'}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-line" />
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{form.id ? 'Ubah catatan' : 'Catat transaksi'}</h2>
              <button type="button" onClick={() => setForm(null)} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full bg-bg">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-full bg-bg p-1">
              {[
                ['out', 'Pengeluaran'],
                ['in', 'Pemasukan'],
              ].map(([v, l]) => (
                <button
                  type="button"
                  key={v}
                  aria-pressed={form.type === v}
                  onClick={() => setForm((f) => ({ ...f, type: v, category: CATEGORIES[v][0] }))}
                  className={`rounded-full py-2 text-sm font-semibold ${form.type === v ? (v === 'in' ? 'bg-income text-white' : 'bg-expense text-white') : 'text-soft'}`}
                >
                  {l}
                </button>
              ))}
            </div>
            <label className="block text-center">
              <span className="sr-only">Jumlah</span>
              <span className="num flex items-baseline justify-center gap-2 py-2 text-4xl font-extrabold">
                <span className="text-xl text-soft">Rp</span>
                <input
                  ref={amountRef}
                  className="num max-w-64 bg-transparent outline-none"
                  style={{ width: `${Math.max(thousands(form.amount).length, 1) + 0.5}ch` }}
                  inputMode="numeric"
                  placeholder="0"
                  value={thousands(form.amount)}
                  onChange={(e) => setForm((f) => ({ ...f, amount: digits(e.target.value) }))}
                  required
                />
              </span>
            </label>
            <div>
              <p className="text-sm font-semibold">Kategori</p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {CATEGORIES[form.type].map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setForm((f) => ({ ...f, category: c }))}
                    aria-pressed={form.category === c}
                    className={`flex flex-col items-center gap-1 rounded-2xl p-2 text-center text-[11px] font-semibold leading-tight ${form.category === c ? 'bg-mint text-forest ring-2 ring-forest' : 'text-soft hover:bg-bg'}`}
                  >
                    <CatIcon category={c} />
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-[9.5rem_1fr] gap-2">
              <input type="date" className="field text-sm" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required aria-label="Tanggal" />
              <input className="field text-sm" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Catatan (opsional)" aria-label="Catatan" />
            </div>
            <div className="flex gap-2">
              {form.id && (
                <button type="button" onClick={() => remove(form.id)} aria-label="Hapus" className="grid h-12 w-12 place-items-center rounded-full bg-bg text-expense">
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
              <button className="h-12 flex-1 rounded-full bg-forest font-bold text-white">{form.id ? 'Simpan perubahan' : 'Simpan'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
