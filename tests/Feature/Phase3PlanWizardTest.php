<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class Phase3PlanWizardTest extends TestCase
{
    use RefreshDatabase;

    public function test_plan_page_renders_with_questions(): void
    {
        $this->get('/plan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Plan/Index')
                ->where('result', null)
                ->has('questions.0', fn (Assert $q) => $q->where('key', 'guests')->etc())
            );
    }

    public function test_recommend_maps_quantities_to_real_products(): void
    {
        $this->post('/plan', ['answers' => ['guests' => 100]])
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $page->component('Plan/Index')->where('result.guests', 100);

                // The furniture group must carry a chairs category suggesting ~100 units,
                // backed by at least one real product.
                $result = $page->toArray()['props']['result'];
                $furniture = collect($result['groups'])->firstWhere('line', 'furniture');
                $this->assertNotNull($furniture, 'expected a furniture group');

                $chairs = collect($furniture['categories'])->firstWhere('category_id', 'furniture-chairs');
                $this->assertNotNull($chairs, 'expected a chairs category');
                $this->assertSame(100, $chairs['suggested_qty']);
                $this->assertNotEmpty($chairs['products']);
                $this->assertArrayHasKey('id', $chairs['products'][0]);
            });
    }

    public function test_satisfied_line_is_excluded_from_results(): void
    {
        $this->post('/plan', ['answers' => ['guests' => 200, 'has_sanitation' => true]])
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $result = $page->toArray()['props']['result'];

                $lines = collect($result['groups'])->pluck('line');
                $this->assertFalse($lines->contains('sanitation'), 'sanitation should be excluded');

                $satisfied = collect($result['satisfied_lines'])->pluck('line');
                $this->assertTrue($satisfied->contains('sanitation'));
            });
    }
}
