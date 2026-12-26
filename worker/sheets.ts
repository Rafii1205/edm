import { unzipSync } from 'fflate'

/**
 * Utilitas pengambilan & normalisasi data Google Sheets untuk dashboard EDM.
 * Porting dari api/lib/sheets.php (versi PHP) ke TypeScript untuk Cloudflare Workers.
 * Semua fungsi murni (tidak mengirim respons) agar mudah diuji.
 */

export type Jenjang = 'MI' | 'MTs' | 'MA'
export type JenisSekolah = 'Negeri' | 'Swasta'
export type StatusEdm = 'Selesai' | 'Belum selesai' | 'Belum mengisi'

export interface MadrasahRow {
  id: string
  nsm: string
  nama: string
  jenjang: Jenjang
  jenisSekolah: JenisSekolah
  statusEdm: StatusEdm
  nilaiSkpm: number | null
  kecamatan: string | null
}

export interface SkippedRow {
  row: number
  reason: string
}

export interface ParsedSheet {
  rows: MadrasahRow[]
  skipped: SkippedRow[]
}

type Field = 'nsm' | 'nama' | 'jenjang' | 'jenisSekolah' | 'statusEdm' | 'nilaiSkpm' | 'kecamatan'

const MAX_BYTES = 10 * 1024 * 1024
const FETCH_TIMEOUT_MS = 15_000

interface SheetUrlParts {
  path: string
  query: URLSearchParams
  gid: string
}

/**
 * Validasi URL Google Sheets dan pecah komponennya.
 */
