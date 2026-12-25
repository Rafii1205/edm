# Dashboard Progres Pengisian EDM — Kemenag Kabupaten Tegal

Dashboard web untuk memantau progres pengisian **Evaluasi Diri Madrasah (EDM) Tahun Anggaran 2026** di lingkungan Kantor Kementerian Agama Kabupaten Tegal, Seksi Pendidikan Madrasah (Penma).

Data dibaca dari **Google Sheets** oleh backend PHP, di-cache sebagai snapshot di server, lalu ditampilkan sebagai KPI, grafik, tabel yang dapat difilter, dan laporan cetak/PDF. `api/config.php` sudah diarahkan ke spreadsheet EDM Seksi Penma; **data contoh** (24 madrasah) yang tertanam di aplikasi hanya dipakai bila `sheet_url` dikosongkan atau spreadsheet gagal dibaca dan belum ada snapshot.

---

## Fitur

- **Hero & KPI** — persentase selesai se-kabupaten, jumlah madrasah selesai/total, serta 4 kartu KPI yang bisa diklik untuk memfilter tabel (Total, Selesai, Belum selesai, Belum mengisi).
- **Papan pengumuman berjalan** — informasi sumber & pembaruan data, pengingat pengisian EDM; berhenti otomatis saat pengguna memilih *reduced motion*.
- **Grafik** — komposisi status EDM (donut), status per jenjang (MI/MTs/MA), dan progres per kecamatan (otomatis memakai Negeri vs Swasta bila kolom kecamatan kosong).
- **Tabel & filter** — pencarian nama madrasah/NSM, filter Status EDM, Jenjang, dan Negeri/Swasta yang saling dikombinasikan (AND), ringkasan filter aktif, dan tombol reset.
- **Cetak PDF** — tombol **Cetak PDF** memanggil dialog cetak browser (`window.print()`) dengan tata letak **A4 landscape**: kop laporan, ringkasan filter, KPI, serta tabel dengan header berulang di setiap halaman.
- **Sinkronisasi otomatis** — dashboard memeriksa data terbaru setiap 60 detik dan saat tab kembali aktif; tombol **Muat ulang data** memaksa pengambilan ulang dari Google Sheets.
- **Tahan gangguan** — bila Google Sheets gagal diakses, server menampilkan snapshot valid terakhir (atau data contoh bila belum pernah berhasil) dengan penanda data tidak terkini.
- **Responsif** — nyaman dipakai di ponsel, tablet, dan desktop.

> Catatan: situs ini hanya untuk membaca/menampilkan dan mencetak data. Tidak ada fitur ubah data maupun login sungguhan (tombol **Masuk Akun** baru berupa placeholder).

---

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS v4, lucide-react, Recharts |
| Backend | PHP 8.1+ (ekstensi cURL, ZipArchive, SimpleXML, JSON), tanpa database (cache berupa file JSON) |
| Font | Plus Jakarta Sans (Google Fonts) |

---

## Struktur Singkat

```
edm/
├─ api/
│  ├─ edm.php              # Endpoint data: GET /api/edm.php (dan ?refresh=1)
│  ├─ config.php           # URL Google Sheets, GID, TTL cache
│  ├─ lib/sheets.php       # Fetch Google Sheets (XLSX/CSV), parsing & normalisasi baris
│  └─ storage/             # Snapshot runtime (snapshot.json, sync.lock) — jangan di-commit
├─ public/favicon.svg
├─ src/
│  ├─ components/          # HeaderHero, SummaryCards, ChartsSection, DataTable, dll.
│  ├─ data/madrasah.json   # Data contoh (24 madrasah)
│  ├─ hooks/useEdmData.ts  # Polling 60 detik, refresh paksa, fallback
│  ├─ utils/edm.ts         # Filter, agregasi, format, validasi respons
│  ├─ App.tsx
│  ├─ index.css            # Tailwind, animasi ticker, aturan @media print
│  └─ types/madrasah.ts
├─ router.php              # Router untuk PHP built-in server (dev & produksi)
├─ vite.config.ts          # Proxy /api → http://127.0.0.1:8080 saat development
└─ dist/                   # Hasil build produksi (npm run build)
```

---

## Menjalankan untuk Pengembangan (Mode Data Contoh)

Prasyarat: **Node.js 20.19+** (atau 22.12+), **npm**, dan **PHP 8.1+** dengan ekstensi `curl`, `zip`, dan `xml`/`simplexml` aktif.

```bash
npm install
```

Buka dua terminal di folder proyek:

```bash
# Terminal 1 — API PHP (port 8080)
npm run dev:api

# Terminal 2 — Vite dev server (port 5173, proxy /api ke 8080)
npm run dev
```

Lalu buka `http://localhost:5173`.

## Build & Menjalankan Versi Produksi

```bash
npm run build     # type-check + build ke folder dist/
npm start         # php -S 0.0.0.0:8080 -t dist router.php
```

Buka `http://localhost:8080`. Satu proses PHP ini melayani file statis hasil build sekaligus endpoint `/api/edm.php`.

Perintah lain:

| Perintah | Kegunaan |
| --- | --- |
| `npm run lint` | Menjalankan oxlint |
| `npm run preview` | Preview hasil build via Vite (port 4173, tetap butuh API di 8080) |

### Konfigurasi URL API di Frontend

Frontend memanggil `api/edm.php` secara relatif. Bila API berada di host/origin berbeda, isi environment variable `VITE_API_URL` saat build, misalnya:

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
| Kecamatan | Tidak | `Kecamatan`, `Nama Kecamatan`, `Wilayah` | Bila kosong semua, grafik wilayah memakai Negeri vs Swasta. |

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

### 2. Bagikan spreadsheet agar bisa dibaca server

