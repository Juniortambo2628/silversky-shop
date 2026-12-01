<?php

namespace App\Http\Controllers;

use App\Services\ProductService;
use App\Services\RecommendationService;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Customer-facing planning wizard. It asks the admin-authored questions
 * (see the admin Recommendations page), runs them through the shared
 * RecommendationService, and turns the resulting quantity guides into a
 * concrete "starter list" of real catalogue products the customer can add
 * to their cart. The engine stays the single source of truth — this
 * controller only maps its category/quantity output onto actual products.
 */
class PlanController extends Controller
{
    // Service lines in display order, matching the storefront sidebar.
    // Catering is intentionally last (often handled by external caterers); AV &
    // sanitation sit above it, per the Silver Sky product-flow direction.
    private const LINES = [
        'furniture' => 'Furniture & Accessories',
        'av' => 'Audiovisual & Production',
        'sanitation' => 'Mobile Sanitation',
        'catering' => 'Catering',
    ];

    public function __construct(
        private readonly RecommendationService $recommendations,
        private readonly ProductService $products,
    ) {}

    public function show()
    {
        $config = $this->recommendations->getConfig();

        return Inertia::render('Plan/Index', [
            'engineEnabled' => (bool) ($config['enabled'] ?? false),
            'sizing' => $config['sizing'] ?? null,
            'questions' => $config['questions'],
            'result' => null,
            'answers' => (object) [],
        ]);
    }

    public function recommend(Request $request)
    {
        $config = $this->recommendations->getConfig();
        $answers = (array) $request->input('answers', []);
        $rec = $this->recommendations->recommend($answers);

        return Inertia::render('Plan/Index', [
            'engineEnabled' => (bool) ($config['enabled'] ?? false),
            'sizing' => $config['sizing'] ?? null,
            'questions' => $config['questions'],
            'result' => $this->buildResult($rec),
            'answers' => (object) $answers,
        ]);
    }

    /**
     * Live structure + PA estimate for the tent-size widget (quote-first page).
     * Sizing stays server-side so the admin guide is the single source of truth.
     */
    public function estimate(Request $request)
    {
        $data = $request->validate([
            'guests' => 'required|integer|min:1|max:1000000',
            'layout' => 'required|string|max:60',
        ]);

        return response()->json([
            'estimate' => $this->recommendations->estimate((int) $data['guests'], $data['layout']),
        ]);
    }

    /**
     * Turn the engine's {category_id, qty} suggestions into product-backed,
     * service-line-grouped cards the wizard can render and add to the cart.
     *
     * @param  array{guests:int, satisfied_lines:array<int,string>, suggested:array<int,array{category_id:string,qty:int}>}  $rec
     */
    private function buildResult(array $rec): array
    {
        $catNames = [];
        foreach ($this->products->getCatalog()['CATEGORIES'] as $c) {
            $catNames[$c['id']] = $c['name'];
        }

        // Index catalogue products by category once.
        $byCategory = [];
        foreach ($this->products->getMergedProducts() as $p) {
            $byCategory[$p['category_id'] ?? ''][] = $this->shapeProduct($p);
        }

        // Group suggestions by service line, keeping the LINES display order.
        // A wanted category with no purchasable products yet (freshly scaffolded, or an
        // all-"price on application" line) is surfaced as a quote-only card so the guided
        // flow still communicates what we can provide — the customer requests a quote.
        $lineBuckets = [];
        foreach ($rec['suggested'] as $s) {
            $catId = $s['category_id'];
            $products = $byCategory[$catId] ?? [];

            // Skip only categories the catalogue doesn't know about at all.
            if (! isset($catNames[$catId])) {
                continue;
            }

            $line = explode('-', $catId)[0];
            $lineBuckets[$line][] = [
                'category_id' => $catId,
                'category_name' => $catNames[$catId] ?? $catId,
                'suggested_qty' => $s['qty'],
                'products' => $products,
                'quote_only' => empty($products),
            ];
        }

        $groups = [];
        foreach (self::LINES as $line => $label) {
            if (! empty($lineBuckets[$line])) {
                $groups[] = ['line' => $line, 'label' => $label, 'categories' => $lineBuckets[$line]];
            }
        }

        return [
            'guests' => $rec['guests'],
            'satisfied_lines' => array_map(fn ($l) => ['line' => $l, 'label' => self::LINES[$l] ?? $l], $rec['satisfied_lines']),
            'groups' => $groups,
            'space' => $rec['space'] ?? null,
        ];
    }

    /**
     * Minimal product shape the client CartContext.addItem() understands.
     *
     * @param  array<string, mixed>  $p
     */
    private function shapeProduct(array $p): array
    {
        return [
            'id' => $p['id'] ?? $p['code'] ?? '',
            'code' => $p['code'] ?? '',
            'name' => $p['name'] ?? '',
            'price' => $p['price'] ?? 0,
            'price_display' => $p['price_display'] ?? null,
            'is_poa' => (bool) ($p['is_poa'] ?? false),
            'unit' => $p['unit'] ?? 'per item',
            'image' => $p['image'] ?? null,
            'category_id' => $p['category_id'] ?? '',
            'colors' => $p['colors'] ?? [],
        ];
    }
}
