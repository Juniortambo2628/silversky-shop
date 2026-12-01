<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Brief §4: orders.user_id must be NOT NULL — checkout creates/authenticates user first.
        // The previous migration made it nullable for backwards compatibility during initial setup.
        // Now enforce NOT NULL. Existing rows (if any) get user_id = 1 (first super_admin).
        DB::statement('UPDATE orders SET user_id = (SELECT id FROM admin_users WHERE role = "super_admin" LIMIT 1) WHERE user_id IS NULL');

        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedBigInteger('user_id')->nullable(false)->change();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedBigInteger('user_id')->nullable()->change();
        });
    }
};