export function parseSheetUrl(sheetUrl: string, gidOverride = ''): SheetUrlParts {
  const urlText = sheetUrl.trim()
  if (urlText === '') {
    throw new Error('URL Google Sheets belum diisi.')
  }

  let url: URL
  try {
    url = new URL(urlText)
  } catch {
    throw new Error('URL Google Sheets tidak valid.')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('URL Google Sheets harus diawali http:// atau https://.')
  }

  if (url.hostname.toLowerCase() !== 'docs.google.com') {
    throw new Error('URL harus berupa link Google Sheets (docs.google.com).')
  }

  const fragment = new URLSearchParams(url.hash.replace(/^#/, ''))
  let gid = gidOverride.trim()
  if (gid === '' && url.searchParams.has('gid')) gid = (url.searchParams.get('gid') ?? '').trim()
  if (gid === '' && fragment.has('gid')) gid = (fragment.get('gid') ?? '').trim()

  return { path: url.pathname, query: url.searchParams, gid }
}

/**
 * Apakah query URL sudah meminta format CSV secara eksplisit.
 */
function isCsvEndpoint(query: URLSearchParams, path: string): boolean {
  return (
    query.get('output') === 'csv' ||
    query.get('format') === 'csv' ||
    (query.get('tqx') ?? '').includes('out:csv') ||
    path.includes('/gviz/tq')
  )
}

/**
 * Mengubah berbagai bentuk URL Google Sheets menjadi URL CSV yang bisa di-fetch server.
 * Mendukung: URL edit biasa, URL publish to web (pubhtml/pub), URL CSV/gviz, dengan GID di query/fragment.
 */
export function buildCsvUrl(sheetUrl: string, gidOverride = ''): string {
  const { path, query, gid } = parseSheetUrl(sheetUrl, gidOverride)
  const csvEndpoint = isCsvEndpoint(query, path)

  // Link "Publish to web" publik: /spreadsheets/d/e/{kunci}/pubhtml atau /pub
  if (path.includes('/spreadsheets/d/e/')) {
    const newPath = path.endsWith('/pubhtml') ? path.slice(0, -'pubhtml'.length) + 'pub' : path
    query.set('output', 'csv')
    if (gid !== '' && !query.has('gid')) query.set('gid', gid)
    return `https://docs.google.com${newPath}?${query.toString()}`
  }

  // Link spreadsheet biasa: /spreadsheets/d/{id}/edit...
  const match = path.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)
  if (match) {
    const sheetId = match[1]

    if (csvEndpoint) {
      if (gid !== '' && !query.has('gid')) query.set('gid', gid)
      // Paksa satu baris header agar gviz tidak menggabungkan beberapa baris awal.
      if (path.includes('/gviz/tq') && !query.has('headers')) query.set('headers', '1')
      const suffix = query.toString() !== '' ? `?${query.toString()}` : ''
      return `https://docs.google.com${path}${suffix}`
    }

    let csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&headers=1`
    if (gid !== '') csvUrl += `&gid=${encodeURIComponent(gid)}`
    return csvUrl
  }

  throw new Error(
    'Format URL Google Sheets tidak dikenali. Gunakan URL spreadsheet biasa atau URL publish to web.',
  )
}

/**
 * Membangun URL ekspor XLSX (seluruh workbook) untuk URL Google Sheets biasa.
 * Mengembalikan null bila URL sudah berupa endpoint CSV/TSV atau tidak dapat diubah.
 */
export function buildXlsxUrl(sheetUrl: string, gidOverride = ''): string | null {
  let parsed: SheetUrlParts
  try {
    parsed = parseSheetUrl(sheetUrl, gidOverride)
  } catch {
    return null
  }

  const { path, query } = parsed
  if (isCsvEndpoint(query, path)) return null

  // Link "Publish to web" publik: {pubhtml|pub} -> pub?output=xlsx
  if (path.includes('/spreadsheets/d/e/')) {
    const newPath = path.endsWith('/pubhtml') ? path.slice(0, -'pubhtml'.length) + 'pub' : path
    query.set('output', 'xlsx')
    query.delete('gid')
    return `https://docs.google.com${newPath}?${query.toString()}`
  }

  // Link spreadsheet biasa: /spreadsheets/d/{id}/edit... -> /export?format=xlsx
  const match = path.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)
  if (match) {
    return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(match[1])}/export?format=xlsx`
  }

  return null
}

async function fetchWithTimeout(url: string, accept: string): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: accept,
        'User-Agent': 'DashboardEDM/1.0 (Kemenag Kabupaten Tegal)',
      },
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Google Sheets tidak merespons dalam batas waktu.')
    }
    const detail = error instanceof Error ? error.message : 'kesalahan jaringan'
    throw new Error(`Tidak dapat menghubungi Google Sheets (${detail}).`)
  } finally {
    clearTimeout(timer)
  }
}

async function fetchText(url: string, accept = 'text/csv,text/plain;q=0.9,*/*;q=0.5'): Promise<string> {
  const response = await fetchWithTimeout(url, accept)
  if (response.status >= 400) {
    throw new Error(`Google Sheets mengembalikan status HTTP ${response.status}.`)
  }
  const body = await response.text()
  if (new TextEncoder().encode(body).byteLength > MAX_BYTES) {
    throw new Error('Ukuran data spreadsheet melebihi batas 10 MB.')
  }
  if (body.trim() === '') {
    throw new Error('Google Sheets mengembalikan data kosong.')
  }
  return body
}

async function fetchBytes(url: string, accept: string): Promise<ArrayBuffer> {
  const response = await fetchWithTimeout(url, accept)
  if (response.status >= 400) {
    throw new Error(`Google Sheets mengembalikan status HTTP ${response.status}.`)
  }
  const body = await response.arrayBuffer()
  if (body.byteLength > MAX_BYTES) {
    throw new Error('Ukuran data spreadsheet melebihi batas 10 MB.')
  }
  if (body.byteLength === 0) {
    throw new Error('Google Sheets mengembalikan data kosong.')
  }
  return body
}

/**
 * Ambil & normalisasi data dari Google Sheets.
 *
 * Untuk URL spreadsheet biasa, ekspor XLSX dipakai lebih dulu karena mempertahankan
 * seluruh baris dan nilai sel apa adanya (gviz CSV dapat menghilangkan sel angka
 * yang tersimpan sebagai teks). Bila gagal, otomatis jatuh kembali ke CSV/gviz.
 */
export async function ambilDataSheet(sheetUrl: string, gid = ''): Promise<ParsedSheet> {
  const xlsxUrl = buildXlsxUrl(sheetUrl, gid)
  if (xlsxUrl !== null) {
    try {
      const xlsx = await fetchBytes(
        xlsxUrl,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/zip;q=0.9,*/*;q=0.5',
      )
      return parseXlsx(xlsx, gid)
    } catch {
      // Coba jalur CSV/gviz di bawah.
    }
  }

  const csvUrl = buildCsvUrl(sheetUrl, gid)
  const csv = await fetchText(csvUrl)
  return parseCsv(csv)
}

function headerAliases(): Record<string, Field> {
  return {
    // NSM
    nsm: 'nsm',
    no_nsm: 'nsm',
    nomor_statistik_madrasah: 'nsm',
    // Nama
    nama: 'nama',
    nama_madrasah: 'nama',
    nama_sekolah: 'nama',
    nama_satuan_pendidikan: 'nama',
    madrasah: 'nama',
    sekolah: 'nama',
    // Jenjang
    jenjang: 'jenjang',
    jenjang_madrasah: 'jenjang',
    jenjang_pendidikan: 'jenjang',
    // Negeri / Swasta
    jenis_sekolah: 'jenisSekolah',
    jenis: 'jenisSekolah',
    status_sekolah: 'jenisSekolah',
    negeri_swasta: 'jenisSekolah',
    negeri_atau_swasta: 'jenisSekolah',
    kategori_sekolah: 'jenisSekolah',
    // Status EDM
    status_edm: 'statusEdm',
    status: 'statusEdm',
    status_pengisian: 'statusEdm',
    status_pengisian_edm: 'statusEdm',
    status_kelengkapan: 'statusEdm',
    // Nilai SKPM
    nilai_skpm: 'nilaiSkpm',
    skpm: 'nilaiSkpm',
    nilai: 'nilaiSkpm',
    skor_skpm: 'nilaiSkpm',
    nilai_akhir_skpm: 'nilaiSkpm',
    // Kecamatan (opsional)
    kecamatan: 'kecamatan',
    nama_kecamatan: 'kecamatan',
    wilayah: 'kecamatan',
  }
}

function normalizeKey(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function normalizeJenjang(value: string): Jenjang | null {
  const normalized = value.toLowerCase().trim().replace(/\s+/g, ' ').replace(/[. ]+$/, '')
  switch (normalized) {
    case 'mi':
    case 'ibtidaiyah':
    case 'madrasah ibtidaiyah':
      return 'MI'
    case 'mts':
    case 'tsanawiyah':
    case 'madrasah tsanawiyah':
      return 'MTs'
    case 'ma':
    case 'aliyah':
    case 'madrasah aliyah':
      return 'MA'
    default:
      return null
  }
}

function normalizeJenisSekolah(value: string): JenisSekolah | null {
  const normalized = value.trim().replace(/^\.+/, '').replace(/\.+$/, '').trim().toLowerCase()
  switch (normalized) {
    case 'negeri':
    case 'n':
    case 'negri':
      return 'Negeri'
    case 'swasta':
    case 's':
    case 'sw':
      return 'Swasta'
    default:
      return null
  }
}

function normalizeStatus(value: string): StatusEdm | null {
  const normalized = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')

  const map: Record<string, StatusEdm> = {
    selesai: 'Selesai',
    sudah: 'Selesai',
    'sudah selesai': 'Selesai',
    'sudah mengisi': 'Selesai',
    lengkap: 'Selesai',
    'terisi lengkap': 'Selesai',
    terisi: 'Selesai',
    done: 'Selesai',
    complete: 'Selesai',
    completed: 'Selesai',
    'belum selesai': 'Belum selesai',
    'belum lengkap': 'Belum selesai',
    'belum tuntas': 'Belum selesai',
    'belum semua': 'Belum selesai',
    proses: 'Belum selesai',
    'dalam proses': 'Belum selesai',
    'sedang mengisi': 'Belum selesai',
    sebagian: 'Belum selesai',
    'in progress': 'Belum selesai',
    inprogress: 'Belum selesai',
    draft: 'Belum selesai',
    'belum mengisi': 'Belum mengisi',
    belum: 'Belum mengisi',
    'belum ada': 'Belum mengisi',
    'belum mulai': 'Belum mengisi',
    'belum terisi': 'Belum mengisi',
    kosong: 'Belum mengisi',
  }

  const exact = map[normalized]
  if (exact !== undefined) return exact

  // Toleransi untuk keterangan tambahan, mis. "Selesai (terverifikasi)".
  if (normalized.startsWith('selesai') || normalized.startsWith('sudah')) return 'Selesai'
  if (
    normalized.startsWith('belum selesai') ||
    normalized.startsWith('belum lengkap') ||
    normalized.includes('proses')
  ) {
    return 'Belum selesai'
  }
  if (normalized.startsWith('belum')) return 'Belum mengisi'

  return null
}

function parseSkpm(raw: string): number | null {
  let value = raw.trim()
  if (value === '' || ['-', '—', '–', 'n/a', 'na', 'null', 'none'].includes(value.toLowerCase())) {
    return null
  }

  value = value.replace(/%| /g, '')

  if (value.includes(',') && value.includes('.')) {
    // Format Indonesia: 1.234,5 -> 1234.5
    value = value.replace(/\./g, '')
  }

  value = value.replace(/,/g, '.')

  const parsed = Number(value)
  if (!Number.isFinite(parsed) || value.trim() === '') return null
  return Math.round(parsed * 100) / 100
}

/**
 * Cocokkan header yang sudah dinormalisasi dengan alias kolom.
 *
 * Exact match diprioritaskan (skor 100). Header yang tercampur data
 * (mis. "nsm 111233270001 ..." atau "status edm selesai ...") tetap dikenali
 * lewat kecocokan awal kata; alias yang lebih panjang lebih spesifik.
 */
function cocokHeader(key: string, aliases: Record<string, Field>): [Field, number] | null {
  const exact = aliases[key]
  if (exact !== undefined) return [exact, 100]

  let best: [Field, number] | null = null
  let longest = 0

  for (const [alias, field] of Object.entries(aliases)) {
    if (alias === '' || !key.startsWith(`${alias}_`)) continue
    if (alias.length > longest) {
      longest = alias.length
      best = [field, 50 + (alias.split('_').length - 1) + 1]
    }
  }

  return best
}

/**
 * Tentukan indeks kolom untuk tiap field dari header + contoh isi data.
 * Sama seperti versi PHP: skor berdasarkan kecocokan header dan isi
 * (NSM 12 digit, jenjang, jenis sekolah, status EDM).
 */
function resolveColumns(header: string[], dataRows: string[][]): Partial<Record<Field, number>> {
  const aliases = headerAliases()

  // Profil isi kolom dari maksimal 500 baris data pertama (sel kosong diabaikan).
  interface Profile {
    total: number
    nsm: number
    jenjang: number
    jenis: number
    status: number
  }
  const profile = new Map<number, Profile>()

  for (const row of dataRows.slice(0, 500)) {
    header.forEach((_label, index) => {
      const value = (row[index] ?? '').trim()
      if (value === '') return

      let entry = profile.get(index)
      if (!entry) {
        entry = { total: 0, nsm: 0, jenjang: 0, jenis: 0, status: 0 }
        profile.set(index, entry)
      }
      entry.total++

      const nsm = value.replace(/\s+/g, '').replace(/^'+/, '')
      if (nsm.length === 12 && /^\d+$/.test(nsm)) entry.nsm++
      if (normalizeJenjang(value) !== null) entry.jenjang++
      if (normalizeJenisSekolah(value) !== null) entry.jenis++
      if (normalizeStatus(value) !== null) entry.status++
    })
  }

  // field => [jenis konten (null = hanya dari header), ambang rasio konten]
  const rules: Array<[Field, keyof Profile | null, number]> = [
    ['nsm', 'nsm', 0.8],
    ['nama', null, 1.0],
    ['jenjang', 'jenjang', 0.5],
    ['jenisSekolah', 'jenis', 0.5],
    ['statusEdm', 'status', 0.5],
    ['nilaiSkpm', null, 1.0],
    ['kecamatan', null, 1.0],
  ]

  interface Candidate {
    field: Field
    index: number
    skor: number
    rasio: number
  }
  const candidates: Candidate[] = []

  header.forEach((label, index) => {
    const key = normalizeKey(label)
    const match = key !== '' ? cocokHeader(key, aliases) : null
    const fieldHeader = match?.[0] ?? null
    const spec = match?.[1] ?? 0
    const total = profile.get(index)?.total ?? 0

    for (const [field, contentKey, threshold] of rules) {
      const ratio = contentKey !== null && total > 0 ? (profile.get(index)?.[contentKey] ?? 0) / total : 0

      let skor = 0
      if (fieldHeader === field && spec > 0) {
        skor = spec + (contentKey !== null ? 100 * ratio : 0)
      } else if (contentKey !== null && ratio >= threshold) {
        // Deteksi dari isi saja (header tidak dikenali).
        skor = 100 * ratio
      }

      if (skor > 0) candidates.push({ field, index, skor, rasio: ratio })
    }
  })

  // Skor tertinggi dipilih lebih dulu; bila seri, isi yang lebih cocok menang.
  candidates.sort((a, b) => b.skor - a.skor || b.rasio - a.rasio || a.index - b.index)

  const columns: Partial<Record<Field, number>> = {}
  const used = new Set<number>()
  for (const item of candidates) {
    if (columns[item.field] !== undefined || used.has(item.index)) continue
    columns[item.field] = item.index
    used.add(item.index)
  }

  return columns
}

/**
 * Normalisasi kumpulan baris (baris pertama = header) menjadi data madrasah.
 */
function normalizeRecords(inputRecords: string[][]): ParsedSheet {
  if (inputRecords.length === 0) {
    throw new Error('Spreadsheet kosong. Baris pertama harus berisi nama kolom.')
  }

  const records = [...inputRecords]
  const header = records.shift() ?? []
  const columnMap = resolveColumns(header, records)

  const requiredColumns: Array<[Field, string]> = [
    ['nsm', 'NSM'],
    ['nama', 'Nama Madrasah'],
    ['jenjang', 'Jenjang'],
    ['jenisSekolah', 'Jenis Sekolah (Negeri/Swasta)'],
    ['statusEdm', 'Status EDM'],
  ]

  const missing = requiredColumns.filter(([key]) => columnMap[key] === undefined).map(([, label]) => label)

  if (missing.length > 0) {
    throw new Error(
      `Kolom wajib tidak ditemukan: ${missing.join(', ')}. ` +
        'Pastikan baris pertama spreadsheet adalah header kolom dan akses sheet sudah dibagikan.',
    )
  }

  const rows: MadrasahRow[] = []
  const skipped: SkippedRow[] = []
  const seenNsm = new Set<string>()
  let rowNumber = 1

  for (const rawRow of records) {
    rowNumber++

    const cell = (field: Field): string => {
      const index = columnMap[field]
      if (index === undefined) return ''
      return (rawRow[index] ?? '').trim()
    }

    const nsm = cell('nsm').replace(/\s+/g, '').replace(/^'+/, '')
    if (nsm === '' || !/^\d+$/.test(nsm) || nsm.length !== 12) {
      skipped.push({ row: rowNumber, reason: 'NSM harus 12 digit angka' })
      continue
    }

    if (seenNsm.has(nsm)) {
      skipped.push({ row: rowNumber, reason: `NSM duplikat (${nsm})` })
      continue
    }

    const nama = cell('nama')
    if (nama === '') {
      skipped.push({ row: rowNumber, reason: 'Nama madrasah kosong' })
      continue
    }

    const jenjang = normalizeJenjang(cell('jenjang'))
    if (jenjang === null) {
      skipped.push({ row: rowNumber, reason: 'Jenjang tidak dikenali (gunakan MI, MTs, atau MA)' })
      continue
    }

    const jenisSekolah = normalizeJenisSekolah(cell('jenisSekolah'))
    if (jenisSekolah === null) {
      skipped.push({ row: rowNumber, reason: 'Jenis sekolah tidak dikenali (gunakan Negeri atau Swasta)' })
      continue
    }

    const statusEdm = normalizeStatus(cell('statusEdm'))
    if (statusEdm === null) {
      skipped.push({ row: rowNumber, reason: 'Status EDM tidak dikenali' })
      continue
    }

    const kecamatan = cell('kecamatan')

    seenNsm.add(nsm)
    rows.push({
      id: `edm-${nsm}`,
      nsm,
      nama,
      jenjang,
      jenisSekolah,
      statusEdm,
      nilaiSkpm: parseSkpm(cell('nilaiSkpm')),
      kecamatan: kecamatan !== '' ? kecamatan : null,
    })
  }

  if (rows.length === 0) {
    const reason =
      skipped.length > 0 ? ` Contoh masalah: baris ${skipped[0].row} — ${skipped[0].reason}.` : ''
    throw new Error(`Tidak ada baris data valid di Google Sheets.${reason}`)
  }

  return { rows, skipped }
}

/**
 * Parsing CSV Google Sheets menjadi baris madrasah ter-normalisasi.
 */
export function parseCsv(csvText: string): ParsedSheet {
  const csv = csvText.replace(/^\uFEFF/, '')

  const lines = csv.split(/\r\n|\r|\n/)
  const firstLine = lines.find((line) => line.trim() !== '') ?? ''

  if (firstLine.trim() === '') {
    throw new Error('Spreadsheet kosong. Pastikan ada header dan baris data.')
  }

  const delimiterCounts: Record<string, number> = {
    ',': [...firstLine].filter((c) => c === ',').length,
    ';': [...firstLine].filter((c) => c === ';').length,
    '\t': [...firstLine].filter((c) => c === '\t').length,
  }
  let delimiter = ','
  let bestCount = 0
  for (const [delim, count] of Object.entries(delimiterCounts)) {
    if (count > bestCount) {
      bestCount = count
      delimiter = delim
    }
  }

  const records: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  const pushCell = () => {
    row.push(cell.trim())
    cell = ''
  }
  const pushRow = () => {
    pushCell()
    if (row.join('') !== '') records.push(row)
    row = []
  }

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i]
    if (inQuotes) {
      if (ch === '"') {
        if (csv[i + 1] === '"') {
          cell += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      pushCell()
    } else if (ch === '\n') {
      pushRow()
    } else if (ch === '\r') {
      // Abaikan; \n akan menutup baris (atau akhir string ditangani di bawah).
      if (csv[i + 1] !== '\n') pushRow()
    } else {
      cell += ch
    }
  }
  // Baris terakhir tanpa newline penutup.
  if (cell !== '' || row.length > 0) pushRow()

  return normalizeRecords(records)
}

// ---------------------------------------------------------------------------
// Parsing XLSX (zip + XML) tanpa DOMParser — memakai regex & fflate.
// ---------------------------------------------------------------------------

function decodeEntities(text: string): string {
  return text.replace(/&(#[xX][0-9a-fA-F]+|#\d+|quot|apos|lt|gt|amp);/g, (_m, entity: string) => {
    switch (entity) {
      case 'quot':
        return '"'
      case 'apos':
        return "'"
      case 'lt':
        return '<'
      case 'gt':
        return '>'
      case 'amp':
        return '&'
      default: {
        const code = entity.startsWith('#x') || entity.startsWith('#X')
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10)
        return Number.isFinite(code) ? String.fromCodePoint(code) : _m
      }
    }
  })
}

function getAttr(attrs: string, name: string): string {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = attrs.match(new RegExp(`\\b${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`))
  return match ? decodeEntities(match[1] ?? match[2] ?? '') : ''
}

/** Ambil teks sel kaya (shared string / inline string) dari semua elemen <t>. */
function richText(xml: string): string {
  let text = ''
  for (const match of xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) {
    text += decodeEntities(match[1])
  }
  return text
}

/** Konversi huruf kolom Excel (A, B, ..., AA) menjadi indeks 0-based. */
function xlsxColumnIndex(letters: string): number {
  let index = 0
  for (const char of letters.toUpperCase()) {
    const code = char.codePointAt(0)! - 64
    if (code >= 1 && code <= 26) index = index * 26 + code
  }
  return Math.max(0, index - 1)
}

/**
 * Parsing file XLSX hasil ekspor Google Sheets menjadi baris madrasah ter-normalisasi.
 *
 * Memakai sheet pertama yang terlihat. Bila $gid diisi dan workbook memiliki lebih
 * dari satu sheet terlihat, fungsi melempar error agar pemanggil memakai jalur CSV
 * dengan GID yang tepat.
 */
export function parseXlsx(data: ArrayBuffer, gid = ''): ParsedSheet {
  const bytes = new Uint8Array(data)
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) {
    throw new Error('Google Sheets tidak mengembalikan file Excel (XLSX) yang valid.')
  }

  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes)
  } catch {
    throw new Error('File XLSX dari Google Sheets rusak atau tidak dapat dibuka.')
  }

  const decoder = new TextDecoder('utf-8')
  const readText = (name: string): string | null => {
    const content = files[name]
    return content ? decoder.decode(content) : null
  }

  const workbookXml = readText('xl/workbook.xml')
  const relsXml = readText('xl/_rels/workbook.xml.rels')
  if (workbookXml === null || relsXml === null) {
    throw new Error('Struktur workbook XLSX tidak lengkap.')
  }

  const targets = new Map<string, string>()
  for (const match of relsXml.matchAll(/<Relationship\b([^>]*)>/g)) {
    const relId = getAttr(match[1], 'Id')
    const rawTarget = getAttr(match[1], 'Target').replace(/\\/g, '/')
    if (relId === '' || rawTarget === '') continue
    const joined = rawTarget.startsWith('/') ? rawTarget.slice(1) : `xl/${rawTarget}`
    const segments: string[] = []
    for (const segment of joined.split('/')) {
      if (segment === '' || segment === '.') continue
      if (segment === '..') segments.pop()
      else segments.push(segment)
    }
    targets.set(relId, segments.join('/'))
  }

  interface SheetInfo {
    name: string
    state: string
    path: string
  }
  const sheets: SheetInfo[] = []
  for (const match of workbookXml.matchAll(/<sheet\b([^>]*)>/g)) {
    const attrs = match[1]
    let relId = getAttr(attrs, 'r:id')
    if (relId === '') relId = getAttr(attrs, 'id')
    const target = targets.get(relId) ?? ''
    if (target === '' || !(target in files)) continue
    sheets.push({
      name: getAttr(attrs, 'name'),
      state: getAttr(attrs, 'state').toLowerCase() || 'visible',
      path: target,
    })
  }

  let visibleSheets = sheets.filter((s) => s.state !== 'hidden' && s.state !== 'veryhidden')
  if (visibleSheets.length === 0) visibleSheets = sheets

  if (visibleSheets.length === 0) {
    throw new Error('Worksheet tidak ditemukan di dalam file XLSX.')
  }

  if (gid !== '' && visibleSheets.length > 1) {
    throw new Error('Workbook memiliki lebih dari satu tab; pemilihan tab lewat GID memakai jalur CSV.')
  }

  const sheetXml = readText(visibleSheets[0].path)
  if (sheetXml === null) {
    throw new Error('Worksheet XLSX tidak dapat dibaca.')
  }

  const sharedStrings: string[] = []
  const sharedXml = readText('xl/sharedStrings.xml')
  if (sharedXml !== null) {
    for (const match of sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      sharedStrings.push(richText(match[1]))
    }
  }

  const records: string[][] = []
  for (const rowMatch of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const rowXml = rowMatch[1]
    const cells = new Map<number, string>()
    let autoColumn = 0

    for (const cellMatch of rowXml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1]
      const inner = cellMatch[2] ?? ''
      const ref = getAttr(attrs, 'r')
      let columnIndex: number
      const refMatch = ref.match(/^([A-Za-z]+)/)
      if (ref !== '' && refMatch) {
        columnIndex = xlsxColumnIndex(refMatch[1])
      } else {
        columnIndex = autoColumn
      }
      autoColumn = columnIndex + 1

      const type = getAttr(attrs, 't')
      const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/)
      const vText = vMatch ? decodeEntities(vMatch[1].trim()) : ''

      let value = ''
      if (type === 's') {
        value = sharedStrings[Number.parseInt(vText, 10)] ?? ''
      } else if (type === 'inlineStr') {
        value = richText(inner)
      } else if (type === 'b') {
        value = vText === '1' ? '1' : '0'
      } else if (type === 'e') {
        value = ''
      } else {
        value = vText
      }

      value = value.trim()
      if (value !== '') cells.set(columnIndex, value)
    }

    if (cells.size === 0) continue
    const maxColumn = Math.max(...cells.keys())
    const line: string[] = []
    for (let i = 0; i <= maxColumn; i++) line.push(cells.get(i) ?? '')
    records.push(line)
  }

  return normalizeRecords(records)
}
