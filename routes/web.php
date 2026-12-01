<?php

use App\Http\Controllers\AccountLocationController;
use App\Http\Controllers\AccountOrderController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AdminInertiaController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\DriverController;
use App\Http\Controllers\PlanController;
use App\Http\Controllers\StorefrontController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
| Silversky Events ordering platform.
| Legacy storefront + admin routes preserved from OmniShop.
| Breeze auth routes for customer authentication (Inertia/React).
| New Inertia routes for smoke-test pages.
*/

// ── Customer auth (Breeze Inertia) ──
Route::get('/dashboard', function () {
    $user = \Illuminate\Support\Facades\Auth::user();
    $userId = $user->id;

    $stats = [
        'total_orders'    => \App\Models\Order::where('user_id', $userId)->count(),
        'total_spent'     => (float) \App\Models\Order::where('user_id', $userId)->sum('total'),
        'pending_count'   => \App\Models\Order::where('user_id', $userId)->where('status', 'Pending')->count(),
        'fulfilled_count' => \App\Models\Order::where('user_id', $userId)->where('status', 'Fulfilled')->count(),
    ];

    $recentOrders = \App\Models\Order::where('user_id', $userId)
        ->orderByDesc('created_at')
        ->take(5)
        ->get()
        ->map(fn ($o) => [
            'id'              => $o->id,
            'custom_order_id' => $o->custom_order_id,
            'company_name'    => $o->company_name,
            'status'          => $o->status,
            'total'           => (float) $o->total,
            'created_at'      => $o->created_at,
        ])
        ->all();

    return Inertia::render('Dashboard', [
        'stats'        => $stats,
        'recentOrders' => $recentOrders,
    ]);
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

// ── Customer account: My Orders ──
Route::middleware('auth')->prefix('account')->group(function () {
    // Saved delivery locations on the customer's profile.
    Route::get('/locations', [AccountLocationController::class, 'index'])->name('account.locations');
    Route::post('/locations', [AccountLocationController::class, 'store'])->name('account.locations.store');
    Route::delete('/locations/{id}', [AccountLocationController::class, 'destroy'])
        ->where('id', '[0-9]+')
        ->name('account.locations.destroy');

    Route::get('/orders', [AccountOrderController::class, 'index'])->name('account.orders');
    Route::get('/orders/{id}', [AccountOrderController::class, 'show'])
        ->where('id', '[A-Za-z0-9-]+')
        ->name('account.orders.show');
    Route::get('/orders/{id}/invoice', [AccountOrderController::class, 'downloadInvoice'])
        ->where('id', '[A-Za-z0-9-]+')
        ->name('account.orders.invoice');
    Route::post('/orders/{id}/payment-reference', [AccountOrderController::class, 'submitPaymentReference'])
        ->where('id', '[A-Za-z0-9-]+')
        ->name('account.orders.payment-reference');
    // Live delivery tracking (page + JSON poll feed).
    Route::get('/orders/{id}/track', [AccountOrderController::class, 'track'])
        ->where('id', '[A-Za-z0-9-]+')
        ->name('account.orders.track');
    Route::get('/orders/{id}/track/feed', [AccountOrderController::class, 'trackFeed'])
        ->where('id', '[A-Za-z0-9-]+')
        ->name('account.orders.track.feed');
});

require __DIR__.'/auth.php';

// ── Storefront Inertia routes (service line catalogs) ──
Route::get('/', [StorefrontController::class, 'home']);

// ── Cart & checkout (shared across all service lines) ──
Route::get('/cart', fn () => Inertia::render('Cart'))->name('cart');
Route::get('/checkout', [CheckoutController::class, 'show'])->name('checkout');
Route::post('/checkout', [CheckoutController::class, 'store'])->name('checkout.store');
Route::post('/checkout/promo-preview', [CheckoutController::class, 'previewPromo'])->name('checkout.promo-preview');
Route::get('/checkout/{id}/confirmation', [CheckoutController::class, 'confirmation'])
    ->name('checkout.confirmation');

// ── Planning wizard (customer-facing recommendation engine) ──
Route::get('/plan', [PlanController::class, 'show'])->name('plan');
Route::post('/plan', [PlanController::class, 'recommend'])->name('plan.recommend');
Route::get('/plan/estimate', [PlanController::class, 'estimate'])->name('plan.estimate');

// ── Public terms & conditions (quote T&Cs, accessible on the site) ──
Route::get('/terms', function () {
    return Inertia::render('Terms', [
        'clauses' => \App\Support\Terms::clauses(),
        'acknowledgement' => \App\Support\Terms::ACKNOWLEDGEMENT,
    ]);
})->name('terms');

// ── Storefront chat assistant (rule-based; CSRF-exempt under chat/*) ──
Route::post('/chat/ask', [ChatController::class, 'ask'])->name('chat.ask');

// ── Public contact form (same CSRF-exempt namespace as chat; see bootstrap/app.php) ──
Route::post('/chat/contact', [\App\Http\Controllers\ContactController::class, 'submit'])->name('chat.contact');

Route::get('/{slug}', [StorefrontController::class, 'catalog'])
    ->whereIn('slug', ['catering', 'sanitation', 'av', 'furniture']);

// Single product / service detail page (destination for catalog & megamenu clicks).
Route::get('/{slug}/{code}', [StorefrontController::class, 'product'])
    ->whereIn('slug', ['catering', 'sanitation', 'av', 'furniture']);

// ── Admin Inertia routes ──

Route::get('/admin/orders-inertia', [AdminInertiaController::class, 'orders'])
    ->middleware('legacy.orders');

// ── Legacy admin entry points ──
Route::any('/admin/login', [AdminController::class, 'login']);
Route::any('/admin/logout', [AdminController::class, 'logout']);

// Super-admin only
Route::middleware('legacy.super')->group(function () {
    Route::post('/admin/products/{id}/delete', [AdminInertiaController::class, 'destroyProduct']);
    // Inertia-ported admin users management.
    Route::get('/admin/users', [AdminInertiaController::class, 'users']);
    Route::post('/admin/users', [AdminInertiaController::class, 'storeUser']);
    Route::post('/admin/users/{id}/edit', [AdminInertiaController::class, 'updateUser']);
    Route::post('/admin/users/{id}/toggle-active', [AdminInertiaController::class, 'toggleUserActive']);
    // Inertia-ported settings (company, payment, email config).
    Route::get('/admin/settings', [AdminInertiaController::class, 'settings']);
    Route::post('/admin/settings', [AdminInertiaController::class, 'saveSettings']);
    // Admin-authored recommendation/planning rules (questions + quantity guides).
    Route::get('/admin/recommendations', [AdminInertiaController::class, 'recommendations']);
    Route::post('/admin/recommendations', [AdminInertiaController::class, 'saveRecommendations']);
    // Admin-authored chat assistant (greeting, quick replies, FAQ).
    Route::get('/admin/chatbot', [AdminInertiaController::class, 'chatbot']);
    Route::post('/admin/chatbot', [AdminInertiaController::class, 'saveChatbot']);
    // Admin-authored promotional banners for the public storefront.
    Route::get('/admin/promotions', [AdminInertiaController::class, 'promotions']);
    Route::post('/admin/promotions', [AdminInertiaController::class, 'savePromotions']);
    Route::get('/admin/invoice-preview', [AdminController::class, 'invoicePreview']);
});

// Driver dashboard (role `driver`, reusing the admin session)
Route::middleware('legacy.driver')->group(function () {
    Route::get('/admin/driver', [DriverController::class, 'dashboard']);
    Route::post('/admin/driver/orders/{id}/location', [DriverController::class, 'updateLocation']);
    Route::post('/admin/driver/orders/{id}/status', [DriverController::class, 'advanceStatus']);
});

// Admin (authenticated)
Route::middleware('legacy.orders')->group(function () {
    Route::any('/admin', [AdminController::class, 'index']);
    // Inertia-ported dashboard overview.
    Route::get('/admin/dashboard', [AdminInertiaController::class, 'dashboard']);
    // Inertia-ported orders list + detail (all service lines).
    Route::get('/admin/orders', [AdminInertiaController::class, 'orders']);
    Route::get('/admin/orders/{id}', [AdminInertiaController::class, 'showOrder'])
        ->where('id', '[A-Za-z0-9-]+');
    // Delivery: assign a driver + set the tracking status (JSON, CSRF-exempt under admin/*).
    Route::post('/admin/orders/{id}/assign-driver', [AdminInertiaController::class, 'assignDriver']);
    Route::post('/admin/orders/{id}/delivery-status', [AdminInertiaController::class, 'setDeliveryStatus']);
    Route::get('/admin/export', [AdminController::class, 'exportOrders']);
    Route::post('/admin/orders/{id}/status', [AdminController::class, 'updateOrderStatus']);
    Route::get('/admin/orders/{id}/edit', [AdminController::class, 'showEditOrder']);
    Route::post('/admin/orders/{id}/edit', [AdminController::class, 'updateOrder']);
    Route::post('/admin/orders/{id}/payment-reference', [AdminController::class, 'updateOrderPaymentReference']);
    Route::get('/admin/orders/{id}/invoice', [AdminController::class, 'invoice']);
    Route::post('/admin/orders/{id}/send-invoice', [AdminController::class, 'sendInvoice']);
    Route::post('/admin/orders/{id}/verify-payment', [AdminController::class, 'verifyPayment']);
    // Inertia-ported stock levels + packing lists (all service lines).
    Route::get('/admin/stock', [AdminInertiaController::class, 'stockLevels']);
    Route::post('/admin/stock', [AdminInertiaController::class, 'saveStock']);
    Route::get('/admin/packing/category', [AdminInertiaController::class, 'packing']);
    Route::get('/admin/packing/stand', [AdminInertiaController::class, 'packing']);
    Route::any('/admin/test-email', [AdminController::class, 'testEmail']);
});

Route::middleware('legacy.admin')->group(function () {
    // Inertia-ported product catalogue (list / add / edit).
    Route::get('/admin/products', [AdminInertiaController::class, 'products']);
    Route::get('/admin/products/add', [AdminInertiaController::class, 'createProduct']);
    Route::post('/admin/products/add', [AdminInertiaController::class, 'storeProduct']);
    Route::get('/admin/products/{id}/edit', [AdminInertiaController::class, 'editProduct']);
    Route::post('/admin/products/{id}/edit', [AdminInertiaController::class, 'updateProduct']);
    // Inertia-ported product images (upload / replace / delete).
    Route::get('/admin/images', [AdminInertiaController::class, 'images']);
    Route::post('/admin/images', [AdminInertiaController::class, 'uploadImage']);
    Route::post('/admin/images/delete', [AdminInertiaController::class, 'deleteImage']);
    Route::any('/admin/profile', [AdminController::class, 'profile']);
});

Route::fallback(function () {
    abort(404, '404 Not Found');
});
