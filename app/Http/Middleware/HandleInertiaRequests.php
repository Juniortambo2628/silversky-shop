<?php

namespace App\Http\Middleware;

use App\Models\Setting;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
                // Admin panel uses a separate legacy session guard (admin_users),
                // not the Breeze/customer web guard above.
                'admin' => $request->session()->get('admin_user'),
            ],
            'brand' => [
                'name' => 'Silversky Events',
                'blue' => '#17ACE3',
                'silver' => '#939598',
                'bodyText' => '#2C2C2C',
                'logo' => '/brand/logo-standard.svg',
                'logoBlueBg' => '/brand/logo-blue-bg.svg',
                'logoWhite' => '/brand/logo-white.svg',
                'tagline' => 'Making Events Happen',
            ],
            // Catering last (often handled by external caterers); AV & sanitation above it.
            'serviceLines' => [
                ['name' => 'Furniture & Accessories',    'slug' => 'furniture', 'icon' => '🪑'],
                ['name' => 'Audiovisual & Technical Production', 'slug' => 'av', 'icon' => '🎬'],
                ['name' => 'Mobile Sanitation (Sanloo)', 'slug' => 'sanitation', 'icon' => '🚻'],
                ['name' => 'Catering',                   'slug' => 'catering',  'icon' => '🍽️'],
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error'   => fn () => $request->session()->get('error'),
            ],
            // Category megamenu data for the header (cached in the service).
            'megamenu' => fn () => app(\App\Services\ProductService::class)->megamenu(),
            'chatbot' => fn () => app(\App\Services\ChatbotService::class)->widgetConfig(),
            'promoBanners' => fn () => app(\App\Services\PromoBannerService::class)->active(),
            'addonTips' => fn () => app(\App\Services\AddonTipService::class)->active(),
            'config' => fn () => [
                'mpesa_paybill'  => Setting::where('key', 'mpesa_paybill_number')->value('value') ?? '',
                'mpesa_account'  => Setting::where('key', 'mpesa_account_number')->value('value') ?? '',
                'bank_details'   => Setting::where('key', 'bank_transfer_details')->value('value') ?? '',
                'company_name'   => Setting::where('key', 'company_name')->value('value') ?? 'Silversky Events',
                'google_enabled' => \App\Http\Controllers\Auth\GoogleOAuthController::isConfigured(),
            ],
        ];
    }
}
