import AdminLayout from '@/Layouts/AdminLayout';
import { Head, usePage, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';

export default function StockIndex({ rows = [], categories = [] }) {
    const { flash } = usePage().props;
    const [search, setSearch] = useState('');
    const [cat, setCat] = useState('');
    const [edits, setEdits] = useState({}); // { code: value }
    const [processing, setProcessing] = useState(false);

    const catName = useMemo(() => {
        const m = {};
        categories.forEach((c) => { m[c.id] = c.name; });
        return m;
    }, [categories]);

    const filtered = useMemo(() => rows.filter((r) => {
        const ms = !search || r.name.toLowerCase().includes(search.toLowerCase()) || r.code.toLowerCase().includes(search.toLowerCase());
        const mc = !cat || r.category_id === cat;
        return ms && mc;
    }), [rows, search, cat]);

    const setLimit = (code, value) => setEdits((e) => ({ ...e, [code]: value }));
    const limitValue = (r) => (edits[r.code] !== undefined ? edits[r.code] : (r.stock_limit ?? ''));

    const save = (e) => {
        e.preventDefault();
        setProcessing(true);
        router.post('/admin/stock', { limits: edits }, {
            preserveScroll: true,
            onSuccess: () => setEdits({}),
            onFinish: () => setProcessing(false),
        });
    };

    const pctColor = (pct) => pct === null ? 'bg-gray-200' : pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-yellow-500' : 'bg-green-500';

    return (
        <AdminLayout
            title="Stock Levels"
            subtitle="Set an availability limit per product; usage counts confirmed orders across all service lines."
            actions={
                <button type="submit" form="stock-form" disabled={processing || Object.keys(edits).length === 0} className="px-5 py-2 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-50">
                    {processing ? 'Saving…' : `Save${Object.keys(edits).length ? ` (${Object.keys(edits).length})` : ''}`}
                </button>
            }
        >
            <Head title="Stock - Silversky Admin" />

            {flash?.success && <div className="mb-6 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>}

            <form id="stock-form" onSubmit={save}>
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6 flex flex-col sm:flex-row gap-3">
                    <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code or name…" className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent" />
                    <select value={cat} onChange={(e) => setCat(e.target.value)} className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)]">
                        <option value="">All Categories</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>

                <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    {['Code', 'Name', 'Category', 'Ordered', 'Limit', 'Usage'].map((h) => (
                                        <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {filtered.map((r) => (
                                    <tr key={r.code} className="hover:bg-gray-50">
                                        <td className="px-4 py-2 text-sm text-gray-500 whitespace-nowrap">{r.code}</td>
                                        <td className="px-4 py-2 text-sm text-gray-900">{r.name}</td>
                                        <td className="px-4 py-2 text-sm text-gray-600">{catName[r.category_id] || r.category_id}</td>
                                        <td className="px-4 py-2 text-sm text-gray-700">{r.total_ordered}</td>
                                        <td className="px-4 py-2">
                                            <input
                                                type="number" min="0"
                                                value={limitValue(r)}
                                                onChange={(e) => setLimit(r.code, e.target.value)}
                                                placeholder="∞"
                                                className="w-24 px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-[var(--brand-blue)]"
                                            />
                                        </td>
                                        <td className="px-4 py-2 w-40">
                                            {r.pct === null ? (
                                                <span className="text-xs text-gray-400">no limit</span>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <div className="flex-1 h-2 bg-gray-100 rounded overflow-hidden">
                                                        <div className={`h-full ${pctColor(r.pct)}`} style={{ width: `${Math.min(r.pct, 100)}%` }} />
                                                    </div>
                                                    <span className="text-xs text-gray-500 w-10 text-right">{r.pct}%</span>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </form>
        </AdminLayout>
    );
}
