<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\AdminOrderService;
use App\Services\OrderService;
use App\Services\ProductService;
use App\Services\SettingsService;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * Storefront checkout (Inertia).
 *
 * Silversky ships a single shared cart/checkout/invoice across all four service
 * lines (brief §2). Checkout requires an account — created inline here for guests —
 * because orders.user_id is NOT NULL (brief §3/§4). Checkout is a quote request:
 * the customer doesn't pick a payment method or see payment details — those come
 * with the pro forma / invoice once the quote is confirmed (5 Oct review). The
 * order records the default method (Invoice / Bank Transfer) until then.
 */
class CheckoutController extends Controller
{
    private const VALID_SERVICE_LINES = ['catering', 'sanitation', 'av', 'furniture'];

    public function __construct(
        private readonly OrderService $orders,
        private readonly AdminOrderService $adminOrders,
        private readonly SettingsService $settings,
        private readonly \App\Services\PromotionService $promotions,
        private readonly ProductService $products,
    ) {}

    /**
     * Render the checkout form.
     */
    public function show(Request $request)
    {
        $settings = $this->settings->getAll();
        $user = Auth::user();

        return Inertia::render('Checkout', [
            'vatRate' => (float) ($settings['vat_rate'] ?? 16),
            'prefill' => $user ? [
                'contact_name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone ?? '',
            ] : null,
            'savedLocations' => $user
                ? \App\Models\SavedLocation::query()
                    ->where('user_id', $user->id)
                    ->orderByDesc('updated_at')
                    ->get(['id', 'label', 'address', 'landmark', 'lat', 'lng'])
                : [],
            'isAuthenticated' => (bool) $user,
        ]);
    }

