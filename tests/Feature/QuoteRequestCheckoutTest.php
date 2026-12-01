<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Setting;
use App\Services\ProductService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Checkout is a quote request (5 Oct review): no payment method is chosen and no
 * payment details are shown until staff confirm the order.
 */
class QuoteRequestCheckoutTest extends TestCase
{
    use RefreshDatabase;

    private function checkoutPayload(array $overrides = []): array
    {
        return array_merge([
            'company_name' => 'Acme Events',
            'contact_name' => 'Jane',
            'email' => 'jane@example.com',
            'phone' => '0700000000',
            'delivery_site' => 'KICC, Nairobi',
            'event_date' => '2026-12-20',
            'event_type' => 'Conference',
            'guest_count' => 200,
            'transport_mode' => 'delivery',
            'items' => [[
                'product_id' => 'CH001',
                'product_name' => 'BANQUET CHAIRS',
                'product_code' => 'SSE-CH001',
                'category_id' => 'furniture-chairs',
                'quantity' => 2,
                'unit_price' => 150,
            ]],
            'password' => 'password-123',
            'password_confirmation' => 'password-123',
        ], $overrides);
    }

    public function test_checkout_needs_no_payment_method_and_records_the_default(): void
    {
        $this->post('/checkout', $this->checkoutPayload())->assertSessionHasNoErrors();

        $order = Order::latest('created_at')->first();
        $this->assertNotNull($order);
        $this->assertSame('invoice', $order->payment_method);
    }

    public function test_line_prices_come_from_the_catalogue_not_the_client(): void
    {
        $this->post('/checkout', $this->checkoutPayload(['items' => [
            // Tampered: banquet chairs are KSh 150 in the catalogue.
            ['product_id' => 'CH001', 'product_name' => 'BANQUET CHAIRS', 'product_code' => 'SSE-CH001', 'category_id' => 'furniture-chairs', 'quantity' => 10, 'unit_price' => 1],
            // POA in the catalogue → quote line even if the client sends a price.
            ['product_id' => 'AVT001', 'product_name' => 'AUDIO', 'product_code' => 'SSE-AVT001', 'category_id' => 'av-audio', 'quantity' => 1, 'unit_price' => 999],
            // Not a catalogue product (e.g. a suggested tent) → quote line at 0.
            ['product_id' => 'TENT-EST', 'product_name' => 'Tent 20m × 20m', 'product_code' => '', 'category_id' => 'furniture-tents', 'quantity' => 1, 'unit_price' => 5],
        ]]))->assertSessionHasNoErrors();

        $order = Order::latest('created_at')->first();
        $lines = $order->items->keyBy('product_id');
        $this->assertEquals(150, $lines['CH001']->unit_price);
        $this->assertEquals(0, $lines['AVT001']->unit_price);
        $this->assertEquals(0, $lines['TENT-EST']->unit_price);
        $this->assertSame('Tent 20m × 20m', $lines['TENT-EST']->product_name);
        $this->assertEquals(1500, $order->subtotal);
    }

    public function test_an_unavailable_payment_method_is_still_rejected(): void
    {
        $this->post('/checkout', $this->checkoutPayload(['payment_method' => 'bitcoin']))
            ->assertSessionHasErrors('payment_method');
    }

    public function test_checkout_page_offers_no_payment_methods(): void
    {
        $this->get('/checkout')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Checkout')
                ->missing('paymentMethods'));
    }

    public function test_confirmation_shows_no_payment_details(): void
    {
        Setting::query()->updateOrCreate(['key' => 'mpesa_paybill_number'], ['value' => '123456']);
        $this->post('/checkout', $this->checkoutPayload());
        $order = Order::latest('created_at')->first();

        $this->get("/checkout/{$order->id}/confirmation")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('OrderConfirmation')
                ->missing('payment'));
    }

    public function test_account_order_hides_payment_details_until_confirmed(): void
    {
        Setting::query()->updateOrCreate(['key' => 'mpesa_paybill_number'], ['value' => '123456']);
        $this->post('/checkout', $this->checkoutPayload());
        $order = Order::latest('created_at')->first();

        // Still a quote request.
        $this->get("/account/orders/{$order->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('payment', []));

        // Confirmed by staff → payment details appear.
        $order->update(['status' => 'Approved']);
        $this->get("/account/orders/{$order->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('payment.mpesa_paybill', '123456'));
    }

    public function test_sanitation_trailers_carry_rate_card_prices(): void
    {
        $byCode = collect(app(ProductService::class)->getMergedProducts())->keyBy('code');

        $this->assertEquals(45000, $byCode['SSE-SAN004']['price']);
        $this->assertFalse((bool) $byCode['SSE-SAN004']['is_poa']);
        $this->assertEquals(35000, $byCode['SSE-SAN002']['price']);
        // Other sanitation items from the same rate-card sheet.
        $this->assertEquals(5000, $byCode['SSE-SAN010']['price']);
        $this->assertEquals(8000, $byCode['SSE-SAN012']['price']);
        $this->assertSame('per day', $byCode['SSE-SAN014']['unit']);
        $this->assertEquals(100, $byCode['SSE-SAN016']['price']);
        $this->assertEquals(50, $byCode['SSE-SAN017']['price']);
        $this->assertSame('sanitation-transport', $byCode['SSE-SAN017']['category_id']);
        // Internal sourcing notes aren't shown to customers.
        $this->assertSame('', $byCode['SSE-SAN001']['notes']);
        $this->assertSame('', $byCode['SSE-SAN015']['notes']);
        // No rate-card row → still a quote.
        $this->assertTrue((bool) $byCode['SSE-SAN001']['is_poa']);
        $this->assertTrue((bool) $byCode['SSE-SAN015']['is_poa']);
    }
}
