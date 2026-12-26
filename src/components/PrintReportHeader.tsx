import { useEffect, useState } from 'react'
import type { EdmMeta } from '../types/madrasah'
import { formatAngka, formatTanggalWaktu, labelSumberData } from '../utils/edm'
import { LogoMark } from './LogoMark'

interface PrintReportHeaderProps {
  meta: EdmMeta
  /** Jumlah seluruh madrasah. */
  total: number
  /** Jumlah madrasah yang lolos filter tabel dan akan dicetak. */
  ditampilkan: number
  ringkasanFilter: string
}

const DT_KELAS = 'w-[122px] shrink-0 font-semibold text-slate-500'
const DD_KELAS = 'min-w-0 font-medium text-slate-900'

/** Kop laporan khusus cetak (A4 landscape). Tersembunyi di layar. */
export function PrintReportHeader({
  meta,
  total,
  ditampilkan,
  ringkasanFilter,
}: PrintReportHeaderProps) {
  const waktuData = formatTanggalWaktu(meta.syncedAt)
  const [waktuCetak, setWaktuCetak] = useState(() =>
    formatTanggalWaktu(new Date().toISOString()),
  )

  // Perbarui "Waktu cetak" tepat saat dialog cetak dibuka.
  useEffect(() => {
    const perbarui = () => setWaktuCetak(formatTanggalWaktu(new Date().toISOString()))
    window.addEventListener('beforeprint', perbarui)
    return () => window.removeEventListener('beforeprint', perbarui)
  }, [])

  return (
    <section aria-label="Kop laporan cetak" className="hidden print:mb-3 print:block">
      <div className="flex items-center gap-4">
        <div className="flex size-[58px] shrink-0 items-center justify-center rounded-full border-2 border-emerald-800 text-emerald-800">
          <LogoMark className="size-9" />
        </div>
        <div className="min-w-0 flex-1 text-center">
          <p className="text-[9pt] font-semibold uppercase leading-tight tracking-[0.14em] text-slate-600">
            Kementerian Agama Republik Indonesia
          </p>
          <p className="mt-0.5 text-[15pt] font-extrabold uppercase leading-tight tracking-[0.01em] text-slate-900">
            Kantor Kementerian Agama Kabupaten Pemalang
          </p>
          <p className="mt-0.5 text-[10pt] font-bold uppercase leading-tight tracking-[0.05em] text-emerald-800">
            Seksi Pendidikan Madrasah (Penma)
          </p>
        </div>
        <div className="size-[58px] shrink-0" aria-hidden="true" />
      </div>

      <div className="mt-3 border-t-[3px] border-double border-slate-800" />

      <div className="mt-3.5 text-center">
        <h1 className="text-[14pt] font-extrabold uppercase leading-tight tracking-[0.01em] text-slate-900">
          Laporan Progres Pengisian Evaluasi Diri Madrasah (EDM)
        </h1>
        <p className="mt-0.5 text-[10.5pt] font-bold text-emerald-800">
          Tahun Anggaran 2026
        </p>
      </div>

      <dl className="mt-3 grid grid-cols-12 gap-x-6 gap-y-1 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-[9pt] leading-relaxed">
        <div className="col-span-6 flex gap-1.5">
          <dt className={DT_KELAS}>Sumber data</dt>
          <dd className={DD_KELAS}>
            : {labelSumberData(meta)}
            {meta.stale && meta.source === 'google_sheets' ? ' (belum terbaru)' : ''}
          </dd>
        </div>
        <div className="col-span-6 flex gap-1.5">
          <dt className={DT_KELAS}>Waktu data</dt>
          <dd className={DD_KELAS}>: {waktuData.lengkap}</dd>
        </div>
        <div className="col-span-6 flex gap-1.5">
          <dt className={DT_KELAS}>Jumlah ditampilkan</dt>
          <dd className={DD_KELAS}>
            : {formatAngka(ditampilkan)} dari {formatAngka(total)} madrasah
          </dd>
        </div>
        <div className="col-span-6 flex gap-1.5">
          <dt className={DT_KELAS}>Waktu cetak</dt>
          <dd className={DD_KELAS}>: {waktuCetak.lengkap}</dd>
        </div>
        <div className="col-span-12 flex gap-1.5 border-t border-slate-200 pt-1">
          <dt className={DT_KELAS}>Filter tabel</dt>
          <dd className={DD_KELAS}>: {ringkasanFilter}</dd>
        </div>
      </dl>
    </section>
  )
}
