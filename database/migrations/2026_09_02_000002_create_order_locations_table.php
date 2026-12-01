<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('order_locations')) {
            return;
        }

        Schema::create('order_locations', function (Blueprint $table) {
            $table->bigIncrements('id');
            // orders.id is a string primary key, so match its type here.
            $table->string('order_id', 191);
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->timestamp('recorded_at')->useCurrent();

            // The breadcrumb is always read in insertion order for one order.
            $table->index(['order_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_locations');
    }
};
