import Icon from '@/Components/Icon';
import { Link } from '@inertiajs/react';

/**
 * The shared two-panel "tabbed container" — a header bar, a left rail of tabs
 * (icon + label + optional count), a right content area, and an optional footer.
 * This is the common layout reused across the app (cart, account, planner results)
 * so every non-storefront page reads the same. Content is driven by the caller:
 * pass the active tab's content as children and swap it on `onTab`.
 *
 * Props:
 *  - title, subtitle, headerActions  — the header bar (headerActions sits on the right)
 *  - tabs: [{ key, label, icon, count }]  — the left rail (icon is an Icon name)
 *  - activeKey, onTab(key)            — controlled tab state
 *  - sidebarFooter                    — pinned to the bottom of the left rail (optional)
 *  - footer                           — a full-width footer row (optional)
 *  - children                         — the active tab's content
 */
export default function TwoPanel({
    title, subtitle, headerActions,
    tabs = [], activeKey, onTab = () => {},
    sidebarFooter, footer, children, className = '',
}) {
    return (
        <div className={`bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden ${className}`}>
            {(title || headerActions) && (
                <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                        {title && <h2 className="text-lg font-semibold text-gray-900">{title}</h2>}
                        {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
                    </div>
                    {headerActions && <div className="flex items-center gap-3">{headerActions}</div>}
                </div>
            )}

            <div className="flex flex-col md:flex-row">
                {tabs.length > 0 && (
                    <aside className="md:w-60 md:border-r border-gray-100 shrink-0 flex flex-col">
                        <nav className="flex md:flex-col overflow-x-auto p-2 gap-1">
                            {tabs.map((t) => {
                                const active = t.key === activeKey;
                                const cls = `flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${active ? 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)]' : 'text-gray-600 hover:bg-gray-50'}`;
                                const inner = (
                                    <>
                                        <span className="flex items-center gap-2 min-w-0">
                                            {t.icon && <Icon name={t.icon} className="w-4 h-4 shrink-0" />}
                                            <span className="truncate">{t.label}</span>
                                        </span>
                                        {t.count != null && (
                                            <span className={`text-xs rounded-full px-2 py-0.5 shrink-0 ${active ? 'bg-[var(--brand-blue)] text-white' : 'bg-gray-100 text-gray-500'}`}>{t.count}</span>
                                        )}
                                    </>
                                );
                                // A tab either navigates (href) or switches content in place (onTab).
                                return t.href
                                    ? <Link key={t.key} href={t.href} className={cls}>{inner}</Link>
                                    : <button key={t.key} type="button" onClick={() => onTab(t.key)} className={cls}>{inner}</button>;
                            })}
                        </nav>
                        {sidebarFooter && <div className="mt-auto border-t border-gray-100 p-3">{sidebarFooter}</div>}
                    </aside>
                )}

                <div className="flex-1 min-w-0">{children}</div>
            </div>

            {footer && <div className="px-5 py-3 border-t border-gray-100">{footer}</div>}
        </div>
    );
}
