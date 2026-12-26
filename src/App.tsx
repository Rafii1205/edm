import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Info, LoaderCircle, ShieldCheck, TriangleAlert } from 'lucide-react'
import { AnnouncementTicker } from './components/AnnouncementTicker'
import { DataTable } from './components/DataTable'
import { HeaderHero } from './components/HeaderHero'
import { LogoMark } from './components/LogoMark'
import { PrintReportHeader } from './components/PrintReportHeader'
import { SummaryCards } from './components/SummaryCards'
import { Toast, type ToastItem } from './components/Toast'
import { useEdmData } from './hooks/useEdmData'
import type { EdmMeta, FilterState, StatusFilter, ToastTone } from './types/madrasah'
import {
  AUTO_REFRESH_SECONDS,
  buatRingkasanFilterCetak,
  DEFAULT_FILTERS,
  filterMadrasah,
  formatAngka,
  hitungRingkasan,
} from './utils/edm'

function LoadingScreen() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#064e3b_0%,#043b2c_50%,#022c22_100%)] px-6 text-center text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="hero-pattern absolute inset-0" />
        <div className="absolute -left-24 top-10 size-96 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="absolute -right-20 bottom-0 size-96 rounded-full bg-lime-300/10 blur-3xl" />
      </div>

      <div className="relative flex flex-col items-center" role="status" aria-live="polite">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-lime-200 shadow-2xl backdrop-blur">
          <LogoMark className="size-9" />
        </div>
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-100/70">
          Dashboard Progres EDM · TA 2026
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Memuat data madrasah…
        </h1>
        <p className="mt-2.5 flex items-center gap-2 text-sm text-emerald-50/75">
          <LoaderCircle size={16} className="animate-spin text-lime-300" aria-hidden="true" />
          Mengambil data terbaru dari server.
        </p>
      </div>
    </div>
  )
}

/** Tampilan saat data belum berhasil dimuat (misalnya Google Sheets gagal dibaca). */
function TampilanGagalMemuat({ pesan }: { pesan: string }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#064e3b_0%,#043b2c_50%,#022c22_100%)] px-6 text-center text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="hero-pattern absolute inset-0" />
      </div>

      <div className="relative flex max-w-xl flex-col items-center gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Data belum berhasil dimuat
        </h1>
        <p className="text-sm text-emerald-50/75">{pesan}</p>
        <p className="text-sm text-emerald-50/75">
          Pastikan URL Google Sheets (EDM_SHEET_URL di wrangler.toml) benar dan akses spreadsheet sudah dibagikan (Share → Viewer).
        </p>
      </div>
    </div>
  )
}