    /**
     * Create the account (if needed) and persist the order.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'company_name' => 'required|string|max:255',
            'contact_name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'phone' => 'required|string|max:50',
            'address' => 'nullable|string|max:1000',
            'tax_id' => 'nullable|string|max:100',
            'delivery_site' => 'required|string|max:255',
            'delivery_lat' => 'nullable|numeric|between:-90,90',
            'delivery_lng' => 'nullable|numeric|between:-180,180',
            'delivery_landmark' => 'nullable|string|max:255',
            // Event details for the quote. Date, type and guest count are required —
            // they drive urgency, sizing and pricing (5 Oct review); the rest are
            // optional and render as "N/A" on the quote when left blank.
            'event_date' => 'required|date',
            'event_end_date' => 'nullable|date|after_or_equal:event_date',
            'delivery_day' => 'nullable|date',
            'event_type' => 'required|string|max:120',
            'guest_count' => 'required|integer|min:1|max:1000000',
            'event_theme' => 'nullable|string|max:120',
            'setup_time' => 'nullable|string|max:120',
            'save_location' => 'nullable|boolean',
            'save_location_label' => 'nullable|string|max:100',
            'promo_code' => 'nullable|string|max:60',
            'transport_mode' => 'required|in:delivery,self_pickup',
            'special_instructions' => 'nullable|string|max:2000',
            'payment_method' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required',
            'items.*.product_name' => 'required|string|max:255',
            'items.*.product_code' => 'nullable|string|max:100',
            'items.*.category_id' => 'nullable|string|max:100',
            'items.*.color_id' => 'nullable|string|max:100',
            'items.*.color_name' => 'nullable|string|max:100',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.unit_price' => 'required|numeric|min:0',
            'password' => [Rule::requiredIf(! Auth::check()), 'nullable', 'confirmed', Password::defaults()],
        ]);

        $settings = $this->settings->getAll();

        // No method is chosen at the quote stage, so record the default. One sent anyway
        // (older clients) is still checked against what's offered (M-Pesa hides itself
        // when unconfigured), so a stale/tampered client can't select a hidden method.
        $validated['payment_method'] = ($validated['payment_method'] ?? null)
            ?: (defined('DEFAULT_PAYMENT_METHOD') ? DEFAULT_PAYMENT_METHOD : 'invoice');
        $allowedMethods = array_column($this->availablePaymentMethods($settings), 'key');
        if (! in_array($validated['payment_method'], $allowedMethods, true)) {
            throw ValidationException::withMessages([
                'payment_method' => 'That payment method is not available. Please choose another.',
            ]);
        }

        $user = $this->resolveUser($validated);

        // Derive the primary service line from the first cart item's category.
        $eventSlug = $this->deriveServiceLine($validated['items']);

        // Recompute money server-side — never trust client totals or prices. Each line
        // is priced from the live catalogue (admin overrides included); POA items and
        // lines the catalogue doesn't know (e.g. a suggested tent) go on as quote lines.
        $catalogue = $this->catalogueIndex();
        $items = [];
        $subtotal = 0.0;
        foreach ($validated['items'] as $it) {
            $product = $catalogue[(string) $it['product_id']] ?? $catalogue[(string) ($it['product_code'] ?? '')] ?? null;
            $unitPrice = ($product && empty($product['is_poa'])) ? (float) ($product['price'] ?? 0) : 0.0;
            $lineTotal = $unitPrice * (int) $it['quantity'];
            $subtotal += $lineTotal;
            $items[] = [
                'product_id' => $it['product_id'],
                'product_name' => $product['name'] ?? $it['product_name'],
                'product_code' => $product['code'] ?? ($it['product_code'] ?? ''),
                'category_id' => $product['category_id'] ?? ($it['category_id'] ?? ''),
                'color_id' => $it['color_id'] ?? '',
                'color_name' => $it['color_name'] ?? '',
                'quantity' => (int) $it['quantity'],
                'unit_price' => $unitPrice,
                'total_price' => $lineTotal,
            ];
        }

        $config = array_merge($settings, ['vat_rate' => (float) ($settings['vat_rate'] ?? 16)]);

        // Apply a promotion/promo code BEFORE VAT (confirmed rule). Recomputed here
        // server-side from the cart — the client's preview is never trusted.
        $promoItems = array_map(fn ($it) => [
            'price' => $it['unit_price'],
            'quantity' => $it['quantity'],
            'category_id' => $it['category_id'],
            'is_poa' => $it['unit_price'] <= 0,
        ], $items);
        $discount = $this->promotions->compute($promoItems, $validated['promo_code'] ?? null);
        $discountAmount = min($discount['amount'], $subtotal);

        $discountedSubtotal = max(0.0, $subtotal - $discountAmount);
        $vat = $discountedSubtotal * $config['vat_rate'] / 100;
        $total = $discountedSubtotal + $vat;

        $orderId = $this->orders->create([
            'user_id' => $user->id,
            'event_slug' => $eventSlug,
            'company_name' => $validated['company_name'],
            'contact_name' => $validated['contact_name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'address' => $validated['address'] ?? '',
            'tax_id' => $validated['tax_id'] ?? '',
            'delivery_site' => $validated['delivery_site'],
            'delivery_lat' => $validated['delivery_lat'] ?? null,
            'delivery_lng' => $validated['delivery_lng'] ?? null,
            'delivery_landmark' => $validated['delivery_landmark'] ?? null,
            'event_date' => $validated['event_date'],
            'event_end_date' => $validated['event_end_date'] ?? null,
            'delivery_day' => $validated['delivery_day'] ?? null,
            'event_type' => $validated['event_type'] ?? null,
            'guest_count' => $validated['guest_count'] ?? null,
            'event_theme' => $validated['event_theme'] ?? null,
            'setup_time' => $validated['setup_time'] ?? null,
            'transport_mode' => $validated['transport_mode'],
            'special_instructions' => $validated['special_instructions'] ?? '',
            'payment_method' => $validated['payment_method'],
            'items' => $items,
            'subtotal' => $subtotal,
            'discount_amount' => $discountAmount,
            'discount_code' => $discount['code'] ?? null,
            'discount_label' => $discount['applied'] ? $discount['label'] : null,
            'vat' => $vat,
            'total' => $total,
        ], $config);

        // Optionally keep this venue on the customer's profile for next time.
        if (! empty($validated['save_location'])) {
            \App\Models\SavedLocation::create([
                'user_id' => $user->id,
                'label' => trim($validated['save_location_label'] ?? '') ?: ($validated['delivery_site'] ?: 'Saved venue'),
                'address' => $validated['delivery_site'],
                'landmark' => $validated['delivery_landmark'] ?? null,
                'lat' => $validated['delivery_lat'] ?? null,
                'lng' => $validated['delivery_lng'] ?? null,
            ]);
        }

        return redirect()->route('checkout.confirmation', ['id' => $orderId]);
    }

    /**
     * Live discount preview for the checkout summary. Authoritative recompute still
     * happens in store(); this only drives what the customer sees before submitting.
     */
    public function previewPromo(Request $request)
    {
        $data = $request->validate([
            'promo_code' => 'nullable|string|max:60',
            'items' => 'present|array',
            'items.*.unit_price' => 'required|numeric',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.category_id' => 'nullable|string|max:100',
        ]);

        $items = array_map(fn ($it) => [
            'price' => (float) $it['unit_price'],
            'quantity' => (int) $it['quantity'],
            'category_id' => $it['category_id'] ?? '',
            'is_poa' => (float) $it['unit_price'] <= 0,
        ], $data['items']);

        $result = $this->promotions->compute($items, $data['promo_code'] ?? null);

        return response()->json([
            'amount' => $result['amount'],
            'label' => $result['label'],
            'applied' => $result['applied'],
            'error' => $result['error'],
        ]);
    }

