# Dashboard Progres Pengisian EDM — Kemenag Kabupaten Tegal

Dashboard web untuk memantau progres pengisian **Evaluasi Diri Madrasah (EDM) Tahun Anggaran 2026** di lingkungan Kantor Kementerian Agama Kabupaten Tegal, Seksi Pendidikan Madrasah (Penma).

Data dibaca dari **Google Sheets** oleh Cloudflare Worker, di-cache sebagai snapshot di Cloudflare KV, lalu ditampilkan sebagai KPI, tabel yang dapat difilter, dan laporan cetak/PDF. Worker yang sama juga menyajikan file statis hasil build (`dist/`), jadi frontend dan API berada di origin yang sama. **Data contoh** (24 madrasah) yang tertanam di aplikasi hanya dipakai bila `EDM_SHEET_URL` dikosongkan.

---

## Fitur

- **Hero & KPI** — persentase selesai se-kabupaten, jumlah madrasah selesai/total, serta 4 kartu KPI yang bisa diklik untuk memfilter tabel (Total, Selesai, Belum selesai, Belum mengisi).
- **Papan pengumuman berjalan** — informasi sumber & pembaruan data, pengingat pengisian EDM; berhenti otomatis saat pengguna memilih *reduced motion*.
- **Tabel & filter** — pencarian nama madrasah/NSM, filter Status EDM, Jenjang, dan Negeri/Swasta yang saling dikombinasikan (AND), ringkasan filter aktif, tombol reset, dan pagination 10 data per halaman.
- **Cetak PDF** — tombol **Cetak PDF** memanggil dialog cetak browser (`window.print()`) dengan tata letak **A4 landscape**: kop laporan, ringkasan filter, KPI, serta tabel dengan header berulang di setiap halaman.
- **Sinkronisasi otomatis** — dashboard memeriksa data terbaru setiap 60 detik dan saat tab kembali aktif; tombol **Muat ulang data** memaksa pengambilan ulang dari Google Sheets.
- **Tahan gangguan** — bila Google Sheets gagal diakses, Worker menampilkan snapshot valid terakhir dari KV dengan penanda data tidak terkini.
- **Responsif** — nyaman dipakai di ponsel, tablet, dan desktop.

> Catatan: situs ini hanya untuk membaca/menampilkan dan mencetak data. Tidak ada fitur ubah data maupun login sungguhan (tombol **Masuk Akun** baru berupa placeholder).

---

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS v4, lucide-react |
| Backend | Cloudflare Workers (TypeScript) + Workers Static Assets + KV untuk snapshot |
| Spreadsheet | Google Sheets (ekspor XLSX via fflate, cadangan CSV/gviz) |
| Font | Plus Jakarta Sans (Google Fonts) |

---

## Struktur Singkat

```
edm/
├─ worker/
│  ├─ index.ts             # Worker: endpoint GET /api/edm.php (+ KV snapshot) & static assets
│  └─ sheets.ts            # Fetch Google Sheets (XLSX/CSV), parsing & normalisasi baris
├─ wrangler.toml           # Konfigurasi Worker, assets, KV, dan variabel EDM_*
├─ .dev.vars.example       # Contoh variabel lokal untuk `wrangler dev` (salin ke .dev.vars)
├─ public/favicon.svg
├─ src/
│  ├─ components/          # HeaderHero, SummaryCards, DataTable, dll.
│  ├─ data/madrasah.json   # Data contoh (24 madrasah)
│  ├─ hooks/useEdmData.ts  # Polling 60 detik, refresh paksa, fallback
│  ├─ utils/edm.ts         # Filter, agregasi, format, validasi respons
│  ├─ App.tsx
│  ├─ index.css            # Tailwind, animasi ticker, aturan @media print
│  └─ types/madrasah.ts
├─ vite.config.ts          # Proxy /api → http://127.0.0.1:8787 saat development
└─ dist/                   # Hasil build produksi (npm run build), disajikan Worker sebagai assets
```

---

## Menjalankan untuk Pengembangan

Prasyarat: **Node.js 20.19+** (atau 22.12+), **npm**, dan akun Cloudflare (hanya untuk deploy; `wrangler dev` lokal tidak butuh login).

```bash
npm install
```