/** Banner status sumber data (hanya tampil bila ada hal yang perlu diketahui pengguna). */
function PemberitahuanData({ meta }: { meta: EdmMeta }) {
  let tone: 'warning' | 'info' | null = null
  let judul = ''
  let isi = ''

  if (meta.stale) {
    tone = 'warning'
    const pesan =
      meta.message?.trim() ||
      (meta.source === 'google_sheets'
        ? 'Gagal mengambil data terbaru dari Google Sheets.'
        : 'Google Sheets belum dapat dibaca.')

    if (meta.source === 'google_sheets') {
      judul = 'Data mungkin belum yang terbaru'
      isi = pesan.toLowerCase().includes('snapshot')
        ? pesan
        : `${pesan} Menampilkan snapshot terakhir yang berhasil diambil.`
    } else {
      judul = 'Google Sheets belum dapat dibaca'
      isi = pesan.toLowerCase().includes('data contoh')
        ? pesan
        : `${pesan} Sementara ini dashboard menampilkan data contoh.`
    }
  } else if (meta.source === 'demo') {
    tone = 'info'
    judul = 'Mode data contoh aktif'
    isi = `Dashboard menampilkan ${formatAngka(meta.rowCount)} data madrasah contoh. Atur EDM_SHEET_URL di wrangler.toml untuk beralih ke data live.`
  } else if (meta.skippedCount > 0) {
    tone = 'warning'
    judul = 'Sebagian baris Google Sheets dilewati'
    isi =
      meta.message?.trim() ||
      `${formatAngka(meta.skippedCount)} baris tidak sesuai format dan tidak ditampilkan.`
  }

  if (!tone) return null

  const Icon = tone === 'warning' ? TriangleAlert : Info
  const warna =
    tone === 'warning'
      ? 'border-amber-200/90 bg-amber-50 text-amber-900'
      : 'border-sky-200/90 bg-sky-50 text-sky-900'
  const warnaIkon =
    tone === 'warning' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'

  return (
    <div
      role="status"
      className={`flex flex-col gap-3 rounded-2xl border px-4 py-3.5 shadow-sm sm:flex-row sm:items-start print:hidden ${warna}`}
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${warnaIkon}`}
        aria-hidden="true"
      >
        <Icon size={17} strokeWidth={2.3} />
      </span>
      <div className="min-w-0 text-[13px] leading-relaxed">
        <p className="font-bold">{judul}</p>
        <p className="mt-0.5 opacity-85">{isi}</p>
      </div>
    </div>
  )
}

export default function App() {
  const { data, meta, isLoading, isRefreshing, refresh, error } = useEdmData()

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [toast, setToast] = useState<ToastItem | null>(null)
  const toastIdRef = useRef(0)

  const tampilkanToast = useCallback((message: string, tone: ToastTone) => {
    toastIdRef.current += 1
    setToast({ id: toastIdRef.current, tone, message })
  }, [])

  // Tutup toast otomatis (error diberi waktu baca lebih lama).
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(
      () => setToast(null),
      toast.tone === 'error' ? 8000 : 5000,
    )
    return () => window.clearTimeout(timer)
  }, [toast])

  const handleRefresh = useCallback(async () => {
    const hasil = await refresh(true)
    tampilkanToast(hasil.message, hasil.tone)
  }, [refresh, tampilkanToast])

  const handleMasukAkun = useCallback(() => {
    tampilkanToast(
      'Fitur masuk akun belum tersedia. Dashboard ini hanya untuk melihat rekap EDM.',
      'info',
    )
  }, [tampilkanToast])

  const handleFilterChange = useCallback((patch: Partial<FilterState>) => {
    setFilters((sebelumnya) => ({ ...sebelumnya, ...patch }))
  }, [])

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS)
  }, [])

  // Klik kartu status: kartu yang sama -> "Semua"; Total -> "Semua"; filter lain dipertahankan.
  const handleSelectStatus = useCallback((status: StatusFilter) => {
    setFilters((sebelumnya) => {
      const berikutnya: StatusFilter =
        status === 'Semua' ? 'Semua' : sebelumnya.status === status ? 'Semua' : status
      return { ...sebelumnya, status: berikutnya }
    })
  }, [])

  const handleCetak = useCallback(() => {
    window.print()
  }, [])

  const ringkasan = useMemo(() => hitungRingkasan(data), [data])
  const dataTersaring = useMemo(() => filterMadrasah(data, filters), [data, filters])
  const ringkasanFilter = useMemo(() => buatRingkasanFilterCetak(filters), [filters])

  if (!meta) {
    if (isLoading) return <LoadingScreen />
    return <TampilanGagalMemuat pesan={error ?? 'Gagal memuat data terbaru.'} />
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <HeaderHero
        total={ringkasan.total}
        selesai={ringkasan.selesai}
        persentaseSelesai={ringkasan.persentaseSelesai}
        isRefreshing={isRefreshing}
        onRefresh={() => {
          void handleRefresh()
        }}
        onMasukAkun={handleMasukAkun}
      />

      <div className="relative z-10 mx-auto -mt-10 max-w-7xl px-4 sm:px-6 lg:px-8 print:hidden">
        <AnnouncementTicker source={meta.source} />
      </div>

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8 print:max-w-none print:px-0 print:pb-0 print:pt-0">
        <PrintReportHeader
          meta={meta}
          total={ringkasan.total}
          ditampilkan={dataTersaring.length}
          ringkasanFilter={ringkasanFilter}
        />

        <div className="space-y-8 print:space-y-3">
          <PemberitahuanData meta={meta} />

          <SummaryCards
            ringkasan={ringkasan}
            activeStatus={filters.status}
            onSelectStatus={handleSelectStatus}
          />

          <DataTable
            data={dataTersaring}
            total={ringkasan.total}
            meta={meta}
            filters={filters}
            onFilterChange={handleFilterChange}
            onReset={handleResetFilters}
            onPrint={handleCetak}
          />
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-col gap-1.5 px-4 py-6 text-xs leading-relaxed text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            © 2026 Seksi Pendidikan Madrasah (Penma) — Kantor Kementerian Agama Kabupaten Pemalang
          </p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck size={14} className="shrink-0 text-emerald-600" aria-hidden="true" />
            Data EDM TA 2026 · pembaruan otomatis tiap {AUTO_REFRESH_SECONDS} detik
          </p>
        </div>
      </footer>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}
