<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\DeliveryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Driver dashboard. A driver (admin_users role `driver`) sees the orders assigned
 * to them, advances the delivery status, and — while a trip is active — their
 * browser reports its GPS position here on a poll, building the order's route.
 */
class DriverController extends Controller
{
    public function __construct(private readonly DeliveryService $delivery) {}

    public function dashboard(Request $request)
    {
        $driverId = $this->driverId($request);

        return Inertia::render('Admin/Driver/Index', [
            'driverName' => (string) $request->session()->get('admin_user.display_name', $request->session()->get('admin_user.username', 'Driver')),
            'orders' => $this->delivery->driverOrders($driverId),
        ]);
    }

    /**
     * POST a GPS breadcrumb. Called frequently from the browser, so it returns
     * JSON rather than an Inertia redirect. Under `admin/*`, which is CSRF-exempt.
     */
    public function updateLocation(Request $request, string $id): JsonResponse
    {
        $order = $this->ownedOrder($request, $id);

        $validated = $request->validate([
            'lat' => 'required|numeric|between:-90,90',
            'lng' => 'required|numeric|between:-180,180',
        ]);

        $this->delivery->recordLocation($order->id, (float) $validated['lat'], (float) $validated['lng']);

        return response()->json(['ok' => true]);
    }

    public function advanceStatus(Request $request, string $id)
    {
        $order = $this->ownedOrder($request, $id);

        $validated = $request->validate(['delivery_status' => 'required|string|max:30']);

        try {
            $this->delivery->setStatus($order->id, $validated['delivery_status']);
        } catch (\InvalidArgumentException $e) {
            return back()->with('error', $e->getMessage());
        }

        return redirect('/admin/driver')->with('success', 'Status updated.');
    }

    private function driverId(Request $request): int
    {
        return (int) $request->session()->get('admin_user.id', 0);
    }

    /**
     * Fetch an order and ensure it belongs to the acting driver (super_admin may act on any).
     */
    private function ownedOrder(Request $request, string $id): Order
    {
        $order = Order::find($id);
        abort_if(! $order, 404);

        $role = $request->session()->get('admin_user.role', '');
        if ($role !== 'super_admin' && (int) $order->driver_id !== $this->driverId($request)) {
            abort(403, 'This order is not assigned to you.');
        }

        return $order;
    }
}
