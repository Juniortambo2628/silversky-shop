import AdminLayout from '@/Layouts/AdminLayout';
import LiveTrackMap from '@/Components/LiveTrackMap';
import Icon from '@/Components/Icon';
import { Head, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

const statusPill = (terminal) =>
    terminal ? 'bg-green-100 text-green-700' : 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)]';

// POST to a driver endpoint (under admin/*, so CSRF-exempt).
async function postJson(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return res.json();
}

export default function DriverDashboard({ driverName = 'Driver', orders = [] }) {
    const [selectedId, setSelectedId] = useState(orders[0]?.id ?? null);
    const selected = orders.find((o) => o.id === selectedId) || null;

    // Live location sharing state.
    const [sharing, setSharing] = useState(false);
    const [route, setRoute] = useState([]);
    const [geoError, setGeoError] = useState(null);
    const [lastSent, setLastSent] = useState(null);
    const watchRef = useRef(null);
    const lastPostRef = useRef(0);

    const stopSharing = () => {
        if (watchRef.current != null && navigator.geolocation) {
            navigator.geolocation.clearWatch(watchRef.current);
        }
        watchRef.current = null;
        setSharing(false);
    };

    // Stop sharing when switching orders or unmounting.
    useEffect(() => () => stopSharing(), []);
    useEffect(() => { stopSharing(); setRoute([]); setGeoError(null); setLastSent(null); }, [selectedId]);

    const startSharing = () => {
        if (!selected) return;
        if (!('geolocation' in navigator)) { setGeoError('Geolocation is not available on this device.'); return; }
        setGeoError(null);
        setSharing(true);

        watchRef.current = navigator.geolocation.watchPosition(
            (pos) => {
                const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                setRoute((r) => [...r, point]);

                // Throttle network posts to ~1 per 8s.
                const now = Date.now();
                if (now - lastPostRef.current < 8000) return;
                lastPostRef.current = now;
                postJson(`/admin/driver/orders/${selected.id}/location`, point)
                    .then(() => setLastSent(new Date()))
                    .catch(() => setGeoError('Could not send location — will retry.'));
            },
            (err) => { setGeoError(err.message || 'Location permission denied.'); stopSharing(); },
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
        );
    };

    const setStatus = (delivery_status) => {
        if (sharing) stopSharing();
        router.post(`/admin/driver/orders/${selected.id}/status`, { delivery_status }, { preserveScroll: true });
    };

    const nextStatus = (o) => {
        const keys = o.flow.map((f) => f.key);
        const idx = keys.indexOf(o.delivery_status);
        return idx >= 0 && idx < keys.length - 1 ? o.flow[idx + 1] : null;
    };

    return (
        <AdminLayout title="My Deliveries" subtitle={`Signed in as ${driverName}`}>
            <Head title="My Deliveries - Silversky Driver" />

            {orders.length === 0 ? (
                <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-500">
                    No orders are assigned to you right now.
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Order list */}
                    <div className="space-y-2">
                        {orders.map((o) => (
                            <button
                                key={o.id}
                                onClick={() => setSelectedId(o.id)}
                                className={`w-full text-left rounded-lg border p-4 transition-colors ${
                                    o.id === selectedId ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-pale)]' : 'border-gray-200 bg-white hover:border-gray-300'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-gray-900 text-sm">{o.custom_order_id || o.id}</span>
                                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${statusPill(o.is_terminal)}`}>{o.delivery_status_label}</span>
                                </div>
                                <div className="mt-1 text-sm text-gray-600 truncate">{o.company_name}</div>
                                <div className="text-xs text-gray-400 truncate">{o.delivery_site || o.address || '—'}</div>
                                <div className="mt-1 text-[11px] uppercase tracking-wide text-gray-400">
                                    {o.transport_mode === 'self_pickup' ? 'Self-pickup' : 'Delivery'}
                                </div>
                            </button>
                        ))}
                    </div>

                    {/* Selected order detail */}
                    <div className="lg:col-span-2 space-y-6">
                        {selected && (
                            <>
                                <div className="bg-white rounded-lg border border-gray-200 p-6">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-semibold text-gray-900">{selected.custom_order_id || selected.id}</h2>
                                            <p className="text-sm text-gray-600">{selected.company_name} · {selected.contact_name}</p>
                                            <p className="text-sm text-gray-500 mt-1 inline-flex items-center gap-1.5"><Icon name="pin" className="w-3.5 h-3.5" /> {selected.delivery_site || selected.address || '—'}</p>
                                            {selected.phone && <a href={`tel:${selected.phone}`} className="text-sm text-[var(--brand-blue)] inline-flex items-center gap-1.5"><Icon name="phone" className="w-3.5 h-3.5" /> {selected.phone}</a>}
                                        </div>
                                        <span className={`text-xs px-2.5 py-1 rounded-full ${statusPill(selected.is_terminal)}`}>{selected.delivery_status_label}</span>
                                    </div>

                                    {selected.payment_verification_status !== 'verified' && (
                                        <div className="mt-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 text-sm flex items-start gap-2">
                                            <Icon name="info" className="w-4 h-4 shrink-0 mt-0.5" />
                                            <span>Payment is <strong>{selected.payment_verification_status || 'unverified'}</strong> — please confirm payment has cleared before handing over the order.</span>
                                        </div>
                                    )}

                                    {/* Status flow */}
                                    <div className="mt-5">
                                        <div className="flex flex-wrap gap-2">
                                            {selected.flow.map((f) => {
                                                const keys = selected.flow.map((x) => x.key);
                                                const done = keys.indexOf(f.key) <= keys.indexOf(selected.delivery_status);
                                                return (
                                                    <span key={f.key} className={`text-xs px-2.5 py-1 rounded-full border ${done ? 'border-[var(--brand-blue)] text-[var(--brand-blue)] bg-[var(--brand-blue-pale)]' : 'border-gray-200 text-gray-400'}`}>
                                                        {f.label}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                        {nextStatus(selected) ? (
                                            <button onClick={() => setStatus(nextStatus(selected).key)}
                                                className="mt-4 px-5 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)]">
                                                Mark “{nextStatus(selected).label}”
                                            </button>
                                        ) : (
                                            <p className="mt-4 text-sm text-green-600 font-medium inline-flex items-center gap-1.5"><Icon name="check-circle" className="w-4 h-4" /> This delivery is complete.</p>
                                        )}
                                    </div>
                                </div>

                                {/* Live location sharing (delivery only) */}
                                {selected.transport_mode !== 'self_pickup' && !selected.is_terminal && (
                                    <div className="bg-white rounded-lg border border-gray-200 p-6">
                                        <div className="flex items-center justify-between mb-3">
                                            <h3 className="font-semibold text-gray-800">Live location</h3>
                                            {sharing ? (
                                                <button onClick={stopSharing} className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700">
                                                    ■ Stop sharing
                                                </button>
                                            ) : (
                                                <button onClick={startSharing} className="px-4 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-medium hover:bg-[var(--brand-blue-dark)]">
                                                    ● Start sharing my location
                                                </button>
                                            )}
                                        </div>
                                        {geoError && <p className="mb-2 text-sm text-red-600">{geoError}</p>}
                                        <p className="mb-3 text-xs text-gray-400">
                                            {sharing
                                                ? `Sharing your position with the customer${lastSent ? ` · last sent ${lastSent.toLocaleTimeString()}` : '…'}`
                                                : 'Turn this on when you set off. Keep this page open during the trip.'}
                                        </p>
                                        <LiveTrackMap route={route} height={300} />
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
