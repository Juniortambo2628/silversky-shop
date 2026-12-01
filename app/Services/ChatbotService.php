<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\DB;

/**
 * A preemptive, rule-based storefront assistant — no LLM. The client authors a
 * greeting, quick-reply chips, and a keyword-matched FAQ in the admin; this
 * service stores that config and answers customer messages by matching keywords
 * and a few built-in intents (plan the event, popular items, browse categories).
 *
 * "Data-driven" without any historical seed: popular items are derived from real
 * order_items once orders exist, and degrade gracefully to featured categories
 * before then.
 */
class ChatbotService
{
    private const KEY = 'chatbot_config';

    // Catering last (often handled by external caterers); AV & sanitation above it.
    private const LINES = [
        'furniture' => 'Furniture & Accessories',
        'av' => 'Audiovisual & Production',
        'sanitation' => 'Mobile Sanitation',
        'catering' => 'Catering',
    ];

    public function __construct(private readonly ProductService $products) {}

    /**
     * @return array{greeting:string, quick_replies:array<int,array<string,mixed>>, faqs:array<int,array<string,mixed>>}
     */
    public function getConfig(): array
    {
        $raw = Setting::query()->where('key', self::KEY)->value('value');
        $decoded = $raw ? json_decode($raw, true) : null;

        if (! is_array($decoded) || ! isset($decoded['greeting'])) {
            return $this->defaultConfig();
        }

        return [
            'greeting' => (string) ($decoded['greeting'] ?? $this->defaultConfig()['greeting']),
            'quick_replies' => array_values($decoded['quick_replies'] ?? []),
            'faqs' => array_values($decoded['faqs'] ?? []),
        ];
    }

    public function saveConfig(array $config): void
    {
        $clean = [
            'greeting' => trim((string) ($config['greeting'] ?? '')) ?: $this->defaultConfig()['greeting'],
            'quick_replies' => array_values($config['quick_replies'] ?? []),
            'faqs' => array_values($config['faqs'] ?? []),
        ];

        Setting::query()->updateOrCreate(['key' => self::KEY], ['value' => json_encode($clean, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)]);
    }

    public function defaultConfig(): array
    {
        return [
            'greeting' => "Hi! 👋 Planning an event? I can help you find what you need, explain delivery, or size your order.",
            'quick_replies' => [
                ['label' => 'Help me plan', 'intent' => 'plan'],
                ['label' => 'Popular items', 'intent' => 'popular'],
                ['label' => 'Delivery & transport', 'intent' => 'faq', 'query' => 'delivery transport'],
                ['label' => 'Browse categories', 'intent' => 'categories'],
            ],
            'faqs' => [
                [
                    'id' => 'delivery',
                    'question' => 'Do you deliver?',
                    'keywords' => ['deliver', 'delivery', 'transport', 'pickup', 'collect'],
                    'answer' => 'Yes — at checkout you can choose Silversky delivery (we bring it to your venue; the transport cost is quoted separately) or arrange your own pickup. Either way you can track your order live.',
                ],
                [
                    'id' => 'payment',
                    'question' => 'How do I pay?',
                    'keywords' => ['pay', 'payment', 'mpesa', 'm-pesa', 'invoice', 'bank'],
                    'answer' => 'We accept M-Pesa and bank transfer / invoice. Place your order and you can submit your payment reference from your account — we verify it and confirm.',
                ],
                [
                    'id' => 'quantity',
                    'question' => 'How much do I need?',
                    'keywords' => ['how many', 'how much', 'quantity', 'guests', 'size', 'enough'],
                    'answer' => 'Tell me your guest count in the planning assistant and I’ll suggest quantities (chairs, tables and more) automatically.',
                    'link' => ['label' => 'Open the planner', 'href' => '/plan'],
                ],
                [
                    'id' => 'contact',
                    'question' => 'How do I reach you?',
                    'keywords' => ['contact', 'phone', 'call', 'email', 'talk', 'human'],
                    'answer' => 'You can reach the Silversky team at info@silverskyevents.com or +254 731 001 723.',
                ],
            ],
        ];
    }

    /**
     * The small config shared to every storefront page (greeting + chips only).
     *
     * @return array{greeting:string, quick_replies:array<int,array<string,mixed>>}
     */
    public function widgetConfig(): array
    {
        $c = $this->getConfig();

        return ['greeting' => $c['greeting'], 'quick_replies' => $c['quick_replies']];
    }

