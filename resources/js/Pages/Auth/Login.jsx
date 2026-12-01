import GuestLayout from '@/Layouts/GuestLayout';
import GoogleButton from '@/Components/GoogleButton';
import PasskeyLoginButton from '@/Components/PasskeyLoginButton';
import { Head, useForm, Link } from '@inertiajs/react';

export default function Login({ status, canResetPassword }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e) => {
        e.preventDefault();
        post('/login');
    };

    return (
        <GuestLayout>
            <Head title="Sign In - Silversky Events" />

            <div className="flex flex-col items-center mb-6">
                <img src="/brand/logo-standard.svg" alt="Silversky Events" className="h-14 w-auto mb-3" />
                <h1 className="text-xl font-bold text-gray-900">Welcome back</h1>
                <p className="text-sm text-gray-500 mt-1">Sign in to track your orders with Silversky Events</p>
            </div>

            {status && (
                <div className="mb-4 font-medium text-sm text-green-600">
                    {status}
                </div>
            )}

            <GoogleButton />

            <form onSubmit={submit}>
                <div className="mt-4">
                    <input
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        className="mt-1 block w-full border-gray-300 rounded-lg shadow-sm focus:border-[var(--brand-blue)] focus:ring-[var(--brand-blue)]"
                        autoComplete="username"
                        autoFocus
                        placeholder="Email address"
                        onChange={(e) => setData('email', e.target.value)}
                    />
                </div>

                <div className="mt-4">
                    <input
                        id="password"
                        type="password"
                        name="password"
                        value={data.password}
                        className="mt-1 block w-full border-gray-300 rounded-lg shadow-sm focus:border-[var(--brand-blue)] focus:ring-[var(--brand-blue)]"
                        autoComplete="current-password"
                        placeholder="Password"
                        onChange={(e) => setData('password', e.target.value)}
                    />
                </div>

                <div className="flex items-center justify-between mt-4">
                    <label className="flex items-center">
                        <input
                            type="checkbox"
                            name="remember"
                            checked={data.remember}
                            onChange={(e) => setData('remember', e.target.checked)}
                            className="rounded border-gray-300 text-[var(--brand-blue)] focus:ring-[var(--brand-blue)]"
                        />
                        <span className="ms-2 text-sm text-gray-600">Remember me</span>
                    </label>

                    {canResetPassword && (
                        <Link
                            href="/forgot-password"
                            className="text-sm text-[var(--brand-blue)] hover:underline"
                        >
                            Forgot password?
                        </Link>
                    )}
                </div>

                <div className="mt-6">
                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full inline-flex justify-center items-center px-4 py-3 bg-[var(--brand-blue)] text-white font-semibold rounded-lg hover:bg-[var(--brand-blue-dark)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-blue)] focus:ring-offset-2 disabled:opacity-50 transition-colors"
                    >
                        {processing ? 'Signing in...' : 'Sign In'}
                    </button>
                </div>

                <PasskeyLoginButton />
            </form>

            <p className="mt-6 text-center text-sm text-gray-500">
                Don't have an account?{' '}
                <Link href="/register" className="text-[var(--brand-blue)] font-medium hover:underline">
                    Create one
                </Link>
            </p>
        </GuestLayout>
    );
}
