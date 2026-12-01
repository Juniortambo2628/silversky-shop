<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Silver Sky product codes gain an "SSE-" prefix (see App\Support\Sku and data/catalog.json).
 * Re-key the two tables that store a product code as data so existing stock and admin
 * product rows keep matching the renamed catalogue. Order history (order_items) is left
 * untouched — those codes record what was actually ordered, and resolution strips the
 * prefix when matching, so nothing breaks.
 *
 * Idempotent: only the seven legacy code families are prefixed, and an already-prefixed
 * code can't match them, so re-running is a no-op.
 */
return new class extends Migration
{
    // The legacy OmniSpace code families in the Silver Sky catalogue.
    private const LEGACY = '^(CH|TAB|SAN|ST|SOF|CAT|AVT)[0-9]';

    public function up(): void
    {
        if (Schema::hasTable('stock_levels') && Schema::hasColumn('stock_levels', 'product_code')) {
            DB::statement(
                "UPDATE stock_levels SET product_code = CONCAT('SSE-', product_code)
                 WHERE product_code NOT LIKE 'SSE-%' AND product_code REGEXP ?",
                [self::LEGACY]
            );
        }

        if (Schema::hasTable('admin_products') && Schema::hasColumn('admin_products', 'code')) {
            DB::statement(
                "UPDATE admin_products SET code = CONCAT('SSE-', code)
                 WHERE code NOT LIKE 'SSE-%' AND code REGEXP ?",
                [self::LEGACY]
            );
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('stock_levels') && Schema::hasColumn('stock_levels', 'product_code')) {
            DB::statement(
                "UPDATE stock_levels SET product_code = SUBSTRING(product_code, 5)
                 WHERE product_code LIKE 'SSE-%'"
            );
        }

        if (Schema::hasTable('admin_products') && Schema::hasColumn('admin_products', 'code')) {
            DB::statement(
                "UPDATE admin_products SET code = SUBSTRING(code, 5)
                 WHERE code LIKE 'SSE-%'"
            );
        }
    }
};
