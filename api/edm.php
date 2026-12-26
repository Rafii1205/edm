<?php
declare(strict_types=1);

/**
 * Endpoint data Dashboard Progres EDM.
 *
 * GET /api/edm.php            -> data terbaru (memakai cache server sesuai cache_ttl)
 * GET /api/edm.php?refresh=1  -> paksa ambil ulang dari Google Sheets
 *
 * Sumber data:
 *  - Google Sheets bila 'sheet_url' diisi di api/config.php (atau env EDM_SHEET_URL).
 *  - Data contoh di src/data/madrasah.json bila 'sheet_url' masih kosong.
 *  - Bila pengambilan gagal: snapshot sukses terakhir, atau data contoh bila belum ada snapshot.
 */

ini_set('display_errors', '0');

require_once __DIR__ . '/lib/sheets.php';

date_default_timezone_set('Asia/Jakarta');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if (!in_array($method, ['GET', 'HEAD'], true)) {
    http_response_code(405);
    header('Allow: GET, HEAD');
    echo json_encode(['error' => 'Metode tidak diizinkan. Gunakan GET.'], JSON_UNESCAPED_UNICODE);
    exit;
}

function edm_now_iso(): string
{
    return (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->format(DATE_ATOM);
}

function edm_respond(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode(
        $payload,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
    );
    exit;
}

function edm_demo_payload(
    string $demoSyncedAt,
    bool $sheetConfigured = false,
    bool $stale = false,
    ?string $message = null
): array {
    $demoFile = __DIR__ . '/../src/data/madrasah.json';
    $raw = @file_get_contents($demoFile);

    if ($raw === false) {
        throw new RuntimeException('Data contoh tidak ditemukan di src/data/madrasah.json.');
    }

    $data = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($data) || !array_is_list($data)) {
        throw new RuntimeException('Format data contoh tidak valid.');
    }

    return [
        'meta' => [
            'source' => 'demo',
            'stale' => $stale,
            'syncedAt' => $demoSyncedAt,
            'checkedAt' => edm_now_iso(),
            'sheetConfigured' => $sheetConfigured,
            'rowCount' => count($data),
            'skippedCount' => 0,
            'message' => $message,
        ],
        'data' => $data,
    ];
}

function edm_load_snapshot(string $file): ?array
{
    if (!is_file($file)) {
        return null;
    }

    $raw = @file_get_contents($file);
    if ($raw === false || $raw === '') {
        return null;
    }

    $snapshot = json_decode($raw, true);
    if (!is_array($snapshot)) {
        return null;
    }

    if (!isset($snapshot['data'], $snapshot['synced_at'], $snapshot['fetched_at']) || !is_array($snapshot['data'])) {
        return null;
    }

    if ($snapshot['data'] === [] || !is_string($snapshot['synced_at'])) {
        return null;
    }

    if (!is_numeric($snapshot['fetched_at'])) {
        return null;
    }

    $snapshot['fetched_at'] = (int) $snapshot['fetched_at'];
    if (!isset($snapshot['skipped']) || !is_array($snapshot['skipped'])) {
        $snapshot['skipped'] = [];
    }

    return $snapshot;
}

function edm_save_snapshot(string $file, array $snapshot): bool
{
    $dir = dirname($file);
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        return false;
    }

    $json = json_encode(
        $snapshot,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_INVALID_UTF8_SUBSTITUTE
    );

    if ($json === false) {
        return false;
    }

    $temporary = $file . '.tmp-' . bin2hex(random_bytes(4));
    if (@file_put_contents($temporary, $json, LOCK_EX) === false) {
        return false;
    }

    if (!@rename($temporary, $file)) {
        @unlink($temporary);
        return false;
    }

    return true;
}

function edm_snapshot_payload(
    array $snapshot,
    bool $stale,
    ?string $message,
    string $checkedAt
): array {
    $rows = array_values($snapshot['data']);
    $skipped = is_array($snapshot['skipped'] ?? null) ? $snapshot['skipped'] : [];
    $skippedCount = count($skipped);

    if (!$stale && $message === null && $skippedCount > 0) {
        $message = $skippedCount . ' baris dilewati karena format tidak sesuai. Periksa kembali isi Google Sheets.';
    }

    return [
        'meta' => [
            'source' => 'google_sheets',
            'stale' => $stale,
            'syncedAt' => (string) $snapshot['synced_at'],
            'checkedAt' => $checkedAt,
            'sheetConfigured' => true,
            'rowCount' => count($rows),
            'skippedCount' => $skippedCount,
            'message' => $message,
        ],
        'data' => $rows,
    ];
}