Buka dua terminal di folder proyek:

```bash
# Terminal 1 — Worker lokal via Wrangler (port 8787; KV & assets disimulasikan lokal)
npm run dev:api

# Terminal 2 — Vite dev server (port 5173, proxy /api ke 8787)
npm run dev
```

Lalu buka `http://localhost:5173`.

Cara lain (tanpa Vite): setelah `npm run build`, cukup jalankan `npm run dev:api` — Wrangler menyajikan `dist/` sekaligus API di `http://127.0.0.1:8787`. Variabel lokal `wrangler dev` dibaca dari file `.dev.vars` (salin dari `.dev.vars.example`; file itu tidak di-commit).

## Build & Deploy ke Cloudflare Workers

**Sekali saja — buat KV namespace untuk snapshot** (pengganti file `snapshot.json` versi PHP):

```bash
npx wrangler login
npx wrangler kv namespace create EDM_SNAPSHOT
```

Salin nilai `id` yang dicetak perintah itu ke bagian `[[kv_namespaces]]` di `wrangler.toml` (menggantikan placeholder `0000...`).

Lalu deploy (build frontend + deploy Worker & assets):

```bash
npm run deploy
```

Perintah itu menjalankan `npm run build` (`tsc -b && vite build` ke `dist/`) lalu `npx wrangler deploy`.

Alternatif lewat **Workers Builds** (integrasi Git di dashboard Cloudflare): set Build command `npm run build` dan Deploy command `npx wrangler deploy`, lalu variabel `EDM_SHEET_URL` dst. diatur di dashboard (Workers & Pages → Settings → Variables) atau di `[vars]` pada `wrangler.toml`.

Perintah lain:

| Perintah | Kegunaan |
| --- | --- |
| `npm run lint` | Menjalankan oxlint |
| `npm run preview` | Preview hasil build via Vite (port 4173, proxy /api ke Worker lokal 8787 — jalankan `npm run dev:api` juga) |

### Konfigurasi URL API di Frontend

Frontend memanggil `api/edm.php` secara relatif terhadap origin yang sama, sehingga tidak perlu konfigurasi apa pun saat frontend dan Worker di-deploy bersama. Bila API berada di host/origin berbeda, isi environment variable `VITE_API_URL` saat build, misalnya:

```bash
VITE_API_URL=https://data.example.go.id/edm/api/edm.php npm run build
```

---

## Menghubungkan Google Sheets

### 1. Siapkan spreadsheet

- Baris pertama **wajib** berisi nama kolom (header). Data mulai baris kedua. Baris kosong diabaikan.
- Kolom wajib dan nama header yang dikenali (tidak peka huruf besar/kecil, spasi/underscore/tanda hubung dianggap sama):

| Kolom | Wajib | Header yang diterima (contoh) | Keterangan |
| --- | --- | --- | --- |
| NSM | Ya | `NSM`, `No NSM`, `Nomor Statistik Madrasah` | **12 digit angka**, unik. Baris dengan NSM tidak valid/duplikat dilewati dan dilaporkan. |
| Nama Madrasah | Ya | `Nama Madrasah`, `Nama`, `Madrasah`, `Nama Sekolah` | Tidak boleh kosong. |
| Jenjang | Ya | `Jenjang`, `Jenjang Madrasah`, `Kategori` | `MI`, `MTs`, atau `MA` (variasi seperti `Madrasah Tsanawiyah` dikenali). |
| Negeri / Swasta | Ya | `Jenis Sekolah`, `Negeri / Swasta`, `Status Sekolah`, `Jenis`, `Status` | `Negeri` atau `Swasta` (singkatan `N`/`S` dikenali). |
| Status EDM | Ya | `Status EDM`, `Status`, `Status Pengisian` | Lihat daftar nilai di bawah. |
| Nilai SKPM | Tidak | `Nilai SKPM`, `SKPM`, `Nilai`, `Skor SKPM` | Angka (koma atau titik desimal, boleh `%`). Kosong/`-` ditampilkan sebagai `—`. |
| Kecamatan | Tidak | `Kecamatan`, `Nama Kecamatan`, `Wilayah` | Bila kosong semua, tidak ada data wilayah. |

