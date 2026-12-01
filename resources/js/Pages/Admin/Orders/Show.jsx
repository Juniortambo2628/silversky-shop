import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';

const money = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

const statusBadge = (status) => ({
    Pending: 'bg-yellow-100 text-yellow-800',
    Approved: 'bg-green-100 text-green-800',
    Invoiced: 'bg-blue-100 text-blue-800',
    Fulfilled: 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)]',
    Cancelled: 'bg-red-100 text-red-800',
}[status] || 'bg-gray-100 text-gray-800');

const PAYMENT_LABELS = { invoice: 'Invoice / Bank Transfer', mpesa: 'M-Pesa' };

// POST JSON to a legacy admin endpoint, then refresh the order props.
async function postJson(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Request failed (${res.status})`);
    }
    return res.json();
}

export default function OrderShow({ order = {}, items = [], statuses = [], verificationStatuses = [], delivery = null }) {
    const [status, setStatus] = useState(order.status || 'Pending');
    const [clientRef, setClientRef] = useState(order.client_payment_reference || '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [driverId, setDriverId] = useState(delivery?.driver_id ?? '');
    const [deliveryStatus, setDeliveryStatus] = useState(delivery?.delivery_status || 'pending');

    const run = async (fn) => {
        setBusy(true); setError(null);
        try {
            await fn();
            router.reload({ only: ['order'] });
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    };

    // The final step of this order's delivery flow (delivered / collected).
    const terminalStep = delivery?.flow?.[delivery.flow.length - 1] ?? null;
    const isDelivered = !!(delivery && terminalStep && delivery.delivery_status === terminalStep.key);

    const saveStatus = () => run(() => postJson(`/admin/orders/${order.id}/status`, { status }));
    const assignDriver = () => run(() => postJson(`/admin/orders/${order.id}/assign-driver`, { driver_id: driverId === '' ? null : Number(driverId) }));
    const saveDeliveryStatus = () => run(() => postJson(`/admin/orders/${order.id}/delivery-status`, { delivery_status: deliveryStatus }));
    // Reload fully so both the order status badge and the delivery card refresh.
    const markDelivered = async () => {
        setBusy(true); setError(null);
        try {
            await postJson(`/admin/orders/${order.id}/delivery-status`, { delivery_status: terminalStep.key });
            router.reload();
        } catch (e) { setError(e.message); } finally { setBusy(false); }
    };
    const verify = (verification) => run(() =>
        postJson(`/admin/orders/${order.id}/verify-payment`, {
            status: verification,
            client_payment_reference: clientRef || null,
        }));

    const info = [
        ['Company', order.company_name],
        ['Contact', order.contact_name],
        ['Email', order.email],
        ['Phone', order.phone],
        ['Delivery site', order.delivery_site],
        ['Transport', order.transport_mode === 'delivery' ? 'Silversky delivery (quoted separately)' : order.transport_mode === 'self_pickup' ? 'Self-arranged pickup' : '—'],
        ['Address', order.address],
        ['Tax PIN', order.tax_id],
        ['Service line', order.event_slug],
    ];

    return (
        <AdminLayout title="Order Detail">
            <Head title={`Order ${order.custom_order_id || order.id} - Silversky Admin`} />

            <div className="mb-4">
                <Link href="/admin/orders" className="text-sm text-gray-500 hover:text-[var(--brand-blue)]">← Back to orders</Link>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">{order.custom_order_id || order.id}</h1>
                    <p className="text-sm text-gray-500">
                        Placed {order.created_at ? new Date(order.created_at).toLocaleString() : '—'}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${statusBadge(order.status)}`}>
                        {order.status}
                    </span>
                    <Link href={`/admin/orders/${order.id}/edit`} className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
                        Edit
                    </Link>
                    <a href={`/admin/orders/${order.id}/invoice`} className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
                        Invoice PDF
                    </a>
                </div>
            </div>

            {error && (
                <div className="mb-4 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{error}</div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Items + totals */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200"><h2 className="font-semibold text-gray-800">Items</h2></div>
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    {['Product', 'Code', 'Qty', 'Unit', 'Total'].map((h) => (
                                        <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {items.map((it, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-3 text-sm text-gray-900">
                                            {it.product_name}
                                            {it.color_name && <span className="text-gray-400"> · {it.color_name}</span>}
                                        </td>
                                        <td className="px-6 py-3 text-sm text-gray-500">{it.product_code}</td>
                                        <td className="px-6 py-3 text-sm text-gray-700">{it.quantity}</td>
                                        <td className="px-6 py-3 text-sm text-gray-700">{money(it.unit_price)}</td>
                                        <td className="px-6 py-3 text-sm font-medium text-gray-900">{money(it.total_price)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <div className="px-6 py-4 border-t border-gray-200 space-y-1 text-sm">
                            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
                            <div className="flex justify-between text-gray-600"><span>VAT</span><span>{money(order.vat)}</span></div>
                            <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-gray-100"><span>Total</span><span>{money(order.total)}</span></div>
                        </div>
                    </div>

                    {order.special_instructions && (
                        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                            <h2 className="font-semibold text-gray-800 mb-2">Special instructions</h2>
                            <p className="text-sm text-gray-600 whitespace-pre-wrap">{order.special_instructions}</p>
                        </div>
                    )}
                </div>

                {/* Sidebar: customer + actions */}
                <div className="space-y-6">
                    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                        <h2 className="font-semibold text-gray-800 mb-3">Customer</h2>
                        <dl className="space-y-2 text-sm">
                            {info.filter(([, v]) => v).map(([label, value]) => (
                                <div key={label}>
                                    <dt className="text-gray-400">{label}</dt>
                                    <dd className="text-gray-800">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>

                    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                        <h2 className="font-semibold text-gray-800 mb-3">Order status</h2>
                        <div className="flex gap-2">
                            <select value={status} onChange={(e) => setStatus(e.target.value)} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm">
                                {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <button onClick={saveStatus} disabled={busy || status === order.status} className="px-4 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-medium hover:bg-[var(--brand-blue-dark)] disabled:opacity-50">
                                Save
                            </button>
                        </div>
                    </div>

                    {delivery && (
                        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                            <h2 className="font-semibold text-gray-800 mb-1">Delivery</h2>
                            <p className="text-sm text-gray-500 mb-3">
                                {order.transport_mode === 'self_pickup' ? 'Self-arranged pickup' : 'Silversky delivery'}
                            </p>

                            {/* One-click shortcut for orders handled outside the driver app
                                (e.g. walk-in collections) — completes delivery and fulfils. */}
                            {terminalStep && order.status !== 'Cancelled' && (
                                isDelivered ? (
                                    <div className="mb-4 rounded-lg bg-green-50 border border-green-200 text-green-700 px-3 py-2 text-sm">
                                        ✓ {terminalStep.label} — order fulfilled.
                                    </div>
                                ) : (
                                    <button onClick={markDelivered} disabled={busy}
                                        className="mb-4 w-full px-4 py-2.5 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 disabled:opacity-50">
                                        ✓ Mark {terminalStep.label} &amp; fulfil order
                                    </button>
                                )
                            )}

                            <label className="block text-xs text-gray-500 mb-1">Assigned driver</label>
                            <div className="flex gap-2 mb-3">
                                <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm">
                                    <option value="">— Unassigned —</option>
                                    {delivery.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                                <button onClick={assignDriver} disabled={busy} className="px-4 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-medium hover:bg-[var(--brand-blue-dark)] disabled:opacity-50">
                                    Assign
                                </button>
                            </div>

                            <label className="block text-xs text-gray-500 mb-1">Delivery status</label>
                            <div className="flex gap-2">
                                <select value={deliveryStatus} onChange={(e) => setDeliveryStatus(e.target.value)} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm">
                                    {delivery.flow.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                                </select>
                                <button onClick={saveDeliveryStatus} disabled={busy || deliveryStatus === delivery.delivery_status} className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                                    Save
                                </button>
                            </div>
                            {delivery.drivers.length === 0 && (
                                <p className="mt-2 text-xs text-amber-600">No drivers yet — add a user with the “Driver” role.</p>
                            )}
                        </div>
                    )}

                    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                        <h2 className="font-semibold text-gray-800 mb-1">Payment</h2>
                        <p className="text-sm text-gray-500 mb-3">
                            {PAYMENT_LABELS[order.payment_method] || order.payment_method} ·{' '}
                            <span className="capitalize font-medium text-gray-700">{order.payment_verification_status || 'unverified'}</span>
                        </p>
                        <label className="block text-xs text-gray-500 mb-1">Customer payment reference</label>
                        <input
                            type="text"
                            value={clientRef}
                            onChange={(e) => setClientRef(e.target.value)}
                            placeholder="M-Pesa code / bank ref"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-3"
                        />
                        <div className="flex flex-wrap gap-2">
                            <button onClick={() => verify('verified')} disabled={busy} className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50">
                                Mark verified
                            </button>
                            <button onClick={() => verify('pending')} disabled={busy} className="px-3 py-1.5 bg-yellow-500 text-white rounded-lg text-sm font-medium hover:bg-yellow-600 disabled:opacity-50">
                                Pending
                            </button>
                            <button onClick={() => verify('rejected')} disabled={busy} className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50">
                                Reject
                            </button>
                        </div>
                        <p className="mt-2 text-xs text-gray-400">Verifying payment clears the order for dispatch (a Pending order moves to Approved). The order becomes Fulfilled once it’s delivered or collected.</p>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
