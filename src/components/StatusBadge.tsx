import type { StatusEdm } from '../types/madrasah'
import { STATUS_BADGE_STYLES } from '../utils/edm'

interface StatusBadgeProps {
  status: StatusEdm
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const style = STATUS_BADGE_STYLES[status]

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${style.pill}`}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />
      {status}
    </span>
  )
}
