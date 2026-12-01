import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';

/**
 * Two-factor (TOTP) management, backed by Fortify's endpoints. Uses window.axios
 * (Breeze) which sends the X-XSRF-TOKEN header automatically.
 */
export default function TwoFactorAuthenticationForm({ className = '' }) {
    const { auth } = usePage().props;
    const confirmed = !!auth?.user?.two_factor_confirmed_at;

    const [setupInProgress, setSetupInProgress] = useState(false);
    const [qrSvg, setQrSvg] = useState('');
    const [recoveryCodes, setRecoveryCodes] = useState([]);
    const [confirmCode, setConfirmCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const showSecretData = async () => {
        const [qr, codes] = await Promise.all([
            window.axios.get('/user/two-factor-qr-code'),
            window.axios.get('/user/two-factor-recovery-codes'),
        ]);
        setQrSvg(qr.data.svg);
        setRecoveryCodes(codes.data);
    };

    const enable = async () => {
        setBusy(true); setError('');
        try {
            await window.axios.post('/user/two-factor-authentication');
            await showSecretData();
            setSetupInProgress(true);
        } catch (e) {
            setError('Could not start two-factor setup. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    const confirm = async () => {
        setBusy(true); setError('');
        try {
            await window.axios.post('/user/confirmed-two-factor-authentication', { code: confirmCode });
            setSetupInProgress(false);
            setConfirmCode('');
            router.reload({ only: ['auth'] });
        } catch (e) {
            setError('That code was incorrect. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    const regenerate = async () => {
        setBusy(true); setError('');
        try {
            await window.axios.post('/user/two-factor-recovery-codes');
            const codes = await window.axios.get('/user/two-factor-recovery-codes');
            setRecoveryCodes(codes.data);
        } finally {
            setBusy(false);
        }
    };

    const disable = async () => {
        setBusy(true); setError('');
        try {
            await window.axios.delete('/user/two-factor-authentication');
            setSetupInProgress(false);
            setQrSvg(''); setRecoveryCodes([]);
            router.reload({ only: ['auth'] });
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className={className}>
            <header>
                <h2 className="text-lg font-medium text-gray-900">Two-factor authentication</h2>
                <p className="mt-1 text-sm text-gray-600">
                    Add an extra layer of security using an authenticator app (Google Authenticator, Authy, 1Password…).
                </p>
            </header>

            <div className="mt-6">
                {confirmed ? (
                    <div className="space-y-4">
                        <p className="inline-flex items-center gap-2 text-sm font-medium text-green-700">
                            <span className="h-2 w-2 rounded-full bg-green-500" /> Two-factor authentication is on.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <button type="button" onClick={regenerate} disabled={busy}
                                className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium hover:bg-gray-50 disabled:opacity-50">
                                Regenerate recovery codes
                            </button>
                            <button type="button" onClick={disable} disabled={busy}
                                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-50">
                                Disable
                            </button>
                        </div>
                        {recoveryCodes.length > 0 && <RecoveryCodes codes={recoveryCodes} />}
                    </div>
                ) : setupInProgress ? (
                    <div className="space-y-4">
                        <p className="text-sm text-gray-600">Scan this QR code with your authenticator app, then enter the 6-digit code to finish.</p>
                        <div className="inline-block bg-white p-2 border border-gray-200 rounded-lg" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                        {recoveryCodes.length > 0 && <RecoveryCodes codes={recoveryCodes} />}
                        <div className="flex items-end gap-3">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Code</label>
                                <input value={confirmCode} onChange={(e) => setConfirmCode(e.target.value)}
                                    inputMode="numeric" placeholder="123456"
                                    className="w-40 text-center tracking-widest border-gray-300 rounded-lg shadow-sm focus:border-[var(--brand-blue)] focus:ring-[var(--brand-blue)]" />
                            </div>
                            <button type="button" onClick={confirm} disabled={busy || confirmCode.length < 6}
                                className="px-4 py-2 rounded-lg bg-[var(--brand-blue)] text-white text-sm font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-50">
                                Confirm & enable
                            </button>
                            <button type="button" onClick={disable} disabled={busy}
                                className="px-4 py-2 rounded-lg text-sm text-gray-500 hover:text-gray-700">Cancel</button>
                        </div>
                    </div>
                ) : (
                    <button type="button" onClick={enable} disabled={busy}
                        className="px-4 py-2 rounded-lg bg-[var(--brand-blue)] text-white text-sm font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-50">
                        {busy ? 'Starting…' : 'Enable two-factor authentication'}
                    </button>
                )}

                {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            </div>
        </section>
    );
}

function RecoveryCodes({ codes }) {
    return (
        <div className="rounded-lg bg-gray-50 border border-gray-200 p-3">
            <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Recovery codes — store these somewhere safe</p>
            <div className="grid grid-cols-2 gap-1 font-mono text-sm text-gray-700">
                {codes.map((c) => <span key={c}>{c}</span>)}
            </div>
        </div>
    );
}
