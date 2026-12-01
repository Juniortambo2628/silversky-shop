<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\StockLevel;
use App\Services\AdminOrderService;
use App\Services\AdminPackingService;
use App\Services\AdminStockService;
use App\Services\AdminUserService;
use App\Services\ChatbotService;
use App\Services\DeliveryService;
use App\Services\ProductService;
use App\Services\AddonTipService;
use App\Services\PromoBannerService;
use App\Services\PromotionService;
use App\Services\RecommendationService;
use App\Services\SettingsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * Admin panel pages ported to Inertia/React.
 *
 * Silversky's cart/checkout/invoice is shared across all four service lines
 * (brief §2), so the admin order views list every order regardless of service
 * line rather than filtering to one event like the legacy OmniShop admin did.
 * Business logic still lives in the existing service classes.
 */
class AdminInertiaController extends Controller
{
    public function __construct(
        private readonly AdminOrderService $orderService,
        private readonly SettingsService $settings,
        private readonly ProductService $products,
        private readonly AdminUserService $users,
        private readonly AdminStockService $stock,
        private readonly AdminPackingService $packing,
        private readonly RecommendationService $recommendations,
        private readonly DeliveryService $delivery,
        private readonly ChatbotService $chatbot,
        private readonly PromoBannerService $promoBanners,
        private readonly PromotionService $promotions,
        private readonly AddonTipService $addonTips,
    ) {}

    // ─────────────────────────── Dashboard ───────────────────────────

    public function dashboard()
    {
        $recent = array_map(
            fn ($e) => $e['order'],
            $this->orderService->listAllOrdersPaginated(null, null, 1, 8)['orders'],
        );

        return Inertia::render('Admin/Dashboard', [
            'stats' => $this->orderStats(),
            'pendingPayments' => (int) DB::table('orders')->where('payment_verification_status', 'pending')->count(),
            'productCount' => count($this->products->getMergedProducts()),
            'recentOrders' => $recent,
        ]);
    }

    // ─────────────────────────── Stock ───────────────────────────

    public function stockLevels()
    {
        $products = $this->products->getMergedProducts();

        $limits = StockLevel::query()->pluck('stock_limit', 'product_code');
        $ordered = DB::table('order_items as oi')
            ->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->where('o.status', '!=', 'Cancelled')
            ->groupBy('oi.product_code')
            ->select('oi.product_code', DB::raw('SUM(oi.quantity) as qty'))
            ->pluck('qty', 'oi.product_code');

        $limitFor = fn ($code) => $limits[strtoupper($code)] ?? $limits[$code] ?? null;
        $orderedFor = fn ($code) => (int) ($ordered[strtoupper($code)] ?? $ordered[$code] ?? 0);

        $rows = array_map(function ($p) use ($limitFor, $orderedFor) {
            $limit = $limitFor($p['code']);
            $limit = $limit !== null ? (int) $limit : null;
            $ord = $orderedFor($p['code']);

            return [
                'code' => $p['code'],
                'name' => $p['name'],
                'category_id' => $p['category_id'] ?? '',
                'stock_limit' => $limit,
                'total_ordered' => $ord,
                'pct' => ($limit !== null && $limit > 0) ? (int) round(($ord / $limit) * 100) : null,
            ];
        }, $products);

        return Inertia::render('Admin/Stock/Index', [
            'rows' => array_values($rows),
            'categories' => $this->products->getCatalog()['CATEGORIES'],
        ]);
    }

    public function saveStock(Request $request)
    {
        $limits = (array) $request->input('limits', []); // { code: limitValue|'' }
        $nameByCode = [];
        foreach ($this->products->getMergedProducts() as $p) {
            $nameByCode[strtoupper($p['code'])] = $p['name'];
        }

        foreach ($limits as $code => $value) {
            $this->stock->saveProductLimit($code, $nameByCode[strtoupper($code)] ?? $code, $value);
        }

        return redirect('/admin/stock')->with('success', 'Stock limits saved.');
    }

    // ─────────────────────────── Packing ───────────────────────────

