<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Order-level discount from a promotion / promo code (brief: discounts on selected
 * items, promo codes). Discount is applied to the eligible subtotal BEFORE VAT; the
 * stored subtotal stays gross and the stored vat/total reflect the discounted base.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'discount_amount')) {
                $table->decimal('discount_amount', 12, 2)->default(0)->after('subtotal');
            }
            if (! Schema::hasColumn('orders', 'discount_code')) {
                $table->string('discount_code', 60)->nullable()->after('discount_amount');
            }
            if (! Schema::hasColumn('orders', 'discount_label')) {
                $table->string('discount_label', 160)->nullable()->after('discount_code');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            foreach (['discount_amount', 'discount_code', 'discount_label'] as $col) {
                if (Schema::hasColumn('orders', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
