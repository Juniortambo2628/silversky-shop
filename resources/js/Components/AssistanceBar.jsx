import Icon from '@/Components/Icon';

// A persistent "we can help" prompt shown through the ordering flow — many clients
// prefer to talk to a person rather than complete a detailed order online (5 Oct demo
// review). Links straight to a call or an email; the chat widget covers the rest.
const PHONE_DISPLAY = '+254 731 001 723';
const PHONE_TEL = '+254731001723';
const EMAIL = 'info@silverskyevents.com';

export default function AssistanceBar({ className = '', compact = false }) {
    return (
        <div className={`rounded-xl border border-gray-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 ${className}`}>
            <p className="text-sm text-gray-600 flex-1">
                {compact ? 'Prefer a hand?' : 'Prefer to order with a hand?'} Our team is happy to help you plan and price your event.
            </p>
            <div className="flex items-center gap-2 shrink-0">
                <a href={`tel:${PHONE_TEL}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-[var(--brand-blue)] text-white hover:bg-[var(--brand-blue-dark)] transition-colors">
                    <Icon name="phone" className="w-4 h-4" /> Call us
                </a>
                <a href={`mailto:${EMAIL}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border border-[var(--brand-blue)] text-[var(--brand-blue)] hover:bg-[var(--brand-blue-pale)] transition-colors">
                    <Icon name="mail" className="w-4 h-4" /> Email us
                </a>
            </div>
            {!compact && (
                <span className="hidden lg:inline text-xs text-gray-400 whitespace-nowrap">{PHONE_DISPLAY}</span>
            )}
        </div>
    );
}
