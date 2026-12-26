<?php
declare(strict_types=1);

/**
 * Utilitas pengambilan & normalisasi data Google Sheets untuk dashboard EDM.
 * Semua fungsi murni (tidak mengirim output) agar mudah diuji.
 */

/**
 * Validasi URL Google Sheets dan pecah komponennya.
 *
 * @return array{path: string, query: array<string, mixed>, fragment: array<string, mixed>, gid: string}
 */
function edm_parse_sheet_url(string $sheetUrl, string $gidOverride = ''): array
{
    $url = trim($sheetUrl);
    if ($url === '') {
        throw new InvalidArgumentException('URL Google Sheets belum diisi.');
    }

    $parts = parse_url($url);
    if ($parts === false || empty($parts['host']) || empty($parts['scheme'])) {
        throw new InvalidArgumentException('URL Google Sheets tidak valid.');
    }

    if (!in_array(strtolower((string) $parts['scheme']), ['http', 'https'], true)) {
        throw new InvalidArgumentException('URL Google Sheets harus diawali http:// atau https://.');
    }

    if (strtolower((string) $parts['host']) !== 'docs.google.com') {
        throw new InvalidArgumentException('URL harus berupa link Google Sheets (docs.google.com).');
    }

    $path = (string) ($parts['path'] ?? '');
    $query = [];
    parse_str((string) ($parts['query'] ?? ''), $query);

    $fragment = [];
    parse_str((string) ($parts['fragment'] ?? ''), $fragment);

    $gid = trim($gidOverride);
    if ($gid === '' && isset($query['gid']) && is_scalar($query['gid'])) {
        $gid = trim((string) $query['gid']);
    }
    if ($gid === '' && isset($fragment['gid']) && is_scalar($fragment['gid'])) {
        $gid = trim((string) $fragment['gid']);
    }

    return [
        'path' => $path,
        'query' => $query,
        'fragment' => $fragment,
        'gid' => $gid,
    ];
}

/**
 * Apakah query URL sudah meminta format CSV secara eksplisit.
 *
 * @param array<string, mixed> $query
 */
function edm_is_csv_endpoint(array $query): bool
{
    return (isset($query['output']) && $query['output'] === 'csv')
        || (isset($query['format']) && $query['format'] === 'csv')
        || (isset($query['tqx']) && is_string($query['tqx']) && str_contains($query['tqx'], 'out:csv'));
}

/**
 * Mengubah berbagai bentuk URL Google Sheets menjadi URL CSV yang bisa di-fetch server.
 * Mendukung: URL edit biasa, URL publish to web (pubhtml/pub), URL CSV/gviz, dengan GID di query/fragment.
 */
function edm_build_csv_url(string $sheetUrl, string $gidOverride = ''): string
{
    $parsed = edm_parse_sheet_url($sheetUrl, $gidOverride);
    $path = $parsed['path'];
    $query = $parsed['query'];
    $gid = $parsed['gid'];
    $isCsvEndpoint = edm_is_csv_endpoint($query) || str_contains($path, '/gviz/tq');

    // Link "Publish to web" publik: /spreadsheets/d/e/{kunci}/pubhtml atau /pub
    if (str_contains($path, '/spreadsheets/d/e/')) {
        if (str_ends_with($path, '/pubhtml')) {
            $path = substr($path, 0, -strlen('pubhtml')) . 'pub';
        }

        $query['output'] = 'csv';
        if ($gid !== '' && !isset($query['gid'])) {
            $query['gid'] = $gid;
        }

        return 'https://docs.google.com' . $path . '?' . http_build_query($query);
    }

    // Link spreadsheet biasa: /spreadsheets/d/{id}/edit...
    if (preg_match('#/spreadsheets/d/([a-zA-Z0-9_-]+)#', $path, $matches) === 1) {
        $sheetId = $matches[1];

        if ($isCsvEndpoint) {
            if ($gid !== '' && !isset($query['gid'])) {
                $query['gid'] = $gid;
            }
            // Paksa satu baris header agar gviz tidak menggabungkan beberapa baris awal.
            if (str_contains($path, '/gviz/tq') && !isset($query['headers'])) {
                $query['headers'] = '1';
            }
            $suffix = $query !== [] ? '?' . http_build_query($query) : '';
            return 'https://docs.google.com' . $path . $suffix;
        }

        $csvUrl = 'https://docs.google.com/spreadsheets/d/' . rawurlencode($sheetId) . '/gviz/tq?tqx=out:csv&headers=1';
        if ($gid !== '') {
            $csvUrl .= '&gid=' . rawurlencode($gid);
        }

        return $csvUrl;
    }

    throw new InvalidArgumentException(
        'Format URL Google Sheets tidak dikenali. Gunakan URL spreadsheet biasa atau URL publish to web.'
    );
}

