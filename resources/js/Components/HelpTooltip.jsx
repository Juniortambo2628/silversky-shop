import { useState } from 'react';

/**
 * Small "?" affordance that reveals admin-set help text (e.g. serving size). Shows on
 * hover (desktop) and tap (mobile). Renders nothing when there's no text. Kept generic
 * so it can be reused anywhere a short contextual note is useful.
 */
export default function HelpTooltip({ text, label = 'More information' }) {
    const [open, setOpen] = useState(false);

    if (!text) return null;

    return (
        <span className="relative inline-flex shrink-0">
            <button
                type="button"
                aria-label={label}
                aria-expanded={open}
                onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
                onMouseEnter={() => setOpen(true)}
                onMouseLeave={() => setOpen(false)}
                onBlur={() => setOpen(false)}
                className="inline-flex items-center justify-center h-4 w-4 rounded-full border border-gray-300 text-[10px] font-bold leading-none text-gray-400 hover:text-[var(--brand-blue)] hover:border-[var(--brand-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-blue)]"
            >
                ?
            </button>
            {open && (
                <span
                    role="tooltip"
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-1/2 bottom-full mb-2 -translate-x-1/2 z-40 w-52 max-w-[70vw] rounded-lg bg-gray-900 text-white text-xs font-normal px-3 py-2 shadow-lg text-left whitespace-normal"
                >
                    {text}
                    <span className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
                </span>
            )}
        </span>
    );
}
