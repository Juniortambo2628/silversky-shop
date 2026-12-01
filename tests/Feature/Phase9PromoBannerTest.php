<?php

namespace Tests\Feature;

use App\Services\PromoBannerService;
use Database\Seeders\AssistantContentSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class Phase9PromoBannerTest extends TestCase
{
    use RefreshDatabase;

    private function superSession(): array
    {
        return ['admin_user' => ['id' => 1, 'username' => 'boss', 'role' => 'super_admin']];
    }

    public function test_active_filters_by_toggle_and_date_window(): void
    {
        $svc = app(PromoBannerService::class);
        $svc->saveConfig(['banners' => [
            ['message' => 'Live now', 'tone' => 'sale', 'active' => true],
            ['message' => 'Switched off', 'tone' => 'info', 'active' => false],
            ['message' => 'Future', 'tone' => 'info', 'active' => true, 'starts_at' => '2999-01-01'],
            ['message' => 'Expired', 'tone' => 'info', 'active' => true, 'ends_at' => '2000-01-01'],
        ]]);

        $messages = array_column($svc->active(Carbon::parse('2026-06-01')), 'message');

        $this->assertSame(['Live now'], $messages);
    }

    public function test_admin_can_save_banners_and_validation_holds(): void
    {
        $this->withSession($this->superSession())
            ->post('/admin/promotions', [
                'banners' => [['message' => 'Hello', 'tone' => 'holiday', 'icon' => 'gift', 'active' => true]],
                'promotions' => [],
            ])
            ->assertRedirect('/admin/promotions');

        $saved = app(PromoBannerService::class)->getConfig()['banners'][0];
        $this->assertSame('Hello', $saved['message']);
        $this->assertSame('gift', $saved['icon']);

        // Bad tone + missing message + unknown icon are rejected.
        $this->withSession($this->superSession())
            ->post('/admin/promotions', ['banners' => [['message' => '', 'tone' => 'rainbow', 'icon' => 'bogus']]])
            ->assertSessionHasErrors(['banners.0.message', 'banners.0.tone', 'banners.0.icon']);
    }

    public function test_active_returns_icon_when_set_and_null_otherwise(): void
    {
        $svc = app(PromoBannerService::class);
        $svc->saveConfig(['banners' => [
            ['message' => 'With icon', 'tone' => 'sale', 'icon' => 'tag', 'active' => true],
            ['message' => 'Without',   'tone' => 'info',                   'active' => true],
        ]]);

        $live = $svc->active();
        $this->assertSame('tag', $live[0]['icon']);
        $this->assertNull($live[1]['icon']);
    }

    public function test_seeder_adds_an_example_banner_without_overwriting_edits(): void
    {
        $this->seed(AssistantContentSeeder::class);
        $this->assertNotEmpty(app(PromoBannerService::class)->active());

        // Re-seeding must not clobber an admin edit.
        app(PromoBannerService::class)->saveConfig(['banners' => [['message' => 'Mine', 'tone' => 'info', 'active' => true]]]);
        $this->seed(AssistantContentSeeder::class);
        $this->assertSame('Mine', app(PromoBannerService::class)->getConfig()['banners'][0]['message']);
    }
}