- Nilai **Status EDM** yang dikenali:
  - `Selesai`: Selesai, Sudah, Sudah selesai, Sudah mengisi, Lengkap, Terisi, Done, Complete, Completed.
  - `Belum selesai`: Belum selesai, Belum lengkap, Belum tuntas, Proses, Dalam proses, Sedang mengisi, Sebagian, Draft.
  - `Belum mengisi`: Belum mengisi, Belum, Belum ada, Belum mulai, Belum terisi, Kosong.
  - Teks lain yang tidak dikenali membuat baris dilewati. Jumlah baris yang dilewati ditampilkan sebagai peringatan di dashboard.

- Header yang tidak baku tetap dikenali dari isinya: misalnya kolom berheader `Kategori` yang berisi `MI`/`MTs`/`MA` dipakai sebagai **Jenjang**, dan kolom berheader `Status` yang berisi `Negeri`/`Swasta` dipakai sebagai **Negeri / Swasta**.
- Baris pertama dianggap header. Kolom nomor tambahan seperti NPSN, Akreditasi, atau Status Approval boleh ada dan akan diabaikan.

Contoh isi sheet:

| NSM | Nama Madrasah | Jenjang | Negeri / Swasta | Status EDM | Nilai SKPM | Kecamatan |
| --- | --- | --- | --- | --- | --- | --- |
| 111233350001 | MI Al-Hidayah Slawi | MI | Swasta | Selesai | 88,4 | Slawi |
| 121233350002 | MTs Al-Ikhlas Adiwerna | MTs | Swasta | Belum selesai | 75,2 | Adiwerna |
| 131233350004 | MA Negeri 2 Tegal | MA | Negeri | Belum mengisi | | Kota Tegal |

### 2. Bagikan spreadsheet agar bisa dibaca Worker

Pilih salah satu:

1. **Bagikan link (disarankan)** — klik **Share/Bagikan** → **Siapa saja yang memiliki link** → **Viewer**, lalu salin URL spreadsheet.
2. **Publish to web** — menu **File → Share → Publish to web** (format Web page/CSV), lalu salin URL `pubhtml` atau CSV yang dihasilkan.

Worker menerima URL berbentuk URL edit biasa (`.../spreadsheets/d/ID/edit#gid=0`), URL publish (`.../spreadsheets/d/e/.../pubhtml`), maupun URL CSV/gviz. URL dengan host selain `docs.google.com` ditolak.

### 3. Isi konfigurasi

Ada tiga tempat yang nilainya sama (urutan menimpa: `.dev.vars`/dashboard > `[vars]` di `wrangler.toml`):

1. **`wrangler.toml`** — bagian `[vars]`:
   ```toml
   [vars]
   EDM_SHEET_URL = "https://docs.google.com/spreadsheets/d/ID_SPREADSHEET_ANDA/edit#gid=0"
   EDM_SHEET_GID = ""        # opsional: GID tab tertentu
   EDM_CACHE_TTL = "55"      # detik; frontend memeriksa tiap 60 detik
   EDM_DEMO_SYNCED_AT = "2026-12-23T17:31:00+07:00"
   ```
2. **Dashboard Cloudflare** — Workers & Pages → Worker ini → Settings → Variables (cocok untuk produksi/Workers Builds).
3. **`.dev.vars`** — hanya untuk `wrangler dev` lokal (salin dari `.dev.vars.example`, jangan di-commit).

Setelah `EDM_SHEET_URL` diisi, dashboard otomatis beralih ke data live (badge dan banner data contoh hilang).

> Untuk URL spreadsheet biasa, Worker mengambil **ekspor XLSX** lebih dulu karena paling utuh (seluruh baris dan nilai sel terbaca, termasuk angka yang tersimpan sebagai teks). Bila gagal, otomatis memakai **CSV/gviz** (`headers=1`). Bila spreadsheet memiliki beberapa tab dan `EDM_SHEET_GID` diisi, Worker memakai CSV/gviz dengan GID tersebut agar tab yang dipilih tepat.

### Perilaku cache & kegagalan

