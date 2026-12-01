<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('settings')) {
            return;
        }

        // Brief §4/§10: M-Pesa paybill/account must live in admin Settings, not hardcoded.
        // Add Silversky-specific settings (company name, M-Pesa details).
        $settings = [
            'company_name' => 'Silversky Events',
            'company_email' => 'info@silverskyevents.com',
            'company_phone' => '+254 731 001 723',
            'mpesa_paybill_number' => '',
            'mpesa_account_number' => '',
            'bank_transfer_details' => "Account Name: Silversky Events\nBank Details: [Bank Name], [Branch], [Address]\nAcct Number: [Account Number]\nSWIFT CODE: [SWIFT]",
        ];

        foreach ($settings as $key => $value) {
            DB::table('settings')->updateOrInsert(['key' => $key], ['value' => $value]);
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('settings')) {
            return;
        }

        $keys = [
            'company_name',
            'company_email',
            'company_phone',
            'mpesa_paybill_number',
            'mpesa_account_number',
        ];

        DB::table('settings')->whereIn('key', $keys)->delete();
    }
};
