import AdminLayout from '@/Layouts/AdminLayout';
import { Head, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { slugify } from '@/Utils/text';

const fieldCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm';
const labelCls = 'block text-xs font-medium text-gray-500 mb-1';

const TYPE_LABELS = {
    number: 'Number', text: 'Short text', date: 'Date',
    boolean: 'Yes / No', select: 'Choice (pick one)', multiselect: 'Choice (pick any)',
};

// Pretty service-line labels for the dropdown (the stored value stays the slug).
const LINE_LABELS = { furniture: 'Furniture & Accessories', catering: 'Catering', sanitation: 'Mobile Sanitation', av: 'Audiovisual & Production' };

/** depends_on.value is kept internally as an array of strings for easy editing. */
const toValueArray = (v) => (Array.isArray(v) ? v.map(String) : (v != null && v !== '' ? [String(v)] : []));

/**
 * Admin authoring for the planning/recommendation engine — built for non-technical
 * staff: a two-column master/detail (pick a question on the left, edit only it on the
 * right, so the page never gets long), human labels everywhere, and dropdowns instead
 * of typed keys/ids (question IDs and choice values are generated from the label; the
 * "only ask when…" condition picks an existing question and its answers from menus).
 */
export default function RecommendationsIndex({ config = { questions: [], category_rules: [] }, categories = [], serviceLines = [] }) {
    const flash = usePage().props.flash || {};

    const form = useForm({
        questions: (config.questions || []).map((q) => ({
            key: q.key || '',
            label: q.label || '',
            type: q.type || 'number',
            group: q.group || '',
            satisfies_line: q.satisfies_line || '',
            include_categories: Array.isArray(q.include_categories) ? q.include_categories : [],
            depends_on: q.depends_on && q.depends_on.key
                ? { key: q.depends_on.key, value: toValueArray(q.depends_on.value) }
                : { key: '', value: [] },
            options: Array.isArray(q.options)
                ? q.options.map((o) => ({ value: o.value || '', label: o.label || '', include_categories: Array.isArray(o.include_categories) ? o.include_categories : [], _lockVal: true }))
                : [],
            _lockKey: true, // existing questions keep their id (other questions may depend on it)
        })),
        category_rules: (config.category_rules || []).map((r) => ({
            category_id: r.category_id || (categories[0]?.id ?? ''),
            per_guests: r.per_guests ?? 1,
            baseline: r.baseline !== false,
        })),
        // Guided recommendations are off by default — the customer path is quote-first.
        enabled: !!config.enabled,
        // Sizing guide: width tiers, floor area per guest, tent spans + rates, PA tiers.
        sizing: {
            note: config.sizing?.note ?? '',
            tent_tiers: (config.sizing?.tent_tiers || []).map((t) => ({
                max_guests: t.max_guests ?? '',
                width_m: t.width_m ?? '',
                label: t.label ?? '',
            })),
            densities: (config.sizing?.densities || []).map((d) => ({
                layout: d.layout ?? '',
                label: d.label ?? '',
                m2_per_guest: d.m2_per_guest ?? '',
            })),
            structures: (config.sizing?.structures || []).map((s) => ({
                width_m: s.width_m ?? '',
                max_length_m: s.max_length_m ?? '',
                price_per_m2: s.price_per_m2 ?? '',
            })),
            pa_tiers: (config.sizing?.pa_tiers || []).map((t) => ({
                max_guests: t.max_guests ?? '',
                label: t.label ?? '',
                price: t.price ?? '',
            })),
        },
    });

    const [tab, setTab] = useState('questions');
    const [sel, setSel] = useState(0);
    const [showId, setShowId] = useState(false);

    const questions = form.data.questions;
    const rules = form.data.category_rules;
    const curIndex = Math.min(sel, questions.length - 1);
    const cur = curIndex >= 0 ? questions[curIndex] : null;

    // Distinct existing groups, for the group picker (type-ahead with suggestions).
    const groupOptions = [...new Set(questions.map((q) => q.group).filter(Boolean))];

    // ── Question helpers ──
    const patchQ = (i, patch) => form.setData('questions', questions.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
    const setQ = (i, key, val) => patchQ(i, { [key]: val });
    const setLabel = (i, label) => {
        const q = questions[i];
        patchQ(i, q._lockKey ? { label } : { label, key: slugify(label) });
    };
    const addQ = () => {
        form.setData('questions', [...questions, { key: '', label: '', type: 'number', group: groupOptions[groupOptions.length - 1] || '', satisfies_line: '', include_categories: [], depends_on: { key: '', value: [] }, options: [], _lockKey: false }]);
        setSel(questions.length);
        setShowId(false);
    };
    const removeQ = (i) => {
        form.setData('questions', questions.filter((_, idx) => idx !== i));
        setSel((s) => Math.max(0, s > i ? s - 1 : s));
    };
    const moveQ = (i, dir) => {
        const j = i + dir;
        if (j < 0 || j >= questions.length) return;
        const next = [...questions];
        [next[i], next[j]] = [next[j], next[i]];
        form.setData('questions', next);
        setSel(j);
    };

    const setOpt = (qi, oi, key, val) => setQ(qi, 'options', questions[qi].options.map((o, idx) => (idx === oi ? { ...o, [key]: val } : o)));
    const setOptLabel = (qi, oi, label) => {
        const o = questions[qi].options[oi];
        setQ(qi, 'options', questions[qi].options.map((x, idx) => (idx === oi ? (x._lockVal ? { ...x, label } : { ...x, label, value: slugify(label) }) : x)));
    };
    const addOpt = (qi) => setQ(qi, 'options', [...questions[qi].options, { value: '', label: '', include_categories: [], _lockVal: false }]);
    const removeOpt = (qi, oi) => setQ(qi, 'options', questions[qi].options.filter((_, idx) => idx !== oi));

    // Multi-value category picker backed by a native multi-select.
    const multiVals = (e) => Array.from(e.target.selectedOptions).map((o) => o.value);

    // depends_on value (array) toggle for a single option value.
    const toggleDepValue = (i, value) => {
        const cvals = toValueArray(questions[i].depends_on?.value);
        const next = cvals.includes(value) ? cvals.filter((v) => v !== value) : [...cvals, value];
        setQ(i, 'depends_on', { ...questions[i].depends_on, value: next });
    };

    // ── Rule helpers ──
    const setRule = (i, key, val) => form.setData('category_rules', rules.map((r, idx) => (idx === i ? { ...r, [key]: val } : r)));
    const addRule = () => form.setData('category_rules', [...rules, { category_id: categories[0]?.id ?? '', per_guests: 1, baseline: true }]);
    const removeRule = (i) => form.setData('category_rules', rules.filter((_, idx) => idx !== i));

    // ── Sizing helpers ──
    const tiers = form.data.sizing.tent_tiers;
    const setSizing = (patch) => form.setData('sizing', { ...form.data.sizing, ...patch });
    const setTier = (i, key, val) => setSizing({ tent_tiers: tiers.map((t, idx) => (idx === i ? { ...t, [key]: val } : t)) });
    const addTier = () => setSizing({ tent_tiers: [...tiers, { max_guests: '', width_m: '', label: '' }] });
    const removeTier = (i) => setSizing({ tent_tiers: tiers.filter((_, idx) => idx !== i) });
    // Same row helpers for the other sizing tables (densities, structures, pa_tiers).
    const setRow = (list, i, key, val) => setSizing({ [list]: form.data.sizing[list].map((r, idx) => (idx === i ? { ...r, [key]: val } : r)) });
    const addRow = (list, blank) => setSizing({ [list]: [...form.data.sizing[list], blank] });
    const removeRow = (list, i) => setSizing({ [list]: form.data.sizing[list].filter((_, idx) => idx !== i) });

    const submit = (e) => {
        e.preventDefault();
        // Normalise before posting and strip UI-only flags. A depends_on with no values
        // is dropped; a single value stays scalar, several become a list.
        form.transform((data) => ({
            ...data,
            questions: data.questions.map((q) => {
                const { _lockKey, ...rest } = q;
                const out = { ...rest, options: (q.options || []).map(({ _lockVal, ...o }) => o) };
                const dep = q.depends_on || {};
                const vals = toValueArray(dep.value).filter(Boolean);
                if (dep.key && vals.length) {
                    out.depends_on = { key: dep.key, value: vals.length > 1 ? vals : vals[0] };
                } else {
                    delete out.depends_on;
                }
                if (q.type !== 'select' && q.type !== 'multiselect') out.options = [];
                return out;
            }),
            category_rules: data.category_rules.map((r) => ({ ...r, baseline: !!r.baseline })),
            sizing: { ...data.sizing, densities: data.sizing.densities.map(({ _new, ...d }) => d) },
        }));
        form.post('/admin/recommendations', { preserveScroll: true, onFinish: () => form.transform((d) => d) });
    };

    const err = (k) => form.errors[k] && <p className="mt-1 text-xs text-red-600">{form.errors[k]}</p>;
    const tabBtn = (id, label) => (
        <button type="button" onClick={() => setTab(id)}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${tab === id ? 'bg-[var(--brand-blue)] text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
            {label}
        </button>
    );

    return (
        <AdminLayout
            title="Recommendations"
            subtitle="Define the planning questions and quantity guides that power the customer planning wizard."
            actions={
                <button type="submit" form="rec-form" disabled={form.processing}
                    className="px-5 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                    {form.processing ? 'Saving…' : 'Save rules'}
                </button>
            }
        >
            <Head title="Recommendations - Silversky Admin" />

            {flash.success && (
                <div className="mb-5 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>
            )}

            {/* Master switch: guided wizard vs. the default quote-first path. */}
            <div className="mb-5 rounded-lg border border-gray-200 bg-white p-4 flex items-start justify-between gap-4">
                <div>
                    <h2 className="text-sm font-semibold text-gray-800">Guided recommendations</h2>
                    <p className="text-xs text-gray-500 mt-0.5 max-w-2xl">
                        When <strong>on</strong>, customers answer a few questions and get a suggested starter list.
                        When <strong>off</strong>, they use the simpler <strong>quote-first</strong> flow — pick what they
                        need and request a quote. The questions and guides below are kept either way.
                    </p>
                </div>
                <button type="button" role="switch" aria-checked={form.data.enabled}
                    onClick={() => form.setData('enabled', !form.data.enabled)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${form.data.enabled ? 'bg-[var(--brand-blue)]' : 'bg-gray-300'}`}>
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${form.data.enabled ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
            </div>

            <div className="mb-5 flex items-center gap-2">
                {tabBtn('questions', `Planning questions (${questions.length})`)}
                {tabBtn('rules', `Quantity guides (${rules.length})`)}
                {tabBtn('sizing', 'Sizing guide')}
            </div>

            <form id="rec-form" onSubmit={submit}>
                {/* ── Planning questions — master/detail ── */}
                {tab === 'questions' && (
                    <div className="flex flex-col lg:flex-row gap-5">
                        {/* Left: question list */}
                        <aside className="lg:w-72 shrink-0">
                            <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
                                <div className="px-3 py-2.5 border-b border-gray-100 flex items-center justify-between">
                                    <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">Questions</span>
                                    <button type="button" onClick={addQ} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add</button>
                                </div>
                                <ul className="max-h-[32rem] overflow-y-auto divide-y divide-gray-50">
                                    {questions.map((q, i) => {
                                        const active = i === curIndex;
                                        return (
                                            <li key={i} className={`group flex items-center gap-1 px-2 py-2 ${active ? 'bg-[var(--brand-blue-pale)]' : 'hover:bg-gray-50'}`}>
                                                <button type="button" onClick={() => { setSel(i); setShowId(false); }} className="flex-1 min-w-0 text-left">
                                                    <div className={`text-sm font-medium truncate ${active ? 'text-[var(--brand-blue)]' : 'text-gray-800'}`}>
                                                        {i + 1}. {q.label || 'Untitled question'}
                                                    </div>
                                                    <div className="text-[11px] text-gray-400 truncate">
                                                        {TYPE_LABELS[q.type] || q.type}{q.group ? ` · ${q.group}` : ''}
                                                    </div>
                                                </button>
                                                <div className="flex flex-col opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button type="button" onClick={() => moveQ(i, -1)} disabled={i === 0} className="text-gray-300 hover:text-gray-600 disabled:opacity-30 leading-none" aria-label="Move up">▲</button>
                                                    <button type="button" onClick={() => moveQ(i, 1)} disabled={i === questions.length - 1} className="text-gray-300 hover:text-gray-600 disabled:opacity-30 leading-none" aria-label="Move down">▼</button>
                                                </div>
                                            </li>
                                        );
                                    })}
                                    {questions.length === 0 && <li className="px-3 py-4 text-sm text-gray-400">No questions yet — click “+ Add”.</li>}
                                </ul>
                            </div>
                        </aside>

                        {/* Right: editor for the selected question */}
                        <div className="flex-1 min-w-0">
                            {!cur ? (
                                <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-400">
                                    Select a question on the left, or add one, to edit it here.
                                </div>
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-white p-6 space-y-5">
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-base font-semibold text-gray-800">Question {curIndex + 1}</h2>
                                        <button type="button" onClick={() => removeQ(curIndex)} className="text-xs text-red-600 hover:text-red-700">Remove question</button>
                                    </div>

                                    <div>
                                        <label className={labelCls}>Question shown to the customer</label>
                                        <input type="text" value={cur.label} onChange={(e) => setLabel(curIndex, e.target.value)} className={fieldCls} placeholder="How many guests are you expecting?" />
                                        {err(`questions.${curIndex}.label`)}
                                        <div className="mt-1 flex items-center gap-2 text-[11px] text-gray-400">
                                            <span>ID: <code className="text-gray-500">{cur.key || '—'}</code> (auto)</span>
                                            <button type="button" onClick={() => setShowId((v) => !v)} className="text-[var(--brand-blue)] hover:underline">{showId ? 'hide' : 'edit'}</button>
                                        </div>
                                        {showId && (
                                            <div className="mt-1">
                                                <input type="text" value={cur.key} onChange={(e) => patchQ(curIndex, { key: slugify(e.target.value), _lockKey: true })} className={fieldCls} placeholder="guests" />
                                                <p className="mt-1 text-[11px] text-gray-400">Only change this if another question’s condition points at it. Letters, numbers and underscores.</p>
                                                {err(`questions.${curIndex}.key`)}
                                            </div>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className={labelCls}>Answer type</label>
                                            <select value={cur.type} onChange={(e) => setQ(curIndex, 'type', e.target.value)} className={fieldCls}>
                                                {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={labelCls}>Slide group — questions in the same group show on one slide</label>
                                            <input type="text" list="rec-groups" value={cur.group} onChange={(e) => setQ(curIndex, 'group', e.target.value)} className={fieldCls} placeholder="e.g. event, seating (blank = its own slide)" />
                                            <datalist id="rec-groups">
                                                {groupOptions.map((g) => <option key={g} value={g} />)}
                                            </datalist>
                                        </div>
                                    </div>

                                    {cur.type === 'boolean' && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg bg-gray-50 border border-gray-100 p-4">
                                            <div>
                                                <label className={labelCls}>If “Yes”, mark this service line as already handled</label>
                                                <select value={cur.satisfies_line} onChange={(e) => setQ(curIndex, 'satisfies_line', e.target.value)} className={fieldCls}>
                                                    <option value="">— none —</option>
                                                    {serviceLines.map((l) => <option key={l} value={l}>{LINE_LABELS[l] || l}</option>)}
                                                </select>
                                            </div>
                                            <div>
                                                <label className={labelCls}>If “Yes”, add these categories</label>
                                                <select multiple value={cur.include_categories} onChange={(e) => setQ(curIndex, 'include_categories', multiVals(e))} className={`${fieldCls} h-24`}>
                                                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                                </select>
                                                <p className="mt-1 text-[11px] text-gray-400">Ctrl/⌘-click to select several.</p>
                                            </div>
                                        </div>
                                    )}

                                    {(cur.type === 'select' || cur.type === 'multiselect') && (
                                        <div>
                                            <div className="flex items-center justify-between mb-1">
                                                <label className={labelCls}>Choices{cur.type === 'multiselect' ? ' (customer can pick several)' : ''}</label>
                                                <button type="button" onClick={() => addOpt(curIndex)} className="text-xs text-[var(--brand-blue)] hover:underline">+ Add choice</button>
                                            </div>
                                            <div className="space-y-2">
                                                {cur.options.map((o, oi) => (
                                                    <div key={oi} className="rounded-lg border border-gray-200 p-2.5">
                                                        <div className="flex gap-2 items-center">
                                                            <input type="text" value={o.label} onChange={(e) => setOptLabel(curIndex, oi, e.target.value)} className={fieldCls} placeholder="Choice label (e.g. Portable toilets)" />
                                                            <button type="button" onClick={() => removeOpt(curIndex, oi)} className="text-gray-400 hover:text-red-500 px-2" aria-label="Remove choice">✕</button>
                                                        </div>
                                                        <div className="mt-2">
                                                            <label className={labelCls}>When chosen, add these categories</label>
                                                            <select multiple value={o.include_categories} onChange={(e) => setOpt(curIndex, oi, 'include_categories', multiVals(e))} className={`${fieldCls} h-20`}>
                                                                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                                            </select>
                                                        </div>
                                                    </div>
                                                ))}
                                                {cur.options.length === 0 && <p className="text-xs text-gray-400">Add at least one choice.</p>}
                                            </div>
                                        </div>
                                    )}

                                    {/* Conditional display — pick an existing question and the answers that reveal this one. */}
                                    <ConditionEditor
                                        all={questions}
                                        selfIndex={curIndex}
                                        dep={cur.depends_on}
                                        onKey={(key) => setQ(curIndex, 'depends_on', { key, value: [] })}
                                        onToggleValue={(v) => toggleDepValue(curIndex, v)}
                                        onFreeValue={(v) => setQ(curIndex, 'depends_on', { ...cur.depends_on, value: v ? [v] : [] })}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ── Quantity guides ── */}
                {tab === 'rules' && (
                    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-4xl">
                        <div className="flex items-center justify-between mb-1">
                            <h2 className="text-lg font-semibold text-gray-800">Quantity guides</h2>
                            <button type="button" onClick={addRule} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add guide</button>
                        </div>
                        <p className="text-xs text-gray-400 mb-4">
                            For each category, suggest <strong>1 unit per N guests</strong>. E.g. chairs = 1 per 1 guest; a 6-seat table = 1 per 6 guests.
                            Tick <strong>Standard kit</strong> to always suggest it; untick it for categories that should only appear when a question opts them in (they’re still sized by guests).
                        </p>

                        <div className="space-y-2">
                            {rules.map((r, i) => (
                                <div key={i} className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 p-3">
                                    <div className="flex-1 min-w-[220px]">
                                        <label className={labelCls}>Category</label>
                                        <select value={r.category_id} onChange={(e) => setRule(i, 'category_id', e.target.value)} className={fieldCls}>
                                            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                        {err(`category_rules.${i}.category_id`)}
                                    </div>
                                    <div className="flex items-end gap-2">
                                        <div>
                                            <label className={labelCls}>1 unit per</label>
                                            <input type="number" min="1" step="1" value={r.per_guests} onChange={(e) => setRule(i, 'per_guests', e.target.value)} className={`${fieldCls} w-28`} />
                                        </div>
                                        <span className="pb-2 text-sm text-gray-500">guests</span>
                                    </div>
                                    <label className="flex items-center gap-2 pb-2 text-sm text-gray-600 select-none">
                                        <input type="checkbox" checked={!!r.baseline} onChange={(e) => setRule(i, 'baseline', e.target.checked)} className="rounded border-gray-300 text-[var(--brand-blue)]" />
                                        Standard kit
                                    </label>
                                    <button type="button" onClick={() => removeRule(i)} className="ml-auto pb-2 text-xs text-red-600 hover:text-red-700">Remove</button>
                                    {err(`category_rules.${i}.per_guests`)}
                                </div>
                            ))}
                            {rules.length === 0 && <p className="text-sm text-gray-400">No guides yet — add one to get started.</p>}
                        </div>
                    </section>
                )}

                {/* ── Structure sizing guide (attendee count → suggested tent width) ── */}
                {tab === 'sizing' && (
                    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-3xl">
                        <div className="flex items-center justify-between mb-1">
                            <h2 className="text-lg font-semibold text-gray-800">Structure sizing guide</h2>
                            <button type="button" onClick={addTier} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add tier</button>
                        </div>
                        <p className="text-xs text-gray-400 mb-4">
                            Suggests a tent / structure size from the guest count on the quote-first flow.
                            Starter values are placeholders from the demo review — update the capacities as they’re confirmed.
                            Leave <strong>Up to (guests)</strong> blank on the last tier to mean “and above”.
                        </p>

                        <div className="space-y-2">
                            {tiers.map((t, i) => (
                                <div key={i} className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 p-3">
                                    <div>
                                        <label className={labelCls}>Up to (guests)</label>
                                        <input type="number" min="1" value={t.max_guests} onChange={(e) => setTier(i, 'max_guests', e.target.value)} className={`${fieldCls} w-32`} placeholder="e.g. 500" />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Tent width (m)</label>
                                        <input type="number" min="1" value={t.width_m} onChange={(e) => setTier(i, 'width_m', e.target.value)} className={`${fieldCls} w-28`} placeholder="e.g. 20" />
                                    </div>
                                    <div className="flex-1 min-w-[220px]">
                                        <label className={labelCls}>Customer-facing label</label>
                                        <input type="text" value={t.label} onChange={(e) => setTier(i, 'label', e.target.value)} className={fieldCls} placeholder="Up to 500 guests — from a 20m tent" />
                                    </div>
                                    <button type="button" onClick={() => removeTier(i)} className="ml-auto pb-2 text-xs text-red-600 hover:text-red-700">Remove</button>
                                </div>
                            ))}
                            {tiers.length === 0 && <p className="text-sm text-gray-400">No tiers yet — add one to get started.</p>}
                        </div>

                        <div className="mt-4">
                            <label className={labelCls}>Caveat shown with the suggestion</label>
                            <input type="text" value={form.data.sizing.note} onChange={(e) => setSizing({ note: e.target.value })} className={fieldCls}
                                placeholder="Indicative only — our team confirms the exact structure and pricing." />
                        </div>

                        {/* Floor area per guest, by seating layout */}
                        <div className="mt-8 flex items-center justify-between mb-1">
                            <h3 className="text-base font-semibold text-gray-800">Floor area per guest</h3>
                            <button type="button" onClick={() => addRow('densities', { layout: '', label: '', m2_per_guest: '', _new: true })} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add layout</button>
                        </div>
                        <p className="text-xs text-gray-400 mb-3">
                            Square metres of covered space each guest needs. Starter values are the OmniSpace capacity sheet (Aug 2022);
                            the 2024 rate card uses tighter figures (banquet 0.9, theatre 0.45, cocktail 0.3) — confirm which to use.
                        </p>
                        <div className="space-y-2">
                            {form.data.sizing.densities.map((d, i) => (
                                <div key={i} className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 p-3">
                                    <div className="flex-1 min-w-[200px]">
                                        <label className={labelCls}>Layout (shown to customers)</label>
                                        <input type="text" value={d.label} onChange={(e) => setSizing({ densities: form.data.sizing.densities.map((r, idx) => (idx === i ? { ...r, label: e.target.value, layout: r._new ? slugify(e.target.value) : r.layout } : r)) })} className={fieldCls} placeholder="Banquet (seated at tables)" />
                                    </div>
                                    <div>
                                        <label className={labelCls}>m² per guest</label>
                                        <input type="number" min="0.1" step="0.01" value={d.m2_per_guest} onChange={(e) => setRow('densities', i, 'm2_per_guest', e.target.value)} className={`${fieldCls} w-28`} placeholder="1.21" />
                                    </div>
                                    <span className="pb-2 text-[11px] text-gray-400" title="Matches the planner's seating question">id: {d.layout || '—'}</span>
                                    <button type="button" onClick={() => removeRow('densities', i)} className="ml-auto pb-2 text-xs text-red-600 hover:text-red-700">Remove</button>
                                </div>
                            ))}
                            {form.data.sizing.densities.length === 0 && <p className="text-sm text-gray-400">No layouts — defaults will be used.</p>}
                        </div>

                        {/* Tent spans + indicative rates */}
                        <div className="mt-8 flex items-center justify-between mb-1">
                            <h3 className="text-base font-semibold text-gray-800">Tent spans &amp; rates</h3>
                            <button type="button" onClick={() => addRow('structures', { width_m: '', max_length_m: '', price_per_m2: '' })} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add span</button>
                        </div>
                        <p className="text-xs text-gray-400 mb-3">
                            Each available tent width, its longest length, and the rate per m² used for the “from” price.
                            Starter values are the A-frame rows of the OmniSpace Rate Card 2024. Leave the rate blank to show no price.
                        </p>
                        <div className="space-y-2">
                            {form.data.sizing.structures.map((s, i) => (
                                <div key={i} className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 p-3">
                                    <div>
                                        <label className={labelCls}>Width (m)</label>
                                        <input type="number" min="1" value={s.width_m} onChange={(e) => setRow('structures', i, 'width_m', e.target.value)} className={`${fieldCls} w-24`} placeholder="20" />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Longest length (m)</label>
                                        <input type="number" min="5" step="5" value={s.max_length_m} onChange={(e) => setRow('structures', i, 'max_length_m', e.target.value)} className={`${fieldCls} w-32`} placeholder="100" />
                                    </div>
                                    <div>
                                        <label className={labelCls}>KSh per m²</label>
                                        <input type="number" min="0" value={s.price_per_m2} onChange={(e) => setRow('structures', i, 'price_per_m2', e.target.value)} className={`${fieldCls} w-32`} placeholder="400" />
                                    </div>
                                    <button type="button" onClick={() => removeRow('structures', i)} className="ml-auto pb-2 text-xs text-red-600 hover:text-red-700">Remove</button>
                                </div>
                            ))}
                            {form.data.sizing.structures.length === 0 && <p className="text-sm text-gray-400">No spans — defaults will be used.</p>}
                        </div>

                        {/* PA system by guest count */}
                        <div className="mt-8 flex items-center justify-between mb-1">
                            <h3 className="text-base font-semibold text-gray-800">PA system by guest count</h3>
                            <button type="button" onClick={() => addRow('pa_tiers', { max_guests: '', label: '', price: '' })} className="text-sm text-[var(--brand-blue)] hover:underline">+ Add tier</button>
                        </div>
                        <p className="text-xs text-gray-400 mb-3">
                            Suggests a PA package from the number of attendees (rate card 2024). Leave <strong>Up to (guests)</strong> blank on the last tier to mean “and above”.
                        </p>
                        <div className="space-y-2">
                            {form.data.sizing.pa_tiers.map((t, i) => (
                                <div key={i} className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 p-3">
                                    <div>
                                        <label className={labelCls}>Up to (guests)</label>
                                        <input type="number" min="1" value={t.max_guests} onChange={(e) => setRow('pa_tiers', i, 'max_guests', e.target.value)} className={`${fieldCls} w-32`} placeholder="e.g. 500" />
                                    </div>
                                    <div className="flex-1 min-w-[220px]">
                                        <label className={labelCls}>Package (shown to customers)</label>
                                        <input type="text" value={t.label} onChange={(e) => setRow('pa_tiers', i, 'label', e.target.value)} className={fieldCls} placeholder="PA system — 6 speakers + 2 subwoofers" />
                                    </div>
                                    <div>
                                        <label className={labelCls}>Price (KSh)</label>
                                        <input type="number" min="0" value={t.price} onChange={(e) => setRow('pa_tiers', i, 'price', e.target.value)} className={`${fieldCls} w-32`} placeholder="100000" />
                                    </div>
                                    <button type="button" onClick={() => removeRow('pa_tiers', i)} className="ml-auto pb-2 text-xs text-red-600 hover:text-red-700">Remove</button>
                                </div>
                            ))}
                            {form.data.sizing.pa_tiers.length === 0 && <p className="text-sm text-gray-400">No tiers — defaults will be used.</p>}
                        </div>
                    </section>
                )}

                <div className="flex items-center gap-3 mt-6">
                    <button type="submit" disabled={form.processing}
                        className="px-6 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                        {form.processing ? 'Saving…' : 'Save rules'}
                    </button>
                    {form.recentlySuccessful && <span className="text-sm text-green-600">Saved.</span>}
                </div>
            </form>
        </AdminLayout>
    );
}

/**
 * "Only ask this question when…" — pick another question from a dropdown, then tick
 * which of its answers should reveal this one. No typing of keys or values.
 */
function ConditionEditor({ all, selfIndex, dep, onKey, onToggleValue, onFreeValue }) {
    const depKey = dep?.key || '';
    const values = toValueArray(dep?.value);
    const others = all.map((q, i) => ({ q, i })).filter(({ q, i }) => i !== selfIndex && q.key);
    const target = all.find((q) => q.key === depKey);
    const isChoice = target && (target.type === 'select' || target.type === 'multiselect');

    return (
        <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
            <label className={labelCls}>Only ask this question when… (optional)</label>
            <select value={depKey} onChange={(e) => onKey(e.target.value)} className={fieldCls}>
                <option value="">Always ask</option>
                {others.map(({ q, i }) => <option key={q.key} value={q.key}>{q.label || `Question ${i + 1}`}</option>)}
            </select>

            {depKey && isChoice && (
                <div className="mt-2">
                    <p className="text-[11px] text-gray-400 mb-1">…is one of these answers:</p>
                    <div className="flex flex-wrap gap-2">
                        {(target.options || []).map((o) => {
                            const on = values.includes(o.value);
                            return (
                                <button key={o.value} type="button" onClick={() => onToggleValue(o.value)}
                                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${on ? 'bg-[var(--brand-blue)] text-white border-[var(--brand-blue)]' : 'bg-white text-gray-600 border-gray-300 hover:border-[var(--brand-blue)]'}`}>
                                    {o.label || o.value}
                                </button>
                            );
                        })}
                        {(target.options || []).length === 0 && <span className="text-xs text-gray-400">That question has no choices yet.</span>}
                    </div>
                </div>
            )}

            {depKey && !isChoice && (
                <div className="mt-2">
                    <label className={labelCls}>…equals this answer</label>
                    <input type="text" value={values[0] || ''} onChange={(e) => onFreeValue(e.target.value)} className={fieldCls} placeholder="e.g. yes" />
                </div>
            )}
        </div>
    );
}
