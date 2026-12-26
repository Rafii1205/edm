import demoData from '../src/data/madrasah.json'
import { ambilDataSheet, type MadrasahRow, type SkippedRow } from './sheets'

/**
 * Cloudflare Worker untuk Dashboard Progres EDM.
 *
 * - GET /api/edm.php (dan /api/edm) -> data EDM JSON (Google Sheets / data contoh)
 * - GET /api/edm.php?refresh=1      -> paksa ambil ulang dari Google Sheets
 * - Semua path lain                 -> static assets hasil `npm run build` (./dist)
 *
 * Sumber data:
 *  - Google Sheets bila EDM_SHEET_URL diisi (env var Worker).
 *  - Data contoh di src/data/madrasah.json bila EDM_SHEET_URL kosong.
 *  - Bila pengambilan gagal: snapshot sukses terakhir (KV), atau error 500
 *    bila belum ada snapshot (frontend menampilkan "data belum berhasil dimuat").
 */

export interface Env {
  ASSETS: Fetcher
  /** Binding KV namespace untuk snapshot. Bila tidak terikat, fallback ke Cache API. */
  EDM_SNAPSHOT?: KVNamespace
  EDM_SHEET_URL?: string
  EDM_SHEET_GID?: string
  /** TTL cache snapshot dalam detik (string angka). Default 55. */
  EDM_CACHE_TTL?: string
  EDM_DEMO_SYNCED_AT?: string
}

interface Snapshot {
  fetched_at: number
  synced_at: string
  data: MadrasahRow[]
  skipped: SkippedRow[]
}

const SNAPSHOT_KEY = 'snapshot'
const CACHE_KEY = 'https://edm-cache.internal/snapshot'
const DEFAULT_DEMO_SYNCED_AT = '2026-12-23T17:31:00+07:00'

function nowIso(): string {
  return new Date().toISOString()
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000)
}

function jsonResponse(payload: unknown, status: number, method: string, extraHeaders?: HeadersInit): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  }
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) headers[key] = value
  }
  return new Response(method === 'HEAD' ? null : JSON.stringify(payload), { status, headers })
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message.trim() : String(error).trim()
}

function parseSnapshot(value: unknown): Snapshot | null {
  if (typeof value !== 'object' || value === null) return null
  const raw = value as Record<string, unknown>

  if (!Array.isArray(raw.data) || raw.data.length === 0) return null
  if (typeof raw.synced_at !== 'string' || raw.synced_at === '') return null
  if (typeof raw.fetched_at !== 'number' && typeof raw.fetched_at !== 'string') return null

  const fetchedAt = Number(raw.fetched_at)
  if (!Number.isFinite(fetchedAt)) return null

  const skipped: SkippedRow[] = Array.isArray(raw.skipped) ? (raw.skipped as SkippedRow[]) : []

  return {
    fetched_at: Math.trunc(fetchedAt),
    synced_at: raw.synced_at,
    data: raw.data as MadrasahRow[],
    skipped,
  }
}

async function loadSnapshotFromCache(): Promise<Snapshot | null> {
  try {
    const cache = caches.default
    const response = await cache.match(new Request(CACHE_KEY))
    if (!response) return null
    return parseSnapshot(await response.json())
  } catch {
    return null
  }
}

async function loadSnapshot(env: Env): Promise<Snapshot | null> {
  if (env.EDM_SNAPSHOT) {
    try {
      const raw = await env.EDM_SNAPSHOT.get(SNAPSHOT_KEY)
      if (raw) {
        const parsed = parseSnapshot(JSON.parse(raw) as unknown)
        if (parsed) return parsed
      }
    } catch {
      // Lanjut ke Cache API.
    }
  }
  return loadSnapshotFromCache()
}

async function saveSnapshot(env: Env, snapshot: Snapshot): Promise<void> {
  const serialized = JSON.stringify(snapshot)
  if (env.EDM_SNAPSHOT) {
    try {
      await env.EDM_SNAPSHOT.put(SNAPSHOT_KEY, serialized)
      return
    } catch {
      // Lanjut ke Cache API.
    }
  }
  try {
    await caches.default.put(
      new Request(CACHE_KEY),
      new Response(serialized, { headers: { 'Content-Type': 'application/json' } }),
    )
  } catch {
    // Snapshot gagal disimpan; respons tetap dikembalikan dari hasil fetch.
  }
}

