<?php

namespace App\Services;

use App\Models\AdminUser;
use App\Models\Order;
use App\Models\OrderLocation;

/**
 * Delivery / live-tracking logic shared by the driver dashboard, the admin
 * assignment controls, and the customer tracking page. Drivers reuse the
 * admin_users table (role `driver`); a driver's reported GPS points are stored
 * as an order_locations breadcrumb — the last point is their current position.
 */
class DeliveryService
{
    /**
     * Active drivers for the assignment dropdown.
     *
     * @return array<int, array{id:int, name:string}>
     */
    public function driverList(): array
    {
        return AdminUser::query()
            ->where('active', true)
            ->whereIn('role', ['driver', 'super_admin'])
            ->orderBy('display_name')
            ->get()
            ->map(fn (AdminUser $u) => [
                'id' => (int) $u->id,
                'name' => $u->display_name ?: $u->username,
            ])
            ->all();
    }

    /**
     * Assign (or clear) a driver. Assigning nudges a still-pending order into the
     * first active step of its flow so the customer sees progress immediately.
     */
    public function assignDriver(string $orderId, ?int $driverId): Order
    {
        $order = $this->order($orderId);
        $order->driver_id = $driverId;

        if ($driverId && in_array($order->delivery_status, [null, '', 'pending'], true)) {
            $flow = Order::deliveryFlowFor($order->transport_mode);
            $order->delivery_status = $flow[1] ?? 'pending';
        }

        $order->save();

        return $order;
    }

    /**
     * Advance/set the delivery status. Only statuses valid for the order's
     * transport mode are accepted.
     */
    public function setStatus(string $orderId, string $status): Order
    {
        $order = $this->order($orderId);
        $flow = Order::deliveryFlowFor($order->transport_mode);

        if (! in_array($status, $flow, true)) {
            throw new \InvalidArgumentException('Invalid delivery status for this order.');
        }

        $order->delivery_status = $status;

        // Completing the delivery (delivered) or collection (collected) is what
        // fulfils the order — not payment verification. Never override a cancelled order.
        if (in_array($status, Order::DELIVERY_TERMINAL, true) && $order->status !== 'Cancelled') {
            $order->status = 'Fulfilled';
        }

        $order->save();

        return $order;
    }

    /**
     * Record a GPS breadcrumb for an order.
     */
    public function recordLocation(string $orderId, float $lat, float $lng): OrderLocation
    {
        return OrderLocation::create([
            'order_id' => $orderId,
            'lat' => $lat,
            'lng' => $lng,
            'recorded_at' => now()->format('Y-m-d H:i:s'),
        ]);
    }

    /**
     * The tracking feed for one order: status, ordered flow with labels,
     * current position, and the full route breadcrumb.
     *
     * @return array<string, mixed>
     */
    public function feed(Order $order): array
    {
        $status = $order->delivery_status ?: 'pending';
        $flow = Order::deliveryFlowFor($order->transport_mode);

        $points = $order->locations()
            ->orderBy('id')
            ->get(['lat', 'lng', 'recorded_at'])
            ->map(fn (OrderLocation $l) => [
                'lat' => (float) $l->lat,
                'lng' => (float) $l->lng,
                'at' => $l->recorded_at,
            ])
            ->all();

        return [
            'transport_mode' => $order->transport_mode,
            'delivery_status' => $status,
            'delivery_status_label' => Order::DELIVERY_STATUS_LABELS[$status] ?? ucfirst($status),
            'is_terminal' => in_array($status, Order::DELIVERY_TERMINAL, true),
            'flow' => array_map(fn ($s) => [
                'key' => $s,
                'label' => Order::DELIVERY_STATUS_LABELS[$s] ?? ucfirst($s),
            ], $flow),
            'current' => ! empty($points) ? end($points) : null,
            'route' => $points,
            'driver_name' => optional($order->driver)->display_name,
        ];
    }

    /**
     * Orders assigned to a driver, active (non-terminal) ones first.
     *
     * @return array<int, array<string, mixed>>
     */
    public function driverOrders(int $driverId): array
    {
        return Order::query()
            ->where('driver_id', $driverId)
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Order $o) => [
                'id' => $o->id,
                'custom_order_id' => $o->custom_order_id,
                'company_name' => $o->company_name,
                'contact_name' => $o->contact_name,
                'phone' => $o->phone,
                'delivery_site' => $o->delivery_site,
                'address' => $o->address,
                'transport_mode' => $o->transport_mode,
                'payment_verification_status' => $o->payment_verification_status ?: 'unverified',
                'delivery_status' => $o->delivery_status ?: 'pending',
                'delivery_status_label' => Order::DELIVERY_STATUS_LABELS[$o->delivery_status ?: 'pending'] ?? 'Pending',
                'is_terminal' => in_array($o->delivery_status, Order::DELIVERY_TERMINAL, true),
                'flow' => array_map(fn ($s) => [
                    'key' => $s,
                    'label' => Order::DELIVERY_STATUS_LABELS[$s] ?? ucfirst($s),
                ], Order::deliveryFlowFor($o->transport_mode)),
                'created_at' => $o->created_at,
            ])
            ->sortBy(fn ($o) => $o['is_terminal'] ? 1 : 0)
            ->values()
            ->all();
    }

    private function order(string $orderId): Order
    {
        $order = Order::find($orderId);

        if (! $order) {
            throw new \InvalidArgumentException('Order not found.');
        }

        return $order;
    }
}
