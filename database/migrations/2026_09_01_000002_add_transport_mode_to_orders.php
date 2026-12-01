<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'transport_mode')) {
                // 'delivery' (Silversky arranges, cost quoted separately) or 'self_pickup'.
                $table->string('transport_mode', 20)->nullable()->after('delivery_site');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'transport_mode')) {
                $table->dropColumn('transport_mode');
            }
        });
    }
};
