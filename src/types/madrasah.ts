export type Jenjang = 'MI' | 'MTs' | 'MA'
export type JenisSekolah = 'Negeri' | 'Swasta'
export type StatusEdm = 'Selesai' | 'Belum selesai' | 'Belum mengisi'
export type SumberData = 'google_sheets' | 'demo'

/**
 * Satu baris madrasah pada snapshot EDM.
 * `nsm` disimpan sebagai string agar nol di depan tidak hilang.
 */
export interface Madrasah {
  id: string
  nsm: string
  nama: string
  jenjang: Jenjang
  jenisSekolah: JenisSekolah
  statusEdm: StatusEdm
  nilaiSkpm: number | null
  kecamatan: string | null
}

export type StatusFilter = 'Semua' | StatusEdm
export type JenjangFilter = 'Semua' | Jenjang
export type JenisSekolahFilter = 'Semua' | JenisSekolah

export interface FilterState {
  pencarian: string
  status: StatusFilter
  jenjang: JenjangFilter
  jenisSekolah: JenisSekolahFilter
}

export interface RingkasanEdm {
  total: number
  selesai: number
  belumSelesai: number
  belumMengisi: number
  /** 0–100, dibulatkan untuk tampilan */
  persentaseSelesai: number
}

export interface EdmMeta {
  source: SumberData
  stale: boolean
  /** Waktu data berhasil diambil dari sumber (ISO 8601) */
  syncedAt: string
  /** Waktu terakhir server memeriksa sumber data (ISO 8601) */
  checkedAt: string
  sheetConfigured: boolean
  rowCount: number
  skippedCount: number
  message: string | null
}

export interface EdmResponse {
  meta: EdmMeta
  data: Madrasah[]
}

export type ToastTone = 'info' | 'success' | 'error'

export interface StatusDatum {
  selesai: number
  belumSelesai: number
  belumMengisi: number
  total: number
  persentaseSelesai: number
}

export interface JenjangDatum extends StatusDatum {
  jenjang: Jenjang
}

export interface KelompokDatum extends StatusDatum {
  label: string
}
