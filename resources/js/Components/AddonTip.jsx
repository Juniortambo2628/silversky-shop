import { Link, usePage } from '@inertiajs/react';
import Icon from '@/Components/Icon';

/**
 * Admin-authored inline add-on tip. Filtered by `line` (optional) so each
 * surface only renders the tips relevant to its context: the cart passes the
 * set of service lines in the cart; a product detail page passes its own
 * line. Renders at most one tip to keep the surface quiet.
 */
export default function AddonTip({ lines = null, className = '' }) {
    const { addonTips } = usePage().props;
    if (!Array.isArray(addonTips) || addonTips.length === 0) return null;

    // "lines" is null (any-context pass-through) or an array of line slugs the
    // caller cares about. A null line on the tip matches any context.
    const want = Array.isArray(lines) ? lines : null;
    const pick = addonTips.find((t) => !t.line || want === null || want.includes(t.line));
    if (!pick) return null;

    const body = (
        <span className="inline-flex items-center gap-2 min-w-0">
            {pick.icon && <Icon name={pick.icon} className="w-4 h-4 shrink-0 text-[var(--brand-blue)]" />}
            <span className="text-sm text-gray-700 min-w-0">{pick.message}</span>
            {pick.link_text && pick.link_url && <span className="text-sm font-semibold text-[var(--brand-blue)] whitespace-nowrap">{pick.link_text} →</span>}
        </span>
    );

    const linked = pick.link_url
        ? (pick.link_url.startsWith('/')
            ? <Link href={pick.link_url} className="group block hover:opacity-90">{body}</Link>
            : <a href={pick.link_url} className="group block hover:opacity-90">{body}</a>)
        : body;

    return (
        <div className={`rounded-lg border border-[var(--brand-blue)]/30 bg-[var(--brand-blue-pale)]/60 px-3 py-2 ${className}`}>
            {linked}
        </div>
    );
}
