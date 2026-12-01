<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;

class GoogleOAuthController extends Controller
{
    /**
     * Whether Google OAuth is configured (client id + secret present, from admin
     * Settings or env). Used to show/hide the "Continue with Google" button.
     */
    public static function isConfigured(): bool
    {
        $c = self::config();

        return ! empty($c['client_id']) && ! empty($c['client_secret']);
    }

    /**
     * Resolve Google OAuth config from admin Settings first (the project's
     * "configurable without a redeploy" pattern), falling back to env.
     *
     * @return array{client_id: string, client_secret: string, redirect: string}
     */
    private static function config(): array
    {
        $settings = Setting::query()
            ->whereIn('key', ['google_client_id', 'google_client_secret', 'google_redirect'])
            ->pluck('value', 'key');

        return [
            'client_id' => $settings->get('google_client_id') ?: env('GOOGLE_CLIENT_ID', ''),
            'client_secret' => $settings->get('google_client_secret') ?: env('GOOGLE_CLIENT_SECRET', ''),
            'redirect' => $settings->get('google_redirect')
                ?: env('GOOGLE_REDIRECT', url('/auth/google/callback')),
        ];
    }

    private function applyConfig(): void
    {
        config(['services.google' => self::config()]);
    }

    public function redirect()
    {
        if (! self::isConfigured()) {
            return redirect('/login')->with('error', 'Google sign-in is not available right now.');
        }

        $this->applyConfig();

        return Socialite::driver('google')->redirect();
    }

    public function callback()
    {
        if (! self::isConfigured()) {
            return redirect('/login')->with('error', 'Google sign-in is not available right now.');
        }

        $this->applyConfig();

        try {
            $googleUser = Socialite::driver('google')->user();
        } catch (\Throwable $e) {
            return redirect('/login')->with('error', 'Google sign-in failed. Please try again.');
        }

        // Match an existing account by google_id first, then by verified email so a
        // customer who first registered with a password can link Google to it.
        $user = User::where('google_id', $googleUser->getId())->first()
            ?? User::where('email', $googleUser->getEmail())->first();

        if ($user) {
            $user->forceFill([
                'google_id' => $googleUser->getId(),
                'avatar' => $googleUser->getAvatar(),
                // Google has already verified the address.
                'email_verified_at' => $user->email_verified_at ?? now(),
            ])->save();
        } else {
            $user = User::create([
                'name' => $googleUser->getName() ?: $googleUser->getNickname() ?: 'Customer',
                'email' => $googleUser->getEmail(),
                'google_id' => $googleUser->getId(),
                'avatar' => $googleUser->getAvatar(),
                'email_verified_at' => now(),
                // No password — OAuth-only account (column is nullable).
            ]);
        }

        Auth::login($user, remember: true);

        return redirect()->intended('/account/orders');
    }
}
