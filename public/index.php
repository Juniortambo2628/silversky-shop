<?php

define('LARAVEL_START', microtime(true));

if (! defined('BASE_PATH')) {
    // Production: the public docroot is <account>/silverskyevents/shop and the Laravel
    // backend is its sibling <account>/silverskyevents/silversky-core. (Do NOT point at
    // OmniShop's old ../../solar-and-storage-core, which also exists on this account —
    // that would boot the wrong application.) Falls back to the repo root for local dev.
    $productionCore = __DIR__ . '/../silversky-core';

    if (is_file($productionCore . '/artisan')) {
        define('BASE_PATH', $productionCore);
    } else {
        define('BASE_PATH', dirname(__DIR__));
    }
}

if (file_exists($maintenance = BASE_PATH . '/storage/framework/maintenance.php')) {
    require $maintenance;
}

require BASE_PATH . '/vendor/autoload.php';

$app = require_once BASE_PATH . '/bootstrap/app.php';

// The public docroot is this directory, which in production is a SIBLING of the
// Laravel root (silverskyevents/shop vs silverskyevents/silversky-core) rather than
// BASE_PATH/public. Point Laravel's public_path() here so the Vite manifest lookup
// (public_path('build/manifest.json')) and asset paths resolve to the deployed build.
$app->usePublicPath(__DIR__);

$app->handleRequest(Illuminate\Http\Request::capture());
