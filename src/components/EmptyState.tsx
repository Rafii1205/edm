import { Inbox, RotateCcw, SearchX } from 'lucide-react'

interface EmptyStateProps {
  total: number
  adaFilter: boolean
  onReset: () => void
}

export function EmptyState({ total, adaFilter, onReset }: EmptyStateProps) {
  if (total === 0) {
    return (
      <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-14 text-center print:border-slate-300 print:bg-white">
        <span
          className="flex size-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200"
          aria-hidden="true"
        >
          <Inbox size={22} strokeWidth={2} />
        </span>
        <h3 className="mt-4 text-base font-bold text-slate-800">Belum ada data madrasah</h3>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
          Data EDM belum tersedia di sumber data. Pastikan Google Sheets sudah diisi dan URL-nya
          dikonfigurasi di <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">api/config.php</code>.
        </p>
      </div>
    )
  }

  return (
    <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-14 text-center print:border-slate-300 print:bg-white">
      <span
        className="flex size-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200"
        aria-hidden="true"
      >
        <SearchX size={22} strokeWidth={2} />
      </span>
      <h3 className="mt-4 text-base font-bold text-slate-800">Madrasah tidak ditemukan</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
        Tidak ada data yang cocok dengan kombinasi filter atau kata kunci saat ini. Ubah filter,
        atau reset untuk menampilkan semua madrasah.
      </p>
      {adaFilter && (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 active:scale-[0.98] print:hidden"
        >
          <RotateCcw size={15} strokeWidth={2.4} aria-hidden="true" />
          Reset filter
        </button>
      )}
    </div>
  )
}
