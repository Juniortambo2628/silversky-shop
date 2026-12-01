import AdminLayout from '@/Layouts/AdminLayout';
import Modal from '@/Components/Modal';
import { Head, useForm, usePage, router } from '@inertiajs/react';
import { useMemo, useState, useEffect } from 'react';

export default function ImagesIndex({ products = [], imageUrls = {}, categories = [], placeholder = '', stats = {} }) {
    const { flash } = usePage().props;
    const [search, setSearch] = useState('');
    const [cat, setCat] = useState('');
    const [missingOnly, setMissingOnly] = useState(false);
    const [uploadFor, setUploadFor] = useState(null);

    const imagesFor = (code) => imageUrls[code] || imageUrls[(code || '').toUpperCase()] || {};
    const defaultImg = (code) => {
        const imgs = imagesFor(code);
        return imgs.default || Object.values(imgs)[0] || null;
    };

    const filtered = useMemo(() => products.filter((p) => {
        const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.code.toLowerCase().includes(search.toLowerCase());
        const matchCat = !cat || p.category_id === cat;
        const matchMissing = !missingOnly || Object.keys(imagesFor(p.code)).length === 0;
        return matchSearch && matchCat && matchMissing;
    }), [products, search, cat, missingOnly, imageUrls]);

    const del = (code, colorId) => {
        if (confirm(`Remove the ${colorId} image for ${code}?`)) {
            router.post('/admin/images/delete', { product_code: code, color_id: colorId }, { preserveScroll: true });
        }
    };

    return (
        <AdminLayout
            title="Product Images"
            subtitle={`${stats.with_images ?? 0} / ${stats.total ?? products.length} products have images`}
        >
            <Head title="Images - Silversky Admin" />

            {flash?.success && <div className="mb-6 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>}
            {flash?.error && <div className="mb-6 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{flash.error}</div>}

            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6 flex flex-col sm:flex-row gap-3 items-center">
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by code or name…" className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent" />
                <select value={cat} onChange={(e) => setCat(e.target.value)} className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)]">
                    <option value="">All Categories</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <label className="inline-flex items-center gap-2 text-sm text-gray-600 whitespace-nowrap">
                    <input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} className="rounded text-[var(--brand-blue)] focus:ring-[var(--brand-blue)]" />
                    Missing images only
                </label>
            </div>

            <p className="text-sm text-gray-500 mb-4">{filtered.length} products</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {filtered.map((p) => {
                    const imgs = imagesFor(p.code);
                    const thumb = defaultImg(p.code);
                    return (
                        <div key={p.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col">
                            <div className="aspect-square bg-gray-100">
                                {thumb ? (
                                    <img src={thumb} alt={p.name} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = placeholder; }} />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">No image</div>
                                )}
                            </div>
                            <div className="p-3 flex flex-col flex-1">
                                <p className="text-xs text-gray-400">{p.code}</p>
                                <p className="text-sm font-medium text-gray-800 line-clamp-2">{p.name}</p>
                                {Object.keys(imgs).length > 0 && (
                                    <div className="flex flex-wrap gap-1 mt-2">
                                        {Object.keys(imgs).map((colorId) => (
                                            <span key={colorId} className="inline-flex items-center gap-1 text-[10px] bg-gray-100 px-1.5 py-0.5 rounded">
                                                {colorId}
                                                <button onClick={() => del(p.code, colorId)} className="text-gray-400 hover:text-red-500" aria-label="Delete image">✕</button>
                                            </span>
                                        ))}
                                    </div>
                                )}
                                <button onClick={() => setUploadFor(p)} className="mt-3 w-full text-sm bg-[var(--brand-blue)] text-white py-1.5 rounded-lg font-medium hover:bg-[var(--brand-blue-dark)]">
                                    {thumb ? 'Replace' : 'Upload'}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            <UploadModal product={uploadFor} onClose={() => setUploadFor(null)} />
        </AdminLayout>
    );
}

function UploadModal({ product, onClose }) {
    const form = useForm({ product_id: '', color_id: 'default', image: null });

    useEffect(() => {
        if (product) {
            form.setData({ product_id: product.id, color_id: 'default', image: null });
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [product?.id]);

    if (!product) return null;

    const colorOptions = [{ id: 'default', name: 'Default / main' }, ...(Array.isArray(product.colors) ? product.colors : [])];

    const submit = (e) => {
        e.preventDefault();
        form.post('/admin/images', { forceFormData: true, preserveScroll: true, onSuccess: () => onClose() });
    };

    return (
        <Modal show={!!product} onClose={onClose} title={`Image · ${product.code}`} maxWidth="md">
            <form onSubmit={submit} className="space-y-4">
                <p className="text-sm text-gray-500">{product.name}</p>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Colour / variant</label>
                    <select value={form.data.color_id} onChange={(e) => form.setData('color_id', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[var(--brand-blue)]">
                        {colorOptions.map((c) => <option key={c.id} value={c.id}>{c.name}{c.id !== 'default' ? ` (${c.id})` : ''}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Image file</label>
                    <input type="file" accept="image/*" onChange={(e) => form.setData('image', e.target.files[0] ?? null)} className="w-full text-sm text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-[var(--brand-blue-pale)] file:text-[var(--brand-blue)] file:font-medium hover:file:bg-blue-100" />
                    {form.errors.image && <p className="mt-1 text-sm text-red-600">{form.errors.image}</p>}
                    {form.progress && (
                        <div className="mt-2 h-1.5 bg-gray-100 rounded overflow-hidden">
                            <div className="h-full bg-[var(--brand-blue)]" style={{ width: `${form.progress.percentage}%` }} />
                        </div>
                    )}
                </div>
                <div className="flex gap-3 pt-1">
                    <button type="submit" disabled={form.processing || !form.data.image} className="px-5 py-2 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-50">
                        {form.processing ? 'Uploading…' : 'Upload'}
                    </button>
                    <button type="button" onClick={onClose} className="px-5 py-2 text-sm text-gray-500 hover:text-gray-700">Cancel</button>
                </div>
            </form>
        </Modal>
    );
}