try {
    $config = require __DIR__ . '/config.php';
    if (!is_array($config)) {
        throw new RuntimeException('Konfigurasi API tidak valid.');
    }

    $sheetUrl = trim((string) ($config['sheet_url'] ?? ''));
    $sheetGid = trim((string) ($config['sheet_gid'] ?? ''));
    $cacheTtl = max(5, (int) ($config['cache_ttl'] ?? 55));
    $demoSyncedAt = (string) ($config['demo_synced_at'] ?? '2026-12-23T17:31:00+07:00');

    // Mode data contoh: belum ada URL Google Sheets yang dikonfigurasi.
    if ($sheetUrl === '') {
        edm_respond(edm_demo_payload($demoSyncedAt));
    }

    $storageDir = __DIR__ . '/storage';
    if (!is_dir($storageDir)) {
        @mkdir($storageDir, 0775, true);
    }

    $snapshotFile = $storageDir . '/snapshot.json';
    $lockFile = $storageDir . '/sync.lock';

    $refreshParam = strtolower(trim((string) ($_GET['refresh'] ?? '')));
    $forceRefresh = !in_array($refreshParam, ['', '0', 'false', 'no'], true);

    $snapshot = edm_load_snapshot($snapshotFile);

    // Cache masih segar dan bukan permintaan paksa.
    if (!$forceRefresh && $snapshot !== null && (time() - $snapshot['fetched_at']) < $cacheTtl) {
        edm_respond(edm_snapshot_payload($snapshot, false, null, (string) $snapshot['synced_at']));
    }

    $lockHandle = @fopen($lockFile, 'c');
    if ($lockHandle !== false) {
        @flock($lockHandle, LOCK_EX);
    }

    $response = null;

    try {
        // Baca ulang setelah memperoleh lock: mungkin request lain baru saja memperbarui snapshot.
        $snapshot = edm_load_snapshot($snapshotFile) ?? $snapshot;

        if (!$forceRefresh && $snapshot !== null && (time() - $snapshot['fetched_at']) < $cacheTtl) {
            $response = edm_snapshot_payload($snapshot, false, null, (string) $snapshot['synced_at']);
        } else {
            $checkedAt = edm_now_iso();

            try {
                $parsed = edm_ambil_data_sheet($sheetUrl, $sheetGid);

                $newSnapshot = [
                    'fetched_at' => time(),
                    'synced_at' => $checkedAt,
                    'data' => $parsed['rows'],
                    'skipped' => $parsed['skipped'],
                ];

                edm_save_snapshot($snapshotFile, $newSnapshot);
                $response = edm_snapshot_payload($newSnapshot, false, null, $checkedAt);
            } catch (Throwable $error) {
                $errorMessage = trim($error->getMessage());

                if ($snapshot !== null) {
                    // Tetap tampilkan data terakhir yang valid, tandai sebagai snapshot.
                    $response = edm_snapshot_payload(
                        $snapshot,
                        true,
                        'Gagal mengambil data terbaru dari Google Sheets: ' . $errorMessage,
                        $checkedAt
                    );
                } else {
                    // sheet_url sudah diisi tapi data belum berhasil dimuat:
                    // jangan memakai data contoh; kembalikan error agar
                    // frontend tahu bahwa data belum berhasil dimuat.
                    edm_respond(
                        ['error' => 'Gagal mengambil data dari Google Sheets: ' . $errorMessage],
                        500
                    );
                }
            }
        }
    } finally {
        if ($lockHandle !== false) {
            @flock($lockHandle, LOCK_UN);
            @fclose($lockHandle);
        }
    }

    edm_respond($response);
} catch (Throwable $error) {
    edm_respond(
        ['error' => 'Terjadi kesalahan pada server data: ' . trim($error->getMessage())],
        500
    );
}
