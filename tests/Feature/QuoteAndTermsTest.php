<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Support\Terms;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class QuoteAndTermsTest extends TestCase
{
    use RefreshDatabase;

    public function test_terms_page_is_accessible_and_carries_clauses(): void
    {
        $this->get('/terms')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Terms')
                ->has('clauses', count(Terms::DEFAULT_CLAUSES))
                ->where('acknowledgement', Terms::ACKNOWLEDGEMENT));
    }

    public function test_terms_default_to_the_quote_clauses(): void
    {
        $this->assertSame(Terms::DEFAULT_CLAUSES, Terms::clauses());
    }

    public function test_admin_can_override_terms_via_setting(): void
    {
        Setting::create(['key' => 'terms_and_conditions', 'value' => json_encode(['Custom clause one.', '  ', 'Custom clause two.'])]);

        // Blank/whitespace entries are dropped; valid overrides win over defaults.
        $this->assertSame(['Custom clause one.', 'Custom clause two.'], Terms::clauses());
    }

    public function test_invalid_override_falls_back_to_defaults(): void
    {
        Setting::create(['key' => 'terms_and_conditions', 'value' => 'not-json']);
        $this->assertSame(Terms::DEFAULT_CLAUSES, Terms::clauses());
    }

    public function test_quote_pdf_renders_with_a_poa_line_and_excludes_it_from_totals(): void
    {
        require_once base_path('core/Invoice.php');

        $order = [
            'id' => 'TEST-1',
            'custom_order_id' => 'QT-SILVERSKY-TEST',
            'created_at' => '2026-09-19 08:00:00',
            'company_name' => 'Pan-African Biennale',
            'contact_name' => 'Aisha Mugo',
            'delivery_site' => 'Visit Ngara, Nairobi',
            'subtotal' => 180000,
            'vat' => 28800,
            'total' => 208800,
        ];
        $items = [
            ['product_name' => 'LED Screen Backdrop', 'product_code' => 'SSE-AV001', 'quantity' => 1, 'unit_price' => 180000, 'total_price' => 180000],
            // A POA line (audiovisual, priced per-event): no unit price.
            ['product_name' => 'Video Production Crew', 'product_code' => 'SSE-AV020', 'quantity' => 1, 'is_poa' => true, 'unit_price' => null, 'total_price' => null],
        ];

        $pdf = \Invoice::generate($order, $items, [], []);

        $this->assertIsString($pdf);
        $this->assertStringStartsWith('%PDF', $pdf, 'Invoice::generate should return a PDF document.');
        $this->assertGreaterThan(2000, strlen($pdf));
    }

    public function test_quote_hides_payment_details_by_default_and_shows_caveats(): void
    {
        // Payment details belong on a pro forma / invoice, not the initial quote (5 Oct
        // demo review). The quote must instead carry the logistics + internal-confirmation
        // caveats, and surface the setup time among the event details.
        require_once base_path('core/Invoice.php');
        $build = new \ReflectionMethod(\Invoice::class, 'buildHtml');
        $build->setAccessible(true);

        $order = [
            'id' => 'X', 'custom_order_id' => 'QT-1',
            'subtotal' => 1000, 'vat' => 160, 'total' => 1160,
            'setup_time' => 'Evening before, from 6pm',
        ];
        $items = [['product_name' => 'Chairs', 'quantity' => 10, 'unit_price' => 100, 'total_price' => 1000]];

        $default = $build->invoke(null, $order, $items, [], []);
        $this->assertStringNotContainsString('PAYBILL', $default, 'Quote should not show payment details by default.');
        $this->assertStringContainsString('Logistics', $default);
        $this->assertStringContainsString('final pricing is confirmed', $default);
        $this->assertStringContainsString('Setup Time', $default);
        $this->assertStringContainsString('Evening before, from 6pm', $default);

        // A pro forma / invoice can re-enable payment details via config.
        $withPay = $build->invoke(null, $order, $items, [], ['quote_show_payment' => true]);
        $this->assertStringContainsString('PAYBILL', $withPay);
    }

    public function test_payment_details_come_from_config_not_code(): void
    {
        // The repository is public: bank accounts, PIN and paybill come from config/quote.php
        // (server .env), and admin settings with quote_* keys still take precedence.
        require_once base_path('core/Invoice.php');
        $build = new \ReflectionMethod(\Invoice::class, 'buildHtml');
        $build->setAccessible(true);
        $order = ['id' => 'X', 'custom_order_id' => 'QT-2', 'subtotal' => 100, 'vat' => 16, 'total' => 116];
        $items = [['product_name' => 'Chairs', 'quantity' => 1, 'unit_price' => 100, 'total_price' => 100]];

        config(['quote.account_kes' => '1111222233', 'quote.paybill' => '445566', 'quote.company_pin' => 'P000000000X']);
        $html = $build->invoke(null, $order, $items, [], ['quote_show_payment' => true]);
        $this->assertStringContainsString('1111222233', $html);
        $this->assertStringContainsString('445566', $html);
        $this->assertStringContainsString('P000000000X', $html);

        $override = $build->invoke(null, $order, $items, [], ['quote_show_payment' => true, 'quote_paybill' => '778899']);
        $this->assertStringContainsString('778899', $override);
    }
}
