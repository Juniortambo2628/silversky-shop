<?php

namespace Tests\Unit;

use App\Support\Sku;
use PHPUnit\Framework\TestCase;

class SkuTest extends TestCase
{
    public function test_base_strips_the_prefix(): void
    {
        $this->assertSame('CH001', Sku::base('SSE-CH001'));
        $this->assertSame('CH001', Sku::base('ch001'));
        $this->assertSame('CH001', Sku::base('sse-ch001'));
    }

    public function test_with_prefix_is_idempotent(): void
    {
        $this->assertSame('SSE-CH001', Sku::withPrefix('CH001'));
        $this->assertSame('SSE-CH001', Sku::withPrefix('SSE-CH001'));
        $this->assertSame('SSE-CH001', Sku::withPrefix('sse-ch001'));
        $this->assertSame('', Sku::withPrefix('  '));
    }

    public function test_alias_keys_resolves_both_forms(): void
    {
        $map = Sku::aliasKeys(['CH001' => 'chairs']);

        $this->assertSame('chairs', $map['CH001']);
        $this->assertSame('chairs', $map['SSE-CH001']);

        $map2 = Sku::aliasKeys(['SSE-TAB001' => 'tables']);
        $this->assertSame('tables', $map2['TAB001']);
        $this->assertSame('tables', $map2['SSE-TAB001']);
    }
}
