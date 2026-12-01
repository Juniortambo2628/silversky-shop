<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Capture the event details the Silver Sky quote needs — most importantly the
 * event date (urgency) and the event duration (days the goods/services are used).
 * These populate the quote's meta grid; anything left blank renders as "N/A".
 */
return new class extends Migration
{
    private const COLS = ['event_date', 'event_end_date', 'delivery_day', 'event_type', 'guest_count', 'event_theme'];

    public function up(): void
    {
        if (! Schema::hasTable('orders')) {
            return;
        }
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'event_date')) {
                $table->date('event_date')->nullable()->after('delivery_landmark');
            }
            if (! Schema::hasColumn('orders', 'event_end_date')) {
                $table->date('event_end_date')->nullable()->after('event_date');
            }
            if (! Schema::hasColumn('orders', 'delivery_day')) {
                $table->date('delivery_day')->nullable()->after('event_end_date');
            }
            if (! Schema::hasColumn('orders', 'event_type')) {
                $table->string('event_type', 120)->nullable()->after('delivery_day');
            }
            if (! Schema::hasColumn('orders', 'guest_count')) {
                $table->unsignedInteger('guest_count')->nullable()->after('event_type');
            }
            if (! Schema::hasColumn('orders', 'event_theme')) {
                $table->string('event_theme', 120)->nullable()->after('guest_count');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('orders')) {
            return;
        }
        Schema::table('orders', function (Blueprint $table) {
            foreach (self::COLS as $col) {
                if (Schema::hasColumn('orders', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