/**
 * Membangun URL ekspor XLSX (seluruh workbook) untuk URL Google Sheets biasa.
 * Mengembalikan null bila URL sudah berupa endpoint CSV/TSV atau tidak dapat diubah.
 */
function edm_build_xlsx_url(string $sheetUrl, string $gidOverride = ''): ?string
{
    try {
        $parsed = edm_parse_sheet_url($sheetUrl, $gidOverride);
    } catch (InvalidArgumentException) {
        return null;
    }

    $path = $parsed['path'];
    $query = $parsed['query'];

    if (edm_is_csv_endpoint($query) || str_contains($path, '/gviz/tq')) {
        return null;
    }

    // Link "Publish to web" publik: {pubhtml|pub} -> pub?output=xlsx
    if (str_contains($path, '/spreadsheets/d/e/')) {
        if (str_ends_with($path, '/pubhtml')) {
            $path = substr($path, 0, -strlen('pubhtml')) . 'pub';
        }
        $query['output'] = 'xlsx';
        unset($query['gid']);

        return 'https://docs.google.com' . $path . '?' . http_build_query($query);
    }

    // Link spreadsheet biasa: /spreadsheets/d/{id}/edit... -> /export?format=xlsx
    if (preg_match('#/spreadsheets/d/([a-zA-Z0-9_-]+)#', $path, $matches) === 1) {
        return 'https://docs.google.com/spreadsheets/d/' . rawurlencode($matches[1]) . '/export?format=xlsx';
    }

    return null;
}

/**
 * Mengambil konten dari URL menggunakan cURL.
 */
function edm_fetch_url(
    string $url,
    string $accept = 'text/csv,text/plain;q=0.9,*/*;q=0.5'
): string {
    if (!function_exists('curl_init')) {
        throw new RuntimeException('Ekstensi PHP cURL belum aktif di server.');
    }

    $ch = curl_init($url);
    if ($ch === false) {
        throw new RuntimeException('Tidak dapat memulai permintaan ke Google Sheets.');
    }

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 5,
        CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_USERAGENT => 'DashboardEDM/1.0 (Kemenag Kabupaten Pemalang)',
        CURLOPT_HTTPHEADER => ['Accept: ' . $accept],
        CURLOPT_ENCODING => '',
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ]);

    $body = curl_exec($ch);
    $errno = curl_errno($ch);
    $error = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);

    if ($body === false || $errno !== 0) {
        throw new RuntimeException('Tidak dapat menghubungi Google Sheets (' . ($error !== '' ? $error : 'kesalahan jaringan') . ').');
    }

    if ($status >= 400) {
        throw new RuntimeException('Google Sheets mengembalikan status HTTP ' . $status . '.');
    }

    if (strlen($body) > 10 * 1024 * 1024) {
        throw new RuntimeException('Ukuran data spreadsheet melebihi batas 10 MB.');
    }

    if (trim($body) === '') {
        throw new RuntimeException('Google Sheets mengembalikan data kosong.');
    }

    return $body;
}

/**
 * Ambil & normalisasi data dari Google Sheets.
 *
 * Untuk URL spreadsheet biasa, ekspor XLSX dipakai lebih dulu karena mempertahankan
 * seluruh baris dan nilai sel apa adanya (gviz CSV dapat menghilangkan sel angka
 * yang tersimpan sebagai teks). Bila gagal, otomatis jatuh kembali ke CSV/gviz.
 *
 * @return array{rows: list<array<string, mixed>>, skipped: list<array{row: int, reason: string}>}
 */
