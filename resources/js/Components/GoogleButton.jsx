import { usePage } from '@inertiajs/react';

/**
 * "Continue with Google" button. Renders nothing unless Google OAuth is
 * configured in admin Settings (config.google_enabled). It is a plain anchor,
 * not an Inertia link, because the target performs a full-page OAuth redirect.
 */
export default function GoogleButton({ label = 'Continue with Google' }) {
    const { config } = usePage().props;

    if (!config?.google_enabled) return null;

    return (
        <>
            <a
                href="/auth/google/redirect"
                className="w-full inline-flex justify-center items-center gap-3 px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[var(--brand-blue)] focus:ring-offset-2 transition-colors"
            >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-.97 2.6-2.07 3.4v2.8h3.35C20.2 18.4 21.3 15.5 21.3 12c0-.7-.06-1.4-.18-2z"/>
                    <path fill="#34A853" d="M12 21.3c2.8 0 5.14-.93 6.85-2.5l-3.35-2.6c-.93.62-2.12.98-3.5.98-2.7 0-4.98-1.82-5.8-4.27H2.75v2.68C4.46 19.1 7.96 21.3 12 21.3z"/>
                    <path fill="#4A90D9" d="M6.2 12.9c-.2-.62-.32-1.28-.32-1.95s.12-1.33.32-1.95V6.32H2.75A9.3 9.3 0 0 0 1.7 11c0 1.5.36 2.9 1.05 4.15z"/>
                    <path fill="#FBBC05" d="M12 4.77c1.53 0 2.9.53 3.98 1.56l2.98-2.98C17.14 1.7 14.8.7 12 .7 7.96.7 4.46 2.9 2.75 6.32L6.2 9c.82-2.45 3.1-4.23 5.8-4.23z"/>
                </svg>
                {label}
            </a>

            <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-gray-200" />
                <span className="text-xs uppercase tracking-wide text-gray-400">or</span>
                <span className="h-px flex-1 bg-gray-200" />
            </div>
        </>
    );
}
