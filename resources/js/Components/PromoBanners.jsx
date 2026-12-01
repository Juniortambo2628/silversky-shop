import { Link } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import Icon from '@/Components/Icon';

// Tone → background + accent + default icon. The admin picks the tone per banner;
// the icon makes the message scannable in a crowded storefront.
const TONE = {
    info:    { bg: 'bg-[var(--brand-blue)]',  icon: 'sparkles' },
    sale:    { bg: 'bg-amber-500',            icon: 'tag' },
    holiday: { bg: 'bg-rose-600',             icon: 'calendar' },
};

// A banner's identity for dismissal purposes — stable across reloads so a reader
// doesn't see the same message after waving it off.
const idOf = (b, i) => `${b.tone || 'info'}:${b.message || ''}:${b.link_text || ''}:${b.link_url || ''}:${i}`;

/**
 * Admin-authored promotional banners across the public site (configured in
 * Admin → Promotions, shared globally via Inertia). Readers can dismiss each one
 * (per browser), and when several are live they auto-rotate so each gets screen
 * time without stacking vertical space. Renders nothing when there are no
 * remaining banners.
 */
export default function PromoBanners({ banners = [] }) {
    const list = Array.isArray(banners) ? banners.filter((b) => b && b.message) : [];
    const [dismissed, setDismissed] = useState(() => {
        if (typeof window === 'undefined') return new Set();
        try { return new Set(JSON.parse(sessionStorage.getItem('silversky_promo_dismissed') || '[]')); }
        catch { return new Set(); }
    });

    const visible = useMemo(() => list.filter((b, i) => !dismissed.has(idOf(b, i))), [list, dismissed]);

    const [index, setIndex] = useState(0);
    useEffect(() => { setIndex(0); }, [visible.length]);
    useEffect(() => {
        if (visible.length < 2) return undefined;
        const t = window.setInterval(() => setIndex((n) => (n + 1) % visible.length), 7000);
        return () => window.clearInterval(t);
    }, [visible.length]);

    if (visible.length === 0) return null;

    const dismiss = (b, i) => {
        const id = idOf(b, i);
        const next = new Set(dismissed);
        next.add(id);
        setDismissed(next);
        try { sessionStorage.setItem('silversky_promo_dismissed', JSON.stringify(Array.from(next))); } catch { /* ignore */ }
    };

    // Show one at a time — the carousel keeps the strip to a single line.
    const current = visible[Math.min(index, visible.length - 1)];
    const originalIndex = list.indexOf(current);
    const tone = TONE[current.tone] || TONE.info;
    const iconName = current.icon || tone.icon;

    const body = (
        <span className="inline-flex items-center gap-2 min-w-0">
            <Icon name={iconName} className="w-4 h-4 shrink-0 opacity-90" />
            <span className="font-medium truncate sm:whitespace-normal">{current.message}</span>
            {current.link_text && current.link_url && (
                <span className="underline underline-offset-2 font-semibold whitespace-nowrap">{current.link_text} →</span>
            )}
        </span>
    );

    const link = current.link_url && (
        current.link_url.startsWith('/')
            ? <Link href={current.link_url} className="min-w-0 hover:opacity-90">{body}</Link>
            : <a href={current.link_url} className="min-w-0 hover:opacity-90">{body}</a>
    );

    return (
        <div className={`${tone.bg} text-white text-sm relative z-50`}>
            <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-center gap-3">
                <div className="flex-1 min-w-0 text-center">
                    {link || body}
                </div>

                {visible.length > 1 && (
                    <div className="hidden sm:flex items-center gap-1 opacity-80 text-[11px] tabular-nums">
                        {visible.map((_, i) => (
                            <span key={i} aria-hidden
                                className={`inline-block w-1.5 h-1.5 rounded-full ${i === index ? 'bg-white' : 'bg-white/40'}`} />
                        ))}
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => dismiss(current, originalIndex)}
                    className="shrink-0 rounded-full p-1 text-white/80 hover:text-white hover:bg-white/15"
                    aria-label="Dismiss banner"
                >
                    <Icon name="close" className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );
}
