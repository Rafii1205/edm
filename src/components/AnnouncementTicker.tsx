import { Megaphone } from 'lucide-react'
import type { SumberData } from '../types/madrasah'
import { AUTO_REFRESH_SECONDS } from '../utils/edm'

const PESAN_GOOGLE_SHEETS = [
  `Pembaruan data EDM TA 2026 diambil otomatis dari Google Sheets setiap ${AUTO_REFRESH_SECONDS} detik.`,
  'Mari lengkapi pengisian EDM sebelum batas waktu — pastikan seluruh instrumen terisi.',
  'Gunakan tombol "Muat ulang data" untuk mengambil perubahan terbaru saat itu juga.',
  'Perubahan status di spreadsheet langsung tercermin pada ringkasan, grafik, dan tabel.',
]

const PESAN_DEMO = [
  'Dashboard sementara menampilkan data contoh EDM TA 2026. Hubungkan Google Sheets melalui api/config.php untuk data live.',
  'Mari lengkapi pengisian EDM sebelum batas waktu — pastikan seluruh instrumen terisi.',
  `Data diperiksa otomatis setiap ${AUTO_REFRESH_SECONDS} detik; gunakan tombol "Muat ulang data" untuk memeriksa sekarang.`,
  'Ringkasan, grafik, dan tabel dihitung otomatis dari data terbaru yang tersedia.',
]

interface AnnouncementTickerProps {
  source?: SumberData
}

function GrupTicker({ pesan, klon = false }: { pesan: readonly string[]; klon?: boolean }) {
  return (
    <div
      className="ticker-group flex shrink-0 items-center gap-7 pr-7"
      data-clone={klon ? 'true' : undefined}
      aria-hidden={klon ? 'true' : undefined}
    >
      {pesan.map((teks) => (
        <span
          key={teks}
          className="flex shrink-0 items-center gap-3 whitespace-nowrap text-[13px] font-medium text-violet-800"
        >
          <span className="size-1.5 shrink-0 rounded-full bg-violet-400" aria-hidden="true" />
          {teks}
        </span>
      ))}
    </div>
  )
}

export function AnnouncementTicker({ source = 'demo' }: AnnouncementTickerProps) {
  const pesan = source === 'google_sheets' ? PESAN_GOOGLE_SHEETS : PESAN_DEMO

  return (
    <section
      aria-label="Informasi pembaruan data EDM"
      className="relative overflow-hidden rounded-2xl border border-violet-200/90 bg-[#ede9fe] text-violet-900 shadow-[0_14px_36px_-20px_rgba(76,29,149,0.45)] print:hidden"
    >
      <div className="flex items-stretch">
        <div className="flex shrink-0 items-center gap-2 border-r border-violet-200/90 bg-violet-100/70 px-3 sm:px-4">
          <Megaphone
            size={15}
            strokeWidth={2.4}
            className="text-violet-700"
            aria-hidden="true"
          />
          <span className="hidden text-[11px] font-bold uppercase tracking-[0.14em] text-violet-700 sm:inline">
            Info
          </span>
        </div>

        <div className="ticker-viewport relative min-w-0 flex-1 py-3" aria-live="off">
          <div className="ticker-track items-center">
            <GrupTicker pesan={pesan} />
            <GrupTicker pesan={pesan} klon />
          </div>
        </div>
      </div>
    </section>
  )
}
