import {
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  School,
  type LucideIcon,
} from 'lucide-react'
import type { RingkasanEdm, StatusFilter } from '../types/madrasah'
import { formatAngka } from '../utils/edm'

interface SummaryCardsProps {
  ringkasan: RingkasanEdm
  activeStatus: StatusFilter
  onSelectStatus: (status: StatusFilter) => void
}

interface KartuConfig {
  kunci: StatusFilter
  judul: string
  subteks: string
  nilai: number
  icon: LucideIcon
  iconWrap: string
  angka: string
  hoverBorder: string
  active: string
  check: string
}

const KARTU_STYLES = {
  total: {
    iconWrap: 'bg-[#eff6ff] text-[#1d4ed8]',
    angka: 'text-[#1d4ed8]',
    hoverBorder: 'hover:border-blue-200',
    active: 'border-[#2563eb] ring-2 ring-blue-100',
    check: 'bg-[#2563eb] text-white',
  },
  selesai: {
    iconWrap: 'bg-[#ecfdf5] text-[#047857]',
    angka: 'text-[#047857]',
    hoverBorder: 'hover:border-emerald-200',
    active: 'border-[#10b981] ring-2 ring-emerald-100',
    check: 'bg-[#10b981] text-white',
  },
  belumSelesai: {
    iconWrap: 'bg-[#fefce8] text-[#b45309]',
    angka: 'text-[#b45309]',
    hoverBorder: 'hover:border-amber-200',
    active: 'border-amber-500 ring-2 ring-amber-100',
    check: 'bg-amber-500 text-white',
  },
  belumMengisi: {
    iconWrap: 'bg-[#fef2f2] text-[#b91c1c]',
    angka: 'text-[#b91c1c]',
    hoverBorder: 'hover:border-red-200',
    active: 'border-red-500 ring-2 ring-red-100',
    check: 'bg-red-500 text-white',
  },
} as const

export function SummaryCards({ ringkasan, activeStatus, onSelectStatus }: SummaryCardsProps) {
  const kartu: KartuConfig[] = [
    {
      kunci: 'Semua',
      judul: 'Total madrasah',
      subteks: 'Tampilkan semua',
      nilai: ringkasan.total,
      icon: School,
      ...KARTU_STYLES.total,
    },
    {
      kunci: 'Selesai',
      judul: 'Selesai',
      subteks: 'Klik untuk filter',
      nilai: ringkasan.selesai,
      icon: CheckCircle2,
      ...KARTU_STYLES.selesai,
    },
    {
      kunci: 'Belum selesai',
      judul: 'Belum selesai',
      subteks: 'Klik untuk filter',
      nilai: ringkasan.belumSelesai,
      icon: Clock3,
      ...KARTU_STYLES.belumSelesai,
    },
    {
      kunci: 'Belum mengisi',
      judul: 'Belum mengisi',
      subteks: 'Klik untuk filter',
      nilai: ringkasan.belumMengisi,
      icon: CircleAlert,
      ...KARTU_STYLES.belumMengisi,
    },
  ]

  return (
    <section id="ringkasan" aria-label="Ringkasan status EDM" className="scroll-mt-6">
      <div className="print-kpi-grid grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kartu.map((item) => {
          const aktif = activeStatus === item.kunci
          const Icon = item.icon

          return (
            <button
              key={item.kunci}
              type="button"
              aria-pressed={aktif}
              onClick={() => onSelectStatus(item.kunci)}
              className={`group relative flex h-full flex-col rounded-2xl border-2 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 active:translate-y-0 sm:p-5 print:border-slate-300 print:p-3 print:shadow-none print:hover:translate-y-0 print:hover:shadow-none ${
                aktif ? item.active : `border-slate-200 ${item.hoverBorder} print:border-slate-300`
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex size-10 items-center justify-center rounded-xl ${item.iconWrap} print:size-8 print:rounded-lg print:border print:border-slate-200`}
                  aria-hidden="true"
                >
                  <Icon size={20} strokeWidth={2.2} />
                </span>

                {aktif ? (
                  <span
                    className={`flex size-6 items-center justify-center rounded-full ${item.check}`}
                    aria-hidden="true"
                  >
                    <Check size={14} strokeWidth={3} />
                  </span>
                ) : (
                  <span
                    className="mt-1.5 size-2 rounded-full bg-slate-200 transition-colors group-hover:bg-slate-300"
                    aria-hidden="true"
                  />
                )}
              </div>

              <p
                className={`mt-4 text-[1.65rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums sm:text-[2rem] print:mt-2 print:text-2xl ${item.angka}`}
              >
                {formatAngka(item.nilai)}
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-800 print:mt-1">{item.judul}</p>
              <p className="mt-0.5 text-xs font-medium text-slate-500 print:hidden">{item.subteks}</p>
            </button>
          )
        })}
      </div>
    </section>
  )
}
