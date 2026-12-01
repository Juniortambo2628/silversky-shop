<?php

namespace Tests\Feature;

use App\Services\RecommendationService;
use Database\Seeders\AssistantContentSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * End-to-end smoke test for the "Plan my event" recommendation flow — the flow
 * that was not working at the TJ review. A realistic, full questionnaire
 * submission must return a complete, product-backed, correctly-ordered
 * recommendation that the two-panel builder can render.
 */
class PlannerSmokeTest extends TestCase
{
    use RefreshDatabase;

    public function test_full_questionnaire_produces_a_complete_ordered_recommendation(): void
    {
        // Load the full seeded question set (AV / sanitation / catering inclusions),
        // mirroring production.
        $this->seed(AssistantContentSeeder::class);

        $answers = [
            'guests' => 300,
            'seating_style' => 'standard',
            'seating_format' => 'banquet',
            'need_lounge' => true,
            'structure_needed' => 'outdoor',   // → furniture-tents (no stock yet → quote-only card)
            'toilet_type' => 'both',
            'need_handwash' => true,
            'av_needs' => ['audio', 'lighting', 'screens'],
            'catering_needs' => ['full'],
        ];

        $this->post('/plan', ['answers' => $answers])
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('Plan/Index')->where('result.guests', 300);
                $result = $page->toArray()['props']['result'];

                $groups = collect($result['groups']);
                $this->assertNotEmpty($groups, 'expected a non-empty recommendation');

                // All four service lines present for this payload.
                $lines = $groups->pluck('line')->values()->all();
                foreach (['furniture', 'av', 'sanitation', 'catering'] as $expected) {
                    $this->assertContains($expected, $lines, "expected the {$expected} service line");
                }

                // Order: AV & sanitation above catering; catering last.
                $rank = ['furniture' => 0, 'av' => 1, 'sanitation' => 2, 'catering' => 3];
                $positions = array_map(fn ($l) => $rank[$l], $lines);
                $sorted = $positions;
                sort($sorted);
                $this->assertSame($sorted, $positions, 'service lines are not in the expected display order');
                $this->assertSame('catering', end($lines), 'catering should be last');

                // Priced path: furniture chairs carry real, priced products at ~guest count.
                $chairs = collect($groups->firstWhere('line', 'furniture')['categories'])
                    ->firstWhere('category_id', 'furniture-chairs');
                $this->assertNotNull($chairs, 'expected a chairs category');
                $this->assertSame(300, $chairs['suggested_qty']);
                $this->assertNotEmpty($chairs['products']);
                $this->assertFalse((bool) $chairs['products'][0]['is_poa']);
                $this->assertGreaterThan(0, (float) $chairs['products'][0]['price']);

                // POA path: AV products exist but are price-on-application.
                $avCats = collect($groups->firstWhere('line', 'av')['categories']);
                $this->assertNotEmpty($avCats);
                $this->assertNotEmpty($avCats->first()['products']);
                $this->assertTrue((bool) $avCats->first()['products'][0]['is_poa'], 'AV products should be POA');

                // Quote-only path: a wanted category with no stock yet (tents) surfaces
                // as a quote-only card so the guided flow still communicates it.
                $furnitureCats = collect($groups->firstWhere('line', 'furniture')['categories']);
                $this->assertTrue(
                    $furnitureCats->contains(fn ($c) => $c['quote_only'] === true),
                    'expected at least one quote-only card (e.g. tents) in the furniture line'
                );

                // Space guide computed for a seated (banquet) format.
                $this->assertNotNull($result['space'] ?? null, 'expected a space guide');
                $this->assertGreaterThan(0, $result['space']['area_m2']);
            });
    }

    public function test_seeded_questions_are_grouped_into_slides_and_capture_event_timing(): void
    {
        // The wizard renders one slide per `group`; the `event` group must also carry the
        // event-timing questions that flow into the quote (date = urgency, end = duration).
        $this->seed(AssistantContentSeeder::class);

        $questions = collect(app(RecommendationService::class)->getConfig()['questions']);

        // Every question is grouped (so the flow is grouped slides, not one-per-question).
        $this->assertTrue($questions->every(fn ($q) => ! empty($q['group'])), 'every seeded question should declare a slide group');

        $byKey = $questions->keyBy('key');
        $this->assertSame('event', $byKey['guests']['group']);
        $this->assertSame('event', $byKey['event_date']['group'] ?? null, 'event_date should be in the event slide');
        $this->assertSame('date', $byKey['event_date']['type'] ?? null);
        $this->assertSame('date', $byKey['event_end_date']['type'] ?? null);
        $this->assertSame('text', $byKey['event_theme']['type'] ?? null);
    }

    public function test_plan_page_is_quote_first_by_default_and_carries_sizing(): void
    {
        // With the guided engine off (the default), /plan renders the quote-first builder
        // and passes the admin-editable structure-sizing tiers for its suggestion.
        $this->get('/plan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Plan/Index')
                ->where('engineEnabled', false)
                ->has('sizing.tent_tiers')
                ->has('sizing.densities')
                ->has('sizing.structures')
                ->has('sizing.pa_tiers'));
    }

    public function test_plan_page_reports_the_engine_enabled_when_turned_on(): void
    {
        app(RecommendationService::class)->saveConfig([
            'enabled' => true,
            'questions' => [['key' => 'guests', 'label' => 'Guests', 'type' => 'number']],
            'category_rules' => [],
        ]);

        $this->get('/plan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Plan/Index')->where('engineEnabled', true));
    }

    public function test_minimum_answers_still_return_a_usable_starter_list(): void
    {
        // Five answers is the stated minimum; the flow must still recommend something.
        $this->seed(AssistantContentSeeder::class);

        $this->post('/plan', ['answers' => [
            'guests' => 80,
            'seating_style' => 'standard',
            'seating_format' => 'cocktail',
            'toilet_type' => 'portable',
            'need_handwash' => true,
        ]])
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $result = $page->toArray()['props']['result'];
                $this->assertNotEmpty($result['groups'], 'minimum answers should still yield a recommendation');
            });
    }
}
