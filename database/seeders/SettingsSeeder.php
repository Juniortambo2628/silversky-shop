<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SettingsSeeder extends Seeder
{
    public function run(): void
    {
        // Sensible Silversky defaults for a fresh install. Credentials (Gmail app
        // password, M-Pesa, Google OAuth) are intentionally left for the admin
        // Settings page — never seed secrets here.
        $settings = [
            'smtp_host' => 'smtp.gmail.com',
            'company_name' => 'Silversky Events',
            'company_email' => 'info@silverskyevents.com',
            'company_phone' => '+254 731 001 723',
            'company_website' => 'www.silverskyevents.com',
            'company_whatsapp' => '+254 731 001 723',
        ];

        foreach ($settings as $key => $value) {
            $payload = ['value' => $value];

            if (Schema::hasColumn('settings', 'updated_at')) {
                $payload['updated_at'] = now();
            }

            if (Schema::hasColumn('settings', 'created_at')) {
                $payload['created_at'] = now();
            }

            DB::table('settings')->updateOrInsert(['key' => $key], $payload);
        }
    }
}
