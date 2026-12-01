<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use App\Services\AdminOrderService;
use App\Services\DeliveryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * The corrected order lifecycle: payment verification is a precondition for
 * dispatch (it does NOT fulfil the order); fulfilment happens only when the
 * delivery is completed / collected.
 */
class Phase6WorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake(); // verifyPayment sends a confirmation email
    }

    private function makeOrder(array $overrides = []): Order
    {
        $user = User::factory()->create();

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
            'subtotal' => 1000, 'vat' => 160, 'total' => 1160,
            'status' => 'Pending',
            'created_at' => now()->format('Y-m-d H:i:s'),
            'updated_at' => now()->format('Y-m-d H:i:s'),
        ], $overrides));
    }

    public function test_verifying_payment_does_not_fulfil_the_order(): void
    {
        $order = $this->makeOrder(['status' => 'Pending']);

        app(AdminOrderService::class)->verifyPayment($order->id, 'verified', 'admin');

        $order->refresh();
        $this->assertSame('verified', $order->payment_verification_status);
        // Cleared for dispatch, but NOT fulfilled.
        $this->assertSame('Approved', $order->status);
        $this->assertNotSame('Fulfilled', $order->status);
    }

    public function test_verifying_payment_does_not_downgrade_a_later_status(): void
    {
        $order = $this->makeOrder(['status' => 'Invoiced']);

        app(AdminOrderService::class)->verifyPayment($order->id, 'verified', 'admin');

        // An already-advanced order keeps its status (no forced Approved/Fulfilled).
        $this->assertSame('Invoiced', $order->refresh()->status);
    }

    public function test_completing_delivery_fulfils_the_order(): void
    {
        $order = $this->makeOrder(['status' => 'Approved', 'delivery_status' => 'arrived']);

        app(DeliveryService::class)->setStatus($order->id, 'delivered');

        $order->refresh();
        $this->assertSame('delivered', $order->delivery_status);
        $this->assertSame('Fulfilled', $order->status);
    }

    public function test_self_pickup_collection_fulfils_the_order(): void
    {
        $order = $this->makeOrder(['transport_mode' => 'self_pickup', 'status' => 'Approved', 'delivery_status' => 'ready_for_pickup']);

        app(DeliveryService::class)->setStatus($order->id, 'collected');

        $this->assertSame('Fulfilled', $order->refresh()->status);
    }

    public function test_completing_delivery_never_revives_a_cancelled_order(): void
    {
        $order = $this->makeOrder(['status' => 'Cancelled', 'delivery_status' => 'arrived']);

        app(DeliveryService::class)->setStatus($order->id, 'delivered');

        $this->assertSame('Cancelled', $order->refresh()->status);
    }

    public function test_admin_mark_delivered_shortcut_fulfils_via_the_endpoint(): void
    {
        $order = $this->makeOrder(['status' => 'Approved']);
        $superSession = ['admin_user' => ['id' => 999, 'username' => 'boss', 'role' => 'super_admin']];

        $this->withSession($superSession)
            ->postJson("/admin/orders/{$order->id}/delivery-status", ['delivery_status' => 'delivered'])
            ->assertOk()
            ->assertJson(['ok' => true]);

        $order->refresh();
        $this->assertSame('delivered', $order->delivery_status);
        $this->assertSame('Fulfilled', $order->status);
    }
}
