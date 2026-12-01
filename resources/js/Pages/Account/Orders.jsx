import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AccountShell from '@/Components/AccountShell';
import StatusBadge from '@/Components/StatusBadge';
import { Head, Link, router } from '@inertiajs/react';

const money = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

const statIcons = {
    total_orders: (
        <svg className="w-6 h-6 text-[var(--brand-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
    ),
    total_spent: (
        <svg className="w-6 h-6 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    ),
    pending_count: (
        <svg className="w-6 h-6 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    ),
    fulfilled_count: (
        <svg className="w-6 h-6 text-[var(--brand-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    ),
};

export default function Orders({
    orders = [],
    stats = {},
    statuses = [],
    statusFilter = null,
    pagination = {},
}) {
    const handleFilterChange = (e) => {
        const value = e.target.value;
        router.get('/account/orders', value ? { status: value } : {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="My Orders — Silversky Events" />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <AccountShell
                    active="orders"
                    title="My Orders"
                    subtitle="View and track all your orders with Silversky Events."
                    headerActions={
                        <select
                            id="status-filter"
                            value={statusFilter || ''}
                            onChange={handleFilterChange}
                            className="text-sm border border-gray-300 rounded-lg px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-[var(--brand-blue)]/30 focus:border-[var(--brand-blue)]"
                        >
                            <option value="">All Statuses</option>
                            {statuses.map(s => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>
                    }
                >
                    {/* ── Stats cards ── */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                        <StatCard icon={statIcons.total_orders} label="Total Orders" value={stats.total_orders ?? 0} />
                        <StatCard icon={statIcons.total_spent} label="Total Spent" value={money(stats.total_spent ?? 0)} />
                        <StatCard icon={statIcons.pending_count} label="Pending" value={stats.pending_count ?? 0} />
                        <StatCard icon={statIcons.fulfilled_count} label="Fulfilled" value={stats.fulfilled_count ?? 0} />
                    </div>

                    <div className="text-sm text-gray-500 mb-4">
                        {pagination.total ?? 0} order{(pagination.total ?? 0) !== 1 ? 's' : ''}
                    </div>

                    {orders.length === 0 ? (
                        <EmptyState statusFilter={statusFilter} />
                    ) : (
                        <div className="space-y-4">
                            {orders.map(order => (
                                <OrderCard key={order.id} order={order} />
                            ))}
                        </div>
                    )}

                    {pagination.totalPages > 1 && (
                        <Pagination pagination={pagination} statusFilter={statusFilter} />
                    )}
                </AccountShell>
            </div>
        </>
    );
}

function StatCard({ icon, label, value }) {
    return (
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-3 shadow-sm">
            <div className="shrink-0">{icon}</div>
            <div>
                <div className="text-xs text-gray-500 font-medium">{label}</div>
                <div className="text-lg font-bold text-gray-900">{value}</div>
            </div>
        </div>
    );
}

function OrderCard({ order }) {
    const ref = order.custom_order_id || order.id;
    const date = (order.created_at || '').substring(0, 10);

    return (
        <Link
            href={`/account/orders/${order.id}`}
            className="block bg-white rounded-xl border border-gray-200 p-5 hover:border-[var(--brand-blue)] hover:shadow-md transition-all duration-200 group"
        >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Left: order info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1.5">
                        <span className="font-mono font-bold text-[var(--brand-blue)] text-sm group-hover:underline">
                            {ref}
                        </span>
                        <StatusBadge status={order.status} />
                    </div>
                    <div className="text-sm text-gray-600 truncate">
                        {order.company_name}
                        {order.delivery_site && (
                            <span className="text-gray-400"> · {order.delivery_site}</span>
                        )}
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">
                        {date} · {order.item_count} item{order.item_count !== 1 ? 's' : ''} · {order.payment_method || '—'}
                    </div>
                </div>

                {/* Right: total + arrow */}
                <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-gray-900 whitespace-nowrap">
                        {money(order.total)}
                    </span>
                    <svg className="w-5 h-5 text-gray-300 group-hover:text-[var(--brand-blue)] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </div>
            </div>
        </Link>
    );
}

function EmptyState({ statusFilter }) {
    return (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
            <div className="mx-auto w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
                {statusFilter ? 'No matching orders' : 'No orders yet'}
            </h3>
            <p className="text-sm text-gray-500 mb-6">
                {statusFilter
                    ? `You have no orders with status "${statusFilter}".`
                    : 'Once you place an order, it will appear here.'
                }
            </p>
            {statusFilter ? (
                <Link
                    href="/account/orders"
                    className="inline-flex items-center text-sm font-semibold text-[var(--brand-blue)] hover:underline"
                >
                    View all orders
                </Link>
            ) : (
                <Link
                    href="/furniture"
                    className="inline-flex items-center bg-[var(--brand-blue)] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[var(--brand-blue-dark)] transition-colors"
                >
                    Browse catalog
                </Link>
            )}
        </div>
    );
}

function Pagination({ pagination, statusFilter }) {
    const pages = [];
    for (let i = 1; i <= pagination.totalPages; i++) {
        pages.push(i);
    }

    return (
        <div className="flex justify-center mt-8 gap-2">
            {pages.map(p => {
                const params = { page: p };
                if (statusFilter) params.status = statusFilter;

                return (
                    <Link
                        key={p}
                        href={`/account/orders?${new URLSearchParams(params)}`}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                            p === pagination.page
                                ? 'bg-[var(--brand-blue)] text-white shadow-sm'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                        }`}
                    >
                        {p}
                    </Link>
                );
            })}
        </div>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
Orders.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
