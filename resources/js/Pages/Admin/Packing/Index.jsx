import AdminLayout from '@/Layouts/AdminLayout';
import Icon from '@/Components/Icon';
import { Head } from '@inertiajs/react';
import { useState } from 'react';

export default function PackingIndex({ byCategory = {}, bySite = [] }) {
    const [view, setView] = useState('category');

    const categoryEntries = Object.entries(byCategory);

    return (
        <AdminLayout
            title="Packing Lists"
            actions={
                <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
                    <Icon name="printer" className="w-4 h-4" /> Print
                </button>
            }
        >
            <Head title="Packing Lists - Silversky Admin" />

            <div className="flex flex-wrap items-center gap-3 mb-6 print:hidden">
                <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1">
                    {[['category', 'By Category'], ['site', 'By Delivery Site']].map(([key, label]) => (
                        <button
                            key={key}
                            onClick={() => setView(key)}
                            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${view === key ? 'bg-[var(--brand-blue)] text-white' : 'text-gray-600 hover:text-gray-900'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {view === 'category' ? (
                categoryEntries.length > 0 ? (
                    <div className="space-y-6">
                        {categoryEntries.map(([category, items]) => (
                            <div key={category} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                                <div className="px-6 py-3 border-b border-gray-200 bg-gray-50 flex justify-between">
                                    <h3 className="font-semibold text-gray-800">{category}</h3>
                                    <span className="text-sm text-gray-500">{items.reduce((s, i) => s + Number(i.qty || 0), 0)} units</span>
                                </div>
                                <table className="w-full">
                                    <thead className="bg-white">
                                        <tr>
                                            {['Product', 'Colour', 'Qty', 'Company', 'Delivery site'].map((h) => (
                                                <th key={h} className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {items.map((it, i) => (
                                            <tr key={i}>
                                                <td className="px-6 py-2 text-sm text-gray-900">{it.product}</td>
                                                <td className="px-6 py-2 text-sm text-gray-500">{it.color || '—'}</td>
                                                <td className="px-6 py-2 text-sm font-medium text-gray-900">{it.qty}</td>
                                                <td className="px-6 py-2 text-sm text-gray-600">{it.company}</td>
                                                <td className="px-6 py-2 text-sm text-gray-600">{it.site || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="bg-white rounded-lg border border-gray-200 px-6 py-12 text-center text-gray-500">No items to pack.</div>
                )
            ) : (
                bySite.length > 0 ? (
                    <div className="space-y-6">
                        {bySite.map((entry) => (
                            <div key={entry.order.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                                <div className="px-6 py-3 border-b border-gray-200 bg-gray-50">
                                    <h3 className="font-semibold text-gray-800">{entry.order.delivery_site || 'No site specified'}</h3>
                                    <p className="text-sm text-gray-500">{entry.order.company_name} · {entry.order.custom_order_id || entry.order.id}</p>
                                </div>
                                <table className="w-full">
                                    <thead className="bg-white">
                                        <tr>
                                            {['Product', 'Colour', 'Qty'].map((h) => (
                                                <th key={h} className="px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {entry.items.map((it, i) => (
                                            <tr key={i}>
                                                <td className="px-6 py-2 text-sm text-gray-900">{it.product_name}</td>
                                                <td className="px-6 py-2 text-sm text-gray-500">{it.color_name || '—'}</td>
                                                <td className="px-6 py-2 text-sm font-medium text-gray-900">{it.quantity}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="bg-white rounded-lg border border-gray-200 px-6 py-12 text-center text-gray-500">No orders to pack.</div>
                )
            )}
        </AdminLayout>
    );
}
