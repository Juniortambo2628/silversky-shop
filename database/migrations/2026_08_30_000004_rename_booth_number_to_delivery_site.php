<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Brief §4: Rename booth_number → delivery_site (Silversky isn't exhibition/booth-based)
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'booth_number') && !Schema::hasColumn('orders', 'delivery_site')) {
                $table->renameColumn('booth_number', 'delivery_site');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'delivery_site')) {
                $table->renameColumn('delivery_site', 'booth_number');
            }
        });
    }
};