    /**
     * Answer a customer message or quick-reply intent.
     *
     * @return array{answer:string, links:array<int,array{label:string,href:string}>, products:array<int,array<string,mixed>>}
     */
    public function ask(string $message, ?string $intent = null): array
    {
        $intent = $intent ?: $this->detectIntent($message);

        return match ($intent) {
            'plan' => [
                'answer' => 'Great — the planning assistant asks a few quick questions (like guest count) and suggests a starter list you can add to your cart.',
                'links' => [['label' => 'Open the planner', 'href' => '/plan']],
                'products' => [],
            ],
            'popular' => $this->popularReply(),
            'categories' => [
                'answer' => 'Here are our service lines — tap one to browse:',
                'links' => array_map(fn ($slug, $label) => ['label' => $label, 'href' => "/{$slug}"], array_keys(self::LINES), array_values(self::LINES)),
                'products' => [],
            ],
            default => $this->faqReply($message),
        };
    }

    /**
     * Most-ordered products, from real order data. Empty until orders exist.
     *
     * @return array<int, array{code:string, name:string, line:string, href:string}>
     */
    public function popularProducts(int $limit = 4): array
    {
        if (! DB::getSchemaBuilder()->hasTable('order_items')) {
            return [];
        }

        // Over-fetch so codes that no longer resolve to a catalogue product can be
        // skipped without starving the list.
        $rows = DB::table('order_items')
            ->select('product_code', DB::raw('SUM(quantity) as qty'))
            ->whereNotNull('product_code')
            ->groupBy('product_code')
            ->orderByDesc('qty')
            ->limit(max($limit * 5, 20))
            ->get();

        if ($rows->isEmpty()) {
            return [];
        }

        $byCode = [];
        foreach ($this->products->getMergedProducts() as $p) {
            $byCode[strtoupper((string) ($p['code'] ?? ''))] = $p;
        }
        // Older order rows store the bare (pre-"SSE-") code; match either form.
        $byCode = \App\Support\Sku::aliasKeys($byCode);

        $out = [];
        foreach ($rows as $r) {
            $p = $byCode[strtoupper((string) $r->product_code)] ?? null;
            if ($p === null) {
                continue; // code no longer in the catalog — don't surface a dead link
            }
            $line = explode('-', (string) ($p['category_id'] ?? ''))[0];
            $out[] = [
                'code' => (string) $r->product_code,
                'name' => $p['name'],
                'line' => $line,
                'href' => isset(self::LINES[$line]) ? "/{$line}" : '/',
            ];
            if (count($out) >= $limit) {
                break;
            }
        }

        return $out;
    }

    // ─────────────────────────── internals ───────────────────────────

    private function popularReply(): array
    {
        $popular = $this->popularProducts();

        if (empty($popular)) {
            // No order history yet — fall back to browsing the service lines.
            return [
                'answer' => 'We’re just getting started, so I don’t have popular items yet — but you can browse our service lines:',
                'links' => array_map(fn ($slug, $label) => ['label' => $label, 'href' => "/{$slug}"], array_keys(self::LINES), array_values(self::LINES)),
                'products' => [],
            ];
        }

        return [
            'answer' => 'These are our most-requested items right now:',
            'links' => [],
            'products' => $popular,
        ];
    }

    private function faqReply(string $message): array
    {
        $faq = $this->matchFaq($message);

        if ($faq) {
            $links = [];
            if (! empty($faq['link']['href'])) {
                $links[] = ['label' => $faq['link']['label'] ?? 'Learn more', 'href' => $faq['link']['href']];
            }

            return ['answer' => (string) $faq['answer'], 'links' => $links, 'products' => []];
        }

        // Unmatched — offer the most useful next steps.
        return [
            'answer' => "I’m not sure I caught that. I can help you plan your event, explain delivery and payment, or point you to a category. What would you like?",
            'links' => [['label' => 'Plan my event', 'href' => '/plan']],
            'products' => [],
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function matchFaq(string $message): ?array
    {
        $text = ' ' . strtolower(trim($message)) . ' ';
        if ($text === '  ') {
            return null;
        }

        $best = null;
        $bestScore = 0;
        foreach ($this->getConfig()['faqs'] as $faq) {
            $score = 0;
            foreach ((array) ($faq['keywords'] ?? []) as $kw) {
                $kw = strtolower(trim((string) $kw));
                if ($kw !== '' && str_contains($text, $kw)) {
                    $score += strlen($kw); // longer, more specific keywords win ties
                }
            }
            if ($score > $bestScore) {
                $bestScore = $score;
                $best = $faq;
            }
        }

        return $best;
    }

    private function detectIntent(string $message): string
    {
        $t = strtolower($message);
        if (preg_match('/\b(plan|not sure|help me|where do i start|don\'?t know)\b/', $t)) {
            return 'plan';
        }
        if (preg_match('/\b(popular|best ?sell|most|trending|recommend)\b/', $t)) {
            return 'popular';
        }
        if (preg_match('/\b(categor|browse|what do you (have|offer)|services|service lines)\b/', $t)) {
            return 'categories';
        }

        return 'faq';
    }
}
