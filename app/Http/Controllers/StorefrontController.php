<?php

namespace App\Http\Controllers;

use App\Services\ProductService;
use Inertia\Inertia;

class StorefrontController extends Controller
{
    public function __construct(
        private ProductService $productService
    ) {}

    /**
     * Landing page: the full store — every service line in one catalog, segregated
     * by service line in the sidebar.
     */
    public function home()
    {
        return $this->renderCatalog($this->productService->getMergedProducts(), 'all');
    }

    private const VALID_SLUGS = ['catering', 'sanitation', 'av', 'furniture'];

    private const LINE_LABELS = [
        'furniture' => 'Furniture & Accessories',
        'av' => 'Audiovisual & Production',
        'sanitation' => 'Mobile Sanitation',
        'catering' => 'Catering',
    ];

    /**
     * Catalog filtered to a single service line.
     */
    public function catalog(string $slug)
    {
        if (! in_array($slug, self::VALID_SLUGS, true)) {
            abort(404);
        }

        $products = array_filter(
            $this->productService->getMergedProducts(),
            function ($product) use ($slug) {
                $catId = strtolower($product['category_id'] ?? '');

                return str_starts_with($catId, $slug . '-') || $catId === $slug;
            }
        );

        return $this->renderCatalog($products, $slug);
    }

    /**
     * Shared catalog render for both the full-store landing and per-line pages.
     *
     * @param  array<int, array<string, mixed>>  $products
     */
    private function renderCatalog(array $products, string $serviceLine)
    {
        $categories = [];
        foreach ($products as $product) {
            $catId = $product['category_id'] ?? '';
            if ($catId !== '' && ! isset($categories[$catId])) {
                $categories[$catId] = $catId;
            }
        }

        // Attach per-colour image URLs so the card/modal can swap the thumbnail when a
        // variant is chosen. Falls back to the default `image` when a colour has no photo.
        $imageMap = $this->productService->getProductImages();
        $products = array_map(fn (array $p) => $this->attachColorImages($p, $imageMap), array_values($products));

        return Inertia::render('Catalog/Furniture', [
            'products' => $products,
            'categories' => array_values($categories),
            'serviceLine' => $serviceLine,
        ]);
    }

    /**
     * Single product/service detail page — the destination for catalog and megamenu
     * clicks. Shares the storefront layout; shows info, variations, add-to-cart and
     * a few similar products from the same category/line.
     */
    public function product(string $slug, string $code)
    {
        if (! in_array($slug, self::VALID_SLUGS, true)) {
            abort(404);
        }

        $all = $this->productService->getMergedProducts();
        $codeUpper = strtoupper($code);
        $belongs = static fn (string $catId) => str_starts_with(strtolower($catId), $slug . '-') || strtolower($catId) === $slug;

        $product = null;
        foreach ($all as $p) {
            if (strtoupper((string) ($p['code'] ?? '')) === $codeUpper) {
                $product = $p;
                break;
            }
        }
        if ($product === null || ! $belongs((string) ($product['category_id'] ?? ''))) {
            abort(404);
        }

        $imageMap = $this->productService->getProductImages();
        $product = $this->attachColorImages($product, $imageMap);

        // Similar: same category first, then elsewhere in the line; exclude self; up to 6.
        $catId = strtolower((string) ($product['category_id'] ?? ''));
        $sameCat = [];
        $sameLine = [];
        foreach ($all as $p) {
            if (strtoupper((string) ($p['code'] ?? '')) === $codeUpper) {
                continue;
            }
            $cid = strtolower((string) ($p['category_id'] ?? ''));
            if ($cid === $catId) {
                $sameCat[] = $p;
            } elseif ($belongs((string) ($p['category_id'] ?? ''))) {
                $sameLine[] = $p;
            }
        }
        $similar = array_map(fn (array $p) => $this->attachColorImages($p, $imageMap), array_slice(array_merge($sameCat, $sameLine), 0, 6));

        $categoryName = (string) ($product['category_id'] ?? '');
        foreach ($this->productService->getCatalog()['CATEGORIES'] as $c) {
            if (($c['id'] ?? null) === ($product['category_id'] ?? null)) {
                $categoryName = $c['name'];
                break;
            }
        }

        return Inertia::render('Catalog/Product', [
            'product' => $product,
            'similar' => array_values($similar),
            'serviceLine' => $slug,
            'lineLabel' => self::LINE_LABELS[$slug] ?? ucfirst($slug),
            'categoryName' => $categoryName,
        ]);
    }

    /**
     * Attach per-colour image URLs (variant thumbnails) to a product.
     *
     * @param  array<string, mixed>  $product
     * @param  array<string, array<string, string>>  $imageMap
     * @return array<string, mixed>
     */
    private function attachColorImages(array $product, array $imageMap): array
    {
        $code = strtoupper((string) ($product['code'] ?? ''));
        $colorImages = [];
        foreach (($imageMap[$code] ?? []) as $colorId => $filename) {
            if ($colorId === 'default') {
                continue;
            }
            $colorImages[$colorId] = $this->productService->resolvePublicImageUrl($filename);
        }
        $product['color_images'] = $colorImages;

        return $product;
    }
}
