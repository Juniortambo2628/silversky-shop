import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { startRegistration } from '@simplewebauthn/browser';

/**
 * Passkey (WebAuthn) management. Registration uses @simplewebauthn/browser to run
 * the credential-creation ceremony against Fortify's laravel/passkeys endpoints.
 */
export default function PasskeysForm({ className = '' }) {
    const { passkeys = [] } = usePage().props;
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const supported = typeof window !== 'undefined' && !!window.PublicKeyCredential;

    const register = async () => {
        setBusy(true); setError('');
        try {
            const { data } = await window.axios.get('/user/passkeys/options');
            const attResp = await startRegistration({ optionsJSON: data.options });
            await window.axios.post('/user/passkeys', {
                name: name.trim() || 'Passkey',
                credential: attResp,
            });
            setName('');
            router.reload({ only: ['passkeys'] });
        } catch (e) {
            if (e?.name === 'NotAllowedError' || e?.name === 'AbortError') {
                setError('Passkey registration was cancelled.');
            } else {
                setError('Could not register a passkey. Please try again.');
            }
        } finally {
            setBusy(false);
        }
    };

    const remove = async (id) => {
        setBusy(true); setError('');
        try {
            await window.axios.delete(`/user/passkeys/${id}`);
            router.reload({ only: ['passkeys'] });
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className={className}>
            <header>
                <h2 className="text-lg font-medium text-gray-900">Passkeys</h2>
                <p className="mt-1 text-sm text-gray-600">
                    Sign in without a password using your device's fingerprint, face, screen lock, or a security key.
                </p>
            </header>

            <div className="mt-6 space-y-4">
                {passkeys.length > 0 && (
                    <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
                        {passkeys.map((pk) => (
                            <li key={pk.id} className="flex items-center justify-between gap-4 px-4 py-3">
                                <div>
                                    <p className="text-sm font-medium text-gray-800">{pk.name}</p>
                                    <p className="text-xs text-gray-400">
                                        Added {pk.created_at}{pk.last_used_at ? ` · last used ${pk.last_used_at}` : ' · never used'}
                                    </p>
                                </div>
                                <button type="button" onClick={() => remove(pk.id)} disabled={busy}
                                    className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50">
                                    Remove
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                {supported ? (
                    <div className="flex flex-wrap items-end gap-3">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Name this passkey (optional)</label>
                            <input value={name} onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. My laptop"
                                className="w-56 border-gray-300 rounded-lg shadow-sm focus:border-[var(--brand-blue)] focus:ring-[var(--brand-blue)]" />
                        </div>
                        <button type="button" onClick={register} disabled={busy}
                            className="px-4 py-2 rounded-lg bg-[var(--brand-blue)] text-white text-sm font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-50">
                            {busy ? 'Waiting…' : 'Add a passkey'}
                        </button>
                    </div>
                ) : (
                    <p className="text-sm text-gray-500">This browser doesn't support passkeys.</p>
                )}

                {error && <p className="text-sm text-red-600">{error}</p>}
            </div>
        </section>
    );
}
