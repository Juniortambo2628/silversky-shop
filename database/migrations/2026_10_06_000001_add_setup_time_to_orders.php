<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Capture the venue setup time/access the Silver Sky quote lists among its required
 * event details (raised in the 5 Oct demo review). Free-text so staff can enter a
 * time or a note ("evening before, from 6pm"); renders as "N/A" on the quote when blank.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('orders') || Schema::hasColumn('orders', 'setup_time')) {
            return;
        }
        Schema::table('orders', function (Blueprint $table) {
            $table->string('setup_time', 120)->nullable()->after('event_theme');
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('orders') || ! Schema::hasColumn('orders', 'setup_time')) {
            return;
        }
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('setup_time');
        });
    }
};
