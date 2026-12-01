import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link, useForm, usePage } from '@inertiajs/react';

const fieldCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

export default function EditOrder({ order = {}, items = [], statuses = [] }) {
    const { flash, errors } = usePage().props;

    const form = useForm({
        company_name: order.company_name || '',
        contact_name: order.contact_name || '',
        email: order.email || '',
        phone: order.phone || '',
        address: order.address || '',
        delivery_site: order.delivery_site || '',
        transport_mode: order.transport_mode || 'self_pickup',
        tax_id: order.tax_id || '',
        special_instructions: order.special_instructions || '',
        payment_reference: order.payment_reference || '',
        status: order.status || (statuses[0] || 'Pending'),
    });

    const submit = (e) => { e.preventDefault(); form.post(`/admin/orders/${order.id}/edit`, { preserveScroll: true }); };

    const Field = ({ label, name, type = 'text', full = false }) => (
        <div className={full ? 'sm:col-span-2' : ''}>
            <label className={labelCls}>{label}</label>
            <input type={type} className={fieldCls} value={form.data[name]} onChange={(e) => form.setData(name, e.target.value)} />
        </div>
    );

    return (
        <AdminLayout
            title="Edit Order"
            subtitle={`${order.custom_order_id || order.id} · ${order.company_name || ''}`}
            actions={<Link href={`/admin/orders/${order.id}`} className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">← Back to order</Link>}
        >
            <Head title="Edit Order - Silversky Admin" />

            {flash?.success && <div className="mb-6 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>}
            {errors?.order && <div className="mb-6 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{errors.order}</div>}

            <form onSubmit={submit} className="space-y-6 max-w-4xl">
                <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4">Customer &amp; delivery</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Company / Organisation" name="company_name" />
                        <Field label="Contact name" name="contact_name" />
                        <Field label="Email" name="email" type="email" />
                        <Field label="Phone" name="phone" />
                        <Field label="Delivery site / venue" name="delivery_site" />
                        <div>
                            <label className={labelCls}>Transport</label>
                            <select className={fieldCls} value={form.data.transport_mode} onChange={(e) => form.setData('transport_mode', e.target.value)}>
                                <option value="delivery">Silversky delivery (quoted separately)</option>
                                <option value="self_pickup">Self-arranged pickup</option>
                            </select>
                        </div>
                        <Field label="Tax PIN" name="tax_id" />
                        <Field label="Delivery address" name="address" full />
                        <div className="sm:col-span-2">
                            <label className={labelCls}>Special instructions</label>
                            <textarea className={fieldCls} rows={3} value={form.data.special_instructions}
                                onChange={(e) => form.setData('special_instructions', e.target.value)} />
                        </div>
                    </div>
                </section>

                <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4">Order status &amp; payment</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={labelCls}>Status</label>
                            <select className={fieldCls} value={form.data.status} onChange={(e) => form.setData('status', e.target.value)}>
                                {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <Field label="Payment reference" name="payment_reference" />
                    </div>
                </section>

                {items.length > 0 && (
                    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                        <h2 className="text-lg font-semibold text-gray-800 mb-4">Items</h2>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead><tr className="text-left text-gray-400 border-b border-gray-100">
                                    <th className="py-2">Product</th><th className="py-2">Colour</th><th className="py-2 text-right">Qty</th>
                                </tr></thead>
                                <tbody>
                                    {items.map((it, i) => (
                                        <tr key={i} className="border-b border-gray-50">
                                            <td className="py-2 text-gray-700">{it.product_name || it.name || it.code}</td>
                                            <td className="py-2 text-gray-500">{it.color_name || it.color || '—'}</td>
                                            <td className="py-2 text-right text-gray-700">{it.quantity}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="text-xs text-gray-400 mt-2">Line items are managed from the customer order; edit details and status here.</p>
                    </section>
                )}

                <div className="flex items-center gap-3">
                    <button type="submit" disabled={form.processing}
                        className="px-6 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                        {form.processing ? 'Saving…' : 'Save changes'}
                    </button>
                    <Link href={`/admin/orders/${order.id}`} className="text-sm text-gray-500 hover:text-gray-700">Cancel</Link>
                </div>
            </form>
        </AdminLayout>
    );
}