function edm_ambil_data_sheet(string $sheetUrl, string $gid = ''): array
{
    $xlsxUrl = edm_build_xlsx_url($sheetUrl, $gid);
    if ($xlsxUrl !== null) {
        try {
            $xlsx = edm_fetch_url(
                $xlsxUrl,
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/zip;q=0.9,*/*;q=0.5'
            );
            return edm_parse_xlsx($xlsx, $gid);
        } catch (Throwable) {
            // Coba jalur CSV/gviz di bawah.
        }
    }

    $csvUrl = edm_build_csv_url($sheetUrl, $gid);
    $csv = edm_fetch_url($csvUrl);
    return edm_parse_csv($csv);
}

function edm_header_aliases(): array
{
    return [
        // NSM
        'nsm' => 'nsm',
        'no_nsm' => 'nsm',
        'nomor_statistik_madrasah' => 'nsm',
        // Nama
        'nama' => 'nama',
        'nama_madrasah' => 'nama',
        'nama_sekolah' => 'nama',
        'nama_satuan_pendidikan' => 'nama',
        'madrasah' => 'nama',
        'sekolah' => 'nama',
        // Jenjang
        'jenjang' => 'jenjang',
        'jenjang_madrasah' => 'jenjang',
        'jenjang_pendidikan' => 'jenjang',
        // Negeri / Swasta
        'jenis_sekolah' => 'jenisSekolah',
        'jenis' => 'jenisSekolah',
        'status_sekolah' => 'jenisSekolah',
        'negeri_swasta' => 'jenisSekolah',
        'negeri_atau_swasta' => 'jenisSekolah',
        'kategori_sekolah' => 'jenisSekolah',
        // Status EDM
        'status_edm' => 'statusEdm',
        'status' => 'statusEdm',
        'status_pengisian' => 'statusEdm',
        'status_pengisian_edm' => 'statusEdm',
        'status_kelengkapan' => 'statusEdm',
        // Nilai SKPM
        'nilai_skpm' => 'nilaiSkpm',
        'skpm' => 'nilaiSkpm',
        'nilai' => 'nilaiSkpm',
        'skor_skpm' => 'nilaiSkpm',
        'nilai_akhir_skpm' => 'nilaiSkpm',
        // Kecamatan (opsional)
        'kecamatan' => 'kecamatan',
        'nama_kecamatan' => 'kecamatan',
        'wilayah' => 'kecamatan',
    ];
}

function edm_normalize_key(string $value): string
{
    $value = preg_replace('/^\xEF\xBB\xBF/', '', $value) ?? $value;
    $value = strtolower(trim($value));
    $value = preg_replace('/[^a-z0-9]+/', '_', $value) ?? $value;
    return trim($value, '_');
}

function edm_normalize_jenjang(string $value): ?string
{
    $normalized = strtolower(trim($value));
    $normalized = rtrim(preg_replace('/\s+/', ' ', $normalized) ?? $normalized, '. ');

    return match ($normalized) {
        'mi', 'ibtidaiyah', 'madrasah ibtidaiyah' => 'MI',
        'mts', 'tsanawiyah', 'madrasah tsanawiyah' => 'MTs',
        'ma', 'aliyah', 'madrasah aliyah' => 'MA',
        default => null,
    };
}

function edm_normalize_jenis_sekolah(string $value): ?string
{
    $normalized = strtolower(trim($value, " \t\n\r\0\x0B."));

    return match ($normalized) {
        'negeri', 'n', 'negri' => 'Negeri',
        'swasta', 's', 'sw' => 'Swasta',
        default => null,
    };
}

function edm_normalize_status(string $value): ?string
{
    $normalized = strtolower(trim($value));
    $normalized = preg_replace('/[^a-z0-9 ]+/', ' ', $normalized) ?? $normalized;
    $normalized = trim(preg_replace('/\s+/', ' ', $normalized) ?? $normalized);

    $map = [
        'selesai' => 'Selesai',
        'sudah' => 'Selesai',
        'sudah selesai' => 'Selesai',
        'sudah mengisi' => 'Selesai',
        'lengkap' => 'Selesai',
        'terisi lengkap' => 'Selesai',
        'terisi' => 'Selesai',
        'done' => 'Selesai',
        'complete' => 'Selesai',
        'completed' => 'Selesai',
        'belum selesai' => 'Belum selesai',
        'belum lengkap' => 'Belum selesai',
        'belum tuntas' => 'Belum selesai',
        'belum semua' => 'Belum selesai',
        'proses' => 'Belum selesai',
        'dalam proses' => 'Belum selesai',
        'sedang mengisi' => 'Belum selesai',
        'sebagian' => 'Belum selesai',
        'in progress' => 'Belum selesai',
        'inprogress' => 'Belum selesai',
        'draft' => 'Belum selesai',
        'belum mengisi' => 'Belum mengisi',
        'belum' => 'Belum mengisi',
        'belum ada' => 'Belum mengisi',
        'belum mulai' => 'Belum mengisi',
        'belum terisi' => 'Belum mengisi',
        'kosong' => 'Belum mengisi',
    ];

    if (isset($map[$normalized])) {
        return $map[$normalized];
    }

    // Toleransi untuk keterangan tambahan, mis. "Selesai (terverifikasi)".
    if (str_starts_with($normalized, 'selesai') || str_starts_with($normalized, 'sudah')) {
        return 'Selesai';
    }
    if (str_starts_with($normalized, 'belum selesai') || str_starts_with($normalized, 'belum lengkap') || str_contains($normalized, 'proses')) {
        return 'Belum selesai';
    }
    if (str_starts_with($normalized, 'belum')) {
        return 'Belum mengisi';
    }

    return null;
}

function edm_parse_skpm(string $raw): ?float
{
    $value = trim($raw);
    if ($value === '' || in_array(strtolower($value), ['-', '—', '–', 'n/a', 'na', 'null', 'none'], true)) {
        return null;
    }

    $value = str_replace(['%', ' '], '', $value);

    if (str_contains($value, ',') && str_contains($value, '.')) {
        // Format Indonesia: 1.234,5 -> 1234.5
        $value = str_replace('.', '', $value);
    }

    $value = str_replace(',', '.', $value);

    if (!is_numeric($value)) {
        return null;
    }

    $number = (float) $value;
    return is_finite($number) ? round($number, 2) : null;
}

/**
 * Cocokkan header yang sudah dinormalisasi dengan alias kolom.
 *
 * Exact match diprioritaskan (skor 100). Header yang tercampur data
 * (mis. "nsm 111233270001 ..." atau "status edm selesai ...") tetap dikenali
 * lewat kecocokan awal kata; alias yang lebih panjang lebih spesifik.
 *
 * @param array<string, string> $aliases
 * @return array{0: string, 1: int}|null [field, spesifisitas]
 */
function edm_cocok_header(string $key, array $aliases): ?array
{
    if (isset($aliases[$key])) {
        return [$aliases[$key], 100];
    }

    $terbaik = null;
    $panjangTerbaik = 0;

    foreach ($aliases as $alias => $field) {
        if ($alias === '' || !str_starts_with($key, $alias . '_')) {
            continue;
        }

        $panjang = strlen($alias);
        if ($panjang > $panjangTerbaik) {
            $panjangTerbaik = $panjang;
            $terbaik = [$field, 50 + substr_count($alias, '_') + 1];
        }
    }

    return $terbaik;
}

/**
 * Tentukan indeks kolom untuk tiap field dari header + contoh isi data.
 *
 * Header saja tidak cukup untuk sheet nyata yang nama kolomnya tidak baku
 * (mis. "Kategori" untuk jenjang, "Status" untuk Negeri/Swasta, atau header
 * yang tercampur data). Karena itu setiap kolom diberi skor berdasarkan
 * kecocokan header dan kecocokan isi (NSM 12 digit, jenjang, jenis sekolah,
 * status EDM), lalu dipilih satu kolom per field dengan skor tertinggi.
 *
 * @param list<string> $header
 * @param list<list<string>> $dataRows
 * @return array<string, int>
 */
function edm_resolve_columns(array $header, array $dataRows): array
{
    $aliases = edm_header_aliases();

    // Profil isi kolom dari maksimal 500 baris data pertama (sel kosong diabaikan).
    $profile = [];
    foreach (array_slice($dataRows, 0, 500) as $row) {
        foreach ($header as $index => $_) {
            $value = trim((string) ($row[$index] ?? ''));
            if ($value === '') {
                continue;
            }

            if (!isset($profile[$index])) {
                $profile[$index] = ['total' => 0, 'nsm' => 0, 'jenjang' => 0, 'jenis' => 0, 'status' => 0];
            }
            $profile[$index]['total']++;

            $nsm = ltrim(preg_replace('/\s+/', '', $value) ?? $value, "'");
            if (strlen($nsm) === 12 && ctype_digit($nsm)) {
                $profile[$index]['nsm']++;
            }
            if (edm_normalize_jenjang($value) !== null) {
                $profile[$index]['jenjang']++;
            }
            if (edm_normalize_jenis_sekolah($value) !== null) {
                $profile[$index]['jenis']++;
            }
            if (edm_normalize_status($value) !== null) {
                $profile[$index]['status']++;
            }
        }
    }

    // field => [jenis konten (null = hanya dari header), ambang rasio konten]
    $aturan = [
        'nsm' => ['nsm', 0.8],
        'nama' => [null, 1.0],
        'jenjang' => ['jenjang', 0.5],
        'jenisSekolah' => ['jenis', 0.5],
        'statusEdm' => ['status', 0.5],
        'nilaiSkpm' => [null, 1.0],
        'kecamatan' => [null, 1.0],
    ];

    $kandidat = [];

    foreach ($header as $index => $label) {
        $key = edm_normalize_key((string) $label);
        $match = $key !== '' ? edm_cocok_header($key, $aliases) : null;
        $fieldHeader = $match[0] ?? null;
        $spec = $match[1] ?? 0;
        $total = $profile[$index]['total'] ?? 0;

        foreach ($aturan as $field => [$kontenKey, $ambang]) {
            $rasio = 0.0;
            if ($kontenKey !== null && $total > 0) {
                $rasio = ($profile[$index][$kontenKey] ?? 0) / $total;
            }

            $skor = 0.0;
            if ($fieldHeader === $field && $spec > 0) {
                $skor = $spec + ($kontenKey !== null ? 100.0 * $rasio : 0.0);
            } elseif ($kontenKey !== null && $rasio >= $ambang) {
                // Deteksi dari isi saja (header tidak dikenali).
                $skor = 100.0 * $rasio;
            }

            if ($skor > 0.0) {
                $kandidat[] = [
                    'field' => $field,
                    'index' => $index,
                    'skor' => $skor,
                    'rasio' => $rasio,
                ];
            }
        }
    }

    // Skor tertinggi dipilih lebih dulu; bila seri, isi yang lebih cocok menang.
    usort($kandidat, static function (array $a, array $b): int {
        return $b['skor'] <=> $a['skor']
            ?: $b['rasio'] <=> $a['rasio']
            ?: $a['index'] <=> $b['index'];
    });

    $columns = [];
    $terpakai = [];
    foreach ($kandidat as $item) {
        if (isset($columns[$item['field']]) || isset($terpakai[$item['index']])) {
            continue;
        }
        $columns[$item['field']] = $item['index'];
        $terpakai[$item['index']] = true;
    }

    ksort($columns);
    return $columns;
}

/**
 * Normalisasi kumpulan baris (baris pertama = header) menjadi data madrasah.
 *
 * @param list<list<string>> $records
 * @return array{rows: list<array<string, mixed>>, skipped: list<array{row: int, reason: string}>}
 */
function edm_normalize_records(array $records): array
{
    if ($records === []) {
        throw new RuntimeException('Spreadsheet kosong. Baris pertama harus berisi nama kolom.');
    }

    $header = array_shift($records);
    $columnMap = edm_resolve_columns($header, $records);

    $requiredColumns = [
        'nsm' => 'NSM',
        'nama' => 'Nama Madrasah',
        'jenjang' => 'Jenjang',
        'jenisSekolah' => 'Jenis Sekolah (Negeri/Swasta)',
        'statusEdm' => 'Status EDM',
    ];

    $missing = [];
    foreach ($requiredColumns as $key => $label) {
        if (!isset($columnMap[$key])) {
            $missing[] = $label;
        }
    }

    if ($missing !== []) {
        throw new RuntimeException(
            'Kolom wajib tidak ditemukan: ' . implode(', ', $missing) .
            '. Pastikan baris pertama spreadsheet adalah header kolom dan akses sheet sudah dibagikan.'
        );
    }

    $rows = [];
    $skipped = [];
    $seenNsm = [];
    $rowNumber = 1;

    foreach ($records as $rawRow) {
        $rowNumber++;

        $cell = static function (string $key) use ($rawRow, $columnMap): string {
            if (!isset($columnMap[$key])) {
                return '';
            }
            return trim((string) ($rawRow[$columnMap[$key]] ?? ''));
        };

        $nsm = preg_replace('/\s+/', '', $cell('nsm')) ?? '';
        $nsm = ltrim($nsm, "'");
        if ($nsm === '' || !ctype_digit($nsm) || strlen($nsm) !== 12) {
            $skipped[] = ['row' => $rowNumber, 'reason' => 'NSM harus 12 digit angka'];
            continue;
        }

        if (isset($seenNsm[$nsm])) {
            $skipped[] = ['row' => $rowNumber, 'reason' => 'NSM duplikat (' . $nsm . ')'];
            continue;
        }

        $nama = $cell('nama');
        if ($nama === '') {
            $skipped[] = ['row' => $rowNumber, 'reason' => 'Nama madrasah kosong'];
            continue;
        }

        $jenjang = edm_normalize_jenjang($cell('jenjang'));
        if ($jenjang === null) {
            $skipped[] = ['row' => $rowNumber, 'reason' => 'Jenjang tidak dikenali (gunakan MI, MTs, atau MA)'];
            continue;
        }

        $jenisSekolah = edm_normalize_jenis_sekolah($cell('jenisSekolah'));
        if ($jenisSekolah === null) {
            $skipped[] = ['row' => $rowNumber, 'reason' => 'Jenis sekolah tidak dikenali (gunakan Negeri atau Swasta)'];
            continue;
        }

        $statusEdm = edm_normalize_status($cell('statusEdm'));
        if ($statusEdm === null) {
            $skipped[] = ['row' => $rowNumber, 'reason' => 'Status EDM tidak dikenali'];
            continue;
        }

        $kecamatan = $cell('kecamatan');

        $seenNsm[$nsm] = true;
        $rows[] = [
            'id' => 'edm-' . $nsm,
            'nsm' => $nsm,
            'nama' => $nama,
            'jenjang' => $jenjang,
            'jenisSekolah' => $jenisSekolah,
            'statusEdm' => $statusEdm,
            'nilaiSkpm' => edm_parse_skpm($cell('nilaiSkpm')),
            'kecamatan' => $kecamatan !== '' ? $kecamatan : null,
        ];
    }

    if ($rows === []) {
        $reason = isset($skipped[0]) ? ' Contoh masalah: baris ' . $skipped[0]['row'] . ' — ' . $skipped[0]['reason'] . '.' : '';
        throw new RuntimeException('Tidak ada baris data valid di Google Sheets.' . $reason);
    }

    return ['rows' => $rows, 'skipped' => $skipped];
}

/**
 * Parsing CSV Google Sheets menjadi baris madrasah ter-normalisasi.
 *
 * @return array{rows: list<array<string, mixed>>, skipped: list<array{row: int, reason: string}>}
 */
function edm_parse_csv(string $csv): array
{
    $csv = preg_replace('/^\xEF\xBB\xBF/', '', $csv) ?? $csv;

    $stream = fopen('php://temp', 'r+');
    if ($stream === false) {
        throw new RuntimeException('Tidak dapat membaca data CSV.');
    }
    fwrite($stream, $csv);
    rewind($stream);

    // Deteksi delimiter dari baris pertama yang berisi data.
    $firstLine = '';
    while (($line = fgets($stream)) !== false) {
        if (trim($line) !== '') {
            $firstLine = $line;
            break;
        }
    }
    rewind($stream);

    if (trim($firstLine) === '') {
        fclose($stream);
        throw new RuntimeException('Spreadsheet kosong. Pastikan ada header dan baris data.');
    }

    $delimiterCounts = [
        ',' => substr_count($firstLine, ','),
        ';' => substr_count($firstLine, ';'),
        "\t" => substr_count($firstLine, "\t"),
    ];
    arsort($delimiterCounts);
    $delimiter = (string) array_key_first($delimiterCounts);
    if (($delimiterCounts[$delimiter] ?? 0) === 0) {
        $delimiter = ',';
    }

    $records = [];
    while (($row = fgetcsv($stream, 0, $delimiter, '"', '')) !== false) {
        $cells = array_map(static fn ($cell): string => trim((string) $cell), $row);
        if (implode('', $cells) === '') {
            continue;
        }
        $records[] = $cells;
    }
    fclose($stream);

    return edm_normalize_records($records);
}

/**
 * Konversi huruf kolom Excel (A, B, ..., AA) menjadi indeks 0-based.
 */
function edm_xlsx_column_index(string $letters): int
{
    $index = 0;
    foreach (str_split(strtoupper($letters)) as $char) {
        $code = ord($char) - 64;
        if ($code < 1 || $code > 26) {
            continue;
        }
        $index = $index * 26 + $code;
    }
    return max(0, $index - 1);
}

function edm_xlsx_load_xml(string $xml, string $label): SimpleXMLElement
{
    $previous = libxml_use_internal_errors(true);
    $parsed = simplexml_load_string($xml, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOCDATA | LIBXML_COMPACT);
    libxml_clear_errors();
    libxml_use_internal_errors($previous);

    if ($parsed === false) {
        throw new RuntimeException('Struktur file XLSX tidak valid (' . $label . ').');
    }

    return $parsed;
}

/**
 * Ambil teks sel kaya (shared string / inline string) tanpa run fonetik.
 */
function edm_xlsx_rich_text(SimpleXMLElement $node): string
{
    $text = '';
    if (isset($node->t)) {
        $text .= (string) $node->t;
    }
    foreach ($node->r as $run) {
        if (isset($run->t)) {
            $text .= (string) $run->t;
        }
    }
    return $text;
}

/**
 * Parsing file XLSX hasil ekspor Google Sheets menjadi baris madrasah ter-normalisasi.
 *
 * Memakai sheet pertama yang terlihat. Bila $gid diisi dan workbook memiliki lebih
 * dari satu sheet terlihat, fungsi melempar error agar pemanggil memakai jalur CSV
 * dengan GID yang tepat.
 *
 * @return array{rows: list<array<string, mixed>>, skipped: list<array{row: int, reason: string}>}
 */
function edm_parse_xlsx(string $xlsx, string $gid = ''): array
{
    if (!class_exists(ZipArchive::class)) {
        throw new RuntimeException('Ekstensi PHP Zip belum aktif di server.');
    }

    if (!str_starts_with($xlsx, "PK\x03\x04")) {
        throw new RuntimeException('Google Sheets tidak mengembalikan file Excel (XLSX) yang valid.');
    }

    $tmpFile = tempnam(sys_get_temp_dir(), 'edm-xlsx-');
    if ($tmpFile === false) {
        throw new RuntimeException('Tidak dapat membuat file sementara untuk membaca XLSX.');
    }

    $zip = new ZipArchive();
    $zipOpened = false;
    try {
        if (file_put_contents($tmpFile, $xlsx) === false) {
            throw new RuntimeException('Tidak dapat menyimpan file sementara XLSX.');
        }

        if ($zip->open($tmpFile, ZipArchive::CHECKCONS) !== true) {
            throw new RuntimeException('File XLSX dari Google Sheets rusak atau tidak dapat dibuka.');
        }
        $zipOpened = true;

        $workbookXml = $zip->getFromName('xl/workbook.xml');
        $relsXml = $zip->getFromName('xl/_rels/workbook.xml.rels');
        if ($workbookXml === false || $relsXml === false) {
            throw new RuntimeException('Struktur workbook XLSX tidak lengkap.');
        }

        $workbook = edm_xlsx_load_xml($workbookXml, 'workbook');
        $rels = edm_xlsx_load_xml($relsXml, 'relationships');

        $targets = [];
        foreach ($rels->Relationship as $rel) {
            $relId = (string) ($rel['Id'] ?? '');
            $target = str_replace('\\', '/', (string) ($rel['Target'] ?? ''));
            if ($relId === '' || $target === '') {
                continue;
            }
            if (!str_starts_with($target, '/')) {
                $target = 'xl/' . $target;
            }
            $segments = [];
            foreach (explode('/', ltrim($target, '/')) as $segment) {
                if ($segment === '' || $segment === '.') {
                    continue;
                }
                if ($segment === '..') {
                    array_pop($segments);
                    continue;
                }
                $segments[] = $segment;
            }
            $targets[$relId] = implode('/', $segments);
        }

        $sheets = [];
        $relationshipNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
        foreach ($workbook->sheets->sheet as $sheetNode) {
            $relAttrs = $sheetNode->attributes($relationshipNs);
            $relId = $relAttrs !== null ? (string) ($relAttrs['id'] ?? '') : '';
            if ($relId === '') {
                $prefixAttrs = $sheetNode->attributes('r', true);
                $relId = $prefixAttrs !== null ? (string) ($prefixAttrs['id'] ?? '') : '';
            }

            $target = $targets[$relId] ?? '';
            if ($target === '' || $zip->locateName($target) === false) {
                continue;
            }

            $sheets[] = [
                'name' => (string) ($sheetNode['name'] ?? ''),
                'state' => strtolower((string) ($sheetNode['state'] ?? 'visible')),
                'path' => $target,
            ];
        }

        $visibleSheets = array_values(array_filter(
            $sheets,
            static fn (array $sheet): bool => !in_array($sheet['state'], ['hidden', 'veryhidden'], true)
        ));
        if ($visibleSheets === []) {
            $visibleSheets = $sheets;
        }

        if ($visibleSheets === []) {
            throw new RuntimeException('Worksheet tidak ditemukan di dalam file XLSX.');
        }

        if ($gid !== '' && count($visibleSheets) > 1) {
            throw new RuntimeException(
                'Workbook memiliki lebih dari satu tab; pemilihan tab lewat GID memakai jalur CSV.'
            );
        }

        $sheetPath = $visibleSheets[0]['path'];
        $sheetXml = $zip->getFromName($sheetPath);
        if ($sheetXml === false) {
            throw new RuntimeException('Worksheet XLSX tidak dapat dibaca.');
        }
        $worksheet = edm_xlsx_load_xml($sheetXml, 'worksheet');

        $sharedStrings = [];
        $sharedXml = $zip->getFromName('xl/sharedStrings.xml');
        if ($sharedXml !== false) {
            $shared = edm_xlsx_load_xml($sharedXml, 'sharedStrings');
            foreach ($shared->si as $item) {
                $sharedStrings[] = edm_xlsx_rich_text($item);
            }
        }

        $records = [];
        if (isset($worksheet->sheetData)) {
            foreach ($worksheet->sheetData->row as $rowNode) {
                $cells = [];
                $autoColumn = 0;

                foreach ($rowNode->c as $cellNode) {
                    $ref = (string) ($cellNode['r'] ?? '');
                    if ($ref !== '' && preg_match('/^([A-Za-z]+)/', $ref, $matches) === 1) {
                        $columnIndex = edm_xlsx_column_index($matches[1]);
                    } else {
                        $columnIndex = $autoColumn;
                    }
                    $autoColumn = $columnIndex + 1;

                    $type = (string) ($cellNode['t'] ?? '');
                    $value = '';

                    if ($type === 's') {
                        $stringIndex = (int) ($cellNode->v ?? -1);
                        $value = $sharedStrings[$stringIndex] ?? '';
                    } elseif ($type === 'inlineStr') {
                        if (isset($cellNode->is)) {
                            $value = edm_xlsx_rich_text($cellNode->is);
                        }
                    } elseif ($type === 'b') {
                        $value = ((string) ($cellNode->v ?? '0')) === '1' ? '1' : '0';
                    } elseif ($type === 'e') {
                        $value = '';
                    } else {
                        // Numerik, hasil formula string (t="str"), atau tanggal ISO (t="d").
                        $value = isset($cellNode->v) ? (string) $cellNode->v : '';
                    }

                    $value = trim($value);
                    if ($value !== '') {
                        $cells[$columnIndex] = $value;
                    }
                }

                if ($cells === []) {
                    continue;
                }

                $maxColumn = max(array_keys($cells));
                $line = [];
                for ($i = 0; $i <= $maxColumn; $i++) {
                    $line[] = $cells[$i] ?? '';
                }
                $records[] = $line;
            }
        }

        return edm_normalize_records($records);
    } finally {
        if ($zipOpened) {
            $zip->close();
        }
        @unlink($tmpFile);
    }
}
