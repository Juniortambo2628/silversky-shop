import GuestLayout from '@/Layouts/GuestLayout';
import { Head, useForm } from '@inertiajs/react';
import { useState } from 'react';

export default function TwoFactorChallenge() {
    const [useRecovery, setUseRecovery] = useState(false);
    const { data, setData, post, processing, errors, reset } = useForm({
        code: '',
        recovery_code: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post('/two-factor-challenge');
    };

    const toggle = () => {
        setUseRecovery((v) => !v);
        reset('code', 'recovery_code');
    };

    return (
        <GuestLayout>
            <Head title="Two-factor authentication - Silversky Events" />

            <div className="flex flex-col items-center mb-6">
                <img src="/brand/logo-standard.svg" alt="Silversky Events" className="h-14 w-auto mb-3" />
                <h1 className="text-xl font-bold text-gray-900">Two-factor authentication</h1>
                <p className="text-sm text-gray-500 mt-1 text-center">
                    {useRecovery
                        ? 'Enter one of your recovery codes to continue.'
                        : 'Enter the code from your authenticator app to continue.'}
                </p>
            </div>

            <form onSubmit={submit}>
                {!useRecovery ? (
                    <input
                        id="code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        autoFocus
                        value={data.code}
                        onChange={(e) => setData('code', e.target.value)}
                        placeholder="123456"
                        className="block w-full text-center tracking-widest text-lg border-gray-300 rounded-lg shadow-sm focus:border-[var(--brand-blue)] focus:ring-[var(--brand-blue)]"
                    />
                ) : (
                    <input
                        id="recovery_code"
                        type="text"
                        autoComplete="one-time-code"
                        autoFocus
                        value={data.recovery_code}
                        onChange={(e) => setData('recovery_code', e.target.value)}
                        placeholder="xxxxxxxx-xxxxxxxx"
                        className="block w-full text-center border-gray-300 rounded-lg shadow-sm focus:border-[var(--brand-blue)] focus:ring-[var(--brand-blue)]"
                    />
                )}

                {(errors.code || errors.recovery_code) && (
                    <p className="mt-2 text-sm text-red-600">{errors.code || errors.recovery_code}</p>
                )}

                <button
                    type="submit"
                    disabled={processing}
                    className="mt-6 w-full inline-flex justify-center items-center px-4 py-3 bg-[var(--brand-blue)] text-white font-semibold rounded-lg hover:bg-[var(--brand-blue-dark)] disabled:opacity-50 transition-colors"
                >
                    {processing ? 'Verifying…' : 'Verify'}
                </button>
            </form>

            <button
                type="button"
                onClick={toggle}
                className="mt-6 w-full text-center text-sm text-[var(--brand-blue)] hover:underline"
            >
                {useRecovery ? 'Use an authenticator code instead' : 'Use a recovery code instead'}
            </button>
        </GuestLayout>
    );
}
