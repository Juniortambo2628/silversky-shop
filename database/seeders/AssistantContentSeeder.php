<?php

namespace Database\Seeders;

use App\Models\Setting;
use App\Services\ChatbotService;
use App\Services\PromoBannerService;
use App\Services\RecommendationService;
use Illuminate\Database\Seeder;

/**
 * Seeds Silversky-specific starter content for the planning engine, the chat
 * assistant, and the promo banners.
 *
 * NON-DESTRUCTIVE BY DEFAULT: each config is written only when its settings row is
 * absent, so re-running on every deploy never overwrites the client's admin edits.
 * To intentionally refresh the starter content on an existing install (without the
 * client having edited it), run `php artisan silversky:reseed-assistant --force`,
 * which calls these with $force = true.
 */
class AssistantContentSeeder extends Seeder
{
    public function run(bool $force = false): void
    {
        $this->seedRecommendations($force);
        $this->seedChatbot($force);
        $this->seedPromoBanners($force);
    }

    private function seedPromoBanners(bool $force = false): void
    {
        if (! $force && Setting::query()->where('key', 'promo_banners')->exists()) {
            $this->command?->info('promo_banners already set — skipping.');

            return;
        }

        // A ready-to-edit example tied to the current Christmas-season push; the client
        // can edit the copy, reschedule it, or switch it off in Admin → Promotions.
        app(PromoBannerService::class)->saveConfig([
            'banners' => [
                [
                    'message' => '🎄 Christmas-season bookings are open — plan early to lock in your date.',
                    'tone' => 'holiday',
                    'link_text' => 'Plan your event',
                    'link_url' => '/plan',
                    'active' => true,
                    'starts_at' => null,
                    'ends_at' => null,
                ],
            ],
        ]);

        $this->command?->info('Seeded promo_banners.');
    }

