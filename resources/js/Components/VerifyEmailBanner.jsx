import { usePage, router } from '@inertiajs/react';
import { useState } from 'react';

/**
 * Non-blocking "please verify your email" bar. Shown to a signed-in customer whose
 * address isn't verified yet. It never gates checkout or browsing — it only offers
 * to resend the verification link. Hidden for verified and OAuth (pre-verified) users.
 */
export default function VerifyEmailBanner() {
    const { auth } = usePage().props;
    const [sent, setSent] = useState(false);
    const [sending, setSending] = useState(false);

    const user = auth?.user;
    if (!user || user.email_verified_at) return null;

    const resend = () => {
        setSending(true);
        router.post('/email/verification-notification', {}, {
            preserveScroll: true,
            onSuccess: () => setSent(true),
            onFinish: () => setSending(false),
        });
    };

    return (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-800">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                    Please verify your email address to secure your account.
                    {sent && <span className="font-medium"> A new link has been sent.</span>}
                </span>
                {!sent && (
                    <button
                        type="button"
                        onClick={resend}
                        disabled={sending}
                        className="font-semibold underline hover:no-underline disabled:opacity-50"
                    >
                        {sending ? 'Sending…' : 'Resend verification email'}
                    </button>
                )}
            </div>
        </div>
    );
}
