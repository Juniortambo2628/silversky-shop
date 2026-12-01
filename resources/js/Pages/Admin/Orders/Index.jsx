import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';

const statusBadge = (status) => ({
    Pending: 'bg-yellow-100 text-yellow-800',
    Approved: 'bg-green-100 text-green-800',
    Invoiced: 'bg-blue-100 text-blue-800',
    Fulfilled: 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)]',
    Cancelled: 'bg-red-100 text-red-800',
}[status] || 'bg-gray-100 text-gray-800');

const payBadge = (v) => ({
    verified: 'bg-green-100 text-green-800',
    pending: 'bg-yellow-100 text-yellow-800',
    rejected: 'bg-red-100 text-red-800',
    unverified: 'bg-gray-100 text-gray-600',
}[v] || 'bg-gray-100 text-gray-600');

export default function OrdersList({ orders = [], stats = {}, filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');
    const statuses = filters.statuses || [];

    const applyFilters = (next = {}) => {
        const params = {
            search: next.search !== undefined ? next.search : search,
            status: next.status !== undefined ? next.status : (filters.status || ''),
        };
        Object.keys(params).forEach((k) => !params[k] && delete params[k]);
        router.get('/admin/orders', params, { preserveState: true, preserveScroll: true, replace: true });
    };

    const money = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

    return (
        <AdminLayout
            title="Orders"
            actions={
                <>
                    <a href="/admin/export" className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">Export CSV</a>
                    <Link href="/admin/packing/category" className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">Packing List</Link>
                </>
            }
        >
            <Head title="Orders - Silversky Admin" />

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                {[
                    { label: 'Total Orders', value: stats.total || 0, color: 'text-gray-900' },
                    { label: 'Pending', value: stats.pending || 0, color: 'text-yellow-600' },
                    { label: 'Approved', value: stats.approved || 0, color: 'text-green-600' },
                    { label: 'Revenue', value: money(stats.revenue), color: 'text-[var(--brand-blue)]' },
                ].map((s) => (
                    <div key={s.label} className="bg-white rounded-lg shadow-sm p-4 border border-gray-200">
                        <div className="text-sm text-gray-500">{s.label}</div>
                        <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6 flex flex-col sm:flex-row gap-3">
                <form
                    onSubmit={(e) => { e.preventDefault(); applyFilters(); }}
                    className="flex-1 flex gap-3"
                >
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search company, contact, order ID, email…"
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent"
                    />
                    <button type="submit" className="px-4 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-medium hover:bg-[var(--brand-blue-dark)]">
                        Search
                    </button>
                </form>
                <select
                    value={filters.status || ''}
                    onChange={(e) => applyFilters({ status: e.target.value })}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)]"
                >
                    <option value="">All Statuses</option>
                    {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                {(filters.search || filters.status) && (
                    <button
                        onClick={() => { setSearch(''); router.get('/admin/orders', {}, { preserveScroll: true, replace: true }); }}
                        className="px-4 py-2 text-sm text-gray-500 hover:text-red-600"
                    >
                        Clear
                    </button>
                )}
            </div>

            {/* Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                {orders.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    {['Order ID', 'Company', 'Contact', 'Line', 'Total', 'Payment', 'Status', 'Date'].map((h) => (
                                        <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {orders.map((order) => (
                                    <tr key={order.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <Link href={`/admin/orders/${order.id}`} className="text-[var(--brand-blue)] hover:underline font-medium">
                                                {order.custom_order_id || order.id}
                                            </Link>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{order.company_name}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{order.contact_name}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 capitalize">{order.event_slug}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{money(order.total)}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${payBadge(order.payment_verification_status)}`}>
                                                {order.payment_verification_status || 'unverified'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge(order.status)}`}>
                                                {order.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {order.created_at ? new Date(order.created_at).toLocaleDateString() : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="px-6 py-12 text-center">
                        <p className="text-gray-500">No orders found.</p>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
