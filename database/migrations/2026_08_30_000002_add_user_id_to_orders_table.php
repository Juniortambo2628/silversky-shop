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
            // Add user_id column if it doesn't exist
            if (!Schema::hasColumn('orders', 'user_id')) {
                $table->unsignedBigInteger('user_id')->nullable()->after('id');
            }
        });

        // Add foreign key constraint.
        // ON DELETE CASCADE (not SET NULL): orders.user_id is made NOT NULL by the
        // next migration, and InnoDB forbids a NOT NULL column in a SET NULL foreign
        // key. Cascading also means deleting a customer account removes its orders.
        if (!Schema::hasIndex('orders', 'orders_user_id_foreign')) {
            DB::statement('ALTER TABLE orders ADD CONSTRAINT orders_user_id_foreign FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE');
        }
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->dropColumn('user_id');
        });
    }
};
