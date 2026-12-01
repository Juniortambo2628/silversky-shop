<?php

namespace Tests\Feature;

use App\Services\ProductService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Phase7SilverSkyCodesTest extends TestCase
{
    use RefreshDatabase;

    public function test_every_catalog_code_carries_the_silver_sky_prefix(): void
    {
        $products = app(ProductService::class)->getCatalog()['PRODUCTS'];

        $this->assertNotEmpty($products);
        foreach ($products as $p) {
            $this->assertStringStartsWith('SSE-', (string) $p['code'], "{$p['id']} should be SSE-prefixed");
            // Identity (id) stays stable so admin overrides and carts don't move.
            $this->assertStringStartsNotWith('SSE-', (string) $p['id']);
        }
    }

    public function test_catalogue_images_come_from_the_single_silver_sky_pool(): void
    {
        // The OmniSpace photos were folded into the per-line Silver Sky folders; every
        // catalogue image path must exist there (no separate override layer).
        $products = app(ProductService::class)->getCatalog()['PRODUCTS'];

        foreach ($products as $p) {
            $image = (string) ($p['image'] ?? '');
            if ($image === '') {
                continue;
            }
            $this->assertStringStartsNotWith('/images/products/omnispace/', $image, "{$p['code']} still points at the old OmniSpace folder");
            $this->assertFileExists(base_path('public'.$image), "{$p['code']} image is missing");
        }

        $chairs = collect(app(ProductService::class)->getMergedProducts())->firstWhere('id', 'CH001');
        $this->assertSame('/images/products/furniture/furniture-ch001-banquet-chairs.webp', $chairs['image']);
    }

    public function test_admin_image_index_prefers_the_primary_photo_over_alternates(): void
    {
        // CH001 has the primary plus "-spandex-alt" and "-catalog-alt" photos on disk.
        $images = app(ProductService::class)->getProductImages();

        $this->assertSame('furniture/furniture-ch001-banquet-chairs.webp', $images['CH001']['default']);
    }

    public function test_new_admin_product_code_is_normalised_to_the_prefix(): void
    {
        app(ProductService::class)->addProductFromPost([
            'code' => 'dec001',
            'name' => 'Test Centrepiece',
            'category_id' => 'furniture-decor',
            'price' => '1500',
            'currency' => 'KES',
        ], 'tester');

        $products = app(ProductService::class)->getMergedProducts();
        $added = collect($products)->firstWhere('code', 'SSE-DEC001');

        $this->assertNotNull($added, 'the new product should be stored with the SSE- prefix');
        $this->assertSame('Test Centrepiece', $added['name']);
    }
}
