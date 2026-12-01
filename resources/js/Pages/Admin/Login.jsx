import ApplicationLogo from '@/Components/ApplicationLogo';
import { Head, useForm } from '@inertiajs/react';

/**
 * Silversky-branded admin sign-in (Inertia). Replaces the legacy views/admin/login.php
 * that referenced OmniShop /static assets. Posts to /admin/login, handled by
 * AdminController@login against the legacy admin_users guard.
 */
export default function AdminLogin() {
    const { data, setData, post, processing, errors } = useForm({
        username: '',
        password: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post('/admin/login');
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 px-4">
            <Head title="Admin Sign In - Silversky Events" />

            <div className="w-full max-w-md">
                <div className="flex flex-col items-center mb-6">
                    <div className="bg-[var(--brand-blue)] rounded-xl px-5 py-3 mb-4">
                        <ApplicationLogo variant="blue-bg" className="h-9 w-auto" />
                    </div>
                    <h1 className="text-xl font-bold text-gray-900">Silversky Admin</h1>
                    <p className="text-sm text-gray-500 mt-1">Sign in to manage orders, products &amp; settings</p>
                </div>

                <form onSubmit={submit} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-4">
                    <div>
                        <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                        <input
                            id="username"
                            type="text"
                            value={data.username}
                            autoFocus
                            autoComplete="username"
                            onChange={(e) => setData('username', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent"
                        />
                    </div>

                    <div>
                        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                        <input
                            id="password"
                            type="password"
                            value={data.password}
                            autoComplete="current-password"
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent"
                        />
                    </div>

                    {(errors.username || errors.password) && (
                        <p className="text-sm text-red-600">{errors.username || errors.password}</p>
                    )}

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full bg-[var(--brand-blue)] text-white py-2.5 rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-50 transition-colors"
                    >
                        {processing ? 'Signing in…' : 'Sign In'}
                    </button>
                </form>
            </div>
        </div>
    );
}