Pilih salah satu:

1. **Bagikan link (disarankan)** — klik **Share/Bagikan** → **Siapa saja yang memiliki link** → **Viewer**, lalu salin URL spreadsheet.
2. **Publish to web** — menu **File → Share → Publish to web** (format Web page/CSV), lalu salin URL `pubhtml` atau CSV yang dihasilkan.

Server menerima URL berbentuk URL edit biasa (`.../spreadsheets/d/ID/edit#gid=0`), URL publish (`.../spreadsheets/d/e/.../pubhtml`), maupun URL CSV/gviz. URL dengan host selain `docs.google.com` ditolak.

### 3. Isi konfigurasi

Edit `api/config.php`:

```php
$config = [
    'sheet_url' => 'https://docs.google.com/spreadsheets/d/ID_SPREADSHEET_ANDA/edit#gid=0',
    'sheet_gid' => '',       // opsional: GID tab tertentu
    'cache_ttl' => 55,       // detik; frontend memeriksa tiap 60 detik
    'demo_synced_at' => '2026-12-23T17:31:00+07:00',
];
```

Atau gunakan environment variable yang menimpa nilai di file:

- `EDM_SHEET_URL` — URL Google Sheets.
- `EDM_SHEET_GID` — GID tab (opsional).

Setelah diisi, dashboard otomatis beralih ke data live (badge dan banner data contoh hilang). Folder `api/storage/` harus dapat ditulis oleh proses PHP (tempat `snapshot.json` dan `sync.lock`).

> Untuk URL spreadsheet biasa, server mengambil **ekspor XLSX** lebih dulu karena paling utuh (seluruh baris dan nilai sel terbaca, termasuk angka yang tersimpan sebagai teks). Bila gagal, server otomatis memakai **CSV/gviz** (`headers=1`). Bila spreadsheet memiliki beberapa tab dan `sheet_gid` diisi, server memakai CSV/gviz dengan GID tersebut agar tab yang dipilih tepat.

### Perilaku cache & kegagalan

- Server menyimpan snapshot sukses terakhir di `api/storage/snapshot.json` selama `cache_ttl` detik.
- `GET /api/edm.php?refresh=1` (dipakai tombol **Muat ulang data**) memaksa pengambilan ulang dari Google Sheets.
- Bila pengambilan gagal namun snapshot pernah ada: snapshot terakhir tetap ditampilkan dengan `meta.stale = true` dan pesan kesalahan.
- Bila belum pernah ada snapshot sukses: data contoh ditampilkan dengan peringatan.
- Bila frontend sama sekali tidak dapat menghubungi API (misalnya server mati), frontend memakai salinan data contoh bawaan agar halaman tetap terbuka.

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

Hanya metode `GET`/`HEAD` yang dilayani (selain itu `405`).

---

## Cetak / PDF

- Tombol **Cetak PDF** membuka dialog cetak browser; pilih **Save as PDF** (atau printer) dengan ukuran kertas **A4 landscape** (ukuran sudah diatur lewat `@page`).
- Yang tercetak: kop laporan (sumber data, waktu snapshot, jumlah ditampilkan, waktu cetak, ringkasan filter), 4 KPI, dan tabel sesuai filter yang sedang aktif.
- Yang disembunyikan saat cetak: hero/navbar, ticker, grafik, toolbar filter, tombol, banner, dan footer.
- Header tabel diulang di tiap halaman (`thead` sebagai `table-header-group`) dan baris tidak dipotong di tengah halaman.
- Aktifkan opsi **Background graphics/Header & footer bawaan browser** sesuai kebutuhan; latar pastel status tetap tercetak bila *print background* aktif.

---

## Deployment di Server (Apache/Nginx)

1. Jalankan `npm run build`.
2. Salin hasil `dist/` ke document root situs (mis. `public_html/edm/`), lalu salin `api/` dan `router.php` (router hanya diperlukan untuk PHP built-in server) ke lokasi yang sesuai.
3. Arahkan `/api/edm.php` ke `api/edm.php`. Contoh aturan Apache (`mod_rewrite`) di dalam folder proyek:

   ```apache
   RewriteEngine On
   RewriteRule ^api/edm\.php$ api/edm.php [L]
   RewriteCond %{REQUEST_URI} ^/api/
   RewriteRule ^api/ - [R=404,L]
   RewriteCond %{REQUEST_FILENAME} !-f
   RewriteRule ^ index.html [L]
   ```

   Untuk Nginx, gunakan `try_files` ke `index.html` untuk rute non-API dan `location = /api/edm.php { fastcgi_pass ...; }`.
4. Pastikan folder `api/storage/` dapat ditulis user web server dan **tidak dapat diakses langsung** dari browser. File `.htaccess` sudah disertakan di `api/storage/` dan `api/lib/` untuk Apache; pada Nginx tambahkan aturan `deny all` untuk kedua folder tersebut.
5. `public/` dan `src/` tidak perlu disajikan ke publik; `api/edm.php` hanya membutuhkan `api/lib/sheets.php`, `api/config.php`, `src/data/madrasah.json` (fallback data contoh), dan `api/storage/`.

---

## Catatan Keamanan & Batasan

- Tidak ada kredensial atau API key yang disimpan; akses data hanya mengandalkan spreadsheet yang dibagikan *viewer* atau dipublikasikan.
- URL Google Sheets dibatasi ke host `docs.google.com`; permintaan hanya `GET` dan data diambil dari ekspor XLSX resmi Google (cadangan: CSV/gviz).
- Aplikasi bersifat baca-saja; tombol **Masuk Akun** menampilkan notifikasi bahwa fitur tersebut belum tersedia.
- Jangan menaruh data sensitif di spreadsheet yang dipublikasikan ke web.
