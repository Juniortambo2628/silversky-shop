<?php

namespace Tests\Feature;

use App\Services\ChatbotService;
use App\Services\RecommendationService;
use Database\Seeders\AssistantContentSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssistantContentSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_seeds_recommendation_and_chatbot_content(): void
    {
        $this->seed(AssistantContentSeeder::class);

        $rec = app(RecommendationService::class)->getConfig();
        $keys = array_column($rec['questions'], 'key');
        $this->assertContains('event_type', $keys);
        // The guided flow asks service-by-service (seating, layout, structure, toilets, AV…).
        $this->assertContains('seating_style', $keys);
        $this->assertContains('seating_format', $keys);
        $this->assertContains('structure_needed', $keys);
        $this->assertContains('toilet_type', $keys);
        $this->assertContains('av_needs', $keys);

        // A multiselect option pulls in its catalogue category, and the engine stores it.
        $avNeeds = collect($rec['questions'])->firstWhere('key', 'av_needs');
        $this->assertSame('multiselect', $avNeeds['type']);
        $this->assertContains('av-lighting', collect($avNeeds['options'])->pluck('include_categories')->flatten()->all());

        $chat = app(ChatbotService::class)->getConfig();
        $this->assertStringContainsString('Silversky', $chat['greeting']);
        $this->assertNotEmpty($chat['faqs']);
    }

    public function test_it_never_overwrites_existing_admin_content(): void
    {
        // Simulate the client having edited the assistant already.
        app(ChatbotService::class)->saveConfig([
            'greeting' => 'CUSTOM greeting from admin',
            'quick_replies' => [],
            'faqs' => [],
        ]);

        $this->seed(AssistantContentSeeder::class);

        // The seeder must leave the admin's edit untouched.
        $this->assertSame('CUSTOM greeting from admin', app(ChatbotService::class)->getConfig()['greeting']);
    }

    public function test_force_reseed_refreshes_existing_content(): void
    {
        app(ChatbotService::class)->saveConfig([
            'greeting' => 'CUSTOM greeting from admin',
            'quick_replies' => [],
            'faqs' => [],
        ]);

        // A forced reseed intentionally overwrites with the latest starter content.
        app(AssistantContentSeeder::class)->run(true);

        $this->assertStringContainsString('Silversky', app(ChatbotService::class)->getConfig()['greeting']);
        $this->assertNotSame('CUSTOM greeting from admin', app(ChatbotService::class)->getConfig()['greeting']);
    }
}