- Worker menyimpan snapshot sukses terakhir di KV namespace `EDM_SNAPSHOT` (key `snapshot`) selama `EDM_CACHE_TTL` detik. Bila binding KV tidak terikat, Worker memakai Cache API sebagai cadangan.
- `GET /api/edm.php?refresh=1` (dipakai tombol **Muat ulang data**) memaksa pengambilan ulang dari Google Sheets.
- Bila pengambilan gagal namun snapshot pernah ada: snapshot terakhir tetap ditampilkan dengan `meta.stale = true` dan pesan kesalahan.
- Bila belum pernah ada snapshot sukses: Worker mengembalikan error 500 (`{"error": "..."}`) dan dashboard menampilkan pesan bahwa data belum berhasil dimuat (bukan data contoh).
- Bila frontend sama sekali tidak dapat menghubungi Worker (misalnya server mati), dashboard juga menampilkan pesan bahwa data belum berhasil dimuat.

### Bentuk respons API

```json
{
  "meta": {
    "source": "google_sheets",
    "stale": false,
    "syncedAt": "2026-12-25T08:00:00+07:00",
    "checkedAt": "2026-12-25T08:00:00+07:00",
    "sheetConfigured": true,
    "rowCount": 24,
    "skippedCount": 0,
    "message": null
  },
  "data": [
    {
      "id": "edm-111233350001",
      "nsm": "111233350001",
      "nama": "MI Al-Hidayah Slawi",
      "jenjang": "MI",
      "jenisSekolah": "Swasta",
      "statusEdm": "Selesai",
      "nilaiSkpm": 88.4,
      "kecamatan": "Slawi"
    }
  ]
}
```

Hanya metode `GET`/`HEAD` yang dilayani (selain itu `405`). Bila `EDM_SHEET_URL` diisi tetapi pengambilan gagal dan belum ada snapshot, endpoint mengembalikan status 500 dengan `{"error": "..."}`.

---

## Cetak / PDF

- Tombol **Cetak PDF** membuka dialog cetak browser; pilih **Save as PDF** (atau printer) dengan ukuran kertas **A4 landscape** (ukuran sudah diatur lewat `@page`).
- Yang tercetak: kop laporan (sumber data, waktu snapshot, jumlah ditampilkan, waktu cetak, ringkasan filter), 4 KPI, dan tabel sesuai filter yang sedang aktif.
- Yang disembunyikan saat cetak: hero/navbar, ticker, toolbar filter, tombol, banner, dan footer.
- Header tabel diulang di tiap halaman (`thead` sebagai `table-header-group`) dan baris tidak dipotong di tengah halaman.
- Aktifkan opsi **Background graphics/Header & footer bawaan browser** sesuai kebutuhan; latar pastel status tetap tercetak bila *print background* aktif.

---

## Deployment di Cloudflare Workers (ringkasan)

1. `npx wrangler login` lalu `npx wrangler kv namespace create EDM_SNAPSHOT`; salin `id`-nya ke `wrangler.toml`.
2. Atur `EDM_SHEET_URL` (dan opsional `EDM_SHEET_GID`) di `[vars]` `wrangler.toml` atau dashboard.
3. `npm run deploy` — build `dist/` lalu deploy Worker + static assets.
4. Alternatif: hubungkan repo di Workers Builds dengan Build command `npm run build` dan Deploy command `npx wrangler deploy`.

Satu Worker menyajikan semuanya: file statis dari `./dist` (binding `ASSETS`, fallback SPA ke `index.html`) dan API di `/api/*` (`run_worker_first`), jadi tidak ada CORS dan tidak ada server PHP yang harus menyala terus.

---

## Catatan Keamanan & Batasan

- Tidak ada kredensial atau API key yang disimpan; akses data hanya mengandalkan spreadsheet yang dibagikan *viewer* atau dipublikasikan. Variabel `EDM_*` bukan secret (URL spreadsheet yang dibagikan bersifat publik) — jangan simpan kredensial di `.dev.vars` yang ter-commit.
- URL Google Sheets dibatasi ke host `docs.google.com`; permintaan hanya `GET` dan data diambil dari ekspor XLSX resmi Google (cadangan: CSV/gviz).
- Aplikasi bersifat baca-saja; tombol **Masuk Akun** menampilkan notifikasi bahwa fitur tersebut belum tersedia.
- Jangan menaruh data sensitif di spreadsheet yang dipublikasikan ke web.
