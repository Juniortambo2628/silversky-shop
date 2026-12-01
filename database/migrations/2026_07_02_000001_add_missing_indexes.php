<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            // booth_number is varchar(50); a (191) prefix exceeds the column length
            // (MySQL error 1089), so index the whole column. company_name is
            // varchar(255) where a 191-char prefix keeps the key comfortably under
            // InnoDB's utf8mb4 limit.
            if (!Schema::hasIndex('orders', 'orders_booth_number_index')) {
                $table->index('booth_number');
            }
            if (!Schema::hasIndex('orders', 'orders_company_name_index')) {
                DB::statement('CREATE INDEX orders_company_name_index ON orders (company_name(191))');
            }
        });

        Schema::table('order_items', function (Blueprint $table) {
            if (!Schema::hasIndex('order_items', 'order_items_product_id_index')) {
                $table->index('product_id');
            }
            if (!Schema::hasIndex('order_items', 'order_items_category_index')) {
                $table->index('category');
            }
        });

        Schema::table('admin_products', function (Blueprint $table) {
            if (!Schema::hasIndex('admin_products', 'admin_products_category_id_index')) {
                $table->index('category_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['booth_number']);
            $table->dropIndex(['company_name']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->dropIndex(['product_id']);
            $table->dropIndex(['category']);
        });

        Schema::table('admin_products', function (Blueprint $table) {
            $table->dropIndex(['category_id']);
        });
    }
};
