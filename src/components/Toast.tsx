import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react'
import type { ToastTone } from '../types/madrasah'

export interface ToastItem {
  id: number
  tone: ToastTone
  message: string
}

interface ToastProps {
  toast: ToastItem | null
  onClose: () => void
}

const TONE_STYLE: Record<
  ToastTone,
  { icon: typeof Info; wrap: string; label: string }
> = {
  success: {
    icon: CheckCircle2,
    wrap: 'bg-emerald-400/15 text-emerald-300',
    label: 'Berhasil',
  },
  error: {
    icon: CircleAlert,
    wrap: 'bg-red-400/15 text-red-300',
    label: 'Perhatian',
  },
  info: {
    icon: Info,
    wrap: 'bg-sky-400/15 text-sky-300',
    label: 'Informasi',
  },
}

export function Toast({ toast, onClose }: ToastProps) {
  const gaya = toast ? TONE_STYLE[toast.tone] : null
  const Icon = gaya?.icon

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 print:hidden sm:bottom-6">
      <div
        aria-live="polite"
        aria-atomic="true"
        className="flex w-full max-w-xl justify-center"
      >
        {toast && gaya && Icon && (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className="toast-masuk pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-slate-900/95 px-4 py-3 text-slate-100 shadow-2xl shadow-slate-900/25 backdrop-blur"
          >
            <span
              className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${gaya.wrap}`}
              aria-hidden="true"
            >
              <Icon size={17} strokeWidth={2.3} />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                {gaya.label}
              </p>
              <p className="mt-0.5 break-words text-[13px] font-medium leading-relaxed text-slate-50">
                {toast.message}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup notifikasi"
              className="-mr-1 mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <X size={15} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
