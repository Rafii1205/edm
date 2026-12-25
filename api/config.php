<?php
declare(strict_types=1);

/**
 * Konfigurasi Dashboard Progres EDM.
 *
 * MENGHUBUNGKAN GOOGLE SHEETS:
 * 1. Buka spreadsheet Anda, lalu klik Share / Bagikan.
 * 2. Pilih "Siapa saja yang memiliki link" -> "Viewer" (atau File -> Share -> Publish to web).
 * 3. Salin URL spreadsheet (boleh URL edit biasa, URL pubhtml, atau URL CSV publish),
 *    lalu tempel di bawah pada 'sheet_url'.
 * 4. Biarkan 'sheet_gid' kosong untuk memakai tab pertama, atau isi GID tab tertentu.
 *
 * Nilai environment EDM_SHEET_URL dan EDM_SHEET_GID (jika diisi) akan menimpa nilai di file ini.
 * Data contoh di src/data/madrasah.json dipakai selama 'sheet_url' masih kosong.
 */
$config = [
    // Contoh: 'https://docs.google.com/spreadsheets/d/ID_SPREADSHEET_ANDA/edit#gid=0'
    'sheet_url' => 'https://docs.google.com/spreadsheets/d/1kqBkJ5HQSpKgwi49o85KI07pMwBtgHJ81x27C8Vib_o/edit?usp=sharing',
    'sheet_gid' => '',

    // Lama cache server (detik). Frontend memeriksa data terbaru setiap 60 detik.
    'cache_ttl' => 55,

    // Waktu snapshot data contoh (dipakai saat 'sheet_url' masih kosong).
    'demo_synced_at' => '2026-12-23T17:31:00+07:00',
];

$envSheetUrl = getenv('EDM_SHEET_URL');
if ($envSheetUrl !== false && trim($envSheetUrl) !== '') {
    $config['sheet_url'] = trim($envSheetUrl);
}

$envSheetGid = getenv('EDM_SHEET_GID');
if ($envSheetGid !== false && trim($envSheetGid) !== '') {
    $config['sheet_gid'] = trim($envSheetGid);
}

return $config;
