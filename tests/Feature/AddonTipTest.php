<?php

namespace Tests\Feature;

use App\Services\AddonTipService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AddonTipTest extends TestCase
{
    use RefreshDatabase;

    private function superSession(): array
    {
        return ['admin_user' => ['id' => 1, 'username' => 'boss', 'role' => 'super_admin']];
    }

    public function test_active_skips_inactive_and_empty_tips_and_whitelists_line_and_icon(): void
    {
        $svc = app(AddonTipService::class);
        $svc->saveConfig(['tips' => [
            ['message' => 'Pair tables with linens', 'line' => 'furniture', 'icon' => 'tag', 'active' => true],
            ['message' => '',                        'line' => 'furniture', 'active' => true],
            ['message' => 'Hidden',                  'line' => 'furniture', 'active' => false],
            ['message' => 'Any-context tip',         'line' => '',          'icon' => 'bogus', 'active' => true],
        ]]);

        $live = $svc->active();
        $this->assertCount(2, $live);
        $this->assertSame('Pair tables with linens', $live[0]['message']);
        $this->assertSame('furniture', $live[0]['line']);
        $this->assertSame('tag', $live[0]['icon']);

        $this->assertSame('Any-context tip', $live[1]['message']);
        $this->assertNull($live[1]['line']);
        $this->assertNull($live[1]['icon']); // "bogus" is not whitelisted
    }

    public function test_admin_can_save_and_validation_rejects_unknown_line(): void
    {
        $this->withSession($this->superSession())
            ->post('/admin/promotions', [
                'banners' => [],
                'promotions' => [],
                'addon_tips' => [['message' => 'Add linens', 'line' => 'furniture', 'active' => true]],
            ])
            ->assertRedirect('/admin/promotions');

        $this->assertSame('Add linens', app(AddonTipService::class)->getConfig()['tips'][0]['message']);

        $this->withSession($this->superSession())
            ->post('/admin/promotions', [
                'banners' => [],
                'promotions' => [],
                'addon_tips' => [['message' => '', 'line' => 'bogus']],
            ])
            ->assertSessionHasErrors(['addon_tips.0.message', 'addon_tips.0.line']);
    }
}
