<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Services\RecommendationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Phase2RecommendationTest extends TestCase
{
    use RefreshDatabase;

    private function superSession(): array
    {
        return ['admin_user' => ['id' => 1, 'username' => 'boss', 'role' => 'super_admin']];
    }

    public function test_defaults_are_used_when_nothing_is_configured(): void
    {
        $config = app(RecommendationService::class)->getConfig();

        $this->assertNotEmpty($config['questions']);
        $this->assertNotEmpty($config['category_rules']);
        $this->assertSame('guests', $config['questions'][0]['key']);
    }

    public function test_recommend_scales_quantities_by_guests(): void
    {
        $service = app(RecommendationService::class);
        $result = $service->recommend(['guests' => 100]);

        $this->assertSame(100, $result['guests']);

        // furniture-chairs = 1 per guest → 100; furniture-tables = 1 per 8 → ceil = 13.
        $byCat = collect($result['suggested'])->pluck('qty', 'category_id');
        $this->assertSame(100, $byCat['furniture-chairs']);
        $this->assertSame(13, $byCat['furniture-tables']);
    }

    public function test_satisfied_lines_are_excluded_from_suggestions(): void
    {
        $service = app(RecommendationService::class);
        $result = $service->recommend(['guests' => 100, 'has_sanitation' => true]);

        $this->assertContains('sanitation', $result['satisfied_lines']);
        foreach ($result['suggested'] as $s) {
            $this->assertStringStartsNotWith('sanitation-', $s['category_id']);
        }
    }

    public function test_zero_guests_yields_no_quantity_suggestions(): void
    {
        $result = app(RecommendationService::class)->recommend(['guests' => 0]);

        $this->assertSame(0, $result['guests']);
        $this->assertSame([], $result['suggested']);
    }

    public function test_admin_can_save_recommendation_config(): void
    {
        $payload = [
            'questions' => [
                ['key' => 'guests', 'label' => 'How many guests?', 'type' => 'number'],
                ['key' => 'has_av', 'label' => 'AV sorted?', 'type' => 'boolean', 'satisfies_line' => 'av'],
            ],
            'category_rules' => [
                ['category_id' => 'furniture-chairs', 'per_guests' => 2],
            ],
        ];

        $this->withSession($this->superSession())
            ->post('/admin/recommendations', $payload)
            ->assertRedirect('/admin/recommendations');

        $stored = app(RecommendationService::class)->getConfig();
        $this->assertSame(2, $stored['category_rules'][0]['per_guests']);
        $this->assertSame('has_av', $stored['questions'][1]['key']);

        // And the persisted config now drives recommend().
        $this->assertSame(50, collect(app(RecommendationService::class)->recommend(['guests' => 100])['suggested'])
            ->firstWhere('category_id', 'furniture-chairs')['qty']);
    }

    public function test_save_validates_question_shape(): void
    {
        $this->withSession($this->superSession())
            ->post('/admin/recommendations', [
                'questions' => [['key' => 'Bad Key!', 'label' => '', 'type' => 'nonsense']],
                'category_rules' => [],
            ])
            ->assertSessionHasErrors(['questions.0.key', 'questions.0.label', 'questions.0.type']);

        // Nothing should have been written on a validation failure.
        $this->assertNull(Setting::where('key', 'recommendation_config')->first());
    }

    public function test_admin_can_save_date_text_and_grouped_questions(): void
    {
        // The planner wizard groups questions into slides (`group`) and captures event
        // timing via `date`/`text` questions — the admin editor must round-trip all of it.
        $payload = [
            'questions' => [
                ['key' => 'guests', 'label' => 'Guests', 'type' => 'number', 'group' => 'event'],
                ['key' => 'event_date', 'label' => 'When is your event?', 'type' => 'date', 'group' => 'event'],
                ['key' => 'event_theme', 'label' => 'Theme / colours', 'type' => 'text', 'group' => 'event'],
            ],
            'category_rules' => [
                ['category_id' => 'furniture-chairs', 'per_guests' => 1],
            ],
        ];

        $this->withSession($this->superSession())
            ->post('/admin/recommendations', $payload)
            ->assertRedirect('/admin/recommendations')
            ->assertSessionHasNoErrors();

        $stored = app(RecommendationService::class)->getConfig();
        $this->assertSame('date', $stored['questions'][1]['type']);
        $this->assertSame('text', $stored['questions'][2]['type']);
        // The slide grouping must survive the save (not silently dropped).
        $this->assertSame('event', $stored['questions'][1]['group']);
    }

    public function test_recommend_ignores_event_detail_answers(): void
    {
        // Event timing/theme answers are informational (they feed the quote, not the
        // engine) — they must pass through harmlessly without affecting sizing.
        $service = app(RecommendationService::class);
        $result = $service->recommend([
            'guests' => 100,
            'event_date' => '2026-12-20',
            'event_end_date' => '2026-12-22',
            'event_type' => 'wedding',
            'event_theme' => 'Gold & Ivory',
        ]);

        $byCat = collect($result['suggested'])->pluck('qty', 'category_id');
        $this->assertSame(100, $byCat['furniture-chairs']);
        $this->assertSame(13, $byCat['furniture-tables']);
    }

    // ── Guided-flow engine: answers pull in categories ──

    public function test_select_option_includes_and_sizes_a_non_baseline_category(): void
    {
        $service = app(RecommendationService::class);
        $service->saveConfig([
            'questions' => [
                ['key' => 'guests', 'label' => 'Guests', 'type' => 'number'],
                ['key' => 'seating_style', 'label' => 'Seating', 'type' => 'select', 'options' => [
                    ['value' => 'standard', 'label' => 'Standard', 'include_categories' => ['furniture-chairs']],
                    ['value' => 'executive', 'label' => 'Executive', 'include_categories' => ['furniture-chairs-executive']],
                ]],
            ],
            'category_rules' => [
                ['category_id' => 'furniture-chairs', 'per_guests' => 1, 'baseline' => false],
                ['category_id' => 'furniture-chairs-executive', 'per_guests' => 1, 'baseline' => false],
            ],
        ]);

        $byCat = collect($service->recommend(['guests' => 40, 'seating_style' => 'executive'])['suggested'])->pluck('qty', 'category_id');

        // Only the chosen style appears, sized per guest; the other is absent (not baseline).
        $this->assertSame(40, $byCat['furniture-chairs-executive'] ?? null);
        $this->assertArrayNotHasKey('furniture-chairs', $byCat->all());
    }

    public function test_multiselect_pulls_in_every_chosen_category(): void
    {
        $service = app(RecommendationService::class);
        $service->saveConfig([
            'questions' => [
                ['key' => 'guests', 'label' => 'Guests', 'type' => 'number'],
                ['key' => 'av_needs', 'label' => 'AV', 'type' => 'multiselect', 'options' => [
                    ['value' => 'audio', 'label' => 'Audio', 'include_categories' => ['av-audio']],
                    ['value' => 'lighting', 'label' => 'Lighting', 'include_categories' => ['av-lighting']],
                    ['value' => 'screens', 'label' => 'Screens', 'include_categories' => ['av-screens']],
                ]],
            ],
            'category_rules' => [],
        ]);

        $cats = collect($service->recommend(['guests' => 50, 'av_needs' => ['audio', 'screens']])['suggested'])->pluck('category_id')->all();

        // Opt-in extras with no ratio default to a single unit.
        $this->assertContains('av-audio', $cats);
        $this->assertContains('av-screens', $cats);
        $this->assertNotContains('av-lighting', $cats);
    }

    public function test_boolean_question_can_include_a_category_when_yes(): void
    {
        $service = app(RecommendationService::class);
        $service->saveConfig([
            'questions' => [
                ['key' => 'need_decor', 'label' => 'Decor?', 'type' => 'boolean', 'include_categories' => ['furniture-decor']],
            ],
            'category_rules' => [],
        ]);

        $yes = collect($service->recommend(['need_decor' => true])['suggested'])->pluck('category_id')->all();
        $no = collect($service->recommend(['need_decor' => false])['suggested'])->pluck('category_id')->all();

        $this->assertSame([['category_id' => 'furniture-decor', 'qty' => 1]], $service->recommend(['need_decor' => true])['suggested']);
        $this->assertContains('furniture-decor', $yes);
        $this->assertNotContains('furniture-decor', $no);
    }

    public function test_depends_on_gates_a_question(): void
    {
        $service = app(RecommendationService::class);
        $service->saveConfig([
            'questions' => [
                ['key' => 'venue_type', 'label' => 'Venue', 'type' => 'select', 'options' => [
                    ['value' => 'indoor', 'label' => 'Indoor'],
                    ['value' => 'outdoor', 'label' => 'Outdoor'],
                ]],
                ['key' => 'need_flooring', 'label' => 'Flooring?', 'type' => 'boolean', 'include_categories' => ['furniture-flooring'], 'depends_on' => ['key' => 'venue_type', 'value' => ['outdoor', 'both']]],
            ],
            'category_rules' => [],
        ]);

        // Indoor: the flooring question does not apply, so its include is ignored even if "yes".
        $indoor = collect($service->recommend(['venue_type' => 'indoor', 'need_flooring' => true])['suggested'])->pluck('category_id')->all();
        $this->assertNotContains('furniture-flooring', $indoor);

        // Outdoor: it applies.
        $outdoor = collect($service->recommend(['venue_type' => 'outdoor', 'need_flooring' => true])['suggested'])->pluck('category_id')->all();
        $this->assertContains('furniture-flooring', $outdoor);
    }

    public function test_space_guide_sizes_the_venue_from_guests_and_layout(): void
    {
        $service = app(RecommendationService::class);

        // Banquet 1.21 m²/guest → 200 guests ≈ 242 m². The ≤500 tier starts at a 20m
        // span, so 242/20 = 12.1m rounds up to 15m: a 20m × 15m tent (300 m² × KSh 400).
        $space = $service->recommend(['guests' => 200, 'seating_format' => 'banquet'])['space'];
        $this->assertSame('banquet', $space['format']);
        $this->assertSame(242, $space['area_m2']);
        $this->assertSame(20, $space['width_m']);
        $this->assertSame(15, $space['length_m']);
        $this->assertEquals(120000, $space['price']);
        $this->assertSame('PA system — 4 speakers', $space['pa']['label']);

        // Cocktail is denser (0.8) → smaller footprint for the same crowd.
        $cocktail = $service->recommend(['guests' => 200, 'seating_format' => 'cocktail'])['space'];
        $this->assertSame(160, $cocktail['area_m2']);
    }

    public function test_space_guide_is_absent_without_a_layout_or_guests(): void
    {
        $service = app(RecommendationService::class);
        $this->assertNull($service->recommend(['guests' => 200])['space']);
        $this->assertNull($service->recommend(['seating_format' => 'banquet'])['space']);
    }

    public function test_save_accepts_multiselect_includes_and_depends_on(): void
    {
        $payload = [
            'questions' => [
                ['key' => 'venue_type', 'label' => 'Venue', 'type' => 'select', 'options' => [
                    ['value' => 'outdoor', 'label' => 'Outdoor', 'include_categories' => ['furniture-tents']],
                ]],
                ['key' => 'need_flooring', 'label' => 'Flooring?', 'type' => 'boolean', 'include_categories' => ['furniture-flooring'], 'depends_on' => ['key' => 'venue_type', 'value' => ['outdoor']]],
                ['key' => 'catering_needs', 'label' => 'Catering', 'type' => 'multiselect', 'options' => [
                    ['value' => 'full', 'label' => 'Full', 'include_categories' => ['catering-general']],
                ]],
            ],
            'category_rules' => [
                ['category_id' => 'furniture-chairs', 'per_guests' => 1, 'baseline' => false],
            ],
        ];

        $this->withSession($this->superSession())
            ->post('/admin/recommendations', $payload)
            ->assertRedirect('/admin/recommendations');

        $stored = app(RecommendationService::class)->getConfig();
        $this->assertSame('multiselect', $stored['questions'][2]['type']);
        $this->assertSame(['catering-general'], $stored['questions'][2]['options'][0]['include_categories']);
        $this->assertSame(['outdoor'], $stored['questions'][1]['depends_on']['value']);
        $this->assertFalse($stored['category_rules'][0]['baseline']);
    }

    // ── Engine toggle (quote-first default) + placeholder sizing ──

    public function test_engine_is_disabled_by_default_and_sizing_defaults_are_present(): void
    {
        $svc = app(RecommendationService::class);

        // Quote-first is the default customer path until an admin turns the wizard on.
        $this->assertFalse($svc->isEnabled());

        $sizing = $svc->getConfig()['sizing'];
        $this->assertNotEmpty($sizing['tent_tiers']);
        $this->assertNotSame('', $sizing['note']);
    }

    public function test_estimate_starts_from_the_guest_tier_width_and_prices_the_span(): void
    {
        $svc = app(RecommendationService::class);

        // ≤100 → 10m span: 80 × 1.21 = 97 m² → 10m × 10m at KSh 500/m².
        $small = $svc->estimate(80, 'banquet');
        $this->assertSame([10, 10], [$small['width_m'], $small['length_m']]);
        $this->assertEquals(50000, $small['price']);
        $this->assertSame('PA system — 2 speakers', $small['pa']['label']);

        // ≤1000 → 25m span: 900 × 1.21 = 1089 m² → 25m × 45m at KSh 440/m².
        $large = $svc->estimate(900, 'banquet');
        $this->assertSame([25, 45], [$large['width_m'], $large['length_m']]);
        $this->assertEquals(495000, $large['price']);
        $this->assertFalse($large['oversize']);

        // 5,000 theatre (4,000 m²) is longer than any span allows → widest, flagged.
        $huge = $svc->estimate(5000, 'theater');
        $this->assertSame(40, $huge['width_m']);
        $this->assertTrue($huge['oversize']);
        $this->assertSame('PA system — 10 speakers + 2 subwoofers', $huge['pa']['label']);

        $this->assertNull($svc->estimate(0, 'banquet'));
        $this->assertNull($svc->estimate(100, 'unknown'));
    }

    public function test_estimate_steps_to_a_wider_span_when_too_long(): void
    {
        $svc = app(RecommendationService::class);
        $svc->saveConfig([
            'questions' => [['key' => 'guests', 'label' => 'Guests', 'type' => 'number']],
            'sizing' => [
                'tent_tiers' => [['max_guests' => null, 'width_m' => 10, 'label' => 'Any']],
                'structures' => [
                    ['width_m' => 10, 'max_length_m' => 25, 'price_per_m2' => 500],
                    ['width_m' => 20, 'max_length_m' => 100, 'price_per_m2' => ''],
                ],
            ],
        ]);

        // 300 m² needs 30m of a 10m span (max 25) → steps up to 20m × 15m, unpriced.
        $est = $svc->estimate(375, 'cocktail');
        $this->assertSame([20, 15], [$est['width_m'], $est['length_m']]);
        $this->assertNull($est['price']);
    }

    public function test_estimate_endpoint_returns_json(): void
    {
        $this->getJson('/plan/estimate?guests=200&layout=banquet')
            ->assertOk()
            ->assertJsonPath('estimate.width_m', 20)
            ->assertJsonPath('estimate.length_m', 15);

        $this->getJson('/plan/estimate?guests=0&layout=banquet')->assertStatus(422);
    }

    public function test_admin_can_toggle_the_engine_and_edit_sizing(): void
    {
        $payload = [
            'enabled' => true,
            'questions' => [
                ['key' => 'guests', 'label' => 'Guests', 'type' => 'number'],
            ],
            'category_rules' => [],
            'sizing' => [
                'note' => 'Confirmed by our team.',
                'tent_tiers' => [
                    ['max_guests' => 150, 'width_m' => 12, 'label' => 'Up to 150 — 12m'],
                    ['max_guests' => '', 'width_m' => 30, 'label' => 'Large events — 30m'],
                ],
                'densities' => [['layout' => 'banquet', 'label' => 'Banquet', 'm2_per_guest' => '0.9']],
                'structures' => [
                    ['width_m' => 12, 'max_length_m' => 60, 'price_per_m2' => 300],
                    ['width_m' => 30, 'max_length_m' => '', 'price_per_m2' => 350],
                ],
                'pa_tiers' => [['max_guests' => '', 'label' => 'House PA', 'price' => 10000]],
            ],
        ];

        $this->withSession($this->superSession())
            ->post('/admin/recommendations', $payload)
            ->assertRedirect('/admin/recommendations')
            ->assertSessionHasNoErrors();

        $svc = app(RecommendationService::class);
        $this->assertTrue($svc->isEnabled());
        $this->assertSame('Confirmed by our team.', $svc->getConfig()['sizing']['note']);
        // A blank "max_guests" becomes the open-ended top tier.
        $this->assertNull($svc->getConfig()['sizing']['tent_tiers'][1]['max_guests']);
        // 100 × 0.9 = 90 m² on the 12m span → 12m × 10m at KSh 300/m².
        $est = $svc->estimate(100, 'banquet');
        $this->assertSame([12, 10], [$est['width_m'], $est['length_m']]);
        $this->assertEquals(36000, $est['price']);
        $this->assertSame('House PA', $est['pa']['label']);
        // A blank longest length means "any length".
        $this->assertSame(30, $svc->estimate(9000, 'banquet')['width_m']);
        $this->assertFalse($svc->estimate(9000, 'banquet')['oversize']);
    }
}
