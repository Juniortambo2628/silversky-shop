<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StorefrontProductTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_detail_page_renders_for_a_valid_code(): void
    {
        $this->get('/furniture/SSE-CH001')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Catalog/Product')
                ->where('serviceLine', 'furniture')
                ->where('product.code', 'SSE-CH001')
                ->has('similar'));
    }

    public function test_unknown_product_code_is_404(): void
    {
        $this->get('/furniture/SSE-DOES-NOT-EXIST')->assertNotFound();
    }

    public function test_product_must_belong_to_the_line_in_the_url(): void
    {
        // SSE-CH001 is a furniture product; requesting it under /av must 404.
        $this->get('/av/SSE-CH001')->assertNotFound();
    }

    public function test_megamenu_is_shared_with_the_four_service_lines(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('megamenu', 4)
                ->where('megamenu.0.slug', 'furniture')
                ->has('megamenu.0.categories')
                ->has('megamenu.0.featured'));
    }
}
