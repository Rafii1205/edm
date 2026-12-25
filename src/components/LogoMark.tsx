interface LogoMarkProps {
  className?: string
}

/** Ikon buku terbuka (lambang dashboard EDM). Mewarisi warna teks induk. */
export function LogoMark({ className = 'size-6' }: LogoMarkProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
      <path
        d="M6 12.5c4.5-1 8.8.5 12 3.6 3.2-3.1 7.5-4.6 12-3.6v15c-4.5-1-8.8.5-12 3.6-3.2-3.1-7.5-4.6-12-3.6v-15Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M18 16v15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="30.5" cy="8.5" r="3" fill="#bef264" />
    </svg>
  )
}
