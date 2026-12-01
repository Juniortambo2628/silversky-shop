import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AccountShell from '@/Components/AccountShell';
import LiveTrackMap from '@/Components/LiveTrackMap';
import Icon from '@/Components/Icon';
import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

const POLL_MS = 8000;

export default function Track({ order = {}, feed: initialFeed = null }) {
    const [feed, setFeed] = useState(initialFeed);
    const timerRef = useRef(null);

    // Poll the feed until the delivery reaches a terminal state.
    useEffect(() => {
        const tick = async () => {
            try {
                const res = await fetch(`/account/orders/${order.id}/track/feed`, { headers: { Accept: 'application/json' } });
                if (res.ok) {
                    const data = await res.json();
                    setFeed(data);
                    if (data.is_terminal) { clearInterval(timerRef.current); return; }
                }
            } catch { /* keep polling */ }
        };
        if (feed?.is_terminal) return;
        timerRef.current = setInterval(tick, POLL_MS);
        return () => clearInterval(timerRef.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [order.id]);

    const isPickup = order.transport_mode === 'self_pickup';
    const route = feed?.route || [];
    const flow = feed?.flow || [];
    const currentKey = feed?.delivery_status || 'pending';
    const doneIndex = flow.findIndex((f) => f.key === currentKey);

    return (
        <>
            <Head title={`Track order ${order.custom_order_id || order.id} - Silversky Events`} />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <AccountShell
                    active="orders"
                    title="Track your order"
                    subtitle={`${order.custom_order_id || order.id} · ${order.delivery_site || order.address || '—'}`}
                    headerActions={
                        <>
                            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--brand-blue-pale)] text-[var(--brand-blue)] text-sm font-medium">
                                {feed?.delivery_status_label || 'Pending'}
                            </span>
                            <Link href={`/account/orders/${order.id}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[var(--brand-blue)]">
                                <Icon name="chevron-right" className="w-4 h-4 rotate-180" /> Back to order
                            </Link>
                        </>
                    }
                >

                {/* Status timeline */}
                <div className="mt-6 bg-white rounded-lg border border-gray-200 p-6">
                    <ol className="space-y-4">
                        {flow.map((f, i) => {
                            const done = i <= doneIndex;
                            const active = i === doneIndex;
                            return (
                                <li key={f.key} className="flex items-start gap-3">
                                    <span className={`mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                        done ? 'bg-[var(--brand-blue)] text-white' : 'bg-gray-100 text-gray-400'
                                    }`}>
                                        {done ? '✓' : i + 1}
                                    </span>
                                    <div>
                                        <div className={`text-sm font-medium ${active ? 'text-[var(--brand-blue)]' : done ? 'text-gray-800' : 'text-gray-400'}`}>{f.label}</div>
                                        {active && feed?.driver_name && !isPickup && (
                                            <div className="text-xs text-gray-500">Your driver, {feed.driver_name}, is handling this.</div>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </div>

                {/* Live map — delivery only */}
                {!isPickup && (
                    <div className="mt-6 bg-white rounded-lg border border-gray-200 p-6">
                        <h2 className="font-semibold text-gray-800 mb-1">Live location</h2>
                        <p className="text-xs text-gray-400 mb-3">
                            {feed?.is_terminal
                                ? 'This delivery is complete.'
                                : route.length > 0
                                    ? 'Following your driver in real time — this updates automatically.'
                                    : 'Waiting for your driver to start sharing their location…'}
                        </p>
                        <LiveTrackMap route={route} height={340} />
                    </div>
                )}

                {isPickup && (
                    <div className="mt-6 bg-white rounded-lg border border-gray-200 p-6 text-sm text-gray-600">
                        You chose to arrange your own pickup. We&rsquo;ll keep this status updated until your order is ready for collection.
                    </div>
                )}
                </AccountShell>
            </div>
        </>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
Track.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
