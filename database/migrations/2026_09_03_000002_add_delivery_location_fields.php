<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Richer delivery-location capture (brief: flexible location capture).
 *
 * - orders gains the precise venue coordinates the customer pinned/searched, plus a
 *   free-text landmark / "closest known place" for customers who aren't map-confident.
 * - saved_locations lets a signed-in customer keep reusable venues on their profile.
 *
 * These are the customer's CHOSEN venue — distinct from order_locations, which is the
 * driver's live GPS breadcrumb during delivery.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'delivery_lat')) {
                $table->decimal('delivery_lat', 10, 7)->nullable()->after('delivery_site');
            }
            if (! Schema::hasColumn('orders', 'delivery_lng')) {
                $table->decimal('delivery_lng', 10, 7)->nullable()->after('delivery_lat');
            }
            if (! Schema::hasColumn('orders', 'delivery_landmark')) {
                $table->string('delivery_landmark', 255)->nullable()->after('delivery_lng');
            }
        });

        if (! Schema::hasTable('saved_locations')) {
            Schema::create('saved_locations', function (Blueprint $table) {
                $table->bigIncrements('id');
                $table->unsignedBigInteger('user_id');
                $table->string('label', 100);          // "Office", "Home", "The farm"…
                $table->string('address', 500)->nullable(); // resolved place / typed address
                $table->string('landmark', 255)->nullable();
                $table->decimal('lat', 10, 7)->nullable();
                $table->decimal('lng', 10, 7)->nullable();
                $table->timestamps();

                $table->index('user_id');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_locations');

        Schema::table('orders', function (Blueprint $table) {
            foreach (['delivery_lat', 'delivery_lng', 'delivery_landmark'] as $col) {
                if (Schema::hasColumn('orders', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
