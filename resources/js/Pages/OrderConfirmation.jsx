import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { Head, Link } from '@inertiajs/react';

const money = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

export default function OrderConfirmation({ order = {}, items = [] }) {
    const orderRef = order.custom_order_id || order.id;

    return (
        <>
            <Head title={`Order ${orderRef} - Silversky Events`} />

            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                {/* ── Confirmation banner ── */}
                <div className="text-center mb-8">
                    <div className="mx-auto mb-4 h-14 w-14 rounded-full bg-green-100 flex items-center justify-center">
                        <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900">Thank you — your order is in.</h1>
                    <p className="mt-2 text-gray-600">
                        Order reference <span className="font-semibold text-gray-900">{orderRef}</span>. A confirmation
                        has been sent to <span className="font-medium">{order.email}</span>.
                    </p>
                </div>

                {/* ── What happens next (no payment details on the initial quote) ── */}
                <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
                    <h2 className="text-lg font-semibold text-gray-900 mb-3">What happens next</h2>
                    <ol className="list-decimal pl-5 space-y-1.5 text-sm text-gray-700">
                        <li>Our team reviews your request and confirms availability and any items priced on application.</li>
                        <li>We send you a confirmed quote, including any logistics costs for your event location.</li>
                        <li>Once you accept, you’ll receive a pro forma invoice with payment details.</li>
                    </ol>
                </div>

                {/* ── Order summary ── */}
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">Order summary</h2>
                    <div className="divide-y divide-gray-100">
                        {items.map((item, idx) => (
                            <div key={idx} className="flex justify-between gap-3 py-2 text-sm">
                                <span className="text-gray-700">
                                    {item.product_name}
                                    {item.color_name && <span className="text-gray-400"> · {item.color_name}</span>}
                                    <span className="text-gray-400"> × {item.quantity}</span>
                                </span>
                                <span className="font-medium text-gray-900 whitespace-nowrap">
                                    {Number(item.total_price) > 0 ? money(item.total_price) : 'POA'}
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="border-t border-gray-200 mt-4 pt-4 space-y-2 text-sm">
                        <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
                        {Number(order.discount_amount) > 0 && (
                            <div className="flex justify-between text-green-700"><span>Discount{order.discount_label ? ` (${order.discount_label})` : ''}</span><span>−{money(order.discount_amount)}</span></div>
                        )}
                        <div className="flex justify-between text-gray-600"><span>VAT</span><span>{money(order.vat)}</span></div>
                        <div className="flex justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-100"><span>Total</span><span>{money(order.total)}</span></div>
                    </div>
                </div>

                <div className="mt-8 flex flex-col sm:flex-row justify-center gap-4">
                    <Link href="/dashboard" className="text-center bg-[var(--brand-blue)] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] transition-colors">
                        View my account
                    </Link>
                    <Link href="/furniture" className="text-center border border-gray-300 text-gray-700 px-6 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors">
                        Continue browsing
                    </Link>
                </div>
            </div>
        </>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
OrderConfirmation.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
