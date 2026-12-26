import type {
  EdmMeta,
  EdmResponse,
  FilterState,
  JenisSekolah,
  Jenjang,
  Madrasah,
  RingkasanEdm,
  StatusEdm,
} from '../types/madrasah'

export const AUTO_REFRESH_SECONDS = 60
export const DEMO_SYNCED_AT = '2026-12-23T17:31:00+07:00'

export const DEFAULT_FILTERS: FilterState = {
  pencarian: '',
  status: 'Semua',
  jenjang: 'Semua',
  jenisSekolah: 'Semua',
}

export const JENJANG_ORDER: Jenjang[] = ['MI', 'MTs', 'MA']
export const STATUS_ORDER: StatusEdm[] = ['Selesai', 'Belum selesai', 'Belum mengisi']
export const JENIS_SEKOLAH_ORDER: JenisSekolah[] = ['Negeri', 'Swasta']

/** Kelas Tailwind statis untuk badge status di tabel. */
export const STATUS_BADGE_STYLES: Record<StatusEdm, { pill: string; dot: string }> = {
  Selesai: {
    pill: 'bg-[#ecfdf5] text-[#047857] ring-emerald-200/90',
    dot: 'bg-emerald-500',
  },
  'Belum selesai': {
    pill: 'bg-[#fefce8] text-[#b45309] ring-amber-200/90',
    dot: 'bg-amber-500',
  },
  'Belum mengisi': {
    pill: 'bg-[#fef2f2] text-[#b91c1c] ring-red-200/90',
    dot: 'bg-red-500',
  },
}

const NUMBER_FORMAT = new Intl.NumberFormat('id-ID')
const SKPM_FORMAT = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
const DATE_FORMAT = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const TIME_FORMAT = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function formatAngka(value: number): string {
  return NUMBER_FORMAT.format(value)
}

export function formatNilaiSkpm(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return SKPM_FORMAT.format(value)
}

export function hitungPersentase(selesai: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((selesai / total) * 100)))
}

export function hitungRingkasan(data: readonly Madrasah[]): RingkasanEdm {
  let selesai = 0
  let belumSelesai = 0
  let belumMengisi = 0

  for (const madrasah of data) {
    if (madrasah.statusEdm === 'Selesai') selesai += 1
    else if (madrasah.statusEdm === 'Belum selesai') belumSelesai += 1
    else if (madrasah.statusEdm === 'Belum mengisi') belumMengisi += 1
  }

  const total = data.length
  return {
    total,
    selesai,
    belumSelesai,
    belumMengisi,
    persentaseSelesai: hitungPersentase(selesai, total),
  }
}

/**
 * Filter multi-kondisi (AND):
 * pencarian nama/NSM, status EDM, jenjang, dan negeri/swasta.
 */
export function filterMadrasah(data: readonly Madrasah[], filters: FilterState): Madrasah[] {
  const query = filters.pencarian.trim().toLowerCase()
  const queryNsm = query.replace(/\s+/g, '')

  return data.filter((madrasah) => {
    const cocokPencarian =
      query.length === 0 ||
      madrasah.nama.toLowerCase().includes(query) ||
      madrasah.nsm.toLowerCase().includes(queryNsm)

    const cocokStatus = filters.status === 'Semua' || madrasah.statusEdm === filters.status
    const cocokJenjang = filters.jenjang === 'Semua' || madrasah.jenjang === filters.jenjang
    const cocokJenis = filters.jenisSekolah === 'Semua' || madrasah.jenisSekolah === filters.jenisSekolah

    return cocokPencarian && cocokStatus && cocokJenjang && cocokJenis
  })
}

export function adaFilterAktif(filters: FilterState): boolean {
  return (
    filters.pencarian.trim().length > 0 ||
    filters.status !== 'Semua' ||
    filters.jenjang !== 'Semua' ||
    filters.jenisSekolah !== 'Semua'
  )
}

