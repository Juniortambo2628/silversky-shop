<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Fix: checkout 500 — "Data too long for column 'delivery_site'".
 *
 * orders.delivery_site inherited VARCHAR(50) from the old booth_number column, but the
 * delivery map now writes a geocoded venue address there (e.g. a full Nominatim
 * display name), which routinely exceeds 50 characters. Checkout validation already
 * allows up to 255, so widen the column to match.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('orders') && Schema::hasColumn('orders', 'delivery_site')) {
            DB::statement('ALTER TABLE orders MODIFY delivery_site VARCHAR(255) NOT NULL');
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('orders') && Schema::hasColumn('orders', 'delivery_site')) {
            // Truncate any over-length values first so the narrowing doesn't error.
            DB::statement('UPDATE orders SET delivery_site = LEFT(delivery_site, 50) WHERE CHAR_LENGTH(delivery_site) > 50');
            DB::statement('ALTER TABLE orders MODIFY delivery_site VARCHAR(50) NOT NULL');
        }
    }
};
