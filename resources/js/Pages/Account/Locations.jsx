import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AccountShell from '@/Components/AccountShell';
import DeliveryMap from '@/Components/DeliveryMap';
import Icon from '@/Components/Icon';
import { Head, useForm, usePage, router } from '@inertiajs/react';

const field = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm';
const label = 'block text-sm font-medium text-gray-700 mb-1';

/**
 * Customer-managed saved delivery locations. Add a venue (search / pin / landmark),
 * reuse it at checkout, or remove it.
 */
export default function Locations({ locations = [] }) {
    const flash = usePage().props.flash || {};

    const form = useForm({
        label: '',
        address: '',
        landmark: '',
        lat: null,
        lng: null,
    });

    const submit = (e) => {
        e.preventDefault();
        form.post('/account/locations', { preserveScroll: true, onSuccess: () => form.reset() });
    };

    const remove = (id) => {
        if (window.confirm('Remove this saved location?')) {
            router.delete(`/account/locations/${id}`, { preserveScroll: true });
        }
    };

    return (
        <>
            <Head title="Saved places — Silversky Events" />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <AccountShell
                    active="locations"
                    title="Saved places"
                    subtitle="Keep the venues you order to, so checkout is one tap next time."
                >
                    {flash.success && (
                        <div className="mb-5 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>
                    )}

                    <section className="mb-8">
                        <h3 className="text-sm font-semibold text-gray-900 mb-3">Your places</h3>
                        {locations.length === 0 ? (
                            <p className="text-gray-500 text-sm">No saved places yet — add one below, or tick &ldquo;save this location&rdquo; at checkout.</p>
                        ) : (
                            <ul className="space-y-3">
                                {locations.map((loc) => (
                                    <li key={loc.id} className="rounded-lg border border-gray-200 p-4 flex items-start justify-between gap-4">
                                        <div className="min-w-0">
                                            <p className="font-semibold text-gray-900">{loc.label}</p>
                                            {loc.address && <p className="text-sm text-gray-600 truncate">{loc.address}</p>}
                                            {loc.landmark && <p className="text-xs text-gray-500 mt-0.5 inline-flex items-center gap-1"><Icon name="pin" className="w-3.5 h-3.5" /> {loc.landmark}</p>}
                                            {loc.lat != null && <p className="text-[11px] text-gray-400 mt-0.5">{Number(loc.lat).toFixed(5)}, {Number(loc.lng).toFixed(5)}</p>}
                                        </div>
                                        <button type="button" onClick={() => remove(loc.id)} className="text-sm text-red-600 hover:text-red-700 whitespace-nowrap">Remove</button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className="rounded-lg border border-gray-200 p-6">
                        <h3 className="text-sm font-semibold text-gray-900 mb-4">Add a place</h3>
                        <form onSubmit={submit} className="space-y-4">
                            <div>
                                <label className={label}>Name *</label>
                                <input type="text" value={form.data.label} onChange={(e) => form.setData('label', e.target.value)} className={field} placeholder="e.g. Office, Home, The farm" />
                                {form.errors.label && <p className="mt-1 text-sm text-red-600">{form.errors.label}</p>}
                            </div>
                            <div>
                                <label className={label}>Address / venue</label>
                                <input type="text" value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} className={field} placeholder="Search below or type the venue" />
                            </div>
                            <DeliveryMap
                                venueLabel={form.data.address}
                                value={{ lat: form.data.lat, lng: form.data.lng, label: form.data.address }}
                                onChange={({ lat, lng, label: resolved }) => form.setData((d) => ({ ...d, lat, lng, ...(resolved ? { address: resolved } : {}) }))}
                            />
                            <div>
                                <label className={label}>Nearby landmark (optional)</label>
                                <input type="text" value={form.data.landmark} onChange={(e) => form.setData('landmark', e.target.value)} className={field} placeholder="e.g. opposite Shell petrol station" />
                            </div>
                            <button type="submit" disabled={form.processing} className="px-6 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                                {form.processing ? 'Saving…' : 'Save place'}
                            </button>
                        </form>
                    </section>
                </AccountShell>
            </div>
        </>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
Locations.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
