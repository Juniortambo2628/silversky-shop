import AdminLayout from '@/Layouts/AdminLayout';
import { Head, useForm, usePage } from '@inertiajs/react';

const fieldCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm';
const labelCls = 'block text-xs font-medium text-gray-500 mb-1';

const TONE_PREVIEW = {
    info: 'bg-[var(--brand-blue)] text-white',
    sale: 'bg-amber-500 text-white',
    holiday: 'bg-rose-600 text-white',
};

/**
 * Admin authoring for public-site promotional banners. Each banner can be toggled
 * on/off and scheduled with an optional date window; active ones show across the
 * storefront.
 */
export default function PromotionsIndex({ config = { banners: [] }, discountConfig = { promotions: [] }, addonConfig = { tips: [] }, tones = ['info', 'sale', 'holiday'], icons = [], categories = [], serviceLines = [] }) {
    const flash = usePage().props.flash || {};

    const form = useForm({
        banners: (config.banners || []).map((b) => ({
            message: b.message || '',
            tone: tones.includes(b.tone) ? b.tone : 'info',
            icon: icons.includes(b.icon) ? b.icon : '',
            link_text: b.link_text || '',
            link_url: b.link_url || '',
            active: b.active ?? true,
            starts_at: b.starts_at || '',
            ends_at: b.ends_at || '',
        })),
        promotions: (discountConfig.promotions || []).map((p) => ({
            name: p.name || '',
            code: p.code || '',
            type: p.type === 'fixed' ? 'fixed' : 'percent',
            value: p.value ?? 0,
            scope: ['all', 'line', 'category'].includes(p.scope) ? p.scope : 'all',
            scope_values: Array.isArray(p.scope_values) ? p.scope_values : [],
            min_subtotal: p.min_subtotal ?? '',
            active: p.active ?? true,
            starts_at: p.starts_at || '',
            ends_at: p.ends_at || '',
        })),
        addon_tips: (addonConfig.tips || []).map((t) => ({
            message: t.message || '',
            line: t.line || '',
            icon: icons.includes(t.icon) ? t.icon : '',
            link_text: t.link_text || '',
            link_url: t.link_url || '',
            active: t.active ?? true,
        })),
    });

    const set = (i, key, val) => form.setData('banners', form.data.banners.map((b, idx) => (idx === i ? { ...b, [key]: val } : b)));
    const add = () => form.setData('banners', [...form.data.banners, { message: '', tone: 'holiday', icon: '', link_text: '', link_url: '', active: true, starts_at: '', ends_at: '' }]);
    const remove = (i) => form.setData('banners', form.data.banners.filter((_, idx) => idx !== i));

    const setP = (i, key, val) => form.setData('promotions', form.data.promotions.map((p, idx) => (idx === i ? { ...p, [key]: val } : p)));
    const addP = () => form.setData('promotions', [...form.data.promotions, { name: '', code: '', type: 'percent', value: 10, scope: 'all', scope_values: [], min_subtotal: '', active: true, starts_at: '', ends_at: '' }]);
    const removeP = (i) => form.setData('promotions', form.data.promotions.filter((_, idx) => idx !== i));

    const setT = (i, key, val) => form.setData('addon_tips', form.data.addon_tips.map((t, idx) => (idx === i ? { ...t, [key]: val } : t)));
    const addT = () => form.setData('addon_tips', [...form.data.addon_tips, { message: '', line: '', icon: '', link_text: '', link_url: '', active: true }]);
    const removeT = (i) => form.setData('addon_tips', form.data.addon_tips.filter((_, idx) => idx !== i));
    const multiVals = (e) => Array.from(e.target.selectedOptions).map((o) => o.value);

    const submit = (e) => {
        e.preventDefault();
        form.transform((d) => ({
            ...d,
            banners: d.banners.map((b) => ({ ...b, icon: b.icon || null, starts_at: b.starts_at || null, ends_at: b.ends_at || null })),
            promotions: d.promotions.map((p) => ({
                ...p,
                value: Number(p.value) || 0,
                min_subtotal: p.min_subtotal === '' || p.min_subtotal == null ? null : Number(p.min_subtotal),
                scope_values: p.scope === 'all' ? [] : p.scope_values,
                starts_at: p.starts_at || null,
                ends_at: p.ends_at || null,
            })),
            addon_tips: d.addon_tips.map((t) => ({ ...t, line: t.line || null, icon: t.icon || null })),
        }));
        form.post('/admin/promotions', { preserveScroll: true, onFinish: () => form.transform((d) => d) });
    };

    const err = (k) => form.errors[k] && <p className="mt-1 text-xs text-red-600">{form.errors[k]}</p>;

    return (
        <AdminLayout
            title="Promotions"
            subtitle="Promotional banners shown across the public storefront. Toggle them on/off and schedule optional date windows."
            actions={
                <button type="submit" form="promo-form" disabled={form.processing}
                    className="px-5 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                    {form.processing ? 'Saving…' : 'Save promotions'}
                </button>
            }
        >
            <Head title="Promotions - Silversky Admin" />

            {flash.success && (
                <div className="mb-5 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>
            )}

            <form id="promo-form" onSubmit={submit} className="space-y-6 max-w-4xl">
                <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <div className="flex items-center justify-between mb-1">
                        <h2 className="text-lg font-semibold text-gray-800">Banners</h2>
                        <button type="button" onClick={add} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add banner</button>
                    </div>
                    <p className="text-xs text-gray-400 mb-4">Active banners within their date window appear at the top of every storefront page.</p>

                    <div className="space-y-5">
                        {form.data.banners.map((b, i) => (
                            <div key={i} className="rounded-lg border border-gray-200 p-4">
                                {/* Live preview */}
                                <div className={`mb-3 rounded-md px-3 py-2 text-center text-sm ${TONE_PREVIEW[b.tone] || TONE_PREVIEW.info}`}>
                                    <span className="font-medium">{b.message || 'Your banner message…'}</span>
                                    {b.link_text && <span className="underline ml-2 font-semibold">{b.link_text} →</span>}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                                    <div className="sm:col-span-8">
                                        <label className={labelCls}>Message</label>
                                        <input type="text" value={b.message} onChange={(e) => set(i, 'message', e.target.value)} className={fieldCls} placeholder="Christmas-season orders are open — book early to secure your date!" />
                                        {err(`banners.${i}.message`)}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Tone</label>
                                        <select value={b.tone} onChange={(e) => set(i, 'tone', e.target.value)} className={fieldCls}>
                                            {tones.map((t) => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Icon (optional)</label>
                                        <select value={b.icon || ''} onChange={(e) => set(i, 'icon', e.target.value)} className={fieldCls}>
                                            <option value="">Default for tone</option>
                                            {icons.map((n) => <option key={n} value={n}>{n}</option>)}
                                        </select>
                                        {err(`banners.${i}.icon`)}
                                    </div>
                                    <div className="sm:col-span-4">
                                        <label className={labelCls}>Link text (optional)</label>
                                        <input type="text" value={b.link_text} onChange={(e) => set(i, 'link_text', e.target.value)} className={fieldCls} placeholder="Plan your event" />
                                    </div>
                                    <div className="sm:col-span-8">
                                        <label className={labelCls}>Link URL (optional)</label>
                                        <input type="text" value={b.link_url} onChange={(e) => set(i, 'link_url', e.target.value)} className={fieldCls} placeholder="/plan" />
                                    </div>
                                    <div className="sm:col-span-4">
                                        <label className={labelCls}>Starts (optional)</label>
                                        <input type="date" value={b.starts_at} onChange={(e) => set(i, 'starts_at', e.target.value)} className={fieldCls} />
                                    </div>
                                    <div className="sm:col-span-4">
                                        <label className={labelCls}>Ends (optional)</label>
                                        <input type="date" value={b.ends_at} onChange={(e) => set(i, 'ends_at', e.target.value)} className={fieldCls} />
                                    </div>
                                    <div className="sm:col-span-4 flex items-end">
                                        <label className="flex items-center gap-2 text-sm text-gray-700 pb-2">
                                            <input type="checkbox" checked={!!b.active} onChange={(e) => set(i, 'active', e.target.checked)} className="rounded border-gray-300 text-[var(--brand-blue)]" />
                                            Active
                                        </label>
                                    </div>
                                </div>

                                <div className="mt-3 text-right">
                                    <button type="button" onClick={() => remove(i)} className="text-xs text-red-600 hover:text-red-700">Remove banner</button>
                                </div>
                            </div>
                        ))}
                        {form.data.banners.length === 0 && <p className="text-sm text-gray-400">No banners yet — add one to advertise an offer.</p>}
                    </div>
                </section>

                {/* ── Discounts & promo codes ── */}
                <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <div className="flex items-center justify-between mb-1">
                        <h2 className="text-lg font-semibold text-gray-800">Discounts &amp; promo codes</h2>
                        <button type="button" onClick={addP} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add discount</button>
                    </div>
                    <p className="text-xs text-gray-400 mb-4">
                        Applied before VAT. Leave the <strong>code</strong> blank for an automatic offer (the best single one applies); set a code for customers to enter at checkout. A percentage comes off each eligible priced item; a fixed amount comes off the eligible subtotal. POA items are never discounted.
                    </p>

                    <div className="space-y-4">
                        {form.data.promotions.map((p, i) => (
                            <div key={i} className="rounded-lg border border-gray-200 p-4">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                                    <div className="sm:col-span-5">
                                        <label className={labelCls}>Name (shown to customer)</label>
                                        <input type="text" value={p.name} onChange={(e) => setP(i, 'name', e.target.value)} className={fieldCls} placeholder="Christmas 10% off" />
                                        {err(`promotions.${i}.name`)}
                                    </div>
                                    <div className="sm:col-span-3">
                                        <label className={labelCls}>Promo code (blank = automatic)</label>
                                        <input type="text" value={p.code} onChange={(e) => setP(i, 'code', e.target.value.toUpperCase())} className={fieldCls} placeholder="XMAS10" />
                                        {err(`promotions.${i}.code`)}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Type</label>
                                        <select value={p.type} onChange={(e) => setP(i, 'type', e.target.value)} className={fieldCls}>
                                            <option value="percent">Percent %</option>
                                            <option value="fixed">Fixed KSh</option>
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>{p.type === 'percent' ? 'Percent' : 'Amount (KSh)'}</label>
                                        <input type="number" min="0" step="any" value={p.value} onChange={(e) => setP(i, 'value', e.target.value)} className={fieldCls} />
                                        {err(`promotions.${i}.value`)}
                                    </div>

                                    <div className="sm:col-span-3">
                                        <label className={labelCls}>Applies to</label>
                                        <select value={p.scope} onChange={(e) => setP(i, 'scope', e.target.value)} className={fieldCls}>
                                            <option value="all">All products</option>
                                            <option value="line">Service line(s)</option>
                                            <option value="category">Categories</option>
                                        </select>
                                    </div>
                                    {p.scope === 'line' && (
                                        <div className="sm:col-span-5">
                                            <label className={labelCls}>Which service lines</label>
                                            <select multiple value={p.scope_values} onChange={(e) => setP(i, 'scope_values', multiVals(e))} className={`${fieldCls} h-20`}>
                                                {serviceLines.map((l) => <option key={l} value={l}>{l}</option>)}
                                            </select>
                                        </div>
                                    )}
                                    {p.scope === 'category' && (
                                        <div className="sm:col-span-5">
                                            <label className={labelCls}>Which categories</label>
                                            <select multiple value={p.scope_values} onChange={(e) => setP(i, 'scope_values', multiVals(e))} className={`${fieldCls} h-24`}>
                                                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                            </select>
                                        </div>
                                    )}
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Min spend (KSh)</label>
                                        <input type="number" min="0" step="any" value={p.min_subtotal} onChange={(e) => setP(i, 'min_subtotal', e.target.value)} className={fieldCls} placeholder="0" />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Starts</label>
                                        <input type="date" value={p.starts_at} onChange={(e) => setP(i, 'starts_at', e.target.value)} className={fieldCls} />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Ends</label>
                                        <input type="date" value={p.ends_at} onChange={(e) => setP(i, 'ends_at', e.target.value)} className={fieldCls} />
                                    </div>
                                    <div className="sm:col-span-2 flex items-end">
                                        <label className="flex items-center gap-2 text-sm text-gray-700 pb-2">
                                            <input type="checkbox" checked={!!p.active} onChange={(e) => setP(i, 'active', e.target.checked)} className="rounded border-gray-300 text-[var(--brand-blue)]" />
                                            Active
                                        </label>
                                    </div>
                                </div>
                                <div className="mt-3 text-right">
                                    <button type="button" onClick={() => removeP(i)} className="text-xs text-red-600 hover:text-red-700">Remove discount</button>
                                </div>
                            </div>
                        ))}
                        {form.data.promotions.length === 0 && <p className="text-sm text-gray-400">No discounts yet — add a percentage or fixed-amount offer, with or without a code.</p>}
                    </div>
                </section>

                {/* ── Add-on tips (inline upsell messages near the cart & product pages) ── */}
                <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <div className="flex items-center justify-between mb-1">
                        <h2 className="text-lg font-semibold text-gray-800">Add-on tips</h2>
                        <button type="button" onClick={addT} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add tip</button>
                    </div>
                    <p className="text-xs text-gray-400 mb-4">
                        Small inline nudges shown on the cart and relevant product pages — e.g. &ldquo;Need napkins to go with your tables?&rdquo;. Leave <strong>Service line</strong> blank for an any-context tip, or scope it to one line so it only shows when the cart has an item from that line (and on products in that line).
                    </p>

                    <div className="space-y-4">
                        {form.data.addon_tips.map((t, i) => (
                            <div key={i} className="rounded-lg border border-gray-200 p-4">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                                    <div className="sm:col-span-8">
                                        <label className={labelCls}>Message</label>
                                        <input type="text" value={t.message} onChange={(e) => setT(i, 'message', e.target.value)} className={fieldCls} placeholder="Add linens to complete the table setting." />
                                        {err(`addon_tips.${i}.message`)}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Service line</label>
                                        <select value={t.line} onChange={(e) => setT(i, 'line', e.target.value)} className={fieldCls}>
                                            <option value="">Any</option>
                                            {serviceLines.map((l) => <option key={l} value={l}>{l}</option>)}
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className={labelCls}>Icon (optional)</label>
                                        <select value={t.icon || ''} onChange={(e) => setT(i, 'icon', e.target.value)} className={fieldCls}>
                                            <option value="">None</option>
                                            {icons.map((n) => <option key={n} value={n}>{n}</option>)}
                                        </select>
                                    </div>
                                    <div className="sm:col-span-4">
                                        <label className={labelCls}>Link text (optional)</label>
                                        <input type="text" value={t.link_text} onChange={(e) => setT(i, 'link_text', e.target.value)} className={fieldCls} placeholder="Browse linens" />
                                    </div>
                                    <div className="sm:col-span-6">
                                        <label className={labelCls}>Link URL (optional)</label>
                                        <input type="text" value={t.link_url} onChange={(e) => setT(i, 'link_url', e.target.value)} className={fieldCls} placeholder="/furniture?category=furniture-linens" />
                                    </div>
                                    <div className="sm:col-span-2 flex items-end">
                                        <label className="flex items-center gap-2 text-sm text-gray-700 pb-2">
                                            <input type="checkbox" checked={!!t.active} onChange={(e) => setT(i, 'active', e.target.checked)} className="rounded border-gray-300 text-[var(--brand-blue)]" />
                                            Active
                                        </label>
                                    </div>
                                </div>
                                <div className="mt-3 text-right">
                                    <button type="button" onClick={() => removeT(i)} className="text-xs text-red-600 hover:text-red-700">Remove tip</button>
                                </div>
                            </div>
                        ))}
                        {form.data.addon_tips.length === 0 && <p className="text-sm text-gray-400">No tips yet — add one to suggest a complementary item.</p>}
                    </div>
                </section>
            </form>
        </AdminLayout>
    );
}
