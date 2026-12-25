<?php
declare(strict_types=1);

/**
 * Router untuk PHP built-in server.
 *
 * Mode pengembangan API : php -S 127.0.0.1:8080 router.php
 * Mode produksi (build) : php -S 0.0.0.0:8080 -t dist router.php
 */

$uriPath = parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
$uriPath = is_string($uriPath) && $uriPath !== '' ? $uriPath : '/';

if ($uriPath === '/api/edm.php') {
    require __DIR__ . '/api/edm.php';
    return true;
}

if (str_starts_with($uriPath, '/api/')) {
    http_response_code(404);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Endpoint API tidak ditemukan.'], JSON_UNESCAPED_UNICODE);
    return true;
}

$distDir = __DIR__ . '/dist';
$candidate = realpath($distDir . $uriPath);

if (
    $uriPath !== '/'
    && $candidate !== false
    && str_starts_with($candidate, $distDir . DIRECTORY_SEPARATOR)
    && is_file($candidate)
) {
    // Biarkan PHP built-in server menyajikan file statis dari docroot (dist).
    return false;
}

$indexFile = $distDir . '/index.html';
if (!is_file($indexFile)) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Build belum tersedia. Jalankan "npm run build" terlebih dahulu.';
    return true;
}

header('Content-Type: text/html; charset=utf-8');
readfile($indexFile);
return true;
