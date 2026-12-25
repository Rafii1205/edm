import { Clock3, Printer, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import type { EdmMeta, FilterState, Madrasah } from '../types/madrasah'
import {
  AUTO_REFRESH_SECONDS,
  adaFilterAktif,
  buatRingkasanFilterCetak,
  formatAngka,
  formatNilaiSkpm,
  teksBadgeSinkron,
} from '../utils/edm'
import { EmptyState } from './EmptyState'
import { FilterToolbar } from './FilterToolbar'
import { StatusBadge } from './StatusBadge'

interface DataTableProps {
  /** Baris yang sudah difilter, sesuai urutan sumber. */
  data: readonly Madrasah[]
  /** Jumlah seluruh madrasah sebelum filter. */
  total: number
  meta: EdmMeta
  filters: FilterState
  onFilterChange: (patch: Partial<FilterState>) => void
  onReset: () => void
  onPrint: () => void
}

const TH_BASE =
  'whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500 print:px-2 print:py-1 print:text-[8pt]'
const TD_BASE = 'px-4 py-3.5 align-middle print:px-2 print:py-1'

export function DataTable({
  data,
  total,
  meta,
  filters,
  onFilterChange,
  onReset,
  onPrint,
}: DataTableProps) {
  const filterAktif = adaFilterAktif(filters)
  const ringkasanFilter = buatRingkasanFilterCetak(filters)

  return (
    <article
      id="daftar-edm"
      aria-labelledby="daftar-edm-title"
      className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none"
    >
      {/* Judul bagian */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">
            Rekap data
          </p>
          <h2
            id="daftar-edm-title"
            className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
          >
            Daftar progres pengisian EDM madrasah
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            <strong className="font-semibold text-slate-700">
              {formatAngka(data.length)}
            </strong>{' '}
            dari{' '}
            <strong className="font-semibold text-slate-700">{formatAngka(total)}</strong>{' '}
            madrasah
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold leading-snug text-amber-800 sm:text-xs">
            {meta.stale ? (
              <TriangleAlert size={14} strokeWidth={2.3} className="shrink-0" aria-hidden="true" />
            ) : (
              <Clock3 size={14} strokeWidth={2.3} className="shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 break-words">{teksBadgeSinkron(meta)}</span>
          </span>

          <button
            type="button"
            onClick={onPrint}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white shadow-sm transition duration-200 hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            <Printer size={16} strokeWidth={2.3} aria-hidden="true" />
            Cetak PDF
          </button>
        </div>
      </div>

      {/* Toolbar filter (tidak ikut tercetak) */}
      <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3 sm:p-4 print:hidden">
        <FilterToolbar filters={filters} onChange={onFilterChange} />

        {filterAktif && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 leading-relaxed">
              <SlidersHorizontal
                size={14}
                strokeWidth={2.3}
                className="mt-0.5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">
                <strong className="font-bold">Filter aktif:</strong> {ringkasanFilter}
              </span>
            </p>
            <button
              type="button"
              onClick={onReset}
              className="shrink-0 self-start rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1 sm:self-auto"
            >
              Reset filter
            </button>
          </div>
        )}
      </div>

      {/* Tabel / keadaan kosong */}
      {data.length === 0 ? (
        <EmptyState total={total} adaFilter={filterAktif} onReset={onReset} />
      ) : (
        <>
          <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 print:mt-3 print:overflow-visible print:rounded-none">
            <table className="w-full min-w-[880px] border-collapse text-left text-sm print:min-w-0 print:text-[9pt]">
              <caption className="sr-only">
                Daftar progres pengisian Evaluasi Diri Madrasah (EDM) TA 2026
              </caption>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th scope="col" className={`${TH_BASE} w-14 text-center`}>
                    No.
                  </th>
                  <th scope="col" className={TH_BASE}>
                    NSM
                  </th>
                  <th scope="col" className={TH_BASE}>
                    Nama madrasah
                  </th>
                  <th scope="col" className={TH_BASE}>
                    Jenjang
                  </th>
                  <th scope="col" className={TH_BASE}>
                    Negeri / Swasta
                  </th>
                  <th scope="col" className={TH_BASE}>
                    Status EDM
                  </th>
                  <th scope="col" className={`${TH_BASE} text-right`}>
                    Nilai SKPM
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((madrasah, index) => (
                  <tr
                    key={madrasah.id}
                    className="bg-white transition-colors even:bg-slate-50/50 hover:bg-emerald-50/50 print:bg-white print:even:bg-white"
                  >
                    <td
                      className={`${TD_BASE} text-center text-[13px] font-medium tabular-nums text-slate-400`}
                    >
                      {index + 1}
                    </td>
                    <td
                      className={`${TD_BASE} whitespace-nowrap font-mono text-[12.5px] tabular-nums tracking-tight text-slate-500 print:text-[8.5pt]`}
                    >
                      {madrasah.nsm}
                    </td>
                    <td className={`${TD_BASE} font-semibold leading-snug text-slate-800`}>
                      {madrasah.nama}
                    </td>
                    <td className={TD_BASE}>
                      <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 ring-1 ring-inset ring-slate-200/70">
                        {madrasah.jenjang}
                      </span>
                    </td>
                    <td className={`${TD_BASE} whitespace-nowrap font-medium text-slate-600`}>
                      {madrasah.jenisSekolah}
                    </td>
                    <td className={TD_BASE}>
                      <StatusBadge status={madrasah.statusEdm} />
                    </td>
                    <td className={`${TD_BASE} whitespace-nowrap text-right tabular-nums`}>
                      <span
                        className={
                          madrasah.nilaiSkpm === null
                            ? 'font-medium text-slate-400'
                            : 'font-bold text-slate-800'
                        }
                      >
                        {formatNilaiSkpm(madrasah.nilaiSkpm)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col gap-1.5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between print:hidden">
            <p>
              Menampilkan{' '}
              <strong className="font-semibold text-slate-600">{formatAngka(data.length)}</strong>{' '}
              dari{' '}
              <strong className="font-semibold text-slate-600">{formatAngka(total)}</strong>{' '}
              madrasah.
            </p>
            <p>Pembaruan otomatis setiap {AUTO_REFRESH_SECONDS} detik.</p>
          </div>
        </>
      )}
    </article>
  )
}