    public function packing(Request $request)
    {
        // Silversky packing spans all service lines (shared cart).
        return Inertia::render('Admin/Packing/Index', [
            'byCategory' => $this->packing->itemsByCategory(null),
            'bySite' => $this->packing->boothsByEvent(null),
        ]);
    }

    // ─────────────────────────── Orders ───────────────────────────

    /**
     * Orders list — all service lines, with status + search filters.
     */
    public function orders(Request $request)
    {
        $status = $request->query('status') ?: null;
        $search = $request->query('search') ?: null;

        $result = $this->orderService->listAllOrdersPaginated($search, $status, 1, 500);
        $orders = array_map(fn ($entry) => $entry['order'], $result['orders']);

        return Inertia::render('Admin/Orders/Index', [
            'orders' => $orders,
            'stats' => $this->orderStats(),
            'filters' => [
                'status' => $status,
                'search' => $search,
                'statuses' => Order::STATUSES,
            ],
        ]);
    }

    /**
     * Single order detail with items + status/payment actions.
     */
    public function showOrder(string $id)
    {
        $data = $this->orderService->findOrderWithItems($id);

        if (! $data) {
            abort(404);
        }

        $orderModel = Order::find($id);

        return Inertia::render('Admin/Orders/Show', [
            'order' => $data['order'],
            'items' => $data['items'],
            'statuses' => Order::STATUSES,
            'verificationStatuses' => Order::VERIFICATION_STATUSES,
            'delivery' => $orderModel ? [
                'driver_id' => $orderModel->driver_id ? (int) $orderModel->driver_id : null,
                'delivery_status' => $orderModel->delivery_status ?: 'pending',
                'drivers' => $this->delivery->driverList(),
                'flow' => array_map(
                    fn ($s) => ['key' => $s, 'label' => Order::DELIVERY_STATUS_LABELS[$s] ?? ucfirst($s)],
                    Order::deliveryFlowFor($orderModel->transport_mode),
                ),
            ] : null,
        ]);
    }

    public function assignDriver(Request $request, string $id)
    {
        $validated = $request->validate(['driver_id' => 'nullable|integer']);

        try {
            $this->delivery->assignDriver($id, $validated['driver_id'] ?? null);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }

        return response()->json(['ok' => true]);
    }

    public function setDeliveryStatus(Request $request, string $id)
    {
        $validated = $request->validate(['delivery_status' => 'required|string|max:30']);

        try {
            $this->delivery->setStatus($id, $validated['delivery_status']);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['error' => $e->getMessage()], 422);
        }

