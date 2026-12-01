import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link } from '@inertiajs/react';

const money = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

const statusBadge = (status) => ({
    Pending: 'bg-yellow-100 text-yellow-800',
    Approved: 'bg-green-100 text-green-800',
    Invoiced: 'bg-blue-100 text-blue-800',
    Fulfilled: 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)]',
    Cancelled: 'bg-red-100 text-red-800',
}[status] || 'bg-gray-100 text-gray-800');

export default function Dashboard({ stats = {}, pendingPayments = 0, productCount = 0, recentOrders = [] }) {
    const cards = [
        { label: 'Total Orders', value: stats.total || 0, href: '/admin/orders', color: 'text-gray-900' },
        { label: 'Revenue', value: money(stats.revenue), href: '/admin/orders', color: 'text-[var(--brand-blue)]' },
        { label: 'Pending Payments', value: pendingPayments, href: '/admin/orders?status=Pending', color: 'text-yellow-600' },
        { label: 'Products', value: productCount, href: '/admin/products', color: 'text-gray-900' },
    ];

    return (
        <AdminLayout title="Dashboard">
            <Head title="Dashboard - Silversky Admin" />

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                {cards.map((c) => (
                    <Link key={c.label} href={c.href} className="bg-white rounded-lg shadow-sm p-5 border border-gray-200 hover:shadow-md transition-shadow">
                        <div className="text-sm text-gray-500">{c.label}</div>
                        <div className={`text-2xl font-bold mt-1 ${c.color}`}>{c.value}</div>
                    </Link>
                ))}
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                    <h2 className="text-lg font-semibold text-gray-800">Recent orders</h2>
                    <Link href="/admin/orders" className="text-sm text-[var(--brand-blue)] hover:underline">View all</Link>
                </div>
                {recentOrders.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    {['Order', 'Company', 'Total', 'Status', 'Date'].map((h) => (
                                        <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {recentOrders.map((o) => (
                                    <tr key={o.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-3 whitespace-nowrap">
                                            <Link href={`/admin/orders/${o.id}`} className="text-[var(--brand-blue)] hover:underline font-medium">{o.custom_order_id || o.id}</Link>
                                        </td>
                                        <td className="px-6 py-3 text-sm text-gray-900">{o.company_name}</td>
                                        <td className="px-6 py-3 text-sm font-medium text-gray-900 whitespace-nowrap">{money(o.total)}</td>
                                        <td className="px-6 py-3 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge(o.status)}`}>{o.status}</span>
                                        </td>
                                        <td className="px-6 py-3 text-sm text-gray-500 whitespace-nowrap">{o.created_at ? new Date(o.created_at).toLocaleDateString() : '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="px-6 py-12 text-center"><p className="text-gray-500">No orders yet.</p></div>
                )}
            </div>
        </AdminLayout>
    );
}
