import ApplicationLogo from '@/Components/ApplicationLogo';
import PageTransition from '@/Components/PageTransition';
import { Link, usePage } from '@inertiajs/react';

/**
 * Shared admin shell — top-navigation layout (per client spec). Every admin
 * page renders through this single component, so the structure stays DRY.
 */
export default function AdminLayout({ children, title = 'Admin', subtitle = null, actions = null }) {
    const page = usePage();

    // Admin identity comes from the legacy admin session, not the customer guard.
    const user = page.props.auth?.admin;
    const currentUrl = page.url;

    const navItems = [
        { label: 'Dashboard', href: '/admin/dashboard', roles: ['super_admin', 'order_manager', 'product_editor'] },
        { label: 'My Deliveries', href: '/admin/driver', roles: ['super_admin', 'driver'] },
        { label: 'Orders', href: '/admin/orders', roles: ['super_admin', 'order_manager'] },
        { label: 'Products', href: '/admin/products', roles: ['super_admin', 'product_editor', 'order_manager'] },
        { label: 'Stock Levels', href: '/admin/stock', roles: ['super_admin', 'order_manager'] },
        { label: 'Packing', href: '/admin/packing/category', roles: ['super_admin', 'order_manager'] },
        { label: 'Images', href: '/admin/images', roles: ['super_admin', 'product_editor'] },
        { label: 'Recommendations', href: '/admin/recommendations', roles: ['super_admin'] },
        { label: 'Chatbot', href: '/admin/chatbot', roles: ['super_admin'] },
        { label: 'Promotions', href: '/admin/promotions', roles: ['super_admin'] },
        { label: 'Users', href: '/admin/users', roles: ['super_admin'] },
        { label: 'Settings', href: '/admin/settings', roles: ['super_admin'] },
    ];

    const filteredNav = navItems.filter(item => item.roles.includes(user?.role));
    const isActive = (href) => currentUrl === href || currentUrl.startsWith(href + '/') || currentUrl.startsWith(href + '?');

    return (
        <div className="min-h-screen bg-gray-100 flex flex-col">
            {/* ── Top bar: brand + account ── */}
            <div className="bg-[var(--brand-blue)] text-white">
                <div className="max-w-screen-2xl mx-auto px-6 h-16 flex items-center justify-between">
                    <Link href="/admin/dashboard" className="flex items-center gap-3">
                        <ApplicationLogo variant="blue-bg" className="h-9 w-auto" />
                        <span className="font-bold text-lg">Silversky Admin</span>
                    </Link>
                    <div className="flex items-center gap-5 text-sm">
                        <Link href="/" className="text-blue-50 hover:text-white transition-colors">
                            View Storefront ↗
                        </Link>
                        {user && (
                            <Link href="/admin/profile" className="hidden sm:flex items-center gap-2 hover:opacity-90" title="My account">
                                <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-white/20 text-xs font-semibold">
                                    {(user.name || user.username || '?').slice(0, 2).toUpperCase()}
                                </span>
                                <span className="text-blue-50">{user.name || user.username}</span>
                            </Link>
                        )}
                        <form method="POST" action="/admin/logout">
                            <button type="submit" className="text-blue-50 hover:text-white transition-colors">
                                Logout
                            </button>
                        </form>
                    </div>
                </div>
            </div>

            {/* ── Horizontal navigation ── */}
            <nav className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm">
                <div className="max-w-screen-2xl mx-auto px-6">
                    <div className="flex gap-1 overflow-x-auto">
                        {filteredNav.map((item) => {
                            const active = isActive(item.href);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`whitespace-nowrap px-4 py-4 text-sm font-medium border-b-2 transition-colors ${
                                        active
                                            ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]'
                                            : 'border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300'
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </nav>

            {/* ── Page content ── */}
            <main className="flex-1">
                <div className="max-w-screen-2xl mx-auto px-6 py-8">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
                            {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
                        </div>
                        {actions && <div className="flex items-center gap-3">{actions}</div>}
                    </div>
                    <PageTransition>{children}</PageTransition>
                </div>
            </main>
        </div>
    );
}
