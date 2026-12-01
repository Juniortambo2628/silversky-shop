<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

require_once __DIR__ . '/legacy.php';

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__ . '/../routes/web.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->web(append: [
            \App\Http\Middleware\HandleInertiaRequests::class,
            \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
        ]);

        // Laravel's full session/cookie/CSRF stack is active for the customer-facing
        // (Inertia) surface. Legacy PHP-form endpoints that don't carry a Laravel CSRF
        // token — the remaining admin_users forms, the legacy storefront pay/reference
        // pages, and the token-authenticated order API — are excepted below.
        $middleware->validateCsrfTokens(except: [
            'admin/*',
            'order/*',
            'api/*',
            'chat/*',
        ]);

        $middleware->alias([
            'legacy.admin' => \App\Http\Middleware\LegacyAdminAuth::class,
            'legacy.super' => \App\Http\Middleware\LegacySuperAdminAuth::class,
            'legacy.orders' => \App\Http\Middleware\LegacyOrderAccess::class,
            'legacy.driver' => \App\Http\Middleware\LegacyDriverAuth::class,
        ]);

        $middleware->throttleApi('60,1');
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
