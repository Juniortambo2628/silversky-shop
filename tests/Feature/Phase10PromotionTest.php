<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Services\PromotionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Phase10PromotionTest extends TestCase
{
    use RefreshDatabase;

    private function svc(): PromotionService
    {
        return app(PromotionService::class);
    }

    /** @return array<int, array<string, mixed>> */
    private function cart(): array
    {
        return [
            ['price' => 150, 'quantity' => 2, 'category_id' => 'furniture-chairs', 'is_poa' => false], // 300 furniture
            ['price' => 500, 'quantity' => 1, 'category_id' => 'av-audio', 'is_poa' => false],         // 500 av
            ['price' => 0, 'quantity' => 1, 'category_id' => 'catering-general', 'is_poa' => true],    // POA
        ];
    }

    public function test_percentage_applies_to_all_priced_items(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => '10% off', 'type' => 'percent', 'value' => 10, 'scope' => 'all', 'active' => true],
        ]]);

        $r = $this->svc()->compute($this->cart());
        $this->assertTrue($r['applied']);
        $this->assertEqualsWithDelta(80.0, $r['amount'], 0.001); // 10% of 800
    }

    public function test_scope_limits_eligible_items(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => 'Furniture 10%', 'type' => 'percent', 'value' => 10, 'scope' => 'line', 'scope_values' => ['furniture'], 'active' => true],
        ]]);

        $this->assertEqualsWithDelta(30.0, $this->svc()->compute($this->cart())['amount'], 0.001); // 10% of 300
    }

    public function test_fixed_amount_is_order_level_and_capped_at_eligible_subtotal(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => 'KSh 2000 off AV', 'type' => 'fixed', 'value' => 2000, 'scope' => 'category', 'scope_values' => ['av-audio'], 'active' => true],
        ]]);

        // Eligible AV subtotal is 500, so the 2000 fixed is capped at 500.
        $this->assertEqualsWithDelta(500.0, $this->svc()->compute($this->cart())['amount'], 0.001);
    }

    public function test_poa_items_are_never_discounted(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => 'Catering 50%', 'type' => 'percent', 'value' => 50, 'scope' => 'line', 'scope_values' => ['catering'], 'active' => true],
        ]]);

        $this->assertSame(0.0, $this->svc()->compute($this->cart())['amount']);
    }

    public function test_minimum_spend_gates_the_discount(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => 'Big spender', 'type' => 'percent', 'value' => 10, 'scope' => 'all', 'min_subtotal' => 1000, 'active' => true],
        ]]);

        // Order subtotal is 800 (< 1000), so nothing applies.
        $this->assertSame(0.0, $this->svc()->compute($this->cart())['amount']);
    }

    public function test_entered_code_replaces_the_automatic_offer(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => 'Auto 5%', 'type' => 'percent', 'value' => 5, 'scope' => 'all', 'active' => true],
            ['name' => 'VIP 20%', 'code' => 'VIP20', 'type' => 'percent', 'value' => 20, 'scope' => 'all', 'active' => true],
        ]]);

        $this->assertEqualsWithDelta(40.0, $this->svc()->compute($this->cart())['amount'], 0.001);          // auto 5% of 800
        $this->assertEqualsWithDelta(160.0, $this->svc()->compute($this->cart(), 'vip20')['amount'], 0.001); // code 20% of 800 (case-insensitive)
    }

    public function test_invalid_code_returns_an_error_and_no_discount(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => 'Auto 5%', 'type' => 'percent', 'value' => 5, 'scope' => 'all', 'active' => true],
        ]]);

        $r = $this->svc()->compute($this->cart(), 'NOPE');
        $this->assertFalse($r['applied']);
        $this->assertSame(0.0, $r['amount']);
        $this->assertNotNull($r['error']);
    }

    public function test_inactive_promotion_is_ignored(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => 'Off', 'type' => 'percent', 'value' => 10, 'scope' => 'all', 'active' => false],
        ]]);

        $this->assertSame(0.0, $this->svc()->compute($this->cart())['amount']);
    }

    public function test_checkout_applies_discount_before_vat_and_persists_it(): void
    {
        $this->svc()->saveConfig(['promotions' => [
            ['name' => 'Launch 10%', 'type' => 'percent', 'value' => 10, 'scope' => 'all', 'active' => true],
        ]]);

        $this->post('/checkout', [
            'company_name' => 'Acme', 'contact_name' => 'Jane', 'email' => 'jane@example.com', 'phone' => '0700000000',
            'delivery_site' => 'KICC', 'event_date' => '2026-12-20', 'event_type' => 'Conference', 'guest_count' => 200, 'transport_mode' => 'delivery', 'payment_method' => 'invoice',
            'items' => [[
                'product_id' => 'CH001', 'product_name' => 'BANQUET CHAIRS', 'product_code' => 'SSE-CH001',
                'category_id' => 'furniture-chairs', 'quantity' => 2, 'unit_price' => 150,
            ]],
            'password' => 'password-123', 'password_confirmation' => 'password-123',
        ]);

        $order = Order::latest('created_at')->first();
        $this->assertNotNull($order);
        // Subtotal 300 gross; 10% = 30 discount; VAT 16% on 270 = 43.20; total 313.20.
        $this->assertEqualsWithDelta(300.0, (float) $order->subtotal, 0.01);
        $this->assertEqualsWithDelta(30.0, (float) $order->discount_amount, 0.01);
        $this->assertEqualsWithDelta(43.20, (float) $order->vat, 0.01);
        $this->assertEqualsWithDelta(313.20, (float) $order->total, 0.01);
        $this->assertSame('Launch 10%', $order->discount_label);
    }
}
