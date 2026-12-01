<?php

namespace Tests\Feature;

use App\Models\AdminUser;
use App\Models\Order;
use App\Models\OrderLocation;
use App\Models\User;
use App\Services\DeliveryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Phase4DeliveryTest extends TestCase
{
    use RefreshDatabase;

    private function makeDriver(string $name = 'Dan Driver'): AdminUser
    {
        return AdminUser::create([
            'username' => strtolower(str_replace(' ', '.', $name)) . '@silversky.test',
            'password_hash' => password_hash('secret123', PASSWORD_DEFAULT),
            'display_name' => $name,
            'role' => 'driver',
            'active' => true,
            'created_at' => now()->format('Y-m-d H:i:s'),
        ]);
    }

    private function makeOrder(User $user, array $overrides = []): Order
    {
        return Order::create(array_merge([
            'id' => 'ORD-' . uniqid(),
            'user_id' => $user->id,
            'event_slug' => 'furniture',
            'company_name' => 'Acme Events',
            'contact_name' => 'Jane',
            'email' => 'jane@example.com',
            'delivery_site' => 'KICC, Nairobi',
            'transport_mode' => 'delivery',
            'payment_method' => 'invoice',
            'subtotal' => 1000,
            'vat' => 160,
            'total' => 1160,
            'status' => 'Approved',
            'created_at' => now()->format('Y-m-d H:i:s'),
            'updated_at' => now()->format('Y-m-d H:i:s'),
        ], $overrides));
    }

    private function driverSession(AdminUser $driver): array
    {
        return ['admin_user' => ['id' => $driver->id, 'username' => $driver->username, 'display_name' => $driver->display_name, 'role' => 'driver']];
    }

    public function test_assigning_a_driver_bumps_a_pending_delivery_to_assigned(): void
    {
        $user = User::factory()->create();
        $driver = $this->makeDriver();
        $order = $this->makeOrder($user);

        app(DeliveryService::class)->assignDriver($order->id, $driver->id);

        $order->refresh();
        $this->assertSame($driver->id, (int) $order->driver_id);
        $this->assertSame('assigned', $order->delivery_status);
    }

    public function test_set_status_rejects_a_status_outside_the_transport_flow(): void
    {
        $user = User::factory()->create();
        $order = $this->makeOrder($user, ['transport_mode' => 'self_pickup']);

        // 'en_route' belongs to the delivery flow, not self_pickup.
        $this->expectException(\InvalidArgumentException::class);
        app(DeliveryService::class)->setStatus($order->id, 'en_route');
    }

    public function test_feed_reports_route_and_current_position(): void
    {
        $user = User::factory()->create();
        $order = $this->makeOrder($user);
        $svc = app(DeliveryService::class);

        $svc->recordLocation($order->id, -1.30, 36.80);
        $svc->recordLocation($order->id, -1.29, 36.81);

        $feed = $svc->feed($order->fresh());
        $this->assertCount(2, $feed['route']);
        $this->assertEqualsWithDelta(-1.29, $feed['current']['lat'], 0.0001);
        $this->assertEqualsWithDelta(36.81, $feed['current']['lng'], 0.0001);
    }

    public function test_driver_can_post_location_for_their_order_but_not_others(): void
    {
        $user = User::factory()->create();
        $driver = $this->makeDriver();
        $other = $this->makeDriver('Otto Other');
        $order = $this->makeOrder($user, ['driver_id' => $driver->id]);

        $this->withSession($this->driverSession($driver))
            ->postJson("/admin/driver/orders/{$order->id}/location", ['lat' => -1.3, 'lng' => 36.8])
            ->assertOk()
            ->assertJson(['ok' => true]);

        $this->assertDatabaseCount('order_locations', 1);

        // A different driver may not post to this order.
        $this->withSession($this->driverSession($other))
            ->postJson("/admin/driver/orders/{$order->id}/location", ['lat' => -1.3, 'lng' => 36.8])
            ->assertForbidden();

        $this->assertDatabaseCount('order_locations', 1);
    }

    public function test_customer_track_feed_is_scoped_to_the_owner(): void
    {
        $owner = User::factory()->create();
        $stranger = User::factory()->create();
        $order = $this->makeOrder($owner);
        app(DeliveryService::class)->recordLocation($order->id, -1.31, 36.79);

        $this->actingAs($owner)
            ->getJson("/account/orders/{$order->id}/track/feed")
            ->assertOk()
            ->assertJsonPath('delivery_status', 'pending')
            ->assertJsonCount(1, 'route');

        $this->actingAs($stranger)
            ->getJson("/account/orders/{$order->id}/track/feed")
            ->assertNotFound();
    }

    public function test_admin_can_assign_a_driver_via_the_order_endpoint(): void
    {
        $user = User::factory()->create();
        $driver = $this->makeDriver();
        $order = $this->makeOrder($user);

        $superSession = ['admin_user' => ['id' => 999, 'username' => 'boss', 'role' => 'super_admin']];

        $this->withSession($superSession)
            ->postJson("/admin/orders/{$order->id}/assign-driver", ['driver_id' => $driver->id])
            ->assertOk()
            ->assertJson(['ok' => true]);

        $this->assertSame($driver->id, (int) $order->fresh()->driver_id);
    }
}