    private function seedRecommendations(bool $force = false): void
    {
        if (! $force && Setting::query()->where('key', 'recommendation_config')->exists()) {
            $this->command?->info('recommendation_config already set — skipping.');

            return;
        }

        app(RecommendationService::class)->saveConfig([
            // A guided, service-by-service flow. The customer tells us what they want and we
            // pull in the matching catalogue categories (and size the guest-scaled ones). Every
            // question, option and ratio below is editable by the client in the admin — a
            // domain-accurate STARTING POINT, grounded in the OmniSpace structure/seating data.
            // Questions are grouped into slides via `group` — the customer-facing wizard
            // renders one slide per group (several related questions together) instead of
            // one question at a time, so the flow is much shorter. The `event` group also
            // captures the event timing/details that flow into the quote (date = urgency,
            // start/end = the days the goods are needed), and those answers are carried
            // through to pre-fill checkout.
            'questions' => [
                ['key' => 'guests', 'group' => 'event', 'label' => 'How many guests are you expecting?', 'type' => 'number'],
                ['key' => 'event_type', 'group' => 'event', 'label' => 'What kind of event is it?', 'type' => 'select', 'options' => [
                    ['value' => 'wedding', 'label' => 'Wedding'],
                    ['value' => 'corporate', 'label' => 'Corporate / conference'],
                    ['value' => 'concert', 'label' => 'Concert / festival'],
                    ['value' => 'private', 'label' => 'Private party'],
                    ['value' => 'church', 'label' => 'Church / religious'],
                    ['value' => 'sporting', 'label' => 'Sporting event'],
                    ['value' => 'other', 'label' => 'Other'],
                ]],
                // Event timing — date drives urgency; start/end give the days the goods are needed.
                ['key' => 'event_date', 'group' => 'event', 'label' => 'When is your event?', 'type' => 'date'],
                ['key' => 'event_end_date', 'group' => 'event', 'label' => 'When does it end? (leave blank for a single day)', 'type' => 'date'],
                ['key' => 'venue_type', 'group' => 'event', 'label' => 'Is your venue indoor or outdoor?', 'type' => 'select', 'options' => [
                    ['value' => 'indoor', 'label' => 'Indoor'],
                    ['value' => 'outdoor', 'label' => 'Outdoor'],
                    ['value' => 'both', 'label' => 'A bit of both'],
                ]],
                ['key' => 'event_theme', 'group' => 'event', 'label' => 'Any theme or colours? (optional)', 'type' => 'text'],

                // ── Seating: chair style (quality) + layout (drives tables & the space guide) ──
                ['key' => 'seating_style', 'group' => 'seating', 'label' => 'What standard of seating suits your event?', 'type' => 'select', 'options' => [
                    ['value' => 'standard', 'label' => 'Standard banquet chairs', 'include_categories' => ['furniture-chairs']],
                    ['value' => 'executive', 'label' => 'Executive / conference chairs', 'include_categories' => ['furniture-chairs-executive']],
                    ['value' => 'premium', 'label' => 'Premium / bridal seating', 'include_categories' => ['furniture-chairs-bridal', 'furniture-sofas-bridal']],
                    ['value' => 'mixed', 'label' => 'A mix / not sure yet', 'include_categories' => ['furniture-chairs']],
                ]],
                // Layout values (cocktail/theater/banquet/classroom) also drive the space-size
                // guide — see RecommendationService::SPACE_DENSITIES.
                ['key' => 'seating_format', 'group' => 'seating', 'label' => 'How will guests mostly be seated?', 'type' => 'select', 'options' => [
                    ['value' => 'banquet', 'label' => 'Banquet — seated dining at tables', 'include_categories' => ['furniture-tables']],
                    ['value' => 'theater', 'label' => 'Theatre — rows of chairs facing a stage', 'include_categories' => []],
                    ['value' => 'cocktail', 'label' => 'Cocktail — standing & mingling', 'include_categories' => ['furniture-tables-high', 'furniture-stools']],
                    ['value' => 'classroom', 'label' => 'Classroom — tables & chairs for training', 'include_categories' => ['furniture-tables']],
                ]],
                ['key' => 'need_lounge', 'group' => 'seating', 'label' => 'Add lounge / sofa seating areas?', 'type' => 'boolean', 'include_categories' => ['furniture-sofas']],

                // ── Structure & space (grounded in OmniSpace structures) ──
                ['key' => 'structure_needed', 'group' => 'structure', 'label' => 'Do you need a tent or event structure?', 'type' => 'select', 'options' => [
                    ['value' => 'none', 'label' => 'No — the venue is covered', 'include_categories' => []],
                    ['value' => 'outdoor', 'label' => 'Outdoor marquee / tent', 'include_categories' => ['furniture-tents']],
                    ['value' => 'indoor', 'label' => 'Indoor structure / draping', 'include_categories' => ['furniture-tents']],
                    ['value' => 'both', 'label' => 'Both indoor and outdoor space', 'include_categories' => ['furniture-tents']],
                ]],
                // Only relevant once a structure is in play.
                ['key' => 'structure_options', 'group' => 'structure', 'label' => 'Any premium structure finishes? (choose any)', 'type' => 'multiselect', 'include_categories' => [], 'depends_on' => ['key' => 'structure_needed', 'value' => ['outdoor', 'indoor', 'both']], 'options' => [
                    ['value' => 'annexe', 'label' => 'Annexe / verandah (outdoor + indoor flow)', 'include_categories' => ['furniture-structures']],
                    ['value' => 'glass_walls', 'label' => 'Glass walls (“Crystal Palace”)', 'include_categories' => ['furniture-structures']],
                    ['value' => 'clear_roof', 'label' => 'Clear / transparent roof cover', 'include_categories' => ['furniture-structures']],
                    ['value' => 'dividing_walls', 'label' => 'Dividing walls / private VIP room', 'include_categories' => ['furniture-structures']],
                ]],
                ['key' => 'need_climate', 'group' => 'structure', 'label' => 'Climate control (air-conditioning / heating)?', 'type' => 'boolean', 'include_categories' => ['furniture-climate'], 'depends_on' => ['key' => 'structure_needed', 'value' => ['outdoor', 'indoor', 'both']]],
                // Flooring matters most on open ground — ask for outdoor / mixed venues.
                ['key' => 'flooring_type', 'group' => 'structure', 'label' => 'Do you need event flooring?', 'type' => 'select', 'include_categories' => [], 'depends_on' => ['key' => 'venue_type', 'value' => ['outdoor', 'both']], 'options' => [
                    ['value' => 'none', 'label' => 'No flooring needed', 'include_categories' => []],
                    ['value' => 'basic', 'label' => 'Basic — waterproof plywood (best value)', 'include_categories' => ['furniture-flooring']],
                    ['value' => 'executive', 'label' => 'Executive — alloy-railed, bears heavy loads', 'include_categories' => ['furniture-flooring']],
                ]],
                ['key' => 'need_decor', 'group' => 'structure', 'label' => 'Add decor & styling?', 'type' => 'boolean', 'include_categories' => ['furniture-decor']],
                ['key' => 'need_chandeliers', 'group' => 'structure', 'label' => 'Add chandeliers?', 'type' => 'boolean', 'include_categories' => ['furniture-chandeliers']],

                // ── Sanitation: distinguish portable units from luxury trailers ──
                ['key' => 'toilet_type', 'group' => 'sanitation', 'label' => 'What toilet facilities do you need?', 'type' => 'select', 'options' => [
                    ['value' => 'none', 'label' => 'None needed', 'include_categories' => []],
                    ['value' => 'portable', 'label' => 'Portable toilets (standard, budget-friendly)', 'include_categories' => ['sanitation-portable']],
                    ['value' => 'trailer', 'label' => 'Luxury toilet trailers (VIP / VVIP)', 'include_categories' => ['sanitation-trailers']],
                    ['value' => 'both', 'label' => 'A mix of portable units and trailers', 'include_categories' => ['sanitation-portable', 'sanitation-trailers']],
                ]],
                ['key' => 'need_handwash', 'group' => 'sanitation', 'label' => 'Add handwashing stations?', 'type' => 'boolean', 'include_categories' => ['sanitation-handwash']],
                ['key' => 'need_showers', 'group' => 'sanitation', 'label' => 'Need shower trailers (multi-day / camps)?', 'type' => 'boolean', 'include_categories' => ['sanitation-showers']],

                // ── Audiovisual & production: stage, lighting, AV (multi-select) ──
                // Asked above catering: AV & sanitation precede catering in the flow.
                ['key' => 'av_needs', 'group' => 'av', 'label' => 'What audiovisual & production do you need? (choose any)', 'type' => 'multiselect', 'options' => [
                    ['value' => 'audio', 'label' => 'Audio / PA / sound', 'include_categories' => ['av-audio']],
                    ['value' => 'stage', 'label' => 'Stage, truss & rigging', 'include_categories' => ['av-staging']],
                    ['value' => 'lighting', 'label' => 'Lighting', 'include_categories' => ['av-lighting']],
                    ['value' => 'screens', 'label' => 'LED screens', 'include_categories' => ['av-screens']],
                    ['value' => 'power', 'label' => 'Power / generators', 'include_categories' => ['av-power']],
                    ['value' => 'broadcast', 'label' => 'Broadcast / video production', 'include_categories' => ['av-broadcast', 'av-production']],
                ]],

                // ── Catering (multi-select) — last; often handled by external caterers. ──
                ['key' => 'catering_needs', 'group' => 'catering', 'label' => 'What catering do you need? (choose any)', 'type' => 'multiselect', 'options' => [
                    ['value' => 'full', 'label' => 'Full catering service', 'include_categories' => ['catering-general']],
                    ['value' => 'vip', 'label' => 'VIP / gold service', 'include_categories' => ['catering-vip']],
                    ['value' => 'beverage', 'label' => 'Beverages & bar', 'include_categories' => ['catering-beverage']],
                    ['value' => 'roaster', 'label' => 'Roasters (nyama choma / spit roast)', 'include_categories' => ['catering-roasters']],
                    ['value' => 'banquet', 'label' => 'Banquet set-up', 'include_categories' => ['catering-banquet']],
                ]],
            ],
            'category_rules' => [
                // Guest-scaled ratios. All seating/furniture are `baseline: false` — sized per
                // guest but only shown when an answer opts them in, so we never suggest three
                // chair styles at once. The client can tune every ratio in the admin.
                ['category_id' => 'furniture-chairs', 'per_guests' => 1, 'baseline' => false],
                ['category_id' => 'furniture-chairs-executive', 'per_guests' => 1, 'baseline' => false],
                ['category_id' => 'furniture-chairs-bridal', 'per_guests' => 1, 'baseline' => false],
                ['category_id' => 'furniture-tables', 'per_guests' => 8, 'baseline' => false],       // a round/banquet table seats ~8
                ['category_id' => 'furniture-tables-high', 'per_guests' => 6, 'baseline' => false],  // one cocktail/high table per ~6 standing
                ['category_id' => 'furniture-stools', 'per_guests' => 4, 'baseline' => false],       // a few barstools per high table
                ['category_id' => 'furniture-sofas', 'per_guests' => 30, 'baseline' => false],       // one lounge cluster per ~30
                ['category_id' => 'sanitation-portable', 'per_guests' => 50, 'baseline' => false],   // ~1 unit per 50 guests
                ['category_id' => 'sanitation-trailers', 'per_guests' => 100, 'baseline' => false],  // ~1 trailer per 100 guests
                ['category_id' => 'sanitation-handwash', 'per_guests' => 100, 'baseline' => false],  // ~1 station per 100 guests
                ['category_id' => 'sanitation-showers', 'per_guests' => 150, 'baseline' => false],
            ],
        ]);

        $this->command?->info('Seeded recommendation_config.');
    }

