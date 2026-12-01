<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Breeze owns the primary auth routes (/login, /register, password reset,
        // profile). We only want Fortify's two-factor + passkey *services*, not its
        // routes, so disable route registration and wire the endpoints we need in
        // routes/auth.php instead.
        Fortify::ignoreRoutes();
    }

    public function boot(): void
    {
        // The 2FA challenge is an Inertia page rendered after Breeze login defers a
        // user with confirmed two-factor auth.
        Fortify::twoFactorChallengeView(fn () => Inertia::render('Auth/TwoFactorChallenge'));

        // Rate limiter used by the two-factor-challenge route (config/fortify.php).
        RateLimiter::for('two-factor', function ($request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });
    }
}
