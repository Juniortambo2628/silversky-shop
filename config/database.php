<?php

return [
    'default' => env('DB_CONNECTION', 'mysql'),
    'connections' => [
        'mysql' => [
            'driver' => 'mysql',
            'url' => env('DB_URL'),
            'host' => env('DB_HOST', '127.0.0.1'),
            'port' => env('DB_PORT', '3306'),
            'database' => env('DB_NAME', 'omnishop_db'),
            'username' => env('DB_USER', 'root'),
            'password' => env('DB_PASS', ''),
            'unix_socket' => env('DB_SOCKET', ''),
            'charset' => env('DB_CHARSET', 'utf8mb4'),
            'collation' => env('DB_COLLATION', 'utf8mb4_unicode_ci'),
            'prefix' => '',
            'prefix_indexes' => true,
            'strict' => true,
            // Force InnoDB: the app relies on DB::transaction() (e.g. OrderService
            // creating an order + its items atomically), which is a silent no-op on
            // MyISAM. Some MySQL/WAMP installs still default to MyISAM.
            'engine' => env('DB_ENGINE', 'InnoDB'),
        ],
    ],
];
