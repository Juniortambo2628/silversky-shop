<?php

namespace Tests\Feature;

use App\Models\AdminProduct;
use App\Models\Order;
use App\Services\ProductService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Phase1TransportAndHelpTest extends TestCase
{
    use RefreshDatabase;

    private function checkoutPayload(array $overrides = []): array
    {
        return array_merge([
            'company_name' => 'Test Co',
            'contact_name' => 'Jane',
            'email' => 'jane@example.com',
            'phone' => '0700000000',
            'delivery_site' => 'KICC, Nairobi',
            'event_date' => '2026-12-20',
            'event_type' => 'Conference',
            'guest_count' => 200,
            'transport_mode' => 'self_pickup',
            'payment_method' => 'invoice',
            'items' => [[
                'product_id' => 'CH001',
                'product_name' => 'BANQUET CHAIRS',
                'product_code' => 'CH001',
                'category_id' => 'furniture-chairs',
                'quantity' => 2,
                'unit_price' => 150,
            ]],
            'password' => 'password-123',
            'password_confirmation' => 'password-123',
        ], $overrides);
    }

    public function test_checkout_persists_the_transport_choice(): void
    {
        $this->post('/checkout', $this->checkoutPayload(['transport_mode' => 'delivery']));

        $order = Order::latest('created_at')->first();
        $this->assertNotNull($order);
        $this->assertSame('delivery', $order->transport_mode);
    }

    public function test_transport_mode_is_required_and_validated(): void
    {
        $payload = $this->checkoutPayload();
        unset($payload['transport_mode']);

        $this->post('/checkout', $payload)->assertSessionHasErrors('transport_mode');

        $this->post('/checkout', $this->checkoutPayload(['transport_mode' => 'teleport']))
            ->assertSessionHasErrors('transport_mode');
    }

    public function test_admin_serving_info_flows_into_the_merged_catalog(): void
    {
        // An admin override carrying serving_info should surface on the merged product.
        AdminProduct::create([
            'prod_id' => 'CH001',
            'code' => 'CH001',
            'name' => 'BANQUET CHAIRS',
            'category_id' => 'furniture-chairs',
            'price' => 150,
            'is_poa' => false,
            'is_override' => true,
            'original_catalog_id' => 'CH001',
            'serving_info' => 'Seats one guest each; stacks for easy transport.',
        ]);

        $products = app(ProductService::class)->getMergedProducts();
        $ch001 = collect($products)->firstWhere('code', 'CH001');

        $this->assertNotNull($ch001);
        $this->assertSame('Seats one guest each; stacks for easy transport.', $ch001['serving_info']);
    }
}
