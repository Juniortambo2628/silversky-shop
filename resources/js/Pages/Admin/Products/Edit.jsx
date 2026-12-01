import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link, useForm, router } from '@inertiajs/react';

const fieldCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm disabled:bg-gray-100 disabled:text-gray-500';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

export default function ProductEdit({
    product = null,
    categories = [],
    isOverride = false,
    canEditPricing = true,
    canDelete = false,
    images = {},
}) {
    const isNew = !product;
    const initialColors = Array.isArray(product?.colors) && product.colors.length
        ? product.colors.map((c) => ({ id: c.id || '', name: c.name || '' }))
        : [{ id: '', name: '' }];

    const form = useForm({
        code: product?.code || '',
        name: product?.name || '',
        category_id: product?.category_id || (categories[0]?.id ?? ''),
        is_poa: !!product?.is_poa,
        price: product?.price ?? '',
        unit: product?.unit || 'per item',
        dimensions: product?.dimensions || '',
        description: product?.description || '',
        serving_info: product?.serving_info || '',
        colors: initialColors,
    });

    const setColor = (i, key, val) => {
        const next = form.data.colors.map((c, idx) => (idx === i ? { ...c, [key]: val } : c));
        form.setData('colors', next);
    };
    const addColor = () => form.setData('colors', [...form.data.colors, { id: '', name: '' }]);
    const removeColor = (i) => form.setData('colors', form.data.colors.filter((_, idx) => idx !== i));

    const submit = (e) => {
        e.preventDefault();
        // Flatten colours into the parallel arrays the backend expects.
        form.transform((data) => ({
            ...data,
            color_name: data.colors.map((c) => c.name),
            color_id: data.colors.map((c) => c.id),
        }));
        const url = isNew ? '/admin/products/add' : `/admin/products/${product.id}/edit`;
        form.post(url);
    };

    const destroy = () => {
        if (confirm('Remove this product from the catalogue?')) {
            router.post(`/admin/products/${product.id}/delete`);
        }
    };

    const err = (k) => form.errors[k] && <p className="mt-1 text-sm text-red-600">{form.errors[k]}</p>;

    return (
        <AdminLayout title={isNew ? 'Add Product' : 'Edit Product'}>
            <Head title={`${isNew ? 'Add' : 'Edit'} Product - Silversky Admin`} />

            <div className="mb-4">
                <Link href="/admin/products" className="text-sm text-gray-500 hover:text-[var(--brand-blue)]">← Back to products</Link>
            </div>

            <form onSubmit={submit} className="max-w-3xl space-y-6">
                {!canEditPricing && !isNew && (
                    <div className="rounded-lg bg-blue-50 border border-blue-200 text-blue-700 px-4 py-3 text-sm">
                        You can edit name, unit, dimensions, description and colours. Pricing and category changes require a super admin.
                    </div>
                )}

                <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4">{isNew ? 'New product' : product.name}</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={labelCls}>Product code *</label>
                            <input type="text" value={form.data.code} onChange={(e) => form.setData('code', e.target.value)} className={fieldCls} disabled={!isNew && !canEditPricing} />
                            {err('code')}
                        </div>
                        <div>
                            <label className={labelCls}>Category *</label>
                            <select value={form.data.category_id} onChange={(e) => form.setData('category_id', e.target.value)} className={fieldCls} disabled={!isNew && !canEditPricing}>
                                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            {err('category_id')}
                        </div>
                        <div className="sm:col-span-2">
                            <label className={labelCls}>Name *</label>
                            <input type="text" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} className={fieldCls} />
                            {err('name')}
                        </div>

                        <div>
                            <label className={labelCls}>Price (KSh)</label>
                            <input
                                type="number" min="0" step="1"
                                value={form.data.is_poa ? '' : form.data.price}
                                onChange={(e) => form.setData('price', e.target.value)}
                                className={fieldCls}
                                disabled={form.data.is_poa || (!isNew && !canEditPricing)}
                                placeholder={form.data.is_poa ? 'Price on application' : ''}
                            />
                            {err('price')}
                        </div>
                        <div className="flex items-end pb-2">
                            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                                <input type="checkbox" checked={form.data.is_poa} onChange={(e) => form.setData('is_poa', e.target.checked)} disabled={!isNew && !canEditPricing} className="rounded text-[var(--brand-blue)] focus:ring-[var(--brand-blue)]" />
                                Price on application (POA)
                            </label>
                        </div>

                        <div>
                            <label className={labelCls}>Unit</label>
                            <input type="text" value={form.data.unit} onChange={(e) => form.setData('unit', e.target.value)} className={fieldCls} placeholder="per item" />
                        </div>
                        <div>
                            <label className={labelCls}>Dimensions</label>
                            <input type="text" value={form.data.dimensions} onChange={(e) => form.setData('dimensions', e.target.value)} className={fieldCls} />
                        </div>
                        <div className="sm:col-span-2">
                            <label className={labelCls}>Description</label>
                            <textarea value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} className={fieldCls} rows={3} />
                        </div>
                        <div className="sm:col-span-2">
                            <label className={labelCls}>Customer help / serving info</label>
                            <textarea value={form.data.serving_info} onChange={(e) => form.setData('serving_info', e.target.value)} className={fieldCls} rows={2} placeholder="e.g. Seats up to 8 · serves 10–12 pax" />
                            <p className="mt-1 text-xs text-gray-400">Shown as a “?” tooltip on the product card to help customers choose. Leave blank to hide it.</p>
                        </div>
                    </div>
                </section>

                {/* Colours */}
                <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <div className="flex justify-between items-center mb-3">
                        <h2 className="text-lg font-semibold text-gray-800">Colours / options</h2>
                        <button type="button" onClick={addColor} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add option</button>
                    </div>
                    <div className="space-y-2">
                        {form.data.colors.map((c, i) => (
                            <div key={i} className="flex gap-2 items-center">
                                <input type="text" value={c.name} onChange={(e) => setColor(i, 'name', e.target.value)} className={fieldCls} placeholder="e.g. White, Gold, Standard" />
                                {form.data.colors.length > 1 && (
                                    <button type="button" onClick={() => removeColor(i)} className="text-gray-400 hover:text-red-500 px-2" aria-label="Remove">✕</button>
                                )}
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-gray-400">Leave a single blank option for products with no colour choice — it defaults to "Standard".</p>
                </section>

                {/* Existing images (edit only) */}
                {!isNew && Object.keys(images).length > 0 && (
                    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                        <h2 className="text-lg font-semibold text-gray-800 mb-3">Images</h2>
                        <div className="flex flex-wrap gap-3">
                            {Object.entries(images).map(([colorId, url]) => (
                                <div key={colorId} className="text-center">
                                    <img src={url} alt={colorId} className="w-24 h-24 object-cover rounded border border-gray-200" />
                                    <div className="text-xs text-gray-400 mt-1">{colorId}</div>
                                </div>
                            ))}
                        </div>
                        <p className="mt-3 text-xs text-gray-400">Upload and replace images from the <Link href="/admin/images" className="text-[var(--brand-blue)] hover:underline">Images</Link> page.</p>
                    </section>
                )}

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button type="submit" disabled={form.processing} className="px-6 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                            {form.processing ? 'Saving…' : (isNew ? 'Create product' : 'Save changes')}
                        </button>
                        <Link href="/admin/products" className="text-sm text-gray-500 hover:text-gray-700">Cancel</Link>
                    </div>
                    {canDelete && (
                        <button type="button" onClick={destroy} className="text-sm text-red-600 hover:text-red-700 font-medium">Delete product</button>
                    )}
                </div>
            </form>
        </AdminLayout>
    );
}
