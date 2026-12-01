<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gate for the driver dashboard. Drivers reuse the admin_users session; only the
 * `driver` role (and super_admin, for oversight) may reach these routes.
 */
class LegacyDriverAuth
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! session()->has('admin_user')) {
            header('Location: /admin/login');
            exit;
        }

        if (! in_array(session()->get('admin_user.role', ''), ['driver', 'super_admin'], true)) {
            header('Location: /admin/orders?error=Unauthorized');
            exit;
        }

        return $next($request);
    }
}