    private function seedChatbot(bool $force = false): void
    {
        if (! $force && Setting::query()->where('key', 'chatbot_config')->exists()) {
            $this->command?->info('chatbot_config already set — skipping.');

            return;
        }

        app(ChatbotService::class)->saveConfig([
            'greeting' => "Hi! 👋 Welcome to Silversky Events. Planning something? I can help you work out what you need, size your venue, pick structures or decor, or explain delivery and payment.",
            'quick_replies' => [
                ['label' => 'Help me plan', 'intent' => 'plan'],
                ['label' => 'What size do I need?', 'intent' => 'faq', 'query' => 'size capacity how big space'],
                ['label' => 'Tents & structures', 'intent' => 'faq', 'query' => 'structure tent marquee'],
                ['label' => 'Flooring & climate', 'intent' => 'faq', 'query' => 'flooring climate control'],
                ['label' => 'Delivery & payment', 'intent' => 'faq', 'query' => 'delivery payment'],
                ['label' => 'Browse services', 'intent' => 'categories'],
            ],
            'faqs' => [
                [
                    'question' => 'Do you deliver?',
                    'keywords' => ['deliver', 'delivery', 'transport', 'pickup', 'collect', 'drop off'],
                    'answer' => 'At checkout you can choose Silversky delivery — we bring everything to your venue, with transport quoted separately based on your location and load — or arrange your own pickup. Either way you can follow your order live from your account.',
                ],
                [
                    'question' => 'How do I pay?',
                    'keywords' => ['pay', 'payment', 'mpesa', 'm-pesa', 'invoice', 'bank', 'deposit'],
                    'answer' => 'We accept M-Pesa and bank transfer / invoice. After you order, submit your payment reference from your account — once we verify it, your order is cleared for dispatch.',
                ],
                [
                    'question' => 'How much do I need?',
                    'keywords' => ['how many', 'how much', 'quantity', 'enough', 'ratio', 'per guest'],
                    'answer' => 'Tell me your guest count and seating style in the planner and I’ll suggest quantities — chairs, tables, sanitation and more — that you can add to your cart and adjust.',
                    'link' => ['label' => 'Open the planner', 'href' => '/plan'],
                ],
                [
                    'question' => 'What size structure / space do I need?',
                    'keywords' => ['size', 'how big', 'capacity', 'space', 'area', 'square', 'dimensions', 'fit', 'how large', 'sqm'],
                    'answer' => 'It depends on your guest count and layout. As a guide, cocktail needs ~0.7 m²/guest, theatre ~0.8, banquet ~1.2 and classroom ~2.0. Our structures come in 15m and 25m widths, 10–100m long. The planner works out a recommended size for you.',
                    'link' => ['label' => 'Size my event', 'href' => '/plan'],
                ],
                [
                    'question' => 'What seating layouts can you do?',
                    'keywords' => ['layout', 'seating style', 'format', 'banquet', 'theatre', 'theater', 'cocktail', 'classroom', 'arrangement', 'seated'],
                    'answer' => 'We set up banquet (seated dining), theatre (rows facing a stage), cocktail (standing & mingling) and classroom (tables for training). The planner suggests furniture and a venue size for whichever you pick.',
                    'link' => ['label' => 'Plan the layout', 'href' => '/plan'],
                ],
                [
                    'question' => 'What tents or structures do you offer?',
                    'keywords' => ['structure', 'tent', 'marquee', 'canopy', 'dome', 'venue', 'shelter', 'annexe', 'annex', 'verandah', 'crystal palace', 'glass wall'],
                    'answer' => 'Modular event structures in 15m and 25m widths and lengths from 10m to 100m — indoor, outdoor or both. Options include annexes/verandahs, glass walls (the “Crystal Palace”), clear roofs, dividing walls for a private VIP room, and real lockable doors.',
                    'link' => ['label' => 'Start planning', 'href' => '/plan'],
                ],
                [
                    'question' => 'Can you do indoor and outdoor?',
                    'keywords' => ['indoor', 'outdoor', 'both', 'inside', 'outside', 'weather', 'rain'],
                    'answer' => 'Yes — our structures work indoors or outdoors, and an annexe lets you flow between an outdoor cocktail and an indoor main event. Solid walls and climate control keep things comfortable whatever the weather.',
                ],
                [
                    'question' => 'Do you have flooring?',
                    'keywords' => ['floor', 'flooring', 'carpet', 'ground', 'cassette', 'grass', 'mud'],
                    'answer' => 'Yes — Basic flooring (waterproof plywood, great value) and Executive flooring (alloy-railed, strong enough to bear vehicles). Ideal for uneven ground, grass or a dance floor.',
                ],
                [
                    'question' => 'Can you heat or cool the venue?',
                    'keywords' => ['climate', 'air condition', 'aircon', 'ac', 'heating', 'heat', 'cooling', 'cool', 'temperature', 'hot', 'cold'],
                    'answer' => 'Our solid-walled structures can be fully climate controlled — add air-conditioning or heating to keep guests comfortable in any weather.',
                ],
                [
                    'question' => 'Can you handle decor and theming?',
                    'keywords' => ['decor', 'theme', 'theming', 'styling', 'backdrop', 'stage set', 'chandelier', 'lighting design', 'ambiance', 'ambience'],
                    'answer' => 'Yes — bespoke 3D themed decor, hard fixtures, stage sets and chandeliers to transform the space to your theme. Tell us the look you’re after in the planner or add decor to your cart.',
                    'link' => ['label' => 'Add decor', 'href' => '/plan'],
                ],
                [
                    'question' => 'What about toilets and sanitation?',
                    'keywords' => ['toilet', 'washroom', 'restroom', 'sanitation', 'portable', 'trailer', 'loo', 'handwash', 'hand wash', 'shower'],
                    'answer' => 'From budget-friendly portable toilets to luxury VIP/VVIP toilet trailers, plus handwashing stations and shower trailers for multi-day events. The planner sizes these to your guest count.',
                ],
                [
                    'question' => 'What catering do you offer?',
                    'keywords' => ['catering', 'food', 'menu', 'drinks', 'bar', 'beverage', 'roast', 'nyama', 'meals'],
                    'answer' => 'Full catering and VIP/gold service, beverages and bar, roasters (nyama choma / spit roast) and banquet set-up. Pick what you need in the planner.',
                ],
                [
                    'question' => 'Do you run any offers or discounts?',
                    'keywords' => ['discount', 'promo', 'offer', 'deal', 'coupon', 'code', 'promotion', 'cheaper', 'season'],
                    'answer' => 'We run seasonal offers — look out for the banner at the top of the site, and enter any promo code at checkout to see it applied before you pay.',
                ],
                [
                    'question' => 'What do you offer?',
                    'keywords' => ['what', 'offer', 'services', 'service lines', 'have', 'hire', 'rent'],
                    'answer' => 'We cover four service lines: Furniture & Accessories, Audiovisual & Technical Production, Mobile Sanitation (Sanloo), and Catering — plus the structures that tie it all together.',
                ],
                [
                    'question' => 'Can I track my order?',
                    'keywords' => ['track', 'where is', 'status', 'tracking', 'driver'],
                    'answer' => 'Yes — open the order under “My Orders” and tap Track to follow your driver live on a map and see the current status.',
                ],
                [
                    'question' => 'How far in advance should I book?',
                    'keywords' => ['book', 'booking', 'advance', 'lead time', 'how early', 'notice', 'when'],
                    'answer' => 'As early as you can, so we can lock in availability for your date — especially for weddings and large events. Place your order or get in touch and we’ll confirm what’s available.',
                ],
                [
                    'question' => 'Where are you based?',
                    'keywords' => ['area', 'location', 'nairobi', 'coverage', 'where are you', 'deliver to', 'region'],
                    'answer' => 'We’re based in Nairobi and serve events across the city and surrounding areas. Enter your venue at checkout and we’ll factor it into your delivery quote.',
                ],
                [
                    'question' => 'How do I reach a human?',
                    'keywords' => ['contact', 'phone', 'call', 'email', 'talk', 'human', 'reach', 'speak'],
                    'answer' => 'You can reach the Silversky team at info@silverskyevents.com or +254 731 001 723.',
                ],
            ],
        ]);

        $this->command?->info('Seeded chatbot_config.');
    }
}
