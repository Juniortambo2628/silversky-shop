import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';

export default function ProductsIndex({
    products = [],
    categories = [],
    dbProdIds = [],
    pagination = {},
    filters = {},
    isSuperAdmin = false,
}) {
    const [search, setSearch] = useState(filters.search || '');

    const catName = useMemo(() => {
        const m = {};
        categories.forEach((c) => { m[c.id] = c.name; });
        return m;
    }, [categories]);

    const dbSet = useMemo(() => new Set(dbProdIds), [dbProdIds]);

    const apply = (next = {}) => {
        const params = {
            search: next.search !== undefined ? next.search : search,
            cat: next.cat !== undefined ? next.cat : (filters.cat || ''),
        };
        Object.keys(params).forEach((k) => !params[k] && delete params[k]);
        router.get('/admin/products', params, { preserveState: true, preserveScroll: true, replace: true });
    };

    const goPage = (p) => {
        const params = { page: p };
        if (filters.search) params.search = filters.search;
        if (filters.cat) params.cat = filters.cat;
        router.get('/admin/products', params, { preserveScroll: true });
    };

    return (
        <AdminLayout
            title="Products"
            subtitle={`${pagination.total_records ?? products.length} products across ${categories.length} categories`}
            actions={
                <Link
                    href="/admin/products/add"
                    className="px-4 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-semibold hover:bg-[var(--brand-blue-dark)]"
                >
                    + Add Product
                </Link>
            }
        >
            <Head title="Products - Silversky Admin" />

            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6 flex flex-col sm:flex-row gap-3">
                <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="flex-1 flex gap-3">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by product code or name…"
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent"
                    />
                    <button type="submit" className="px-4 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-medium hover:bg-[var(--brand-blue-dark)]">Search</button>
                </form>
                <select
                    value={filters.cat || ''}
                    onChange={(e) => apply({ cat: e.target.value })}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)]"
                >
                    <option value="">All Categories</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {(filters.search || filters.cat) && (
                    <button onClick={() => { setSearch(''); router.get('/admin/products', {}, { preserveScroll: true, replace: true }); }} className="px-4 py-2 text-sm text-gray-500 hover:text-red-600">Clear</button>
                )}
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                {products.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    {['', 'Code', 'Name', 'Category', 'Price', 'Colours', ''].map((h, i) => (
                                        <th key={i} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {products.map((p) => (
                                    <tr key={p.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-2">
                                            {p.image ? (
                                                <img src={p.image} alt="" className="w-12 h-12 object-cover rounded bg-gray-100" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                                            ) : (
                                                <div className="w-12 h-12 rounded bg-gray-100" />
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-500 whitespace-nowrap">
                                            {p.code}
                                            {dbSet.has(p.id) && (
                                                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--brand-blue-pale)] text-[var(--brand-blue)]">admin</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-900">{p.name}</td>
                                        <td className="px-4 py-3 text-sm text-gray-600">{catName[p.category_id] || p.category_id}</td>
                                        <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap">
                                            {p.is_poa ? <span className="text-[var(--brand-blue)]">POA</span> : (p.price_display || `KSh ${Number(p.price || 0).toLocaleString()}`)}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-500">{Array.isArray(p.colors) ? p.colors.length : 0}</td>
                                        <td className="px-4 py-3 text-right">
                                            <Link href={`/admin/products/${p.id}/edit`} className="text-[var(--brand-blue)] hover:underline text-sm font-medium">Edit</Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="px-6 py-12 text-center"><p className="text-gray-500">No products found.</p></div>
                )}
            </div>

            {/* Pagination */}
            {pagination.total > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2">
                    <button disabled={pagination.current <= 1} onClick={() => goPage(pagination.current - 1)} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50">Prev</button>
                    <span className="text-sm text-gray-500">Page {pagination.current} of {pagination.total}</span>
                    <button disabled={pagination.current >= pagination.total} onClick={() => goPage(pagination.current + 1)} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50">Next</button>
                </div>
            )}
        </AdminLayout>
    );
}
