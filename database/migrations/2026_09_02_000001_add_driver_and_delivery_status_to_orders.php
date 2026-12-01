<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'driver_id')) {
                // Assigned driver — references admin_users.id (drivers reuse the admin auth).
                $table->unsignedBigInteger('driver_id')->nullable()->after('transport_mode');
                $table->index('driver_id');
            }
            if (! Schema::hasColumn('orders', 'delivery_status')) {
                // Tracking state machine, kept separate from the business `status`.
                // delivery: pending→assigned→en_route→arrived→delivered
                // self_pickup: pending→preparing→ready_for_pickup→collected
                $table->string('delivery_status', 20)->nullable()->after('driver_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'driver_id')) {
                $table->dropIndex(['driver_id']);
                $table->dropColumn('driver_id');
            }
            if (Schema::hasColumn('orders', 'delivery_status')) {
                $table->dropColumn('delivery_status');
            }
        });
    }
};
