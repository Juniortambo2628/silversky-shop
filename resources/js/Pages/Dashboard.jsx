import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AccountShell from '@/Components/AccountShell';
import StatusBadge from '@/Components/StatusBadge';
import Icon from '@/Components/Icon';
import { Head, Link, usePage } from '@inertiajs/react';

const money = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

const SERVICE_LINES = [
    { slug: 'catering', label: 'Catering', icon: 'catering' },
    { slug: 'sanitation', label: 'Sanitation', icon: 'sanitation' },
    { slug: 'av', label: 'AV & Production', icon: 'av' },
    { slug: 'furniture', label: 'Furniture', icon: 'furniture' },
];

export default function Dashboard({ stats = {}, recentOrders = [] }) {
    const { auth } = usePage().props;
    const firstName = (auth.user?.name || '').split(' ')[0] || 'there';

    return (
        <>
            <Head title="Dashboard — Silversky Events" />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <AccountShell active="dashboard" title="Dashboard" subtitle={`Welcome back, ${firstName}`}>
                    {/* Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <StatCard label="Total Orders" value={stats.total_orders ?? 0} icon="document" color="bg-[var(--brand-blue)]/10 text-[var(--brand-blue)]" />
                        <StatCard label="Total Spent" value={money(stats.total_spent ?? 0)} icon="cash" color="bg-emerald-50 text-emerald-600" />
                        <StatCard label="Pending" value={stats.pending_count ?? 0} icon="clock" color="bg-amber-50 text-amber-600" />
                        <StatCard label="Fulfilled" value={stats.fulfilled_count ?? 0} icon="check-circle" color="bg-[var(--brand-blue)]/10 text-[var(--brand-blue)]" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
                        {/* Recent orders */}
                        <div className="lg:col-span-2">
                            <div className="rounded-xl border border-gray-200">
                                <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
                                    <h3 className="text-sm font-semibold text-gray-900">Recent Orders</h3>
                                    <Link href="/account/orders" className="text-sm font-medium text-[var(--brand-blue)] hover:underline inline-flex items-center gap-1">
                                        View all <Icon name="arrow-right" className="w-3.5 h-3.5" />
                                    </Link>
                                </div>
                                {recentOrders.length === 0 ? (
                                    <div className="px-6 py-12 text-center">
                                        <p className="text-gray-400 text-sm mb-4">You haven't placed any orders yet.</p>
                                        <Link href="/furniture" className="inline-flex items-center bg-[var(--brand-blue)] text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[var(--brand-blue-dark)] transition-colors">
                                            Browse catalog
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-100">
                                        {recentOrders.map((order) => {
                                            const ref = order.custom_order_id || order.id;
                                            const date = (order.created_at || '').substring(0, 10);
                                            return (
                                                <Link key={order.id} href={`/account/orders/${order.id}`}
                                                    className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition-colors group">
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2.5">
                                                            <span className="font-mono text-sm font-bold text-[var(--brand-blue)] group-hover:underline">{ref}</span>
                                                            <StatusBadge status={order.status} />
                                                        </div>
                                                        <div className="text-xs text-gray-400 mt-0.5">{date} · {order.company_name}</div>
                                                    </div>
                                                    <span className="text-sm font-bold text-gray-900 whitespace-nowrap ml-4">{money(order.total)}</span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Browse services */}
                        <div className="rounded-xl border border-gray-200 p-5">
                            <h3 className="text-sm font-semibold text-gray-900 mb-3">Browse Services</h3>
                            <div className="grid grid-cols-2 gap-3">
                                {SERVICE_LINES.map((line) => (
                                    <Link key={line.slug} href={`/${line.slug}`}
                                        className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-100 hover:border-[var(--brand-blue)] hover:bg-[var(--brand-blue)]/5 transition-all text-center">
                                        <Icon name={line.icon} className="w-7 h-7 text-[var(--brand-blue)]" />
                                        <span className="text-xs font-semibold text-gray-700">{line.label}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    </div>
                </AccountShell>
            </div>
        </>
    );
}

function StatCard({ icon, label, value, color }) {
    return (
        <div className="rounded-xl border border-gray-200 p-4">
            <div className={`inline-flex items-center justify-center w-9 h-9 rounded-lg mb-2 ${color}`}>
                <Icon name={icon} className="w-5 h-5" />
            </div>
            <div className="text-xs text-gray-500 font-medium">{label}</div>
            <div className="text-xl font-bold text-gray-900 mt-0.5">{value}</div>
        </div>
    );
}

// Shared storefront chrome (header/footer/chat) — the same layout as every other page.
Dashboard.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
