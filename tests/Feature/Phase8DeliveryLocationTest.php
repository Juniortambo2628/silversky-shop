<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\SavedLocation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Phase8DeliveryLocationTest extends TestCase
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
            'payment_method' => 'invoice',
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

    public function test_checkout_captures_event_details_for_the_quote(): void
    {
        $this->post('/checkout', $this->checkoutPayload([
            'event_date' => '2026-12-20',
            'event_end_date' => '2026-12-22',
            'delivery_day' => '2026-12-19',
            'event_type' => 'Wedding',
            'guest_count' => 300,
            'event_theme' => 'Gold & Ivory',
            'setup_time' => 'Evening before, from 6pm',
        ]));

        $order = Order::latest('created_at')->first();
        $this->assertNotNull($order);
        $this->assertSame('2026-12-20', (string) $order->event_date);
        $this->assertSame('2026-12-22', (string) $order->event_end_date);
        $this->assertSame('Wedding', $order->event_type);
        $this->assertSame(300, (int) $order->guest_count);
        $this->assertSame('Gold & Ivory', $order->event_theme);
        $this->assertSame('Evening before, from 6pm', $order->setup_time);
    }

    public function test_event_date_is_required_at_checkout(): void
    {
        $payload = $this->checkoutPayload();
        unset($payload['event_date']);

        $this->post('/checkout', $payload)->assertSessionHasErrors('event_date');
    }

    public function test_event_type_and_guest_count_are_required_at_checkout(): void
    {
        $payload = $this->checkoutPayload();
        unset($payload['event_type'], $payload['guest_count']);

        $this->post('/checkout', $payload)->assertSessionHasErrors(['event_type', 'guest_count']);
    }

    public function test_a_long_geocoded_delivery_site_is_accepted(): void
    {
        // The delivery map writes a full geocoded address into delivery_site; it must
        // fit the column (regression for the VARCHAR(50) overflow 500 at checkout).
        $longSite = 'Mugumo-ini ward, Langata, Nairobi, Nairobi County, 00509, Kenya — opposite the shopping centre, next to the big tree';
        $this->assertGreaterThan(50, strlen($longSite));

        $this->post('/checkout', $this->checkoutPayload(['delivery_site' => $longSite]));

        $order = Order::latest('created_at')->first();
        $this->assertNotNull($order);
        $this->assertSame($longSite, $order->delivery_site);
    }

    public function test_checkout_persists_delivery_coordinates_and_landmark(): void
    {
        $this->post('/checkout', $this->checkoutPayload([
            'delivery_lat' => -1.2921,
            'delivery_lng' => 36.8219,
            'delivery_landmark' => 'Opposite Shell, next to the white church',
        ]));

        $order = Order::latest('created_at')->first();
        $this->assertNotNull($order);
        $this->assertEqualsWithDelta(-1.2921, (float) $order->delivery_lat, 0.0001);
        $this->assertEqualsWithDelta(36.8219, (float) $order->delivery_lng, 0.0001);
        $this->assertSame('Opposite Shell, next to the white church', $order->delivery_landmark);
    }

    public function test_out_of_range_coordinates_are_rejected(): void
    {
        $this->post('/checkout', $this->checkoutPayload(['delivery_lat' => 123, 'delivery_lng' => 999]))
            ->assertSessionHasErrors(['delivery_lat', 'delivery_lng']);
    }

    public function test_checkout_can_save_the_venue_to_the_profile(): void
    {
        $this->post('/checkout', $this->checkoutPayload([
            'delivery_lat' => -1.30,
            'delivery_lng' => 36.80,
            'delivery_landmark' => 'By the big tree',
            'save_location' => true,
            'save_location_label' => 'Office',
        ]));

        $order = Order::latest('created_at')->first();
        $saved = SavedLocation::where('user_id', $order->user_id)->first();

        $this->assertNotNull($saved);
        $this->assertSame('Office', $saved->label);
        $this->assertSame('By the big tree', $saved->landmark);
        $this->assertEqualsWithDelta(-1.30, (float) $saved->lat, 0.0001);
    }

    public function test_location_is_not_saved_without_the_opt_in(): void
    {
        $this->post('/checkout', $this->checkoutPayload());

        $this->assertSame(0, SavedLocation::count());
    }

    public function test_account_can_add_list_and_delete_a_saved_location(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->post('/account/locations', [
                'label' => 'The farm',
                'address' => 'Limuru',
                'landmark' => 'past the tea estate',
                'lat' => -1.1,
                'lng' => 36.6,
            ])
            ->assertRedirect();

        $loc = SavedLocation::where('user_id', $user->id)->firstOrFail();
        $this->assertSame('The farm', $loc->label);

        $this->actingAs($user)->get('/account/locations')->assertOk();

        $this->actingAs($user)->delete("/account/locations/{$loc->id}")->assertRedirect();
        $this->assertSame(0, SavedLocation::where('user_id', $user->id)->count());
    }

    public function test_a_user_cannot_delete_another_users_location(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $loc = SavedLocation::create(['user_id' => $owner->id, 'label' => 'Mine']);

        $this->actingAs($other)->delete("/account/locations/{$loc->id}")->assertRedirect();

        $this->assertDatabaseHas('saved_locations', ['id' => $loc->id]);
    }
}
