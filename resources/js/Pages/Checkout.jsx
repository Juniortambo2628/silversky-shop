import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AssistanceBar from '@/Components/AssistanceBar';
import ColourPair from '@/Components/ColourPair';
import { Head, Link, useForm } from '@inertiajs/react';
import { useCart } from '@/Contexts/CartContext';
import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const money = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

export default function Checkout({
    vatRate = 16,
    prefill = null,
    savedLocations = [],
    isAuthenticated = false,
}) {
    const { items, subtotal, totalItems, clearCart } = useCart();

    // Discount preview (authoritative amount is recomputed server-side on submit).
    const [promoInput, setPromoInput] = useState('');
    const [discount, setDiscount] = useState({ amount: 0, label: null, applied: false, error: null });

    const previewDiscount = useCallback((code) => {
        if (items.length === 0) { setDiscount({ amount: 0, label: null, applied: false, error: null }); return; }
        const payload = {
            promo_code: code ?? null,
            items: items.map((i) => ({ unit_price: i.price, quantity: i.quantity, category_id: i.category_id })),
        };
        axios.post('/checkout/promo-preview', payload)
            .then((r) => setDiscount(r.data))
            .catch(() => setDiscount({ amount: 0, label: null, applied: false, error: null }));
    }, [items]);

    // Preview automatic promotions on load / when the cart changes.
    useEffect(() => { previewDiscount(promoInput || null); }, [previewDiscount]); // eslint-disable-line react-hooks/exhaustive-deps

    const discountAmount = Math.min(Number(discount.amount) || 0, subtotal);
    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const vat = discountedSubtotal * vatRate / 100;
    const total = discountedSubtotal + vat;
    const hasPoa = items.some((i) => i.is_poa);

    const { data, setData, post, processing, errors, transform } = useForm({
        company_name: '',
        contact_name: prefill?.contact_name ?? '',
        email: prefill?.email ?? '',
        phone: prefill?.phone ?? '',
        address: '',
        tax_id: '',
        delivery_site: '',
        delivery_lat: null,
        delivery_lng: null,
        delivery_landmark: '',
        event_date: '',
        event_end_date: '',
        delivery_day: '',
        event_type: '',
        guest_count: '',
        event_theme: '',
        setup_time: '',
        save_location: false,
        save_location_label: '',
        promo_code: '',
        transport_mode: 'delivery',
        special_instructions: '',
        password: '',
        password_confirmation: '',
    });

    // Attach the current cart snapshot to the submission.
    transform((form) => ({
        ...form,
        items: items.map((i) => ({
            product_id: i.product_id,
            product_name: i.name,
            product_code: i.code,
            category_id: i.category_id,
            color_id: i.color_id,
            color_name: i.color_name,
            quantity: i.quantity,
            unit_price: i.price,
        })),
    }));

    // Event-detail fields can be captured in the planner and carried here, so the
    // checkout form stays short: when they're pre-filled we collapse them to a summary.
    const [eventOpen, setEventOpen] = useState(true);
    const eventKeys = ['event_date', 'event_end_date', 'delivery_day', 'event_type', 'guest_count', 'event_theme', 'setup_time'];
    const hasEventError = eventKeys.some((k) => errors[k]);
    const showEventFields = eventOpen || hasEventError;

    useEffect(() => {
        try {
            const raw = localStorage.getItem('silversky_event_details');
            if (!raw) return;
            const d = JSON.parse(raw) || {};
            setData((cur) => ({
                ...cur,
                event_date: cur.event_date || d.event_date || '',
                event_end_date: cur.event_end_date || d.event_end_date || '',
                event_type: cur.event_type || d.event_type || '',
                guest_count: cur.guest_count || (d.guest_count ?? ''),
                event_theme: cur.event_theme || d.event_theme || '',
            }));
            if (d.event_date) setEventOpen(false); // we already have the key field — collapse by default
        } catch { /* ignore */ }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const fmtDate = (d) => { if (!d) return ''; const t = new Date(d); return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString(); };
    const eventDays = (() => {
        if (!data.event_date) return 0;
        const s = new Date(data.event_date);
        const e = data.event_end_date ? new Date(data.event_end_date) : s;
        const days = Math.floor((e - s) / 86400000) + 1;
        return days > 0 ? days : 1;
    })();
    const eventSummary = [
        data.event_type,
        data.event_date
            ? (data.event_end_date && data.event_end_date !== data.event_date
                ? `${fmtDate(data.event_date)} → ${fmtDate(data.event_end_date)} (${eventDays} days)`
                : `${fmtDate(data.event_date)} (1 day)`)
            : null,
        data.guest_count ? `${data.guest_count} guests` : null,
        data.setup_time ? `setup ${data.setup_time}` : null,
        data.event_theme || null,
    ].filter(Boolean).join('  ·  ');

    const submit = (e) => {
        e.preventDefault();
        post('/checkout', {
            onSuccess: () => {
                clearCart();
                try { localStorage.removeItem('silversky_event_details'); } catch { /* ignore */ }
            },
        });
    };

    // A cart is required to check out.
    const empty = items.length === 0;

    const field = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent';
    const label = 'block text-sm font-medium text-gray-700 mb-1';
    const errText = (k) => errors[k] && <p className="mt-1 text-sm text-red-600">{errors[k]}</p>;

    return (
        <>
            <Head title="Checkout - Silversky Events" />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <h1 className="text-2xl font-bold text-gray-900 mb-6">Checkout</h1>

                {empty ? (
                    <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                        <p className="text-gray-500 mb-4">Your cart is empty.</p>
                        <Link href="/furniture" className="text-[var(--brand-blue)] hover:underline font-medium">
                            Browse Catalog
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* ── Details ── */}
                        <div className="lg:col-span-2 space-y-6">
                            <section className="bg-white rounded-lg border border-gray-200 p-6">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <h2 className="text-lg font-semibold text-gray-900 mb-1">Event details</h2>
                                        <p className="text-sm text-gray-500">When your event is and how long you need the items — this shapes your quote.</p>
                                    </div>
                                    {data.event_date && !hasEventError && (
                                        <button type="button" onClick={() => setEventOpen((v) => !v)}
                                            className="text-sm font-medium text-[var(--brand-blue)] hover:underline shrink-0">
                                            {showEventFields ? 'Done' : 'Edit'}
                                        </button>
                                    )}
                                </div>

                                {!showEventFields ? (
                                    <div className="mt-3 rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
                                        <p className="text-sm font-medium text-gray-800">{eventSummary || 'Add your event details'}</p>
                                        <p className="mt-0.5 text-xs text-gray-500">Captured from your plan — tap <span className="font-medium">Edit</span> to change.</p>
                                    </div>
                                ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                                    <div>
                                        <label className={label}>Event date *</label>
                                        <input type="date" value={data.event_date} onChange={(e) => setData('event_date', e.target.value)} className={field} />
                                        {errText('event_date')}
                                    </div>
                                    <div>
                                        <label className={label}>Event end date</label>
                                        <input type="date" value={data.event_end_date} min={data.event_date || undefined} onChange={(e) => setData('event_end_date', e.target.value)} className={field} />
                                        <p className="mt-1 text-xs text-gray-400">Leave blank for a single-day event.</p>
                                        {errText('event_end_date')}
                                    </div>
                                    <div>
                                        <label className={label}>Preferred delivery day</label>
                                        <input type="date" value={data.delivery_day} onChange={(e) => setData('delivery_day', e.target.value)} className={field} />
                                        {errText('delivery_day')}
                                    </div>
                                    <div>
                                        <label className={label}>Setup time / access</label>
                                        <input type="text" value={data.setup_time} onChange={(e) => setData('setup_time', e.target.value)} className={field} placeholder="e.g. 8:00 AM, or the evening before" />
                                        {errText('setup_time')}
                                    </div>
                                    <div>
                                        <label className={label}>Type of event *</label>
                                        <input type="text" value={data.event_type} onChange={(e) => setData('event_type', e.target.value)} className={field} placeholder="e.g. Wedding, Conference, Exhibition" />
                                        {errText('event_type')}
                                    </div>
                                    <div>
                                        <label className={label}>Number of guests *</label>
                                        <input type="number" min="1" value={data.guest_count} onChange={(e) => setData('guest_count', e.target.value)} className={field} placeholder="e.g. 300" />
                                        {errText('guest_count')}
                                    </div>
                                    <div>
                                        <label className={label}>Colour scheme (up to 2)</label>
                                        <ColourPair value={data.event_theme} onChange={(v) => setData('event_theme', v)} className={field} />
                                        {errText('event_theme')}
                                    </div>
                                </div>
                                )}
                            </section>

                            <section className="bg-white rounded-lg border border-gray-200 p-6">
                                <h2 className="text-lg font-semibold text-gray-900 mb-4">Contact & delivery</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="sm:col-span-2">
                                        <label className={label}>Company / Organisation *</label>
                                        <input type="text" value={data.company_name} onChange={(e) => setData('company_name', e.target.value)} className={field} />
                                        {errText('company_name')}
                                    </div>
                                    <div>
                                        <label className={label}>Contact name *</label>
                                        <input type="text" value={data.contact_name} onChange={(e) => setData('contact_name', e.target.value)} className={field} />
                                        {errText('contact_name')}
                                    </div>
                                    <div>
                                        <label className={label}>Phone *</label>
                                        <input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} className={field} />
                                        {errText('phone')}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={label}>Email *</label>
                                        <input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} className={field} readOnly={isAuthenticated} />
                                        {errText('email')}
                                    </div>
                                    <div className="sm:col-span-2">
                                        {savedLocations.length > 0 && (
                                            <div className="mb-3">
                                                <label className={label}>Use a saved location</label>
                                                <select
                                                    className={field}
                                                    defaultValue=""
                                                    onChange={(e) => {
                                                        const loc = savedLocations.find((l) => String(l.id) === e.target.value);
                                                        if (!loc) return;
                                                        setData((d) => ({
                                                            ...d,
                                                            delivery_site: loc.address || loc.label,
                                                            delivery_landmark: loc.landmark || '',
                                                            delivery_lat: loc.lat ?? null,
                                                            delivery_lng: loc.lng ?? null,
                                                        }));
                                                    }}
                                                >
                                                    <option value="">— pick a saved venue —</option>
                                                    {savedLocations.map((l) => (
                                                        <option key={l.id} value={l.id}>{l.label}{l.address ? ` — ${l.address}` : ''}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        )}

                                        <label className={label}>Delivery site / venue *</label>
                                        <input type="text" value={data.delivery_site} onChange={(e) => setData('delivery_site', e.target.value)} className={field} placeholder="e.g. KICC, Nairobi" />
                                        {errText('delivery_site')}

                                        <div className="mt-3">
                                            <label className={label}>Nearby landmark / closest known place (optional)</label>
                                            <input
                                                type="text"
                                                value={data.delivery_landmark}
                                                onChange={(e) => setData('delivery_landmark', e.target.value)}
                                                className={field}
                                                placeholder="e.g. opposite Shell petrol station, next to the white church"
                                            />
                                            <p className="mt-1 text-xs text-gray-400">Our driver uses this to find your venue.</p>
                                            {errText('delivery_landmark')}
                                        </div>

                                        {isAuthenticated && (
                                            <div className="mt-3 rounded-lg bg-gray-50 border border-gray-200 p-3">
                                                <label className="flex items-center gap-2 text-sm text-gray-700">
                                                    <input type="checkbox" checked={data.save_location} onChange={(e) => setData('save_location', e.target.checked)} className="rounded border-gray-300 text-[var(--brand-blue)]" />
                                                    Save this location to my profile for next time
                                                </label>
                                                {data.save_location && (
                                                    <input
                                                        type="text"
                                                        value={data.save_location_label}
                                                        onChange={(e) => setData('save_location_label', e.target.value)}
                                                        className={`${field} mt-2`}
                                                        placeholder="Name it (e.g. Office, Home, The farm)"
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={label}>Transport *</label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {[
                                                { key: 'delivery', title: 'Silversky delivery', note: 'We deliver to your venue. Transport cost is quoted separately after your order.' },
                                                { key: 'self_pickup', title: 'I’ll arrange my own pickup', note: 'You collect / arrange transport. We track your order until it’s ready for dispatch.' },
                                            ].map((opt) => {
                                                const active = data.transport_mode === opt.key;
                                                return (
                                                    <button
                                                        key={opt.key}
                                                        type="button"
                                                        onClick={() => setData('transport_mode', opt.key)}
                                                        className={`text-left rounded-lg border p-3 transition-colors ${active ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-pale)]' : 'border-gray-300 hover:border-[var(--brand-blue)]'}`}
                                                    >
                                                        <span className="flex items-center gap-2 font-medium text-sm text-gray-800">
                                                            <span className={`h-4 w-4 rounded-full border flex items-center justify-center ${active ? 'border-[var(--brand-blue)]' : 'border-gray-400'}`}>
                                                                {active && <span className="h-2 w-2 rounded-full bg-[var(--brand-blue)]" />}
                                                            </span>
                                                            {opt.title}
                                                        </span>
                                                        <span className="block mt-1 text-xs text-gray-500">{opt.note}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {errText('transport_mode')}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={label}>Delivery address</label>
                                        <textarea value={data.address} onChange={(e) => setData('address', e.target.value)} className={field} rows={2} />
                                        {errText('address')}
                                    </div>
                                    <div>
                                        <label className={label}>Tax PIN (optional)</label>
                                        <input type="text" value={data.tax_id} onChange={(e) => setData('tax_id', e.target.value)} className={field} />
                                        {errText('tax_id')}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={label}>Special instructions</label>
                                        <textarea value={data.special_instructions} onChange={(e) => setData('special_instructions', e.target.value)} className={field} rows={2} />
                                        {errText('special_instructions')}
                                    </div>
                                </div>
                            </section>

                            {/* ── Account (inline, guests only) ── */}
                            {!isAuthenticated && (
                                <section className="bg-white rounded-lg border border-gray-200 p-6">
                                    <h2 className="text-lg font-semibold text-gray-900">Create your account</h2>
                                    <p className="text-sm text-gray-500 mb-4">
                                        You'll use this to track your order. Already have an account?{' '}
                                        <Link href="/login" className="text-[var(--brand-blue)] hover:underline">Sign in</Link>.
                                    </p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className={label}>Password *</label>
                                            <input type="password" value={data.password} onChange={(e) => setData('password', e.target.value)} className={field} autoComplete="new-password" />
                                            {errText('password')}
                                        </div>
                                        <div>
                                            <label className={label}>Confirm password *</label>
                                            <input type="password" value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} className={field} autoComplete="new-password" />
                                        </div>
                                    </div>
                                </section>
                            )}

                        </div>

                        {/* ── Summary ── */}
                        <div className="lg:col-span-1">
                            <div className="bg-white rounded-lg border border-gray-200 p-6 lg:sticky lg:top-6">
                                <h2 className="text-lg font-semibold text-gray-900 mb-4">Order summary</h2>
                                <div className="divide-y divide-gray-100">
                                    {items.map((item) => (
                                        <div key={item.key} className="flex justify-between gap-3 py-2 text-sm">
                                            <span className="text-gray-700">
                                                {item.name}
                                                {item.color_name && <span className="text-gray-400"> · {item.color_name}</span>}
                                                <span className="text-gray-400"> × {item.quantity}</span>
                                            </span>
                                            <span className="font-medium text-gray-900 whitespace-nowrap">
                                                {item.is_poa ? 'POA' : money(item.price * item.quantity)}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                {/* Promo code */}
                                <div className="border-t border-gray-200 mt-4 pt-4">
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Promo code</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={promoInput}
                                            onChange={(e) => setPromoInput(e.target.value)}
                                            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm uppercase focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent"
                                            placeholder="Have a code?"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => { setData('promo_code', promoInput); previewDiscount(promoInput); }}
                                            className="px-4 py-2 text-sm font-semibold border border-[var(--brand-blue)] text-[var(--brand-blue)] rounded-lg hover:bg-[var(--brand-blue-pale)]"
                                        >
                                            Apply
                                        </button>
                                    </div>
                                    {discount.error && <p className="mt-1 text-xs text-red-600">{discount.error}</p>}
                                    {discount.applied && discount.amount > 0 && (
                                        <p className="mt-1 text-xs text-green-600">✓ {discount.label} applied.</p>
                                    )}
                                </div>

                                <div className="border-t border-gray-200 mt-4 pt-4 space-y-2 text-sm">
                                    <div className="flex justify-between text-gray-600">
                                        <span>Subtotal ({totalItems} item{totalItems !== 1 ? 's' : ''})</span>
                                        <span>{money(subtotal)}</span>
                                    </div>
                                    {discountAmount > 0 && (
                                        <div className="flex justify-between text-green-700">
                                            <span>Discount{discount.label ? ` (${discount.label})` : ''}</span>
                                            <span>−{money(discountAmount)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-gray-600">
                                        <span>VAT ({vatRate}%)</span>
                                        <span>{money(vat)}</span>
                                    </div>
                                    <div className="flex justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-100">
                                        <span>Total</span>
                                        <span>{money(total)}</span>
                                    </div>
                                </div>

                                {hasPoa && (
                                    <p className="mt-3 text-xs text-gray-500">
                                        Some items are priced on application — your final invoice total may change once we confirm pricing.
                                    </p>
                                )}
                                <p className="mt-2 text-xs text-gray-500">
                                    Logistics costs may apply depending on your event location. Payment details follow on your
                                    pro forma invoice once you confirm the quote.
                                </p>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="mt-6 w-full bg-[var(--brand-blue)] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] transition-colors disabled:opacity-60"
                                >
                                    {processing ? 'Placing order…' : 'Place order'}
                                </button>
                                <p className="mt-2 text-center text-xs text-gray-400">
                                    By placing this order you agree to our{' '}
                                    <Link href="/terms" className="text-[var(--brand-blue)] hover:underline">Terms &amp; Conditions</Link>.
                                </p>
                                <Link href="/cart" className="mt-3 block text-center text-sm text-gray-500 hover:text-[var(--brand-blue)]">
                                    Back to cart
                                </Link>
                            </div>

                            <AssistanceBar className="mt-4" compact />
                        </div>
                    </form>
                )}
            </div>

        </>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
Checkout.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
