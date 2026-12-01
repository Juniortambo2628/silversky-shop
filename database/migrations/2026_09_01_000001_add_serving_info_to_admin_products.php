<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admin_products', function (Blueprint $table) {
            if (! Schema::hasColumn('admin_products', 'serving_info')) {
                $table->text('serving_info')->nullable()->after('description');
            }
        });
    }

    public function down(): void
    {
        Schema::table('admin_products', function (Blueprint $table) {
            if (Schema::hasColumn('admin_products', 'serving_info')) {
                $table->dropColumn('serving_info');
            }
        });
    }
};
