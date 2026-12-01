<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Services\ChatbotService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class Phase5ChatbotTest extends TestCase
{
    use RefreshDatabase;

    private function superSession(): array
    {
        return ['admin_user' => ['id' => 1, 'username' => 'boss', 'role' => 'super_admin']];
    }

    public function test_default_faq_answers_a_delivery_question(): void
    {
        $reply = app(ChatbotService::class)->ask('Do you deliver to my venue?');

        $this->assertStringContainsStringIgnoringCase('delivery', $reply['answer']);
        $this->assertIsArray($reply['links']);
    }

    public function test_seeded_faqs_answer_a_sizing_question(): void
    {
        // The expanded starter content wires up structure/sizing pathways.
        $this->seed(\Database\Seeders\AssistantContentSeeder::class);

        $reply = app(ChatbotService::class)->ask('what capacity and floor area in square meters do I need?');
        $this->assertStringContainsStringIgnoringCase('m²', $reply['answer']);
        $hrefs = array_column($reply['links'], 'href');
        $this->assertContains('/plan', $hrefs);
    }

    public function test_seeded_faqs_answer_a_flooring_question(): void
    {
        $this->seed(\Database\Seeders\AssistantContentSeeder::class);

        $reply = app(ChatbotService::class)->ask('do you have flooring for grass?');
        $this->assertStringContainsStringIgnoringCase('flooring', $reply['answer']);
    }

    public function test_plan_intent_links_to_the_wizard(): void
    {
        $reply = app(ChatbotService::class)->ask('', 'plan');

        $hrefs = array_column($reply['links'], 'href');
        $this->assertContains('/plan', $hrefs);
    }

    public function test_popular_intent_falls_back_to_categories_when_no_orders(): void
    {
        $reply = app(ChatbotService::class)->ask('', 'popular');

        $this->assertEmpty($reply['products']);
        $hrefs = array_column($reply['links'], 'href');
        $this->assertContains('/furniture', $hrefs);
    }

    public function test_popular_products_come_from_order_items(): void
    {
        $user = \App\Models\User::factory()->create();
        \App\Models\Order::create([
            'id' => 'ORD1', 'user_id' => $user->id, 'event_slug' => 'furniture',
            'company_name' => 'Acme', 'contact_name' => 'Jane', 'email' => 'j@example.com',
            'delivery_site' => 'KICC', 'payment_method' => 'invoice',
            'subtotal' => 0, 'vat' => 0, 'total' => 0, 'status' => 'Approved',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        foreach ([['CH001', 40], ['CH001', 10], ['ZZZ999', 5]] as [$code, $qty]) {
            DB::table('order_items')->insert([
                'order_id' => 'ORD1',
                'product_name' => $code,
                'product_code' => $code,
                'quantity' => $qty,
                'unit_price' => 100,
                'total_price' => 100 * $qty,
            ]);
        }

        $popular = app(ChatbotService::class)->popularProducts(2);

        $this->assertNotEmpty($popular);
        // CH001 has the highest total quantity (50) and is a real catalog product.
        $this->assertSame('CH001', $popular[0]['code']);
        $this->assertSame('furniture', $popular[0]['line']);
        $this->assertSame('/furniture', $popular[0]['href']);
    }

    public function test_admin_can_save_chatbot_config_and_it_drives_answers(): void
    {
        $payload = [
            'greeting' => 'Karibu! How can I help?',
            'quick_replies' => [['label' => 'Plan', 'intent' => 'plan', 'query' => '']],
            'faqs' => [[
                'question' => 'Refund policy',
                'keywords' => ['refund', 'cancel'],
                'answer' => 'Cancellations are handled case by case — contact us.',
                'link' => null,
            ]],
        ];

        $this->withSession($this->superSession())
            ->post('/admin/chatbot', $payload)
            ->assertRedirect('/admin/chatbot');

        $this->assertSame('Karibu! How can I help?', app(ChatbotService::class)->getConfig()['greeting']);

        $reply = app(ChatbotService::class)->ask('what is your refund policy?');
        $this->assertStringContainsString('case by case', $reply['answer']);
    }

    public function test_chat_ask_endpoint_returns_json(): void
    {
        $this->postJson('/chat/ask', ['intent' => 'categories'])
            ->assertOk()
            ->assertJsonStructure(['answer', 'links', 'products']);
    }

    public function test_save_validates_quick_reply_intent(): void
    {
        $this->withSession($this->superSession())
            ->post('/admin/chatbot', [
                'greeting' => 'Hi',
                'quick_replies' => [['label' => 'Bad', 'intent' => 'nonsense']],
                'faqs' => [],
            ])
            ->assertSessionHasErrors('quick_replies.0.intent');

        $this->assertNull(Setting::where('key', 'chatbot_config')->first());
    }
}
