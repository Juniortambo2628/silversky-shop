import AdminLayout from '@/Layouts/AdminLayout';
import { Head, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

const fieldCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm';
const labelCls = 'block text-xs font-medium text-gray-500 mb-1';

const INTENTS = [
    ['faq', 'Answer a question (keywords)'],
    ['plan', 'Open the planning wizard'],
    ['popular', 'Show popular items'],
    ['categories', 'Browse service lines'],
];

// Where an FAQ "learn more" link can point — a menu, so staff never type a URL.
const LINK_ROUTES = [
    ['', 'No link'],
    ['/plan', 'Planning wizard'],
    ['/furniture', 'Furniture'],
    ['/av', 'AV & Production'],
    ['/sanitation', 'Sanitation'],
    ['/catering', 'Catering'],
    ['/cart', 'Cart'],
    ['/terms', 'Terms & Conditions'],
    ['/account/orders', 'My Orders'],
    ['/', 'Home page'],
    ['__custom__', 'Custom link…'],
];
const KNOWN_ROUTES = LINK_ROUTES.map(([v]) => v);

/**
 * Admin authoring for the storefront chat assistant — built for non-technical staff:
 * a two-column master/detail (pick a chip or answer on the left, edit only it on the
 * right) so the page stays short, and the FAQ link is a menu of real pages instead of
 * a typed URL. Matching itself is rule-based (no LLM).
 */
export default function ChatbotIndex({ config = { greeting: '', quick_replies: [], faqs: [] } }) {
    const flash = usePage().props.flash || {};

    const form = useForm({
        greeting: config.greeting || '',
        quick_replies: (config.quick_replies || []).map((q) => ({ label: q.label || '', intent: q.intent || 'faq', query: q.query || '' })),
        faqs: (config.faqs || []).map((f) => ({
            question: f.question || '',
            keywords: Array.isArray(f.keywords) ? f.keywords.join(', ') : (f.keywords || ''),
            answer: f.answer || '',
            link_label: f.link?.label || '',
            link_href: f.link?.href || '',
        })),
    });

    const [tab, setTab] = useState('replies');
    const [selQR, setSelQR] = useState(0);
    const [selFaq, setSelFaq] = useState(0);
    const [customLink, setCustomLink] = useState(false);

    const qrs = form.data.quick_replies;
    const faqs = form.data.faqs;
    const qrIndex = Math.min(selQR, qrs.length - 1);
    const faqIndex = Math.min(selFaq, faqs.length - 1);
    const curQR = qrIndex >= 0 ? qrs[qrIndex] : null;
    const curFaq = faqIndex >= 0 ? faqs[faqIndex] : null;

    const setQR = (i, key, val) => form.setData('quick_replies', qrs.map((q, idx) => (idx === i ? { ...q, [key]: val } : q)));
    const addQR = () => { form.setData('quick_replies', [...qrs, { label: '', intent: 'faq', query: '' }]); setSelQR(qrs.length); };
    const rmQR = (i) => { form.setData('quick_replies', qrs.filter((_, idx) => idx !== i)); setSelQR((s) => Math.max(0, s > i ? s - 1 : s)); };

    const setFaq = (i, key, val) => form.setData('faqs', faqs.map((f, idx) => (idx === i ? { ...f, [key]: val } : f)));
    const selectFaq = (i) => { setSelFaq(i); const h = faqs[i]?.link_href || ''; setCustomLink(!!h && !KNOWN_ROUTES.includes(h)); };
    const addFaq = () => { form.setData('faqs', [...faqs, { question: '', keywords: '', answer: '', link_label: '', link_href: '' }]); setSelFaq(faqs.length); setCustomLink(false); };
    const rmFaq = (i) => { form.setData('faqs', faqs.filter((_, idx) => idx !== i)); setSelFaq((s) => Math.max(0, s > i ? s - 1 : s)); setCustomLink(false); };

    const submit = (e) => {
        e.preventDefault();
        form.transform((data) => ({
            greeting: data.greeting,
            quick_replies: data.quick_replies,
            faqs: data.faqs.map((f) => ({
                question: f.question,
                keywords: f.keywords.split(',').map((k) => k.trim()).filter(Boolean),
                answer: f.answer,
                link: f.link_href ? { label: f.link_label || 'Learn more', href: f.link_href } : null,
            })),
        }));
        form.post('/admin/chatbot', { preserveScroll: true, onFinish: () => form.transform((d) => d) });
    };

    const err = (k) => form.errors[k] && <p className="mt-1 text-xs text-red-600">{form.errors[k]}</p>;
    const tabBtn = (id, label) => (
        <button type="button" onClick={() => setTab(id)}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${tab === id ? 'bg-[var(--brand-blue)] text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
            {label}
        </button>
    );

    // FAQ link dropdown value: custom mode (or an unknown saved URL) shows "Custom link…".
    const linkSelectValue = (href) => ((customLink || (href && !KNOWN_ROUTES.includes(href))) ? '__custom__' : href);

    return (
        <AdminLayout
            title="Chatbot"
            subtitle="The storefront assistant — greeting, quick replies, and a keyword-matched FAQ."
            actions={
                <button type="submit" form="chatbot-form" disabled={form.processing}
                    className="px-5 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                    {form.processing ? 'Saving…' : 'Save assistant'}
                </button>
            }
        >
            <Head title="Chatbot - Silversky Admin" />

            {flash.success && (
                <div className="mb-5 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>
            )}

            <form id="chatbot-form" onSubmit={submit} className="space-y-6">
                {/* Greeting */}
                <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-4xl">
                    <h2 className="text-lg font-semibold text-gray-800 mb-1">Greeting</h2>
                    <p className="text-xs text-gray-400 mb-3">Shown when the assistant opens (and as the preemptive nudge).</p>
                    <textarea value={form.data.greeting} onChange={(e) => form.setData('greeting', e.target.value)} className={fieldCls} rows={2} />
                    {err('greeting')}
                </section>

                <div className="flex items-center gap-2">
                    {tabBtn('replies', `Quick replies (${qrs.length})`)}
                    {tabBtn('faqs', `FAQ answers (${faqs.length})`)}
                </div>

                {/* Quick replies — master/detail */}
                {tab === 'replies' && (
                    <div className="flex flex-col lg:flex-row gap-5">
                        <aside className="lg:w-72 shrink-0">
                            <ListPanel title="Chips" onAdd={addQR}
                                items={qrs} activeIndex={qrIndex} onSelect={setSelQR}
                                primary={(q) => q.label || 'Untitled chip'}
                                secondary={(q) => (INTENTS.find(([v]) => v === q.intent) || [])[1] || q.intent}
                                emptyLabel="No chips yet — click “+ Add”." />
                        </aside>
                        <div className="flex-1 min-w-0">
                            {!curQR ? (
                                <EmptyDetail label="Select a chip on the left, or add one, to edit it here." />
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-white p-6 space-y-5">
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-base font-semibold text-gray-800">Quick reply {qrIndex + 1}</h2>
                                        <button type="button" onClick={() => rmQR(qrIndex)} className="text-xs text-red-600 hover:text-red-700">Remove chip</button>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Chip label (what the customer taps)</label>
                                        <input type="text" value={curQR.label} onChange={(e) => setQR(qrIndex, 'label', e.target.value)} className={fieldCls} placeholder="Delivery & pricing" />
                                        {err(`quick_replies.${qrIndex}.label`)}
                                    </div>
                                    <div>
                                        <label className={labelCls}>When tapped</label>
                                        <select value={curQR.intent} onChange={(e) => setQR(qrIndex, 'intent', e.target.value)} className={fieldCls}>
                                            {INTENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                        </select>
                                    </div>
                                    {curQR.intent === 'faq' && (
                                        <div>
                                            <label className={labelCls}>Words to match against your FAQ</label>
                                            <input type="text" value={curQR.query} onChange={(e) => setQR(qrIndex, 'query', e.target.value)} className={fieldCls} placeholder="delivery transport pickup" />
                                            <p className="mt-1 text-[11px] text-gray-400">The assistant shows the FAQ answer whose keywords best match these words.</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* FAQ answers — master/detail */}
                {tab === 'faqs' && (
                    <div className="flex flex-col lg:flex-row gap-5">
                        <aside className="lg:w-72 shrink-0">
                            <ListPanel title="Answers" onAdd={addFaq}
                                items={faqs} activeIndex={faqIndex} onSelect={selectFaq}
                                primary={(f) => f.question || 'Untitled answer'}
                                secondary={(f) => (f.keywords ? f.keywords : 'no keywords yet')}
                                emptyLabel="No answers yet — click “+ Add”." />
                        </aside>
                        <div className="flex-1 min-w-0">
                            {!curFaq ? (
                                <EmptyDetail label="Select an answer on the left, or add one, to edit it here." />
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-white p-6 space-y-5">
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-base font-semibold text-gray-800">FAQ answer {faqIndex + 1}</h2>
                                        <button type="button" onClick={() => rmFaq(faqIndex)} className="text-xs text-red-600 hover:text-red-700">Remove answer</button>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Question (for your reference)</label>
                                        <input type="text" value={curFaq.question} onChange={(e) => setFaq(faqIndex, 'question', e.target.value)} className={fieldCls} placeholder="Do you deliver?" />
                                        {err(`faqs.${faqIndex}.question`)}
                                    </div>
                                    <div>
                                        <label className={labelCls}>Trigger keywords (comma-separated)</label>
                                        <input type="text" value={curFaq.keywords} onChange={(e) => setFaq(faqIndex, 'keywords', e.target.value)} className={fieldCls} placeholder="deliver, transport, pickup" />
                                        <p className="mt-1 text-[11px] text-gray-400">If the customer’s message contains any of these, this answer is shown.</p>
                                    </div>
                                    <div>
                                        <label className={labelCls}>Answer</label>
                                        <textarea value={curFaq.answer} onChange={(e) => setFaq(faqIndex, 'answer', e.target.value)} className={fieldCls} rows={3} />
                                        {err(`faqs.${faqIndex}.answer`)}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg bg-gray-50 border border-gray-100 p-4">
                                        <div>
                                            <label className={labelCls}>Add a button linking to… (optional)</label>
                                            <select
                                                value={linkSelectValue(curFaq.link_href)}
                                                onChange={(e) => {
                                                    const v = e.target.value;
                                                    if (v === '__custom__') {
                                                        setCustomLink(true);
                                                        if (KNOWN_ROUTES.includes(curFaq.link_href)) setFaq(faqIndex, 'link_href', '');
                                                    } else {
                                                        setCustomLink(false);
                                                        setFaq(faqIndex, 'link_href', v);
                                                    }
                                                }}
                                                className={fieldCls}
                                            >
                                                {LINK_ROUTES.map(([v, l]) => <option key={v || 'none'} value={v}>{l}</option>)}
                                            </select>
                                            {linkSelectValue(curFaq.link_href) === '__custom__' && (
                                                <input type="text" value={curFaq.link_href} onChange={(e) => setFaq(faqIndex, 'link_href', e.target.value)} className={`${fieldCls} mt-2`} placeholder="https://… or /path" />
                                            )}
                                        </div>
                                        {curFaq.link_href && (
                                            <div>
                                                <label className={labelCls}>Button text</label>
                                                <input type="text" value={curFaq.link_label} onChange={(e) => setFaq(faqIndex, 'link_label', e.target.value)} className={fieldCls} placeholder="Open the planner" />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                <div className="flex items-center gap-3">
                    <button type="submit" disabled={form.processing}
                        className="px-6 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                        {form.processing ? 'Saving…' : 'Save assistant'}
                    </button>
                    {form.recentlySuccessful && <span className="text-sm text-green-600">Saved.</span>}
                </div>
            </form>
        </AdminLayout>
    );
}

/** A reusable left-hand master list with an add button. */
function ListPanel({ title, onAdd, items, activeIndex, onSelect, primary, secondary, emptyLabel }) {
    return (
        <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
            <div className="px-3 py-2.5 border-b border-gray-100 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">{title}</span>
                <button type="button" onClick={onAdd} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add</button>
            </div>
            <ul className="max-h-[32rem] overflow-y-auto divide-y divide-gray-50">
                {items.map((it, i) => {
                    const active = i === activeIndex;
                    return (
                        <li key={i}>
                            <button type="button" onClick={() => onSelect(i)}
                                className={`w-full text-left px-3 py-2 ${active ? 'bg-[var(--brand-blue-pale)]' : 'hover:bg-gray-50'}`}>
                                <div className={`text-sm font-medium truncate ${active ? 'text-[var(--brand-blue)]' : 'text-gray-800'}`}>{i + 1}. {primary(it)}</div>
                                <div className="text-[11px] text-gray-400 truncate">{secondary(it)}</div>
                            </button>
                        </li>
                    );
                })}
                {items.length === 0 && <li className="px-3 py-4 text-sm text-gray-400">{emptyLabel}</li>}
            </ul>
        </div>
    );
}

function EmptyDetail({ label }) {
    return (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-400">
            {label}
        </div>
    );
}
