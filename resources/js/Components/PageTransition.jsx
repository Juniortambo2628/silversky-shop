import { usePage } from '@inertiajs/react';

/**
 * Replays the subtle fade/rise whenever the path changes, keyed on the Inertia
 * page URL (path only, so query-string updates like filters don't remount).
 *
 * It lives INSIDE each persistent layout, so only the page content remounts on
 * navigation — the surrounding chrome (header, nav, cart, chat, banners, footer)
 * stays mounted. That's what turns section-to-section navigation from a full
 * remount ("reload" flash) into a true SPA transition.
 */
export default function PageTransition({ children }) {
    const path = usePage().url.split('?')[0];
    return (
        <div key={path} className="page-transition">
            {children}
        </div>
    );
}