function snapshotPayload(
  snapshot: Snapshot,
  stale: boolean,
  message: string | null,
  checkedAt: string,
): Record<string, unknown> {
  const rows = snapshot.data
  const skippedCount = snapshot.skipped.length

  let finalMessage = message
  if (!stale && finalMessage === null && skippedCount > 0) {
    finalMessage = `${skippedCount} baris dilewati karena format tidak sesuai. Periksa kembali isi Google Sheets.`
  }

  return {
    meta: {
      source: 'google_sheets',
      stale,
      syncedAt: snapshot.synced_at,
      checkedAt,
      sheetConfigured: true,
      rowCount: rows.length,
      skippedCount,
      message: finalMessage,
    },
    data: rows,
  }
}

function demoPayload(
  demoSyncedAt: string,
  sheetConfigured = false,
  stale = false,
  message: string | null = null,
): Record<string, unknown> {
  const data = demoData as unknown as MadrasahRow[]
  return {
    meta: {
      source: 'demo',
      stale,
      syncedAt: demoSyncedAt,
      checkedAt: nowIso(),
      sheetConfigured,
      rowCount: data.length,
      skippedCount: 0,
      message,
    },
    data,
  }
}

async function handleApi(request: Request, env: Env): Promise<Response> {
  const method = request.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') {
    return jsonResponse({ error: 'Metode tidak diizinkan. Gunakan GET.' }, 405, method, { Allow: 'GET, HEAD' })
  }

  try {
    const sheetUrl = (env.EDM_SHEET_URL ?? '').trim()
    const sheetGid = (env.EDM_SHEET_GID ?? '').trim()
    const parsedTtl = Number.parseInt(env.EDM_CACHE_TTL ?? '55', 10)
    const cacheTtl = Number.isFinite(parsedTtl) ? Math.max(5, parsedTtl) : 55
    const demoSyncedAt = (env.EDM_DEMO_SYNCED_AT ?? '').trim() || DEFAULT_DEMO_SYNCED_AT

    // Mode data contoh: belum ada URL Google Sheets yang dikonfigurasi.
    if (sheetUrl === '') {
      return jsonResponse(demoPayload(demoSyncedAt), 200, method)
    }

    const url = new URL(request.url)
    const refreshParam = (url.searchParams.get('refresh') ?? '').trim().toLowerCase()
    const forceRefresh = !['', '0', 'false', 'no'].includes(refreshParam)

    let snapshot = await loadSnapshot(env)

    // Cache masih segar dan bukan permintaan paksa.
    if (!forceRefresh && snapshot !== null && nowSeconds() - snapshot.fetched_at < cacheTtl) {
      return jsonResponse(snapshotPayload(snapshot, false, null, snapshot.synced_at), 200, method)
    }

    try {
      const parsed = await ambilDataSheet(sheetUrl, sheetGid)
      const checkedAt = nowIso()
      const newSnapshot: Snapshot = {
        fetched_at: nowSeconds(),
        synced_at: checkedAt,
        data: parsed.rows,
        skipped: parsed.skipped,
      }

      await saveSnapshot(env, newSnapshot)
      return jsonResponse(snapshotPayload(newSnapshot, false, null, checkedAt), 200, method)
    } catch (error) {
      const message = errorMessage(error)

      if (snapshot !== null) {
        // Tetap tampilkan data terakhir yang valid, tandai sebagai snapshot.
        return jsonResponse(
          snapshotPayload(
            snapshot,
            true,
            `Gagal mengambil data terbaru dari Google Sheets: ${message}`,
            nowIso(),
          ),
          200,
          method,
        )
      }

      // sheet_url sudah diisi tapi data belum berhasil dimuat:
      // jangan memakai data contoh; kembalikan error agar
      // frontend tahu bahwa data belum berhasil dimuat.
      return jsonResponse(
        { error: `Gagal mengambil data dari Google Sheets: ${message}` },
        500,
        method,
      )
    }
  } catch (error) {
    return jsonResponse(
      { error: `Terjadi kesalahan pada server data: ${errorMessage(error)}` },
      500,
      method,
    )
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const pathname = url.pathname

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      if (pathname === '/api/edm.php' || pathname === '/api/edm') {
        return handleApi(request, env)
      }
      return jsonResponse({ error: 'Endpoint API tidak ditemukan.' }, 404, request.method.toUpperCase())
    }

    // Static assets (hasil `npm run build` di ./dist).
    const assetResponse = await env.ASSETS.fetch(request)
    if (assetResponse.status !== 404 || request.method.toUpperCase() !== 'GET') {
      return assetResponse
    }

    // Fallback SPA: rute non-file disajikan index.html.
    const indexResponse = await env.ASSETS.fetch(new Request(new URL('/index.html', url.origin)))
    return indexResponse.status === 200 ? indexResponse : assetResponse
  },
}
