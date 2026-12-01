import TwoPanel from '@/Components/TwoPanel';

// Account-area navigation — the left rail shared by every signed-in account page,
// so the dashboard, orders, saved places and profile all read as one section.
const NAV = [
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '/dashboard' },
    { key: 'orders', label: 'My Orders', icon: 'orders', href: '/account/orders' },
    { key: 'locations', label: 'Saved places', icon: 'pin', href: '/account/locations' },
    { key: 'profile', label: 'Edit profile', icon: 'user', href: '/profile' },
];

/**
 * Shared shell for account pages: the common two-panel layout with the account nav on
 * the left and the page's content on the right. Pages pass `active` (the current nav
 * key), an optional `title`/`headerActions`, and their content as children.
 */
export default function AccountShell({ active, title, subtitle, headerActions, footer, children }) {
    const tabs = NAV.map((n) => ({ ...n, key: n.key }));
    return (
        <TwoPanel
            title={title}
            subtitle={subtitle}
            headerActions={headerActions}
            tabs={tabs}
            activeKey={active}
            footer={footer}
        >
            <div className="p-5">{children}</div>
        </TwoPanel>
    );
}
