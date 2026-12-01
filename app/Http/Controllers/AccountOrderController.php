<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\RendersLegacyViews;
use App\Models\Order;
use App\Services\AdminOrderService;
use App\Services\DeliveryService;
use App\Services\SettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * Customer-facing "My Orders" — authenticated order tracking, detail, invoice
 * download, and payment-reference submission.
 *
 * Every query is scoped to `auth()->id()` via user_id, never email.
 */
class AccountOrderController extends Controller
{
    use RendersLegacyViews;

    public function __construct(
        private readonly AdminOrderService $adminOrders,
        private readonly SettingsService $settings,
        private readonly DeliveryService $delivery,
    ) {}

    /**
     * GET /account/orders — paginated list of the customer's orders.
     */
    public function index(Request $request)
    {
        $user = Auth::user();
        $statusFilter = $request->query('status', '');
        $page = max(1, (int) $request->query('page', 1));
        $perPage = 12;

        $query = Order::where('user_id', $user->id);

        if ($statusFilter && in_array($statusFilter, Order::STATUSES, true)) {
            $query->where('status', $statusFilter);
        }

        $query->orderByDesc('created_at');

        $total = $query->count();
        $totalPages = max(1, (int) ceil($total / $perPage));
        $page = min($page, $totalPages);

        $orders = $query
            ->with('items')
            ->skip(($page - 1) * $perPage)
            ->take($perPage)
            ->get()
            ->map(function (Order $order) {
                return [
                    'id'                          => $order->id,
                    'custom_order_id'             => $order->custom_order_id,
                    'company_name'                => $order->company_name,
                    'contact_name'                => $order->contact_name,
                    'delivery_site'               => $order->delivery_site,
                    'status'                      => $order->status,
                    'payment_method'              => $order->payment_method,
                    'payment_verification_status' => $order->payment_verification_status ?? 'unverified',
                    'subtotal'                    => (float) $order->subtotal,
                    'vat'                         => (float) $order->vat,
                    'total'                       => (float) $order->total,
                    'item_count'                  => $order->items->count(),
                    'created_at'                  => $order->created_at,
                ];
            })
            ->all();

        // Quick stats for the header
        $stats = [
            'total_orders'   => Order::where('user_id', $user->id)->count(),
            'total_spent'    => (float) Order::where('user_id', $user->id)->sum('total'),
            'pending_count'  => Order::where('user_id', $user->id)->where('status', 'Pending')->count(),
            'fulfilled_count' => Order::where('user_id', $user->id)->where('status', 'Fulfilled')->count(),
        ];

        return Inertia::render('Account/Orders', [
            'orders'       => $orders,
            'stats'        => $stats,
            'statuses'     => Order::STATUSES,
            'statusFilter' => $statusFilter ?: null,
            'pagination'   => [
                'page'       => $page,
                'perPage'    => $perPage,
                'total'      => $total,
                'totalPages' => $totalPages,
            ],
        ]);
    }

    /**
     * GET /account/orders/{id} — single order detail.
     */
    public function show(string $id)
    {
        $order = $this->findOwnedOrder($id);

        if (! $order) {
            abort(404);
        }

        $items = $order->items->map(fn ($item) => $item->toArray())->all();
        $settings = $this->settings->getAll();

        // A Pending order is still a quote request: payment details only appear once
        // staff confirm it (Approved → pro forma / Invoiced).
        $confirmed = in_array($order->status, ['Approved', 'Invoiced', 'Fulfilled'], true);

        return Inertia::render('Account/OrderDetail', [
            'order'   => $order->toArray(),
            'items'   => $items,
            'payment' => $confirmed ? [
                'bank_details'  => $settings['bank_transfer_details'] ?? '',
                'mpesa_paybill' => $settings['mpesa_paybill_number'] ?? '',
                'mpesa_account' => $settings['mpesa_account_number'] ?? '',
            ] : [],
        ]);
    }

    /**
     * GET /account/orders/{id}/track — live delivery tracking page.
     */
    public function track(string $id)
    {
        $order = $this->findOwnedOrder($id);

        if (! $order) {
            abort(404);
        }

        return Inertia::render('Account/Track', [
            'order' => [
                'id' => $order->id,
                'custom_order_id' => $order->custom_order_id,
                'company_name' => $order->company_name,
                'delivery_site' => $order->delivery_site,
                'address' => $order->address,
                'transport_mode' => $order->transport_mode,
                'status' => $order->status,
            ],
            'feed' => $this->delivery->feed($order),
        ]);
    }

    /**
     * GET /account/orders/{id}/track/feed — JSON tracking feed for polling.
     */
    public function trackFeed(string $id): JsonResponse
    {
        $order = $this->findOwnedOrder($id);

        if (! $order) {
            abort(404);
        }

        return response()->json($this->delivery->feed($order));
    }

    /**
     * GET /account/orders/{id}/invoice — download the invoice PDF.
     */
    public function downloadInvoice(string $id)
    {
        $order = $this->findOwnedOrder($id);

        if (! $order) {
            abort(404);
        }

        $pdf = $this->adminOrders->generateInvoicePdf($order->id);

        if (! $pdf) {
            abort(404, 'Invoice could not be generated.');
        }

        $filename = 'Invoice-' . ($order->custom_order_id ?? $order->id) . '.pdf';

        $this->sendPdfResponse($pdf, $filename);
    }

    /**
     * POST /account/orders/{id}/payment-reference — submit client payment ref.
     */
    public function submitPaymentReference(string $id, Request $request)
    {
        $order = $this->findOwnedOrder($id);

        if (! $order) {
            abort(404);
        }

        // Only allow submission for orders that are awaiting payment
        if (! in_array($order->status, ['Pending', 'Approved', 'Invoiced'], true)) {
            return back()->with('error', 'Payment references can only be submitted for pending or invoiced orders.');
        }

        // Don't allow resubmission if already verified
        if (($order->payment_verification_status ?? 'unverified') === 'verified') {
            return back()->with('error', 'Payment for this order has already been verified.');
        }

        $validated = $request->validate([
            'payment_reference' => 'required|string|max:255',
        ]);

        $this->adminOrders->updateClientPaymentReference($order->id, $validated['payment_reference']);

        return back()->with('success', 'Payment reference submitted successfully. We will verify it shortly.');
    }

    /**
     * Find an order that belongs to the authenticated user.
     * Looks up by primary id first, then custom_order_id.
     */
    private function findOwnedOrder(string $id): ?Order
    {
        $userId = Auth::id();

        $order = Order::with('items')
            ->where('user_id', $userId)
            ->where('id', $id)
            ->first();

        if (! $order) {
            $order = Order::with('items')
                ->where('user_id', $userId)
                ->where('custom_order_id', $id)
                ->first();
        }

        return $order;
    }
}
