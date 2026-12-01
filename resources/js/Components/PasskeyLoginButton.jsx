import { useState } from 'react';
import { startAuthentication } from '@simplewebauthn/browser';

/**
 * Passwordless "Sign in with a passkey" button (WebAuthn assertion) against the
 * laravel/passkeys login endpoints. Hidden when the browser has no WebAuthn support.
 */
export default function PasskeyLoginButton() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    if (typeof window !== 'undefined' && !window.PublicKeyCredential) return null;

    const signIn = async () => {
        setBusy(true); setError('');
        try {
            const { data } = await window.axios.get('/passkeys/login/options');
            const assertion = await startAuthentication({ optionsJSON: data.options });
            await window.axios.post('/passkeys/login', { credential: assertion });
            // Success — go to the customer home (avoids the verified-only dashboard gate).
            window.location.href = '/account/orders';
        } catch (e) {
            if (e?.name === 'NotAllowedError' || e?.name === 'AbortError') {
                setError('Passkey sign-in was cancelled.');
            } else {
                setError('Passkey sign-in failed. Try another method.');
            }
            setBusy(false);
        }
    };

    return (
        <div className="mt-4">
            <button
                type="button"
                onClick={signIn}
                disabled={busy}
                className="w-full inline-flex justify-center items-center gap-2 px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[var(--brand-blue)] focus:ring-offset-2 disabled:opacity-50 transition-colors"
            >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M12 2a5 5 0 0 0-5 5c0 1.5.6 2.8 1.6 3.8" />
                    <circle cx="12" cy="7" r="1.5" fill="currentColor" stroke="none" />
                    <path d="M12 12v9M9 21h6M12 16h3" />
                </svg>
                {busy ? 'Waiting…' : 'Sign in with a passkey'}
            </button>
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
    );
}