export function buatRingkasanFilterCetak(filters: FilterState): string {
  const bagian: string[] = []

  if (filters.pencarian.trim()) bagian.push(`Pencarian: "${filters.pencarian.trim()}"`)
  if (filters.status !== 'Semua') bagian.push(`Status EDM: ${filters.status}`)
  if (filters.jenjang !== 'Semua') bagian.push(`Jenjang: ${filters.jenjang}`)
  if (filters.jenisSekolah !== 'Semua') bagian.push(`Negeri / Swasta: ${filters.jenisSekolah}`)

  return bagian.length > 0 ? bagian.join(' · ') : 'Semua data (tanpa filter)'
}

export function formatTanggalWaktu(iso: string): { tanggal: string; waktu: string; lengkap: string } {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return { tanggal: '-', waktu: '-', lengkap: 'waktu tidak diketahui' }
  }

  const tanggal = DATE_FORMAT.format(date)
  const waktu = TIME_FORMAT.format(date).replace(':', '.')
  return { tanggal, waktu, lengkap: `${tanggal} Pukul ${waktu} WIB` }
}

export function labelSumberData(meta: EdmMeta): string {
  if (meta.source !== 'google_sheets') return 'Data contoh'
  return meta.stale ? 'Snapshot terakhir' : 'Google Sheets'
}

export function teksBadgeSinkron(meta: EdmMeta): string {
  return `${labelSumberData(meta)} · per ${formatTanggalWaktu(meta.syncedAt).lengkap}`
}

const JENJANG_VALID = new Set<string>(JENJANG_ORDER)
const JENIS_VALID = new Set<string>(['Negeri', 'Swasta'])
const STATUS_VALID = new Set<string>(STATUS_ORDER)

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseMadrasah(item: unknown, index: number): Madrasah {
  if (!isObject(item)) throw new Error(`Baris data ke-${index + 1} tidak valid.`)

  const { nsm, nama, jenjang, jenisSekolah, statusEdm, nilaiSkpm, kecamatan, id } = item

  if (
    typeof nsm !== 'string' ||
    typeof nama !== 'string' ||
    typeof jenjang !== 'string' ||
    !JENJANG_VALID.has(jenjang) ||
    typeof jenisSekolah !== 'string' ||
    !JENIS_VALID.has(jenisSekolah) ||
    typeof statusEdm !== 'string' ||
    !STATUS_VALID.has(statusEdm)
  ) {
    throw new Error(`Baris data ke-${index + 1} memiliki kolom yang tidak dikenali.`)
  }

  const nilai =
    typeof nilaiSkpm === 'number' && Number.isFinite(nilaiSkpm) ? nilaiSkpm : null

  return {
    id: typeof id === 'string' && id.trim() ? id : `edm-${nsm || index + 1}`,
    nsm: nsm.trim(),
    nama: nama.trim(),
    jenjang: jenjang as Madrasah['jenjang'],
    jenisSekolah: jenisSekolah as Madrasah['jenisSekolah'],
    statusEdm: statusEdm as Madrasah['statusEdm'],
    nilaiSkpm: nilai,
    kecamatan: typeof kecamatan === 'string' && kecamatan.trim() ? kecamatan.trim() : null,
  }
}

/** Validasi respons API agar data rusak tidak membuat dashboard crash. */
export function validasiResponsEdm(payload: unknown): EdmResponse {
  if (!isObject(payload) || !Array.isArray(payload.data) || !isObject(payload.meta)) {
    throw new Error('Respons API EDM tidak valid.')
  }

  const metaRaw = payload.meta
  const source = metaRaw.source === 'google_sheets' ? 'google_sheets' : 'demo'
  const nowIso = new Date().toISOString()

  const data = payload.data.map(parseMadrasah)

  const meta: EdmMeta = {
    source,
    stale: metaRaw.stale === true,
    syncedAt: typeof metaRaw.syncedAt === 'string' ? metaRaw.syncedAt : DEMO_SYNCED_AT,
    checkedAt: typeof metaRaw.checkedAt === 'string' ? metaRaw.checkedAt : nowIso,
    sheetConfigured: metaRaw.sheetConfigured === true,
    rowCount: typeof metaRaw.rowCount === 'number' ? metaRaw.rowCount : data.length,
    skippedCount: typeof metaRaw.skippedCount === 'number' ? metaRaw.skippedCount : 0,
    message: typeof metaRaw.message === 'string' && metaRaw.message ? metaRaw.message : null,
  }

  return { meta, data }
}