        return response()->json(['ok' => true]);
    }

    // ─────────────────────────── Products ───────────────────────────

    /**
     * Product catalogue — merged catalog.json + admin_products overrides.
     */
    public function products(Request $request)
    {
        $isSuper = $this->isSuperAdmin($request);
        $data = $this->products->buildProductsPageData(
            defined('DEFAULT_EVENT') ? DEFAULT_EVENT : 'furniture',
            $request->query('search') ?: null,
            $request->query('cat') ?: null,
            (int) $request->query('page', 1),
            $isSuper,
        );

        return Inertia::render('Admin/Products/Index', [
            'products' => array_values($data['products']),
            'categories' => $data['categories'],
            'dbProdIds' => $data['db_prod_ids'],
            'pagination' => $data['pagination'],
            'filters' => [
                'search' => $request->query('search'),
                'cat' => $request->query('cat'),
            ],
            'isSuperAdmin' => $isSuper,
        ]);
    }

    public function createProduct()
    {
        return Inertia::render('Admin/Products/Edit', [
            'product' => null,
            'categories' => $this->products->getCatalog()['CATEGORIES'],
            'isOverride' => false,
            'canDelete' => false,
            'canEditPricing' => true, // creating is admin-only; pricing always editable here
            'images' => [],
        ]);
    }

    public function storeProduct(Request $request)
    {
        $request->validate([
            'code' => 'required|string|max:100',
            'name' => 'required|string|max:255',
            'category_id' => 'required|string|max:100',
            'price' => 'nullable|numeric|min:0',
            'unit' => 'nullable|string|max:100',
            'dimensions' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:2000',
            'color_name' => 'nullable|array',
        ]);

        try {
            $prodId = $this->products->addProductFromPost(
                $this->productPost($request),
                $this->adminUsername($request),
            );
        } catch (\Throwable $e) {
            throw ValidationException::withMessages(['code' => $e->getMessage()]);
        }

        return redirect('/admin/products')->with('success', "Product {$prodId} created.");
    }

    public function editProduct(Request $request, string $id)
    {
        $found = $this->products->findProductForEdit($id);

        if (! $found) {
            return redirect('/admin/products')->with('error', 'Product not found.');
        }

        $prod = $found['prod'];
        $imagesByColor = $this->products->getProductImagesByCode($prod['code'] ?? '');
        $imageUrls = [];
        foreach ($imagesByColor as $colorId => $filename) {
            $imageUrls[$colorId] = $this->products->resolvePublicImageUrl($filename);
        }

        return Inertia::render('Admin/Products/Edit', [
            'product' => $prod,
            'categories' => $this->products->getCatalog()['CATEGORIES'],
            'isOverride' => $found['is_override'],
            'canEditPricing' => $this->isSuperAdmin($request),
            'canDelete' => $this->isSuperAdmin($request)
                && in_array($prod['id'] ?? '', $this->products->getDbProductIds(), true),
            'images' => $imageUrls,
        ]);
    }

    public function updateProduct(Request $request, string $id)
    {
        $found = $this->products->findProductForEdit($id);

        if (! $found) {
            return redirect('/admin/products')->with('error', 'Product not found.');
        }

        $request->validate([
            'name' => 'required|string|max:255',
            'unit' => 'nullable|string|max:100',
            'dimensions' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:2000',
            'color_name' => 'nullable|array',
        ]);

        try {
            $this->products->updateProductFromPost(
                $id,
                $found['prod'],
                $found['is_override'],
                $this->productPost($request),
                $this->isSuperAdmin($request),
                $this->adminUsername($request),
                [], // image uploads handled by the dedicated Images page
            );
        } catch (\Throwable $e) {
            throw ValidationException::withMessages(['name' => $e->getMessage()]);
        }

        return redirect('/admin/products')->with('success', 'Product saved.');
    }

    public function destroyProduct(Request $request, string $id)
    {
        // Route is gated by legacy.super middleware.
        $this->products->deleteProduct($id);

        return redirect('/admin/products')->with('success', 'Product removed.');
    }

    // ─────────────────────────── Users ───────────────────────────

    public function users(Request $request)
    {
        return Inertia::render('Admin/Users/Index', [
            'users' => $this->users->listUsers(),
            'roles' => defined('ROLE_LABELS') ? ROLE_LABELS : [
                'super_admin' => 'Super Admin',
                'product_editor' => 'Product Editor',
                'order_manager' => 'Order Manager',
                'driver' => 'Driver',
            ],
            'currentUserId' => $this->currentUserId($request),
        ]);
    }

    public function storeUser(Request $request)
    {
        $validated = $request->validate([
            'display_name' => 'required|string|max:255',
            'username' => 'required|email|max:255',
            'password' => 'required|string|min:8',
            'role' => 'required|in:super_admin,product_editor,order_manager,driver',
        ]);

        try {
            $this->users->createUser(
                $validated['display_name'],
                $validated['username'],
                $validated['password'],
                $validated['role'],
            );
        } catch (\Throwable $e) {
            throw ValidationException::withMessages(['username' => 'That user already exists, or the database rejected it.']);
        }

        return redirect('/admin/users')->with('success', 'User created.');
    }

    public function updateUser(Request $request, int $id)
    {
        $validated = $request->validate([
            'display_name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'role' => 'required|in:super_admin,product_editor,order_manager,driver',
            'active' => 'boolean',
            'new_password' => 'nullable|string|min:8',
        ]);

        $active = (bool) ($validated['active'] ?? false);

        if ($id === $this->currentUserId($request) && ! $active) {
            throw ValidationException::withMessages(['active' => 'You cannot deactivate your own account.']);
        }

        try {
            $this->users->updateUser($id, $validated['display_name'], $validated['email'], $validated['role'], $active);

            if (! empty($validated['new_password'])) {
                $this->users->adminSetPassword($id, $validated['new_password']);
            }
        } catch (\InvalidArgumentException $e) {
            throw ValidationException::withMessages(['email' => $e->getMessage()]);
        }

        return redirect('/admin/users')->with('success', 'User updated.');
    }

    public function toggleUserActive(Request $request, int $id)
    {
        if ($id === $this->currentUserId($request)) {
            return redirect('/admin/users')->with('error', 'You cannot deactivate your own account.');
        }

        $user = $this->users->findById($id);
        if (! $user) {
            return redirect('/admin/users')->with('error', 'User not found.');
        }

        $this->users->setActive($id, ! (bool) ($user['active'] ?? false));

        return redirect('/admin/users')->with('success', 'User updated.');
    }

    // ─────────────────────────── Images ───────────────────────────

    public function images(Request $request)
    {
        $products = $this->products->getMergedProducts();
        $imagesByCode = $this->products->getProductImages();

        // Resolve raw filenames to public URLs, keyed by product code then colour id.
        $imageUrls = [];
        foreach ($imagesByCode as $code => $byColor) {
            foreach ($byColor as $colorId => $filename) {
                $imageUrls[$code][$colorId] = $this->products->resolvePublicImageUrl($filename);
            }
        }

        $grid = array_map(fn ($p) => [
            'id' => $p['id'],
            'code' => $p['code'],
            'name' => $p['name'],
            'category_id' => $p['category_id'] ?? '',
            'colors' => $p['colors'] ?? [],
        ], $products);

        $withImages = 0;
        foreach ($products as $p) {
            if (! empty($imagesByCode[strtoupper($p['code'])]) || ! empty($imagesByCode[$p['code']])) {
                $withImages++;
            }
        }

        return Inertia::render('Admin/Images/Index', [
            'products' => array_values($grid),
            'imageUrls' => $imageUrls,
            'categories' => $this->products->getCatalog()['CATEGORIES'],
            'placeholder' => $this->products->placeholderImageUrl(),
            'stats' => ['with_images' => $withImages, 'total' => count($products)],
        ]);
    }

    public function uploadImage(Request $request)
    {
        $request->validate([
            'product_id' => 'required|string',
            'image' => 'required|file|image|max:8192',
        ]);

        $upload = $request->file('image');
        $legacyFile = [
            'name' => $upload->getClientOriginalName(),
            'type' => $upload->getClientMimeType(),
            'tmp_name' => $upload->getRealPath(),
            'error' => $upload->getError(),
            'size' => $upload->getSize(),
        ];

        $result = $this->products->uploadImageFromPost($request->post(), $legacyFile);

        if ($result['error']) {
            throw ValidationException::withMessages(['image' => $result['error']]);
        }

        return redirect('/admin/images')->with('success', $result['success'] ?? 'Image uploaded.');
    }

    public function deleteImage(Request $request)
    {
        $result = $this->products->deleteProductImage(
            (string) $request->input('product_code', ''),
            (string) ($request->input('color_id') ?: 'default'),
        );

        if (! $result['success']) {
            return redirect('/admin/images')->with('error', $result['error'] ?? 'Delete failed.');
        }

        return redirect('/admin/images')->with('success', 'Image removed.');
    }

    // ─────────────────────────── Settings ───────────────────────────

    public function settings()
    {
        // Never ship secret values to the browser — the form always re-collects
        // them and treats a blank submission as "keep the stored value".
        $all = $this->settings->getAll();
        $settings = $all;
        unset($settings['gmail_app_password'], $settings['google_client_secret'], $settings['smtp_password']);

        return Inertia::render('Admin/Settings/Index', [
            'settings' => $settings,
            'google_secret_set' => ($all['google_client_secret'] ?? '') !== '',
            'smtp_password_set' => (($all['smtp_password'] ?? '') !== '') || (($all['gmail_app_password'] ?? '') !== ''),
        ]);
    }

    public function saveSettings(Request $request)
    {
        $allowed = [
            'company_name', 'company_email', 'company_phone', 'company_whatsapp',
            'company_address', 'company_pin',
            'bank_transfer_details', 'bank_charge_warning_text',
            'mpesa_paybill_number', 'mpesa_account_number',
            'gmail_address', 'gmail_app_password', 'admin_notification_email',
            'smtp_host', 'smtp_port', 'smtp_encryption', 'smtp_username',
            'smtp_password', 'smtp_from_address', 'smtp_from_name',
            'google_client_id', 'google_client_secret', 'google_redirect',
        ];

        $payload = array_intersect_key($request->all(), array_flip($allowed));

        // Secret fields: an empty submission keeps the stored value rather than wiping it.
        foreach (['gmail_app_password', 'google_client_secret', 'smtp_password'] as $secret) {
            if (($payload[$secret] ?? '') === '') {
                unset($payload[$secret]);
            }
        }

        $this->settings->saveFromPost($payload);

        return redirect('/admin/settings')->with('success', 'Settings saved.');
    }

    // ─────────────────────────── Recommendations ───────────────────────────

    /**
     * Admin authoring page for the planning/recommendation engine — the client
     * (the domain expert) defines the questions customers are asked and the
     * "1 unit per N guests" quantity guides. The customer-facing wizard/chatbot
     * that consumes this config is a later phase.
     */
    public function recommendations()
    {
        $categories = $this->products->getCatalog()['CATEGORIES'];

        return Inertia::render('Admin/Recommendations/Index', [
            'config' => $this->recommendations->getConfig(),
            'categories' => array_map(fn ($c) => ['id' => $c['id'], 'name' => $c['name']], $categories),
            'serviceLines' => ['furniture', 'catering', 'sanitation', 'av'],
        ]);
    }

    public function saveRecommendations(Request $request)
    {
        $validated = $request->validate([
            'enabled' => 'nullable|boolean',
            'questions' => 'present|array',
            'questions.*.key' => 'required|string|max:60|regex:/^[a-z0-9_]+$/',
            'questions.*.label' => 'required|string|max:255',
            'questions.*.type' => 'required|in:number,boolean,select,multiselect,date,text',
            // Slide grouping for the customer wizard (questions sharing a group render together).
            'questions.*.group' => 'nullable|string|max:60',
            'questions.*.satisfies_line' => 'nullable|string|max:60',
            // Categories a boolean "Yes" / any selection pulls into the plan.
            'questions.*.include_categories' => 'nullable|array',
            'questions.*.include_categories.*' => 'string|max:100',
            // Only ask this question when another answer matches.
            'questions.*.depends_on' => 'nullable|array',
            'questions.*.depends_on.key' => 'nullable|string|max:60',
            'questions.*.depends_on.value' => 'nullable',
            'questions.*.options' => 'nullable|array',
            'questions.*.options.*.value' => 'required_with:questions.*.options|string|max:60',
            'questions.*.options.*.label' => 'required_with:questions.*.options|string|max:120',
            // Categories a specific option pulls into the plan.
            'questions.*.options.*.include_categories' => 'nullable|array',
            'questions.*.options.*.include_categories.*' => 'string|max:100',
            'category_rules' => 'present|array',
            'category_rules.*.category_id' => 'required|string|max:100',
            'category_rules.*.per_guests' => 'required|integer|min:1',
            // false = size by guests only when an answer opts the category in (not standard kit).
            'category_rules.*.baseline' => 'nullable|boolean',
            // Structure-sizing tiers (attendee count → tent width). Placeholders today.
            'sizing' => 'nullable|array',
            'sizing.note' => 'nullable|string|max:300',
            'sizing.tent_tiers' => 'nullable|array',
            'sizing.tent_tiers.*.max_guests' => 'nullable|integer|min:1',
            'sizing.tent_tiers.*.width_m' => 'nullable|integer|min:1|max:200',
            'sizing.tent_tiers.*.label' => 'nullable|string|max:120',
            // Floor area per guest by seating layout (keys match the seating_format answer).
            'sizing.densities' => 'nullable|array',
            'sizing.densities.*.layout' => 'required|string|max:60|regex:/^[a-z0-9_]+$/',
            'sizing.densities.*.label' => 'nullable|string|max:120',
            'sizing.densities.*.m2_per_guest' => 'required|numeric|min:0.1|max:50',
            // Tent spans: width, longest length available, indicative rate per m².
            'sizing.structures' => 'nullable|array',
            'sizing.structures.*.width_m' => 'required|integer|min:1|max:200',
            'sizing.structures.*.max_length_m' => 'nullable|integer|min:5|max:1000',
            'sizing.structures.*.price_per_m2' => 'nullable|numeric|min:0',
            // PA system suggested from the guest count.
            'sizing.pa_tiers' => 'nullable|array',
            'sizing.pa_tiers.*.max_guests' => 'nullable|integer|min:1',
            'sizing.pa_tiers.*.label' => 'required|string|max:120',
            'sizing.pa_tiers.*.price' => 'nullable|numeric|min:0',
        ]);

        // Drop empty depends_on blocks so an unused condition isn't persisted.
        foreach ($validated['questions'] as &$q) {
            if (empty($q['depends_on']['key'] ?? null)) {
                unset($q['depends_on']);
            }
        }
        unset($q);

        $this->recommendations->saveConfig($validated);

        return redirect('/admin/recommendations')->with('success', 'Recommendation rules saved.');
    }

    // ─────────────────────────── Chatbot ───────────────────────────

    public function chatbot()
    {
        return Inertia::render('Admin/Chatbot/Index', [
            'config' => $this->chatbot->getConfig(),
        ]);
    }

    public function saveChatbot(Request $request)
    {
        $validated = $request->validate([
            'greeting' => 'required|string|max:500',
            'quick_replies' => 'present|array',
            'quick_replies.*.label' => 'required|string|max:60',
            'quick_replies.*.intent' => 'required|in:plan,popular,categories,faq',
            'quick_replies.*.query' => 'nullable|string|max:120',
            'faqs' => 'present|array',
            'faqs.*.question' => 'required|string|max:200',
            'faqs.*.keywords' => 'present|array',
            'faqs.*.keywords.*' => 'string|max:60',
            'faqs.*.answer' => 'required|string|max:1000',
            'faqs.*.link.label' => 'nullable|string|max:60',
            'faqs.*.link.href' => 'nullable|string|max:200',
        ]);

        $this->chatbot->saveConfig($validated);

        return redirect('/admin/chatbot')->with('success', 'Assistant saved.');
    }

    // ───────────────────────── Promotions (banners) ─────────────────────────

    public function promotions()
    {
        $categories = $this->products->getCatalog()['CATEGORIES'];

        return Inertia::render('Admin/Promotions/Index', [
            'config' => $this->promoBanners->getConfig(),
            'discountConfig' => $this->promotions->getConfig(),
            'addonConfig' => $this->addonTips->getConfig(),
            'tones' => PromoBannerService::TONES,
            'icons' => PromoBannerService::ICONS,
            'categories' => array_map(fn ($c) => ['id' => $c['id'], 'name' => $c['name']], $categories),
            'serviceLines' => ['furniture', 'catering', 'sanitation', 'av'],
        ]);
    }

    public function savePromotions(Request $request)
    {
        $validated = $request->validate([
            'banners' => 'present|array',
            'banners.*.message' => 'required|string|max:200',
            'banners.*.tone' => 'required|in:' . implode(',', PromoBannerService::TONES),
            'banners.*.icon' => 'nullable|in:' . implode(',', PromoBannerService::ICONS),
            'banners.*.link_text' => 'nullable|string|max:60',
            'banners.*.link_url' => 'nullable|string|max:300',
            'banners.*.active' => 'nullable|boolean',
            'banners.*.starts_at' => 'nullable|date',
            'banners.*.ends_at' => 'nullable|date',

            'promotions' => 'present|array',
            'promotions.*.name' => 'required|string|max:120',
            'promotions.*.code' => 'nullable|string|max:60|regex:/^[A-Za-z0-9_-]*$/',
            'promotions.*.type' => 'required|in:percent,fixed',
            'promotions.*.value' => 'required|numeric|min:0',
            'promotions.*.scope' => 'required|in:all,line,category',
            'promotions.*.scope_values' => 'nullable|array',
            'promotions.*.scope_values.*' => 'string|max:100',
            'promotions.*.min_subtotal' => 'nullable|numeric|min:0',
            'promotions.*.active' => 'nullable|boolean',
            'promotions.*.starts_at' => 'nullable|date',
            'promotions.*.ends_at' => 'nullable|date',

            'addon_tips' => 'nullable|array',
            'addon_tips.*.message' => 'required|string|max:160',
            'addon_tips.*.line' => 'nullable|in:' . implode(',', AddonTipService::LINES),
            'addon_tips.*.icon' => 'nullable|in:' . implode(',', PromoBannerService::ICONS),
            'addon_tips.*.link_text' => 'nullable|string|max:60',
            'addon_tips.*.link_url' => 'nullable|string|max:300',
            'addon_tips.*.active' => 'nullable|boolean',
        ]);

        $this->promoBanners->saveConfig(['banners' => $validated['banners']]);
        $this->promotions->saveConfig(['promotions' => $validated['promotions']]);
        // Only overwrite the add-on tips when the request actually carried the
        // field — a banner-only save (older admin UI, or a test that posts only
        // banners) must not wipe the admin's existing tips.
        if (array_key_exists('addon_tips', $validated)) {
            $this->addonTips->saveConfig(['tips' => $validated['addon_tips'] ?? []]);
        }

        return redirect('/admin/promotions')->with('success', 'Promotions saved.');
    }

    // ─────────────────────────── Helpers ───────────────────────────

    /**
     * Build the $post array the ProductService expects. `is_poa` is only
     * present when true because the service checks it with isset().
     *
     * @return array<string, mixed>
     */
    private function productPost(Request $request): array
    {
        $post = [
            'code' => $request->input('code', ''),
            'name' => $request->input('name', ''),
            'category_id' => $request->input('category_id', ''),
            'price' => $request->input('price', 0),
            'currency' => 'KSh', // brief §7: KSh, not Ksh/KES
            'unit' => $request->input('unit', 'per item'),
            'dimensions' => $request->input('dimensions', ''),
            'description' => $request->input('description', ''),
            // Parallel arrays — the service trims/skips empty names while keeping
            // color_id[$i] aligned, so don't filter one without the other.
            'color_name' => array_values((array) $request->input('color_name', [])),
            'color_id' => array_values((array) $request->input('color_id', [])),
        ];

        if ($request->boolean('is_poa')) {
            $post['is_poa'] = true;
        }

        return $post;
    }

    private function isSuperAdmin(Request $request): bool
    {
        return $request->session()->get('admin_user.role') === 'super_admin';
    }

    private function adminUsername(Request $request): string
    {
        return (string) $request->session()->get('admin_user.username', 'admin');
    }

    private function currentUserId(Request $request): int
    {
        return (int) $request->session()->get('admin_user.id', 0);
    }

    /**
     * @return array{total: int, pending: int, approved: int, revenue: float}
     */
    private function orderStats(): array
    {
        $byStatus = DB::table('orders')
            ->select('status', DB::raw('COUNT(*) as cnt'))
            ->groupBy('status')
            ->pluck('cnt', 'status');

        return [
            'total' => (int) DB::table('orders')->count(),
            'pending' => (int) ($byStatus['Pending'] ?? 0),
            'approved' => (int) ($byStatus['Approved'] ?? 0),
            'revenue' => (float) (DB::table('orders')->sum('total') ?: 0),
        ];
    }
}
