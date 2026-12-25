import { useCallback, useEffect, useRef, useState } from 'react'
import demoData from '../data/madrasah.json'
import type { EdmMeta, EdmResponse, Madrasah, ToastTone } from '../types/madrasah'
import {
  AUTO_REFRESH_SECONDS,
  DEMO_SYNCED_AT,
  validasiResponsEdm,
} from '../utils/edm'

const API_URL = import.meta.env.VITE_API_URL ?? 'api/edm.php'
const REQUEST_TIMEOUT_MS = 20_000
const DATA_CONTOH = demoData as Madrasah[]

export interface RefreshResult {
  ok: boolean
  tone: ToastTone
  message: string
  meta: EdmMeta
}

function buatMetaContoh(pesan: string | null, stale: boolean): EdmMeta {
  return {
    source: 'demo',
    stale,
    syncedAt: DEMO_SYNCED_AT,
    checkedAt: new Date().toISOString(),
    sheetConfigured: false,
    rowCount: DATA_CONTOH.length,
    skippedCount: 0,
    message: pesan,
  }
}

function buatResponsFallback(pesan: string): EdmResponse {
  return {
    meta: buatMetaContoh(pesan, true),
    data: DATA_CONTOH,
  }
}

async function ambilData(force: boolean, signal: AbortSignal): Promise<EdmResponse> {
  const url = new URL(API_URL, window.location.href)
  if (force) url.searchParams.set('refresh', '1')
  // Cegah cache browser/proxy saat polling.
  url.searchParams.set('_', String(Date.now()))

  const response = await fetch(url.toString(), {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    signal,
  })

  if (!response.ok) {
    let detail = ''
    try {
      const body = (await response.json()) as { error?: unknown }
      if (typeof body.error === 'string') detail = body.error
    } catch {
      // Respons bukan JSON; abaikan detail.
    }
    throw new Error(detail || `Server data merespons dengan status ${response.status}.`)
  }

  const payload: unknown = await response.json()
  return validasiResponsEdm(payload)
}

export function useEdmData() {
  const [data, setData] = useState<Madrasah[]>([])
  const [meta, setMeta] = useState<EdmMeta | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const dataRef = useRef<Madrasah[]>([])
  const metaRef = useRef<EdmMeta | null>(null)
  const inFlightRef = useRef<Promise<RefreshResult> | null>(null)
  const mountedRef = useRef(true)

  const terapkanRespons = useCallback((response: EdmResponse) => {
    dataRef.current = response.data
    metaRef.current = response.meta
    setData(response.data)
    setMeta(response.meta)
  }, [])

  const lakukanPermintaan = useCallback(
    async (force: boolean): Promise<RefreshResult> => {
      const controller = new AbortController()
      const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

      try {
        const response = await ambilData(force, controller.signal)
        terapkanRespons(response)

        const metaBaru = response.meta
        let hasil: RefreshResult

        if (metaBaru.source === 'google_sheets') {
          if (metaBaru.stale) {
            hasil = {
              ok: false,
              tone: 'error',
              message: metaBaru.message ?? 'Gagal mengambil data terbaru. Menampilkan snapshot terakhir.',
              meta: metaBaru,
            }
          } else if (metaBaru.skippedCount > 0) {
            hasil = {
              ok: true,
              tone: 'info',
              message: `Data Google Sheets dimuat, tetapi ${metaBaru.skippedCount} baris dilewati karena format tidak sesuai.`,
              meta: metaBaru,
            }
          } else {
            hasil = {
              ok: true,
              tone: 'success',
              message: 'Data terbaru berhasil diambil dari Google Sheets.',
              meta: metaBaru,
            }
          }
        } else if (metaBaru.stale) {
          hasil = {
            ok: false,
            tone: 'error',
            message:
              metaBaru.message ??
              'Google Sheets belum dapat dibaca. Menampilkan data contoh.',
            meta: metaBaru,
          }
        } else {
          hasil = {
            ok: true,
            tone: 'info',
            message:
              'Mode data contoh aktif. Atur URL Google Sheets di api/config.php untuk menampilkan data live.',
            meta: metaBaru,
          }
        }

        return hasil
      } catch (error) {
        const alasan =
          error instanceof DOMException && error.name === 'AbortError'
            ? 'Waktu permintaan data habis.'
            : error instanceof TypeError
              ? 'Tidak dapat terhubung ke server data. Periksa koneksi internet Anda.'
              : error instanceof Error
                ? error.message
                : 'Kesalahan tidak diketahui.'

        const pesan = `Tidak dapat memuat data terbaru. ${alasan}`

        if (dataRef.current.length > 0) {
          // Data sebelumnya tetap ditampilkan; beri tahu bahwa data mungkin tidak terbaru.
          const metaLama = metaRef.current ?? buatMetaContoh(pesan, true)
          const metaGagal: EdmMeta = {
            ...metaLama,
            stale: true,
            checkedAt: new Date().toISOString(),
            message: pesan,
          }
          metaRef.current = metaGagal
          if (mountedRef.current) setMeta(metaGagal)
          return { ok: false, tone: 'error', message: pesan, meta: metaGagal }
        }

        const fallback = buatResponsFallback(`${pesan} Menampilkan data contoh bawaan.`)
        terapkanRespons(fallback)
        return {
          ok: false,
          tone: 'error',
          message: pesan,
          meta: fallback.meta,
        }
      } finally {
        window.clearTimeout(timer)
      }
    },
    [terapkanRespons],
  )

  const mulaiPermintaan = useCallback(
    (force: boolean): Promise<RefreshResult> => {
      if (!force && inFlightRef.current) {
        return inFlightRef.current
      }

      const sebelumnya = inFlightRef.current
      const tugas = (async () => {
        if (force && sebelumnya) {
          try {
            await sebelumnya
          } catch {
            // Permintaan sebelumnya sudah menangani error-nya sendiri.
          }
        }
        return lakukanPermintaan(force)
      })()

      inFlightRef.current = tugas
      void tugas.finally(() => {
        if (inFlightRef.current === tugas) {
          inFlightRef.current = null
        }
      })

      return tugas
    },
    [lakukanPermintaan],
  )

  const refresh = useCallback(
    async (force = false): Promise<RefreshResult> => {
      if (force) setIsRefreshing(true)
      try {
        return await mulaiPermintaan(force)
      } finally {
        if (force && mountedRef.current) setIsRefreshing(false)
      }
    },
    [mulaiPermintaan],
  )

  useEffect(() => {
    mountedRef.current = true
    let dibatalkan = false

    const muatAwal = async () => {
      await refresh(false)
      if (!dibatalkan && mountedRef.current) setIsLoading(false)
    }

    void muatAwal()

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refresh(false)
      }
    }, AUTO_REFRESH_SECONDS * 1000)

    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') {
        void refresh(false)
      }
    }

    document.addEventListener('visibilitychange', saatTerlihat)

    return () => {
      dibatalkan = true
      mountedRef.current = false
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', saatTerlihat)
    }
  }, [refresh])

  return {
    data,
    meta,
    isLoading,
    isRefreshing,
    refresh,
  }
}
