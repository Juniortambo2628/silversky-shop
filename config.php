<?php
// Load .env
if (class_exists('Dotenv\Dotenv')) {
    $dotenv = Dotenv\Dotenv::createImmutable(__DIR__);
    $dotenv->safeLoad();
}

if (!function_exists('env_value')) {
    function env_value(string $key, $default = null)
    {
        if (isset($_ENV[$key]) && $_ENV[$key] !== '') return $_ENV[$key];
        if (isset($_SERVER[$key]) && $_SERVER[$key] !== '') return $_SERVER[$key];
        $fromGetenv = getenv($key);
        if ($fromGetenv !== false && $fromGetenv !== '') return $fromGetenv;
        return $default;
    }
}

// Production layout (per brief §2 / production-config-reference): the backend runs from
// <home>/silverskyevents/silversky-core and the web root is a SIBLING directory
// <home>/silverskyevents/shop (i.e. __DIR__/../shop) -- NOT OmniSpace's public_html/shop.
// Silversky has no separate `static` folder; product images live under shop/images/products.
$is_prod = (strpos($_SERVER['HTTP_HOST'] ?? '', 'shop.silverskyevents.com') !== false)
    || env_value('APP_ENV') === 'production'
    || is_dir(__DIR__ . '/../shop');
define('IS_PROD', $is_prod);

if (IS_PROD) {
    define('DB_HOST', env_value('DB_HOST', 'localhost'));
    define('DB_NAME', env_value('DB_NAME', ''));
    define('DB_USER', env_value('DB_USER', ''));
    define('DB_PASS', env_value('DB_PASS', ''));
    define('STATIC_PATH', __DIR__ . '/../shop');
    define('PUBLIC_PATH', __DIR__ . '/../shop');
} else {
    define('DB_HOST', env_value('DB_HOST', 'localhost'));
    define('DB_NAME', env_value('DB_NAME', 'silversky_shop'));
    define('DB_USER', env_value('DB_USER', 'root'));
    define('DB_PASS', env_value('DB_PASS', ''));
    define('STATIC_PATH', __DIR__ . '/public');
    define('PUBLIC_PATH', __DIR__ . '/public');
}

define('SITE_NAME', 'Silversky Events');

$config = [
    "contact_email" => "info@silverskyevents.com",
    "contact_phone" => "+254 731 001 723",
    "website" => "www.silverskyevents.com",
    "vat_rate" => 16,
];

define('ROLE_LABELS', [
    'super_admin'    => 'Super Admin',
    'product_editor' => 'Product Editor',
    'order_manager'  => 'Order Manager',
    'driver'         => 'Driver',
]);

// ── Payment Methods ──
// v1: Invoice/Bank Transfer (default) and M-Pesa manual fallback.
// M-Pesa paybill/account read from admin Settings at runtime (not hardcoded).
// If Settings fields are empty, M-Pesa option hides on the payment page.
define('PAYMENT_METHODS', [
    'invoice' => [
        'name' => 'Invoice / Bank Transfer',
        'description' => 'You will receive an invoice with bank details after placing your order.',
        'requires_reference' => true,
    ],
    'mpesa' => [
        'name' => 'M-Pesa',
        'description' => 'Pay via M-Pesa and submit your transaction reference below.',
        'requires_reference' => true,
    ],
]);

define('DEFAULT_PAYMENT_METHOD', 'invoice');

// ── Service Lines (replaces legacy EVENTS) ──
define('SERVICE_LINES', [
    "catering" => [
        "name" => "Catering",
        "slug" => "catering",
        "description" => "Full-service catering for events of all sizes",
    ],
    "sanitation" => [
        "name" => "Mobile Sanitation (Sanloo)",
        "slug" => "sanitation",
        "description" => "Premium mobile sanitation solutions",
    ],
    "av" => [
        "name" => "Audiovisual & Technical Production",
        "slug" => "av",
        "description" => "Complete AV and technical production services",
    ],
    "furniture" => [
        "name" => "Furniture & Accessories",
        "slug" => "furniture",
        "description" => "Event furniture and accessories for hire",
    ],
]);

// Legacy alias — existing services reference EVENTS constant
if (! defined('EVENTS')) {
    define('EVENTS', SERVICE_LINES);
}
