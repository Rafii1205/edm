import {
  ClipboardList,
  Gauge,
  LogIn,
  RefreshCw,
} from 'lucide-react'
import { formatAngka } from '../utils/edm'
import { LogoMark } from './LogoMark'

interface HeaderHeroProps {
  total: number
  selesai: number
  persentaseSelesai: number
  isRefreshing: boolean
  onRefresh: () => void
  onMasukAkun: () => void
}

const ACTION_BASE =
  'inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-[13px] font-semibold shadow-sm transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#043b2c] active:scale-[0.98] disabled:cursor-wait disabled:opacity-80 sm:text-sm'

export function HeaderHero({
  total,
  selesai,
  persentaseSelesai,
  isRefreshing,
  onRefresh,
  onMasukAkun,
}: HeaderHeroProps) {
  const lebarProgres = Math.min(100, Math.max(0, persentaseSelesai))

  return (
    <header className="relative overflow-hidden bg-[linear-gradient(135deg,#064e3b_0%,#043b2c_50%,#022c22_100%)] text-white print:hidden">
      {/* Ornamen latar */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-28 -top-32 size-[28rem] rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="absolute -right-24 top-6 size-[26rem] rounded-full bg-lime-300/10 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 size-[24rem] rounded-full bg-teal-400/10 blur-3xl" />
        <div className="hero-pattern absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6 sm:pb-28 lg:px-8">
        {/* Navbar */}
        <nav aria-label="Navigasi utama" className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-emerald-50 shadow-inner shadow-white/5 backdrop-blur-sm">
              <LogoMark />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold leading-snug tracking-[-0.01em] text-white sm:text-[15px]">
                Seksi Pendidikan Madrasah (Penma)
              </p>
              <p className="mt-0.5 text-[11px] font-medium leading-snug text-emerald-100/70 sm:text-xs">
                Kantor Kementerian Agama Kabupaten Pemalang
              </p>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <a
              href="#daftar-edm"
              className={`${ACTION_BASE} bg-[#fde047] text-emerald-950 hover:bg-[#facc15] focus-visible:ring-[#fde047]`}
            >
              <ClipboardList size={16} strokeWidth={2.4} aria-hidden="true" />
              Lihat Rekap EDM
            </a>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-busy={isRefreshing}
              className={`${ACTION_BASE} bg-[#2563eb] text-white hover:bg-[#1d4ed8] focus-visible:ring-blue-300`}
            >
              <RefreshCw
                size={16}
                strokeWidth={2.4}
                aria-hidden="true"
                className={isRefreshing ? 'animate-spin' : ''}
              />
              Muat ulang data
            </button>

            <button
              type="button"
              onClick={onMasukAkun}
              className={`${ACTION_BASE} col-span-2 bg-[#a3e635] text-emerald-950 hover:bg-[#84cc16] focus-visible:ring-lime-300 sm:col-auto`}
            >
              <LogIn size={16} strokeWidth={2.4} aria-hidden="true" />
              Masuk Akun
            </button>
          </div>
        </nav>

        {/* Hero */}
        <div className="mt-9 grid gap-8 pt-2 sm:mt-10 lg:grid-cols-12 lg:items-center lg:gap-10 lg:pt-5">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200/20 bg-emerald-100/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-emerald-50/90 backdrop-blur-sm sm:text-xs">
              <span className="size-1.5 rounded-full bg-lime-300" aria-hidden="true" />
              Evaluasi Diri Madrasah · TA 2026
            </p>

            <h1 className="mt-4 max-w-2xl text-balance text-[2.15rem] font-extrabold leading-[1.08] tracking-[-0.035em] text-white sm:text-5xl lg:text-[3.35rem]">
              Progres pengisian <span className="text-lime-300">EDM</span> TA.&nbsp;2026
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-emerald-50/80 sm:text-base">
              Mari berlomba menyelesaikan EDM tepat waktu!
            </p>
          </div>

          <div className="lg:col-span-5">
            <section
              aria-label="Persentase selesai se-kabupaten"
              className="relative overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-5 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-14 -top-16 size-44 rounded-full bg-lime-300/15 blur-2xl"
              />
              <div className="relative">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-[11px] font-semibold uppercase leading-relaxed tracking-[0.16em] text-emerald-50/75 sm:text-xs">
                    Persentase selesai se-kabupaten
                  </p>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-lime-200">
                    <Gauge size={18} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                </div>

                <p className="mt-3 text-5xl font-extrabold leading-none tracking-[-0.04em] text-white tabular-nums sm:text-[3.6rem]">
                  {formatAngka(persentaseSelesai)}
                  <span className="ml-1 align-baseline text-2xl font-bold text-lime-300 sm:text-3xl">%</span>
                </p>

                <div
                  role="progressbar"
                  aria-label="Persentase madrasah selesai mengisi EDM"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={lebarProgres}
                  className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-white/15 ring-1 ring-inset ring-white/10"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-emerald-300 to-lime-300 transition-[width] duration-700 ease-out"
                    style={{ width: `${lebarProgres}%` }}
                  />
                </div>

                <p className="mt-3 text-sm text-emerald-50/80">
                  <strong className="font-semibold text-white">{formatAngka(selesai)}</strong> dari{' '}
                  <strong className="font-semibold text-white">{formatAngka(total)}</strong> madrasah selesai
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </header>
  )
}
