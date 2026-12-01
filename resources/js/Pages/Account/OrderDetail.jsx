import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AccountShell from '@/Components/AccountShell';
import StatusBadge from '@/Components/StatusBadge';
import OrderStatusTimeline from '@/Components/OrderStatusTimeline';
import Icon from '@/Components/Icon';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

const money = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

const verificationLabels = {
    unverified: 'Awaiting Reference',
    pending:    'Under Review',
    verified:   'Verified',
    rejected:   'Rejected',
};

const verificationColors = {
    unverified: 'bg-gray-100 text-gray-600',
    pending:    'bg-amber-100 text-amber-700',
    verified:   'bg-green-100 text-green-700',
    rejected:   'bg-red-100 text-red-700',
};

export default function OrderDetail({ order = {}, items = [], payment = {} }) {
    const ref = order.custom_order_id || order.id;
    const date = (order.created_at || '').substring(0, 10);
    const verificationStatus = order.payment_verification_status || 'unverified';
    const canSubmitRef = ['Approved', 'Invoiced'].includes(order.status) && verificationStatus !== 'verified';

    const { flash } = usePage().props;

    return (
        <>
            <Head title={`Order ${ref} — Silversky Events`} />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <AccountShell
                    active="orders"
                    title={`Order ${ref}`}
                    subtitle={date ? `Placed ${date}` : null}
                    headerActions={
                        <Link
                            href="/account/orders"
                            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[var(--brand-blue)]"
                        >
                            <Icon name="chevron-right" className="w-4 h-4 rotate-180" />
                            Back to My Orders
                        </Link>
                    }
                >
                    {/* ── Flash messages ── */}
                {flash?.success && (
                    <div className="mb-6 bg-green-50 border border-green-200 text-green-800 rounded-lg px-4 py-3 text-sm font-medium">
                        ✓ {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="mb-6 bg-red-50 border border-red-200 text-red-800 rounded-lg px-4 py-3 text-sm font-medium">
                        {flash.error}
                    </div>
                )}

                {/* ── Order header ── */}
                <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                        <div>
                            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-3">
                                <span className="font-mono text-[var(--brand-blue)]">{ref}</span>
                                <StatusBadge status={order.status} />
                            </h1>
                            <p className="text-sm text-gray-500 mt-1">Placed on {date}</p>
                        </div>
                        <div className="text-right">
                            <div className="text-2xl font-bold text-gray-900">{money(order.total)}</div>
                            <div className="text-xs text-gray-400">incl. VAT</div>
                        </div>
                    </div>

                    {/* ── Status timeline ── */}
                    <OrderStatusTimeline status={order.status} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* ── Left: order details + items ── */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Order info */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                            <h2 className="text-base font-semibold text-gray-900 mb-4">Order Details</h2>
                            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                                <DetailRow label="Company" value={order.company_name} />
                                <DetailRow label="Contact" value={order.contact_name} />
                                <DetailRow label="Email" value={order.email} />
                                {order.phone && <DetailRow label="Phone" value={order.phone} />}
                                <DetailRow label="Delivery Site" value={order.delivery_site || '—'} />
                                <DetailRow label="Payment Method" value={order.status === 'Pending' ? 'Confirmed with your pro forma invoice' : (order.payment_method === 'mpesa' ? 'M-Pesa' : 'Invoice / Bank Transfer')} />
                                {order.special_instructions && (
                                    <div className="sm:col-span-2">
                                        <dt className="text-gray-500 font-medium">Special Instructions</dt>
                                        <dd className="text-gray-900 mt-0.5">{order.special_instructions}</dd>
                                    </div>
                                )}
                            </dl>
                        </div>

                        {/* Items */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                            <h2 className="text-base font-semibold text-gray-900 mb-4">
                                Items Ordered ({items.length})
                            </h2>
                            <div className="divide-y divide-gray-100">
                                {items.map((item, idx) => (
                                    <div key={idx} className="flex items-center justify-between py-3 gap-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm font-medium text-gray-900 truncate">
                                                {item.product_name}
                                            </div>
                                            {item.color_name && (
                                                <div className="text-xs text-gray-400 mt-0.5">{item.color_name}</div>
                                            )}
                                            <div className="text-xs text-gray-400 mt-0.5">
                                                {item.product_code && <span className="font-mono">{item.product_code}</span>}
                                            </div>
                                        </div>
                                        <div className="text-sm text-gray-500 whitespace-nowrap">
                                            × {item.quantity}
                                        </div>
                                        <div className="text-sm font-semibold text-gray-900 whitespace-nowrap text-right min-w-[80px]">
                                            {Number(item.total_price) > 0 ? money(item.total_price) : 'POA'}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {/* Totals */}
                            <div className="border-t border-gray-200 mt-4 pt-4 space-y-2 text-sm max-w-xs ml-auto">
                                <div className="flex justify-between text-gray-500">
                                    <span>Subtotal</span>
                                    <span>{money(order.subtotal)}</span>
                                </div>
                                <div className="flex justify-between text-gray-500">
                                    <span>VAT (16%)</span>
                                    <span>{money(order.vat)}</span>
                                </div>
                                <div className="flex justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-100">
                                    <span>Total</span>
                                    <span>{money(order.total)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Right sidebar ── */}
                    <div className="space-y-6">
                        {/* Payment status card */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                            <h2 className="text-base font-semibold text-gray-900 mb-3">Payment Status</h2>
                            <div className="space-y-3 text-sm">
                                <div className="flex justify-between items-center">
                                    <span className="text-gray-500">Verification</span>
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${verificationColors[verificationStatus] || verificationColors.unverified}`}>
                                        {verificationLabels[verificationStatus] || 'Unknown'}
                                    </span>
                                </div>
                                {order.payment_reference && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Invoice Ref</span>
                                        <span className="font-mono text-gray-900 text-xs">{order.payment_reference}</span>
                                    </div>
                                )}
                                {order.client_payment_reference && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Your Ref</span>
                                        <span className="font-mono text-gray-900 text-xs">{order.client_payment_reference}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Actions card */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-3">
                            <h2 className="text-base font-semibold text-gray-900 mb-1">Actions</h2>

                            {order.transport_mode && order.status !== 'Cancelled' && (
                                <Link
                                    href={`/account/orders/${order.id}/track`}
                                    className="flex items-center justify-center gap-2 w-full border border-[var(--brand-blue)] text-[var(--brand-blue)] px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-[var(--brand-blue-pale)] transition-colors"
                                >
                                    <Icon name="pin" className="w-4 h-4" /> {order.transport_mode === 'self_pickup' ? 'Track order status' : 'Track delivery'}
                                </Link>
                            )}

                            <a
                                href={`/account/orders/${order.id}/invoice`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-center gap-2 w-full bg-[var(--brand-blue)] text-white px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-[var(--brand-blue-dark)] transition-colors"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                Download Invoice PDF
                            </a>

                            {payment.mpesa_paybill && (
                                <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 space-y-1">
                                    <div className="font-semibold text-gray-700 mb-1">M-Pesa Details</div>
                                    <div className="flex justify-between">
                                        <span>Paybill</span>
                                        <span className="font-semibold text-gray-900">{payment.mpesa_paybill}</span>
                                    </div>
                                    {payment.mpesa_account && (
                                        <div className="flex justify-between">
                                            <span>Account</span>
                                            <span className="font-semibold text-gray-900">{payment.mpesa_account}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {payment.bank_details && (
                                <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600">
                                    <div className="font-semibold text-gray-700 mb-1">Bank Transfer Details</div>
                                    <pre className="whitespace-pre-wrap font-sans text-gray-600">{payment.bank_details}</pre>
                                </div>
                            )}
                        </div>

                        {/* Submit payment reference */}
                        {canSubmitRef && (
                            <PaymentReferenceForm orderId={order.id} />
                        )}
                    </div>
                </div>
                </AccountShell>
            </div>
        </>
    );
}

function DetailRow({ label, value }) {
    return (
        <div>
            <dt className="text-gray-500 font-medium">{label}</dt>
            <dd className="text-gray-900 mt-0.5">{value || '—'}</dd>
        </div>
    );
}

function PaymentReferenceForm({ orderId }) {
    const { data, setData, post, processing, errors } = useForm({
        payment_reference: '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post(`/account/orders/${orderId}/payment-reference`, {
            preserveScroll: true,
        });
    };

    return (
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h2 className="text-base font-semibold text-gray-900 mb-2">Submit Payment Reference</h2>
            <p className="text-xs text-gray-500 mb-3">
                After making your payment, enter the transaction reference below so we can verify it.
            </p>
            <form onSubmit={handleSubmit}>
                <input
                    type="text"
                    id="payment-reference-input"
                    value={data.payment_reference}
                    onChange={e => setData('payment_reference', e.target.value)}
                    placeholder="e.g. MPESA TXN CODE or bank ref"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--brand-blue)]/30 focus:border-[var(--brand-blue)] mb-2"
                    required
                />
                {errors.payment_reference && (
                    <p className="text-xs text-red-600 mb-2">{errors.payment_reference}</p>
                )}
                <button
                    type="submit"
                    disabled={processing || !data.payment_reference.trim()}
                    className="w-full bg-emerald-600 text-white px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {processing ? 'Submitting…' : 'Submit Reference'}
                </button>
            </form>
        </div>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
OrderDetail.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
