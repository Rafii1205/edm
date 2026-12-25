import { ChevronDown, Search, X } from 'lucide-react'
import type {
  FilterState,
  JenisSekolahFilter,
  JenjangFilter,
  StatusFilter,
} from '../types/madrasah'

interface FilterToolbarProps {
  filters: FilterState
  onChange: (patch: Partial<FilterState>) => void
}

const OPSI_STATUS: readonly StatusFilter[] = ['Semua', 'Selesai', 'Belum selesai', 'Belum mengisi']
const OPSI_JENJANG: readonly JenjangFilter[] = ['Semua', 'MI', 'MTs', 'MA']
const OPSI_JENIS: readonly JenisSekolahFilter[] = ['Semua', 'Negeri', 'Swasta']

const FIELD_LABEL = 'mb-1.5 block text-xs font-semibold text-slate-600'
const FIELD_BASE =
  'h-11 w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-800 shadow-sm outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'
const SELECT_BASE =
  'h-11 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-9 text-sm font-medium text-slate-700 shadow-sm outline-none transition hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'

export function FilterToolbar({ filters, onChange }: FilterToolbarProps) {
  return (
    <div
      role="search"
      aria-label="Filter daftar madrasah"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]"
    >
      <div className="min-w-0">
        <label htmlFor="filter-pencarian" className={FIELD_LABEL}>
          Cari madrasah
        </label>
        <div className="relative">
          <Search
            size={17}
            strokeWidth={2.2}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="filter-pencarian"
            type="search"
            inputMode="search"
            autoComplete="off"
            spellCheck={false}
            value={filters.pencarian}
            onChange={(event) => onChange({ pencarian: event.target.value })}
            placeholder="Ketik nama madrasah / NSM..."
            className={`${FIELD_BASE} pl-10 pr-10 placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden`}
          />
          {filters.pencarian.length > 0 && (
            <button
              type="button"
              onClick={() => onChange({ pencarian: '' })}
              aria-label="Hapus kata kunci pencarian"
              className="absolute right-2.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <X size={14} strokeWidth={2.6} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="min-w-0">
        <label htmlFor="filter-status" className={FIELD_LABEL}>
          Status EDM
        </label>
        <div className="relative">
          <select
            id="filter-status"
            value={filters.status}
            onChange={(event) => onChange({ status: event.target.value as StatusFilter })}
            className={SELECT_BASE}
          >
            {OPSI_STATUS.map((opsi) => (
              <option key={opsi} value={opsi}>
                {opsi}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            strokeWidth={2.3}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="min-w-0">
        <label htmlFor="filter-jenjang" className={FIELD_LABEL}>
          Jenjang
        </label>
        <div className="relative">
          <select
            id="filter-jenjang"
            value={filters.jenjang}
            onChange={(event) => onChange({ jenjang: event.target.value as JenjangFilter })}
            className={SELECT_BASE}
          >
            {OPSI_JENJANG.map((opsi) => (
              <option key={opsi} value={opsi}>
                {opsi}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            strokeWidth={2.3}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="min-w-0">
        <label htmlFor="filter-jenis" className={FIELD_LABEL}>
          Negeri / Swasta
        </label>
        <div className="relative">
          <select
            id="filter-jenis"
            value={filters.jenisSekolah}
            onChange={(event) =>
              onChange({ jenisSekolah: event.target.value as JenisSekolahFilter })
            }
            className={SELECT_BASE}
          >
            {OPSI_JENIS.map((opsi) => (
              <option key={opsi} value={opsi}>
                {opsi}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            strokeWidth={2.3}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  )
}