    /**
     * Order confirmation page: next steps + summary. No payment details — they
     * belong on the pro forma / invoice, not the initial quote.
     */
    public function confirmation(string $id)
    {
        $data = $this->adminOrders->findOrderWithItems($id);

        if (! $data) {
            abort(404);
        }

        return Inertia::render('OrderConfirmation', [
            'order' => $data['order'],
            'items' => $data['items'],
        ]);
    }

    /**
     * Merged catalogue keyed by both product id and code, for pricing cart lines.
     *
     * @return array<string, array<string, mixed>>
     */
    private function catalogueIndex(): array
    {
        $index = [];
        foreach ($this->products->getMergedProducts() as $p) {
            foreach ([$p['id'] ?? null, $p['code'] ?? null] as $key) {
                if ($key !== null && $key !== '') {
                    $index[(string) $key] = $p;
                }
            }
        }

        return $index;
    }

    /**
     * Payment methods offered right now. M-Pesa hides itself when its Settings
     * fields are empty rather than showing blank paybill details (brief §10).
     *
     * @param  array<string, string>  $settings
     * @return list<array{key: string, name: string, description: string, requires_reference: bool}>
     */
    private function availablePaymentMethods(array $settings): array
    {
        $methods = defined('PAYMENT_METHODS') ? PAYMENT_METHODS : [];
        $available = [];

        foreach ($methods as $key => $m) {
            if ($key === 'mpesa' && empty($settings['mpesa_paybill_number'] ?? '')) {
                continue;
            }
            $available[] = [
                'key' => $key,
                'name' => $m['name'],
                'description' => $m['description'],
                'requires_reference' => (bool) ($m['requires_reference'] ?? false),
            ];
        }

        return $available;
    }

    /**
     * Use the authenticated user, or create one inline. An existing email with no
     * session must sign in first — we never silently attach an order to it.
     *
     * @param  array<string, mixed>  $validated
     */
    private function resolveUser(array $validated): User
    {
        if (Auth::check()) {
            return Auth::user();
        }

        if (User::where('email', $validated['email'])->exists()) {
            throw ValidationException::withMessages([
                'email' => 'An account with this email already exists. Please sign in to continue.',
            ]);
        }

        $user = User::create([
            'name' => $validated['contact_name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'password' => Hash::make($validated['password']),
        ]);

        // Send the verification email. Non-blocking: the order still proceeds; the
        // customer just sees a "verify your email" prompt in their account afterwards.
        event(new Registered($user));

        Auth::login($user);

        return $user;
    }

    /**
     * @param  list<array<string, mixed>>  $items
     */
    private function deriveServiceLine(array $items): string
    {
        $firstCat = strtolower((string) ($items[0]['category_id'] ?? ''));

        foreach (self::VALID_SERVICE_LINES as $slug) {
            if ($firstCat === $slug || str_starts_with($firstCat, $slug . '-')) {
                return $slug;
            }
        }

        return 'furniture';
    }
}
