import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AssistanceBar from '@/Components/AssistanceBar';
import Icon from '@/Components/Icon';
import ColourPair from '@/Components/ColourPair';
import { useCart } from '@/Contexts/CartContext';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { titleCase } from '@/Utils/text';
import axios from 'axios';

const money = (p) => (p.is_poa ? 'Request a quote' : (p.price_display || `KSh ${Number(p.price || 0).toLocaleString()}`));
const ksh = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

const fieldCls = 'w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent';

const LINE_ICON = { furniture: 'furniture', catering: 'catering', sanitation: 'sanitation', av: 'av' };

// localStorage keys (shared with the header "Saved plans" shortcut and checkout prefill).
const PRESETS_KEY = 'silversky_plan_presets';       // { [name]: { answers, picks, savedAt } }
const PENDING_KEY = 'silversky_pending_plan';        // name of a saved plan being reloaded
const EVENT_DETAILS_KEY = 'silversky_event_details'; // carried through to pre-fill checkout

// Slide metadata — a friendly title/subtitle per question group. Unknown groups fall
// back to a title-cased version of the group key, so admin-defined groups still work.
const GROUP_META = {
    event: { title: 'Your event', subtitle: 'The basics that shape your plan and your quote.' },
    seating: { title: 'Seating', subtitle: 'How your guests will be seated.' },
    structure: { title: 'Structure & space', subtitle: 'Tents, flooring, climate and styling.' },
    sanitation: { title: 'Sanitation', subtitle: 'Toilets and washing facilities.' },
    av: { title: 'Audiovisual & production', subtitle: 'Sound, stage, lighting and screens.' },
    catering: { title: 'Catering', subtitle: 'Food, drinks and service.' },
};
const groupTitle = (g) => GROUP_META[g]?.title || titleCase(String(g).replace(/^__/, '').replace(/_/g, ' '));

// A saved plan may be the new shape ({answers, picks}) or a legacy flat picks snapshot.
const planPicks = (p) => (p && p.picks ? p.picks : (p && !p.answers ? p : {}));
const planAnswers = (p) => (p && p.answers ? p.answers : null);
const notifyPlansChanged = () => { try { window.dispatchEvent(new Event('silversky:plans-changed')); } catch { /* ignore */ } };

/**
 * Customer planning wizard.
 *
 * Step 1 is an interactive flow grouped into a handful of slides (several related
 * questions per slide) instead of one question at a time. Customers can jump straight
 * to recommendations at any point. On confirm the server runs the shared recommendation
 * engine and returns a product-backed starter list (`result`), which Step 2
 * (PlanResults) presents as a two-panel builder. The event-timing answers are carried
 * through to pre-fill checkout, and the whole selection can be saved as a reusable plan.
 */
function GuidedWizard({ questions = [], result = null, answers = {} }) {
    const { addItem } = useCart();

    // ── Answers ──
    const initialAnswers = useMemo(() => {
        const a = {};
        questions.forEach((q) => {
            if (q.key in answers) a[q.key] = answers[q.key];
            else if (q.type === 'boolean') a[q.key] = false;
            else if (q.type === 'multiselect') a[q.key] = [];
            else if (q.type === 'select') a[q.key] = q.options?.[0]?.value ?? '';
            else a[q.key] = '';
        });
        return a;
    }, [questions, answers]);

    const [data, setData] = useState(initialAnswers);
    const [processing, setProcessing] = useState(false);
    const set = (key, val) => setData((d) => ({ ...d, [key]: val }));

    const questionVisible = (q) => {
        const dep = q.depends_on;
        if (!dep || !dep.key) return true;
        const actual = String(data[dep.key] ?? '');
        return Array.isArray(dep.value) ? dep.value.map(String).includes(actual) : String(dep.value) === actual;
    };

    const toggleMulti = (key, value) => setData((d) => {
        const cur = Array.isArray(d[key]) ? d[key] : [];
        return { ...d, [key]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] };
    });

    const visibleQuestions = questions.filter(questionVisible);

    // ── Slides: group visible questions by `group` (ungrouped → its own slide), keeping order ──
    const slides = useMemo(() => {
        const order = [];
        const buckets = {};
        visibleQuestions.forEach((q) => {
            const g = q.group || `__${q.key}`;
            if (!buckets[g]) { buckets[g] = []; order.push(g); }
            buckets[g].push(q);
        });
        return order.map((g) => ({ group: g, questions: buckets[g] }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [questions, JSON.stringify(visibleQuestions.map((q) => q.key))]);

    // ── Step navigation (one group per step + a review step at the end) ──
    const reviewIndex = slides.length;
    const [step, setStep] = useState(0);
    useEffect(() => { setStep((s) => Math.min(s, reviewIndex)); }, [reviewIndex]);

    const onReview = step >= reviewIndex;
    const currentSlide = onReview ? null : slides[step];

    const goNext = () => setStep((s) => Math.min(reviewIndex, s + 1));
    const goBack = () => setStep((s) => Math.max(0, s - 1));
    const goTo = (i) => setStep(Math.min(reviewIndex, Math.max(0, i)));

    const optLabel = (q, val) => (q.options || []).find((o) => String(o.value) === String(val))?.label ?? val;
    const formatAnswer = (q) => {
        const v = data[q.key];
        if (q.type === 'boolean') return v ? 'Yes' : 'No';
        if (q.type === 'multiselect') {
            const arr = Array.isArray(v) ? v : [];
            return arr.length ? arr.map((x) => optLabel(q, x)).join(', ') : 'Not selected';
        }
        if (q.type === 'select') return v !== '' && v != null ? optLabel(q, v) : 'Not selected';
        if (q.type === 'number') return v === '' || v == null ? 'Not set' : String(v);
        return v || 'Not set';
    };

    // Carry the event-timing answers through to pre-fill checkout (they drive the quote).
    const stashEventDetails = () => {
        try {
            const details = {
                event_date: data.event_date || '',
                event_end_date: data.event_end_date || '',
                event_type: data.event_type ? optLabel(questions.find((q) => q.key === 'event_type') || {}, data.event_type) : '',
                guest_count: data.guests ?? '',
                event_theme: data.event_theme || '',
            };
            // Only stash if we actually captured something worth pre-filling.
            if (Object.values(details).some((v) => String(v ?? '') !== '')) {
                localStorage.setItem(EVENT_DETAILS_KEY, JSON.stringify(details));
            }
        } catch { /* ignore */ }
    };

    const submit = () => {
        stashEventDetails();
        setProcessing(true);
        router.post('/plan', { answers: data }, { preserveScroll: false, onFinish: () => setProcessing(false) });
    };

    const startOver = () => router.get('/plan');
    const progressPct = reviewIndex === 0 ? 100 : Math.round((Math.min(step, reviewIndex) / reviewIndex) * 100);

    // ── Saved plans (per browser): reload a saved plan straight into recommendations ──
    const [savedPlans, setSavedPlans] = useState({});
    const reloadSavedPlans = useCallback(() => {
        try { const raw = localStorage.getItem(PRESETS_KEY); setSavedPlans(raw ? (JSON.parse(raw) || {}) : {}); } catch { setSavedPlans({}); }
    }, []);
    useEffect(() => {
        reloadSavedPlans();
        const onChange = () => reloadSavedPlans();
        window.addEventListener('silversky:plans-changed', onChange);
        window.addEventListener('storage', onChange);
        return () => { window.removeEventListener('silversky:plans-changed', onChange); window.removeEventListener('storage', onChange); };
    }, [reloadSavedPlans]);

    const reloadablePlans = Object.keys(savedPlans).filter((name) => planAnswers(savedPlans[name]));

    const reloadPlan = (name) => {
        const plan = savedPlans[name];
        const a = planAnswers(plan);
        if (!a) return;
        try { localStorage.setItem(PENDING_KEY, name); } catch { /* ignore */ }
        setProcessing(true);
        router.post('/plan', { answers: a }, { preserveScroll: false, onFinish: () => setProcessing(false) });
    };
    const deletePlan = (name) => {
        const next = { ...savedPlans }; delete next[name];
        setSavedPlans(next);
        try { localStorage.setItem(PRESETS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
        notifyPlansChanged();
    };

    return (
        <>
            <Head title="Build your order - Silversky Events" />

            <div className="bg-[var(--brand-blue)] text-white py-8">
                <div className={`${result ? 'max-w-7xl' : 'max-w-3xl'} mx-auto px-4 sm:px-6 lg:px-8`}>
                    <h1 className="text-2xl sm:text-3xl font-bold">Build your order</h1>
                    <p className="mt-1 text-blue-100">
                        {result
                            ? 'Fine-tune your starter list — adjust quantities, swap options, and add it all to your cart.'
                            : 'Answer a few quick questions and we’ll suggest a starting point — you can adjust everything before you order.'}
                    </p>
                </div>
            </div>

            <div className={`${result ? 'max-w-7xl' : 'max-w-3xl'} mx-auto px-4 sm:px-6 lg:px-8 py-8`}>
                {!result ? (
                    questions.length === 0 ? (
                        <div className="bg-white rounded-xl border border-gray-200 p-6">
                            <p className="text-gray-500">The planning assistant isn’t set up yet. Please browse the catalog in the meantime.</p>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {reloadablePlans.length > 0 && (
                                <SavedPlansStrip names={reloadablePlans} plans={savedPlans} onReload={reloadPlan} onDelete={deletePlan} disabled={processing} />
                            )}

                            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                                <div className="px-6 pt-6">
                                    <div className="flex items-center justify-between text-xs font-medium text-gray-500">
                                        <span>{onReview ? 'Review' : `Step ${step + 1} of ${slides.length} · ${groupTitle(currentSlide.group)}`}</span>
                                        <span>{progressPct}%</span>
                                    </div>
                                    <div className="mt-2 h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                                        <div className="h-full bg-[var(--brand-blue)] transition-all duration-300" style={{ width: `${progressPct}%` }} />
                                    </div>
                                    <div className="mt-4 flex flex-wrap gap-2">
                                        {slides.map((sl, i) => {
                                            const state = i === step ? 'active' : i < step ? 'done' : 'todo';
                                            return (
                                                <button key={sl.group} type="button" onClick={() => goTo(i)} title={groupTitle(sl.group)}
                                                    className={`h-8 px-3 rounded-full text-xs font-semibold flex items-center justify-center border transition-colors ${
                                                        state === 'active' ? 'bg-[var(--brand-blue)] text-white border-[var(--brand-blue)]'
                                                            : state === 'done' ? 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)] border-[var(--brand-blue-pale)] hover:border-[var(--brand-blue)]'
                                                                : 'bg-white text-gray-400 border-gray-200 hover:border-gray-300'
                                                    }`}
                                                >
                                                    {state === 'done' ? '✓ ' : ''}{groupTitle(sl.group)}
                                                </button>
                                            );
                                        })}
                                        <button type="button" onClick={() => goTo(reviewIndex)} title="Review"
                                            className={`h-8 px-3 rounded-full text-xs font-semibold flex items-center justify-center border transition-colors ${
                                                onReview ? 'bg-[var(--brand-blue)] text-white border-[var(--brand-blue)]' : 'bg-white text-gray-400 border-gray-200 hover:border-gray-300'
                                            }`}
                                        >
                                            Review
                                        </button>
                                    </div>
                                </div>

                                <div className="h-px bg-gray-100 mt-5" />

                                <div className="px-6 py-7 min-h-[16rem]">
                                    {!onReview && currentSlide ? (
                                        <GroupStep slide={currentSlide} data={data} set={set} toggleMulti={toggleMulti} onEnter={goNext} />
                                    ) : (
                                        <ReviewStep questions={visibleQuestions} formatAnswer={formatAnswer} onEdit={(qIdx) => {
                                            // Jump to the slide containing the chosen question.
                                            const q = visibleQuestions[qIdx];
                                            const idx = slides.findIndex((sl) => sl.questions.some((x) => x.key === q.key));
                                            goTo(idx >= 0 ? idx : 0);
                                        }} />
                                    )}
                                </div>

                                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-3">
                                    {step === 0 ? (
                                        <Link href="/" className="text-sm text-gray-500 hover:text-[var(--brand-blue)]">Skip — just browse</Link>
                                    ) : (
                                        <button type="button" onClick={goBack}
                                            className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:border-[var(--brand-blue)]">
                                            ← Back
                                        </button>
                                    )}
                                    <div className="flex items-center gap-4">
                                        {!onReview && (
                                            <button type="button" onClick={submit} disabled={processing}
                                                className="text-sm font-medium text-[var(--brand-blue)] hover:underline disabled:opacity-60">
                                                See recommendations now →
                                            </button>
                                        )}
                                        {onReview ? (
                                            <button type="button" onClick={submit} disabled={processing}
                                                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                                                {processing ? 'Working…' : 'See recommendations'}
                                            </button>
                                        ) : (
                                            <button type="button" onClick={goNext}
                                                className="inline-flex items-center gap-1 px-6 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)]">
                                                {step === reviewIndex - 1 ? 'Review' : 'Next'} →
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )
                ) : (
                    <PlanResults result={result} answers={answers} addItem={addItem} onStartOver={startOver} />
                )}

                <AssistanceBar className="mt-6" />
            </div>
        </>
    );
}

/** A strip of saved plans a returning customer can reopen straight into recommendations. */
function SavedPlansStrip({ names, plans, onReload, onDelete, disabled }) {
    return (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-3">
                <Icon name="clipboard" className="w-5 h-5 text-[var(--brand-blue)]" />
                <h2 className="font-semibold text-gray-900">Your saved orders</h2>
                <span className="text-xs text-gray-400">Pick up where you left off — reopens straight to your items.</span>
            </div>
            <div className="flex flex-wrap gap-2">
                {names.map((name) => (
                    <div key={name} className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 overflow-hidden">
                        <button type="button" onClick={() => onReload(name)} disabled={disabled}
                            className="px-4 py-1.5 text-sm font-medium text-gray-700 hover:text-[var(--brand-blue)] hover:bg-[var(--brand-blue-pale)] disabled:opacity-60">
                            {name}
                        </button>
                        <button type="button" onClick={() => onDelete(name)} aria-label={`Delete ${name}`}
                            className="px-2 py-1.5 text-gray-300 hover:text-red-500 border-l border-gray-200"><Icon name="close" className="w-3.5 h-3.5" /></button>
                    </div>
                ))}
            </div>
        </div>
    );
}

/** One group of questions rendered as a single slide. */
function GroupStep({ slide, data, set, toggleMulti, onEnter }) {
    const meta = GROUP_META[slide.group];
    return (
        <div>
            <h2 className="text-xl font-semibold text-gray-900">{groupTitle(slide.group)}</h2>
            {meta?.subtitle && <p className="mt-1 text-sm text-gray-500">{meta.subtitle}</p>}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {slide.questions.map((q, i) => {
                    const wide = q.type === 'select' || q.type === 'multiselect';
                    return (
                        <div key={q.key} className={wide ? 'sm:col-span-2' : ''}>
                            <QuestionField q={q} data={data} set={set} toggleMulti={toggleMulti} onEnter={onEnter} autoFocus={i === 0} />
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

/** A single question field (label + the right control for its type). */
function QuestionField({ q, data, set, toggleMulti, onEnter, autoFocus = false }) {
    return (
        <div>
            <label className="block text-sm font-medium text-gray-800">{q.label}</label>
            {q.help && <p className="mt-0.5 text-xs text-gray-500">{q.help}</p>}
            <div className="mt-2">
                {q.type === 'number' && (
                    <input type="number" min="0" inputMode="numeric" autoFocus={autoFocus} value={data[q.key] ?? ''}
                        onChange={(e) => set(q.key, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') onEnter(); }}
                        className={`${fieldCls} text-lg`} placeholder="0" />
                )}
                {q.type === 'text' && (
                    <input type="text" autoFocus={autoFocus} value={data[q.key] ?? ''}
                        onChange={(e) => set(q.key, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') onEnter(); }}
                        className={fieldCls} placeholder={q.placeholder || ''} />
                )}
                {q.type === 'date' && (
                    <input type="date" autoFocus={autoFocus} value={data[q.key] ?? ''}
                        onChange={(e) => set(q.key, e.target.value)}
                        className={fieldCls} />
                )}
                {q.type === 'select' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(q.options || []).map((o) => {
                            const active = String(data[q.key]) === String(o.value);
                            return (
                                <button key={o.value} type="button" onClick={() => set(q.key, o.value)}
                                    className={`text-left rounded-xl border p-4 transition-all ${active ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-pale)] ring-1 ring-[var(--brand-blue)]' : 'border-gray-200 hover:border-[var(--brand-blue)] hover:shadow-sm'}`}>
                                    <span className="flex items-center gap-2">
                                        <span className={`h-4 w-4 rounded-full border flex items-center justify-center flex-shrink-0 ${active ? 'border-[var(--brand-blue)]' : 'border-gray-300'}`}>
                                            {active && <span className="h-2 w-2 rounded-full bg-[var(--brand-blue)]" />}
                                        </span>
                                        <span className={`text-sm font-medium ${active ? 'text-[var(--brand-blue)]' : 'text-gray-800'}`}>{o.label}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}
                {q.type === 'multiselect' && (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {(q.options || []).map((o) => {
                                const active = Array.isArray(data[q.key]) && data[q.key].includes(o.value);
                                return (
                                    <button key={o.value} type="button" onClick={() => toggleMulti(q.key, o.value)}
                                        className={`text-left rounded-xl border p-4 transition-all ${active ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-pale)] ring-1 ring-[var(--brand-blue)]' : 'border-gray-200 hover:border-[var(--brand-blue)] hover:shadow-sm'}`}>
                                        <span className="flex items-center gap-2">
                                            <span className={`h-4 w-4 rounded border flex items-center justify-center flex-shrink-0 text-[10px] text-white ${active ? 'bg-[var(--brand-blue)] border-[var(--brand-blue)]' : 'border-gray-300'}`}>
                                                {active && '✓'}
                                            </span>
                                            <span className={`text-sm font-medium ${active ? 'text-[var(--brand-blue)]' : 'text-gray-800'}`}>{o.label}</span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        <p className="mt-2 text-xs text-gray-400">Choose any that apply — or none.</p>
                    </>
                )}
                {q.type === 'boolean' && (
                    <div className="grid grid-cols-2 gap-3 max-w-sm">
                        {[['Yes', true], ['No', false]].map(([lbl, val]) => {
                            const active = data[q.key] === val;
                            return (
                                <button key={lbl} type="button" onClick={() => set(q.key, val)}
                                    className={`rounded-xl border px-5 py-3 text-sm font-semibold transition-all ${active ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-pale)] text-[var(--brand-blue)] ring-1 ring-[var(--brand-blue)]' : 'border-gray-200 text-gray-700 hover:border-[var(--brand-blue)]'}`}>
                                    {lbl}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}

/** The review step: every answer, clickable to jump back and change it. */
function ReviewStep({ questions, formatAnswer, onEdit }) {
    return (
        <div>
            <h2 className="text-xl font-semibold text-gray-900">Review your answers</h2>
            <p className="mt-1 text-sm text-gray-500">Click any item to go back and change it, then see your recommendations.</p>
            <div className="mt-5 divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
                {questions.map((q, i) => (
                    <button key={q.key} type="button" onClick={() => onEdit(i)}
                        className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-gray-50 transition-colors">
                        <span className="text-sm text-gray-600">{q.label}</span>
                        <span className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-sm font-semibold text-gray-900 text-right">{formatAnswer(q)}</span>
                            <span className="text-gray-300">✎</span>
                        </span>
                    </button>
                ))}
            </div>
        </div>
    );
}

/** Small quantity stepper. */
function QtyStepper({ value, onChange }) {
    const v = Math.max(1, parseInt(value, 10) || 1);
    return (
        <div className="inline-flex items-center border border-gray-300 rounded-lg">
            <button type="button" onClick={() => onChange(v - 1)} className="w-8 h-8 text-gray-600 hover:bg-gray-50 rounded-l-lg" aria-label="Decrease">−</button>
            <input type="number" min="1" value={v} onChange={(e) => onChange(parseInt(e.target.value, 10) || 1)}
                className="w-14 text-center text-sm border-x border-gray-200 h-8 focus:outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
            <button type="button" onClick={() => onChange(v + 1)} className="w-8 h-8 text-gray-600 hover:bg-gray-50 rounded-r-lg" aria-label="Increase">+</button>
        </div>
    );
}

/**
 * Two-panel results builder: a tab per service line on the left, the line's items on
 * the right with include toggles, product dropdowns and quantity steppers; a live
 * total in the header; bulk select per line; and saveable plans (per browser) that
 * capture both the answers and the current selection so they can be reopened later.
 */
function PlanResults({ result, answers = {}, addItem, onStartOver }) {
    const groups = result.groups || [];
    const [picks, setPicks] = useState({});
    const [activeLine, setActiveLine] = useState('summary');
    const [presets, setPresets] = useState({});
    const [presetName, setPresetName] = useState('');
    const [flash, setFlash] = useState(null);

    const toast = (msg) => { setFlash(msg); window.clearTimeout(toast._t); toast._t = window.setTimeout(() => setFlash(null), 2400); };

    // Initialise selection state from the recommendation — and, if the customer just
    // reopened a saved plan, overlay that plan's picks.
    useEffect(() => {
        const next = {};
        groups.forEach((g) => g.categories.forEach((c) => {
            next[c.category_id] = { selected: !c.quote_only, productId: c.products[0]?.id ?? '', qty: Math.max(1, c.suggested_qty || 1) };
        }));
        try {
            const pending = localStorage.getItem(PENDING_KEY);
            if (pending) {
                localStorage.removeItem(PENDING_KEY);
                const all = JSON.parse(localStorage.getItem(PRESETS_KEY) || '{}');
                const pk = planPicks(all[pending]);
                Object.entries(pk || {}).forEach(([cid, v]) => { if (next[cid]) next[cid] = { ...next[cid], ...v }; });
            }
        } catch { /* ignore */ }
        setPicks(next);
        setActiveLine(groups[0]?.line || 'summary');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [result]);

    // Load saved plans (per browser).
    useEffect(() => {
        try { const raw = localStorage.getItem(PRESETS_KEY); if (raw) setPresets(JSON.parse(raw) || {}); } catch { /* ignore */ }
    }, []);
    const persistPresets = (obj) => { try { localStorage.setItem(PRESETS_KEY, JSON.stringify(obj)); } catch { /* ignore */ } notifyPlansChanged(); };

    const st = (catId) => picks[catId] || { selected: false, productId: '', qty: 1 };
    const productFor = useCallback((cat) => cat.products.find((p) => String(p.id) === String(picks[cat.category_id]?.productId)) || cat.products[0], [picks]);

    const setPick = (catId, patch) => setPicks((p) => ({ ...p, [catId]: { ...st(catId), ...patch } }));
    const toggleSel = (catId) => setPick(catId, { selected: !st(catId).selected });
    const setQty = (catId, qty) => setPick(catId, { qty: Math.max(1, parseInt(qty, 10) || 1) });

    const catTotal = useCallback((cat) => {
        const s = picks[cat.category_id];
        const p = productFor(cat);
        if (!s?.selected || !p || p.is_poa) return 0;
        return (Number(p.price) || 0) * Math.max(1, parseInt(s.qty, 10) || 1);
    }, [picks, productFor]);

    const grandTotal = useMemo(() => groups.reduce((sum, g) => sum + g.categories.reduce((a, c) => a + catTotal(c), 0), 0), [groups, catTotal]);
    const quoteCount = useMemo(() => groups.reduce((n, g) => n + g.categories.filter((c) => { const s = picks[c.category_id]; const p = productFor(c); return s?.selected && (c.quote_only || p?.is_poa); }).length, 0), [groups, picks, productFor]);
    const selectedCount = (line) => (groups.find((g) => g.line === line)?.categories || []).filter((c) => picks[c.category_id]?.selected).length;

    const setLineSelected = (line, val) => {
        const grp = groups.find((g) => g.line === line);
        if (!grp) return;
        setPicks((p) => { const n = { ...p }; grp.categories.forEach((c) => { n[c.category_id] = { ...st(c.category_id), selected: val }; }); return n; });
    };

    const addSelected = () => {
        let count = 0;
        groups.forEach((g) => g.categories.forEach((c) => {
            const s = picks[c.category_id];
            const p = productFor(c);
            if (s?.selected && p && !p.is_poa) { addItem(p, Math.max(1, parseInt(s.qty, 10) || 1)); count += 1; }
        }));
        toast(count ? `Added ${count} item${count !== 1 ? 's' : ''} to your cart` : 'Select at least one priced item first');
    };

    // ── Saved plans (answers + current selection) ──
    const savePreset = () => {
        const name = presetName.trim() || `Order ${Object.keys(presets).length + 1}`;
        const picksSnap = {};
        Object.entries(picks).forEach(([cid, v]) => { picksSnap[cid] = { selected: !!v.selected, productId: v.productId, qty: v.qty }; });
        const next = { ...presets, [name]: { answers: answers || {}, picks: picksSnap, savedAt: Date.now() } };
        setPresets(next); persistPresets(next); setPresetName(''); toast(`Saved order “${name}”`);
    };
    const applyPreset = (name) => {
        const snap = planPicks(presets[name]); if (!snap || !Object.keys(snap).length) return;
        setPicks((cur) => { const n = { ...cur }; Object.entries(snap).forEach(([cid, v]) => { if (n[cid]) n[cid] = { ...n[cid], ...v }; }); return n; });
        toast(`Applied “${name}”`);
    };
    const deletePreset = (name) => {
        const next = { ...presets }; delete next[name]; setPresets(next); persistPresets(next);
    };

    if (groups.length === 0) {
        return (
            <div className="space-y-6">
                <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500">
                    We couldn’t generate quantity suggestions from those answers. Try entering a guest count, or{' '}
                    <Link href="/" className="text-[var(--brand-blue)] hover:underline">browse the catalog</Link>.
                </div>
                <button type="button" onClick={onStartOver} className="text-sm text-gray-500 hover:text-[var(--brand-blue)]">← Start over</button>
            </div>
        );
    }

    const activeGroup = groups.find((g) => g.line === activeLine);
    const presetNames = Object.keys(presets);

    return (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            {/* Header + live total */}
            <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold text-gray-900">
                        {result.guests > 0 ? `A starting point for about ${result.guests} guests` : 'Your event plan'}
                    </h2>
                    {result.satisfied_lines?.length > 0 && (
                        <p className="mt-0.5 text-xs text-gray-500">
                            You told us {result.satisfied_lines.map((s) => s.label).join(' & ')} {result.satisfied_lines.length > 1 ? 'are' : 'is'} already handled — left out.
                        </p>
                    )}
                </div>
                <div className="flex items-center gap-4">
                    <div className="text-right">
                        <div className="text-[11px] uppercase tracking-wide text-gray-400">Estimated total</div>
                        <div className="text-lg font-bold text-gray-900">
                            {ksh(grandTotal)}{quoteCount > 0 && <span className="ml-1 text-xs font-medium text-[var(--brand-blue)]">+ {quoteCount} on quote</span>}
                        </div>
                    </div>
                    <button type="button" onClick={addSelected}
                        className="px-5 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] whitespace-nowrap">
                        Add selected to cart
                    </button>
                </div>
            </div>

            <div className="flex flex-col md:flex-row">
                {/* Left: service-line tabs + saved plans */}
                <aside className="md:w-64 md:border-r border-gray-100 shrink-0 flex flex-col">
                    <nav className="flex md:flex-col overflow-x-auto p-2 gap-1">
                        {groups.map((g) => {
                            const active = activeLine === g.line;
                            const n = selectedCount(g.line);
                            return (
                                <button key={g.line} type="button" onClick={() => setActiveLine(g.line)}
                                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${active ? 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)]' : 'text-gray-600 hover:bg-gray-50'}`}>
                                    <span className="flex items-center gap-2"><Icon name={LINE_ICON[g.line]} className="w-4 h-4" />{g.label}</span>
                                    <span className={`text-xs rounded-full px-2 py-0.5 ${active ? 'bg-[var(--brand-blue)] text-white' : 'bg-gray-100 text-gray-500'}`}>{n}</span>
                                </button>
                            );
                        })}
                        <button type="button" onClick={() => setActiveLine('summary')}
                            className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${activeLine === 'summary' ? 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)]' : 'text-gray-600 hover:bg-gray-50'}`}>
                            <Icon name="summary" className="w-4 h-4" /> Summary
                        </button>
                    </nav>

                    {/* Saved plans */}
                    <div className="mt-auto border-t border-gray-100 p-3">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-2">Saved orders</div>
                        {presetNames.length === 0 ? (
                            <p className="text-xs text-gray-400 mb-2">Save your order to reuse it for a similar event — it’s in the header next time too.</p>
                        ) : (
                            <div className="space-y-1 mb-2">
                                {presetNames.map((name) => (
                                    <div key={name} className="flex items-center gap-1">
                                        <button type="button" onClick={() => applyPreset(name)}
                                            className="flex-1 text-left text-sm text-gray-700 px-2 py-1.5 rounded-md hover:bg-[var(--brand-blue-pale)] hover:text-[var(--brand-blue)] truncate">
                                            {name}
                                        </button>
                                        <button type="button" onClick={() => deletePreset(name)} className="text-gray-300 hover:text-red-500 px-1" aria-label={`Delete ${name}`}><Icon name="close" className="w-3.5 h-3.5" /></button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="flex gap-1">
                            <input type="text" value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="Order name"
                                className="flex-1 min-w-0 px-2 py-1.5 border border-gray-300 rounded-md text-sm" />
                            <button type="button" onClick={savePreset} className="px-3 py-1.5 text-sm font-medium border border-[var(--brand-blue)] text-[var(--brand-blue)] rounded-md hover:bg-[var(--brand-blue-pale)]">Save</button>
                        </div>
                    </div>
                </aside>

                {/* Right: active line items, or summary */}
                <div className="flex-1 min-w-0">
                    {activeLine === 'summary' ? (
                        <SummaryPanel result={result} groups={groups} picks={picks} productFor={productFor} catTotal={catTotal} grandTotal={grandTotal} quoteCount={quoteCount} />
                    ) : activeGroup ? (
                        <div>
                            <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-b border-gray-100">
                                <h3 className="font-semibold text-gray-800">{activeGroup.label}</h3>
                                <div className="flex items-center gap-3 text-xs">
                                    <button type="button" onClick={() => setLineSelected(activeLine, true)} className="text-[var(--brand-blue)] hover:underline">Select all</button>
                                    <span className="text-gray-300">|</span>
                                    <button type="button" onClick={() => setLineSelected(activeLine, false)} className="text-gray-500 hover:underline">Clear</button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 p-5">
                                {activeGroup.categories.map((cat) => (
                                    <RecommendationCard key={cat.category_id} cat={cat} state={st(cat.category_id)} product={productFor(cat)}
                                        onToggle={() => toggleSel(cat.category_id)}
                                        onProduct={(id) => setPick(cat.category_id, { productId: id })}
                                        onQty={(q) => setQty(cat.category_id, q)}
                                        lineTotal={catTotal(cat)} />
                                ))}
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between gap-3">
                <button type="button" onClick={onStartOver} className="text-sm text-gray-500 hover:text-[var(--brand-blue)]">← Start over</button>
                <Link href="/cart" className="px-5 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:border-[var(--brand-blue)]">Review cart →</Link>
            </div>

            {flash && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-sm px-4 py-2.5 rounded-lg shadow-lg">{flash}</div>
            )}
        </div>
    );
}

/**
 * One recommended category as a product card (reuses the catalog ProductCard look —
 * image with a bottom fade, title-cased name, glass-pill code) plus the builder
 * controls: an include toggle on the image, an options dropdown, a quantity stepper
 * and a live per-item total.
 */
function RecommendationCard({ cat, state, product, onToggle, onProduct, onQty, lineTotal }) {
    const quote = cat.quote_only || product?.is_poa;
    const selected = !!state.selected;
    return (
        <div className={`group relative flex flex-col bg-white rounded-2xl overflow-hidden transition-all duration-200 ${
            selected
                ? 'border border-[var(--brand-blue)] ring-1 ring-[var(--brand-blue)] shadow-sm'
                : 'border border-gray-200/80 ring-1 ring-black/[0.02] opacity-70 hover:opacity-100 hover:shadow-md hover:border-gray-300'
        }`}>
            {/* Image (or quote icon) doubles as the include toggle. */}
            <button type="button" onClick={onToggle} aria-pressed={selected}
                aria-label={`${selected ? 'Remove' : 'Add'} ${cat.category_name}`}
                className="relative block aspect-[4/3] bg-gray-100 overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-blue)]">
                {cat.quote_only ? (
                    <span className="w-full h-full flex items-center justify-center bg-[var(--brand-blue-pale)]"><Icon name="chat" className="w-10 h-10 text-[var(--brand-blue)]" /></span>
                ) : (
                    <img src={product?.image || '/images/placeholder.png'} alt={product?.name || cat.category_name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                )}
                <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-white to-transparent" />
                <span className={`absolute top-2 left-2 h-6 w-6 rounded-md flex items-center justify-center text-sm font-bold shadow-sm ${
                    selected ? 'bg-[var(--brand-blue)] text-white' : 'bg-white/90 text-transparent ring-1 ring-gray-300'
                }`}>✓</span>
                {product?.code && !cat.quote_only && (
                    <span className="absolute top-2 right-2 inline-flex items-center rounded-full bg-gray-900/[0.06] backdrop-blur px-2 py-0.5 text-[10px] font-medium tracking-wide text-gray-600 ring-1 ring-gray-900/10 shadow-sm">
                        {product.code}
                    </span>
                )}
            </button>

            <div className="p-4 flex flex-col flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand-blue)]">{cat.category_name}</div>
                {cat.products.length > 1 ? (
                    <select value={state.productId ?? ''} onChange={(e) => onProduct(e.target.value)}
                        className="mt-1 w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm">
                        {cat.products.map((p) => <option key={p.id} value={p.id}>{titleCase(p.name)}</option>)}
                    </select>
                ) : (
                    <h3 className="mt-0.5 font-semibold text-gray-800 truncate">{cat.quote_only ? 'Available on request' : titleCase(product?.name || '')}</h3>
                )}
                <div className="mt-1 text-sm">
                    {quote
                        ? <span className="font-medium text-[var(--brand-blue)]">Request a quote</span>
                        : <span className="font-bold text-gray-900">{money(product)}</span>}
                </div>

                <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                    {quote ? (
                        <span className="text-xs text-gray-500">We’ll send a quote</span>
                    ) : (
                        <QtyStepper value={state.qty} onChange={onQty} />
                    )}
                    <div className="text-sm font-semibold text-gray-900 text-right flex-shrink-0">
                        {quote ? <span className="text-[var(--brand-blue)]">Quote</span> : ksh(lineTotal)}
                    </div>
                </div>
            </div>
        </div>
    );
}

/** The Summary tab: space guide + the selected lines, with the grand total. */
function SummaryPanel({ result, groups, picks, productFor, catTotal, grandTotal, quoteCount }) {
    const selectedRows = [];
    groups.forEach((g) => g.categories.forEach((c) => {
        const s = picks[c.category_id];
        if (!s?.selected) return;
        const p = productFor(c);
        selectedRows.push({
            key: c.category_id,
            name: p?.name || c.category_name,
            line: g.label,
            qty: Math.max(1, parseInt(s.qty, 10) || 1),
            quote: c.quote_only || p?.is_poa,
            total: catTotal(c),
        });
    }));

    return (
        <div className="p-5 space-y-5">
            {result.space && (
                <div className="rounded-xl border border-gray-200 p-4 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--brand-blue-pale)] flex items-center justify-center flex-shrink-0"><Icon name="sizing" className="w-5 h-5 text-[var(--brand-blue)]" /></div>
                    <div>
                        <h3 className="font-semibold text-gray-900 text-sm">Space &amp; structure</h3>
                        <p className="mt-0.5 text-sm text-gray-600">
                            About {result.guests} guests in a <span className="font-medium capitalize">{result.space.format}</span> layout ≈{' '}
                            <span className="font-semibold text-gray-900">{result.space.area_m2.toLocaleString()} m²</span> —{' '}
                            {result.space.oversize
                                ? <>several structures</>
                                : <>a <span className="font-semibold text-gray-900">{result.space.width_m}m × {result.space.length_m}m</span> structure</>}
                            {result.space.price ? <> from <span className="font-semibold text-gray-900">{ksh(result.space.price)}</span></> : null}.
                        </p>
                        {result.space.pa && (
                            <p className="mt-0.5 text-sm text-gray-600">
                                Sound: {result.space.pa.label}{result.space.pa.price ? ` (from ${ksh(result.space.pa.price)})` : ''}.
                            </p>
                        )}
                        {result.space.note && <p className="mt-1 text-xs text-gray-500">{result.space.note}</p>}
                    </div>
                </div>
            )}

            <div>
                <h3 className="font-semibold text-gray-800 mb-2">Your selection</h3>
                {selectedRows.length === 0 ? (
                    <p className="text-sm text-gray-500">Nothing selected yet — pick items from the service tabs on the left.</p>
                ) : (
                    <div className="border border-gray-100 rounded-xl divide-y divide-gray-100 overflow-hidden">
                        {selectedRows.map((r) => (
                            <div key={r.key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                                <span className="min-w-0">
                                    <span className="text-gray-900">{r.qty} × {r.name}</span>
                                    <span className="ml-2 text-xs text-gray-400">{r.line}</span>
                                </span>
                                <span className="font-semibold text-gray-900 flex-shrink-0">{r.quote ? <span className="text-[var(--brand-blue)]">Quote</span> : ksh(r.total)}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                <span className="text-sm text-gray-600">Estimated total {quoteCount > 0 && <span className="text-xs text-gray-400">(+ {quoteCount} on quote)</span>}</span>
                <span className="text-lg font-bold text-gray-900">{ksh(grandTotal)}</span>
            </div>
        </div>
    );
}

/**
 * Tent-size widget: guests + seating layout → covered area, a suggested tent
 * (width × length), an indicative "from" price and a PA package by headcount. The
 * maths lives server-side (/plan/estimate) so the admin sizing guide stays the single
 * source of truth; this only asks for it as the customer types.
 */
function TentEstimator({ guests, layouts = [] }) {
    const { addItem } = useCart();
    const [layout, setLayout] = useState(layouts[0]?.layout || '');
    const [est, setEst] = useState(null);
    const [added, setAdded] = useState({});

    // The suggestion goes into the cart as a quote line (no price): staff confirm the
    // structure and price, and the server prices any non-catalogue line at zero anyway.
    const addToQuote = (kind) => {
        if (!est) return;
        const line = kind === 'tent'
            ? {
                id: `TENT-${est.oversize ? 'MULTI' : `${est.width_m}X${est.length_m}`}`,
                name: est.oversize
                    ? `Tent structures for ≈${est.area_m2.toLocaleString()} m² (${est.layout_label}, ${est.guests} guests)`
                    : `Tent ${est.width_m}m × ${est.length_m}m (${est.layout_label}, ${est.guests} guests)`,
                category_id: 'furniture-tents',
            }
            : { id: `PA-${est.guests}`, name: `${est.pa.label} (${est.guests} guests)`, category_id: 'av-audio' };
        addItem({ ...line, code: '', price: 0, is_poa: true, unit: 'per event', image: null });
        setAdded((a) => ({ ...a, [kind]: true }));
    };
    useEffect(() => { setAdded({}); }, [est?.width_m, est?.length_m, est?.guests, est?.format]);

    useEffect(() => {
        if (!layout || guests <= 0) { setEst(null); return undefined; }
        let live = true;
        const t = setTimeout(() => {
            axios.get('/plan/estimate', { params: { guests, layout } })
                .then((r) => { if (live) setEst(r.data.estimate); })
                .catch(() => { if (live) setEst(null); });
        }, 300);
        return () => { live = false; clearTimeout(t); };
    }, [guests, layout]);

    if (layouts.length === 0) return null;

    return (
        <div className="mt-4 rounded-xl border border-gray-200 bg-[var(--brand-blue-pale)] p-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center flex-shrink-0"><Icon name="sizing" className="w-5 h-5 text-[var(--brand-blue)]" /></div>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900">Need a tent? Estimate the size</p>
                        <p className="text-xs text-gray-600">Based on your guest count and how they’ll be seated.</p>
                    </div>
                </div>
                <select value={layout} onChange={(e) => setLayout(e.target.value)} aria-label="Seating layout"
                    className="pl-3 pr-9 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent">
                    {layouts.map((l) => <option key={l.layout} value={l.layout}>{l.label || titleCase(l.layout)}</option>)}
                </select>
            </div>

            {guests <= 0 && <p className="mt-3 text-sm text-gray-600">Enter your number of guests above to see a suggested tent size.</p>}

            {est && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-lg bg-white p-3">
                        <div className="text-xs text-gray-500">Suggested tent</div>
                        {est.oversize ? (
                            <>
                                <div className="text-lg font-bold text-gray-900">Several structures</div>
                                <div className="text-xs text-gray-500">≈ {est.area_m2.toLocaleString()} m² of covered space</div>
                            </>
                        ) : (
                            <>
                                <div className="text-lg font-bold text-gray-900">{est.width_m}m × {est.length_m}m</div>
                                <div className="text-xs text-gray-500">{est.structure_m2.toLocaleString()} m² · you need ≈ {est.area_m2.toLocaleString()} m²</div>
                            </>
                        )}
                    </div>
                    <div className="rounded-lg bg-white p-3">
                        <div className="text-xs text-gray-500">Tent from</div>
                        <div className="text-lg font-bold text-gray-900">{est.price ? ksh(est.price) : 'On request'}</div>
                        <div className="text-xs text-gray-500">Structure only, before VAT</div>
                    </div>
                    {est.pa && (
                        <div className="rounded-lg bg-white p-3">
                            <div className="text-xs text-gray-500">Sound for {est.guests.toLocaleString()} guests</div>
                            <div className="text-sm font-semibold text-gray-900">{est.pa.label}</div>
                            {est.pa.price ? <div className="text-xs text-gray-500">from {ksh(est.pa.price)}</div> : null}
                        </div>
                    )}
                </div>
            )}
            {est && (
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => addToQuote('tent')} disabled={added.tent}
                        className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-[var(--brand-blue)] text-white hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                        {added.tent ? 'Tent added to your quote ✓' : 'Add this tent to my quote'}
                    </button>
                    {est.pa && (
                        <button type="button" onClick={() => addToQuote('pa')} disabled={added.pa}
                            className="px-3 py-1.5 rounded-lg text-sm font-semibold border border-[var(--brand-blue)] text-[var(--brand-blue)] bg-white hover:bg-[var(--brand-blue-pale)] disabled:opacity-60">
                            {added.pa ? 'Sound added ✓' : 'Add sound to my quote'}
                        </button>
                    )}
                </div>
            )}
            {est?.oversize && <p className="mt-2 text-xs text-gray-700">That’s larger than a single tent — our team will design a combined layout for you.</p>}
            {est?.note && <p className="mt-2 text-xs text-gray-600">{est.note}</p>}
        </div>
    );
}

/**
 * Quote-first order builder (the default path, when guided recommendations are off):
 * capture the event basics, show a suggested structure size, and send customers to
 * browse each service line and add what they need — then review for a quote.
 */
function QuoteFirstBuilder({ sizing = null }) {
    const { serviceLines } = usePage().props;
    const lines = (serviceLines && serviceLines.length)
        ? serviceLines
        : [
            { slug: 'furniture', label: 'Furniture & Accessories' },
            { slug: 'av', label: 'AV & Production' },
            { slug: 'sanitation', label: 'Sanitation' },
            { slug: 'catering', label: 'Catering' },
        ];

    const [basics, setBasics] = useState({ guests: '', event_date: '', event_type: '', event_theme: '' });
    const setB = (k, v) => setBasics((b) => ({ ...b, [k]: v }));

    // Load any event details captured earlier (e.g. a returning visitor) so we don't ask twice.
    useEffect(() => {
        try {
            const raw = localStorage.getItem(EVENT_DETAILS_KEY);
            if (!raw) return;
            const d = JSON.parse(raw) || {};
            setBasics((b) => ({
                guests: b.guests || d.guest_count || '',
                event_date: b.event_date || d.event_date || '',
                event_type: b.event_type || d.event_type || '',
                event_theme: b.event_theme || d.event_theme || '',
            }));
        } catch { /* ignore */ }
    }, []);

    // Carry the basics to checkout (same key the checkout form pre-fills from).
    useEffect(() => {
        try {
            const details = {
                event_date: basics.event_date || '',
                event_type: basics.event_type || '',
                guest_count: basics.guests || '',
                event_theme: basics.event_theme || '',
            };
            if (Object.values(details).some((v) => String(v ?? '') !== '')) {
                localStorage.setItem(EVENT_DETAILS_KEY, JSON.stringify(details));
            }
        } catch { /* ignore */ }
    }, [basics]);


    const fieldCls2 = 'w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent';
    // Each service-line card shows a representative catalog photo plus a short label.
    const LINE_META = {
        furniture:  { image: '/images/products/furniture/furniture-ch013-chiavari-chairs.jpg', hint: 'Seating, tables, décor' },
        av:         { image: '/images/products/av/av-avt001-audio-system.jpg',                 hint: 'Audio, lighting, screens' },
        sanitation: { image: '/images/products/sanitation/sanitation-san001-vvip-platinum-trailer.jpg', hint: 'Trailers, portaloos, handwash' },
        catering:   { image: '/images/products/catering/catering-cat001-standard-catering-service.jpg', hint: 'Menus, service, beverages' },
    };

    return (
        <>
            <Head title="Build your order - Silversky Events" />

            <div className="bg-[var(--brand-blue)] text-white py-8">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                    <h1 className="text-2xl sm:text-3xl font-bold">Build your order</h1>
                    <p className="mt-1 text-blue-100">Tell us about your event and add what you need — we’ll put together your quote.</p>
                </div>
            </div>

            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                {/* Event basics */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
                    <h2 className="text-lg font-semibold text-gray-900 mb-1">Your event</h2>
                    <p className="text-sm text-gray-500 mb-4">A few basics so your quote is ready to go — you can refine them at checkout.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-800 mb-1">Number of guests</label>
                            <input type="number" min="1" inputMode="numeric" value={basics.guests} onChange={(e) => setB('guests', e.target.value)} className={fieldCls2} placeholder="e.g. 300" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-800 mb-1">Event date</label>
                            <input type="date" value={basics.event_date} onChange={(e) => setB('event_date', e.target.value)} className={fieldCls2} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-800 mb-1">Type of event</label>
                            <input type="text" value={basics.event_type} onChange={(e) => setB('event_type', e.target.value)} className={fieldCls2} placeholder="e.g. Wedding, Conference" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-800 mb-1">Colour scheme (up to 2)</label>
                            <ColourPair value={basics.event_theme} onChange={(v) => setB('event_theme', v)} className={fieldCls2} />
                        </div>
                    </div>

                    <TentEstimator guests={parseInt(basics.guests, 10) || 0} layouts={sizing?.densities || []} />
                </div>

                {/* Service lines to browse */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
                    <h2 className="text-lg font-semibold text-gray-900 mb-1">Add what you need</h2>
                    <p className="text-sm text-gray-500 mb-4">Browse a service line and add items to your cart — mix and match across all four.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {lines.map((line) => {
                            const meta = LINE_META[line.slug] || {};
                            return (
                                <Link key={line.slug} href={`/${line.slug}`}
                                    className="group rounded-xl border border-gray-200 overflow-hidden hover:border-[var(--brand-blue)] hover:shadow-md transition-all bg-white">
                                    <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
                                        {meta.image
                                            ? <img src={meta.image} alt={line.label}
                                                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                            : <div className="w-full h-full flex items-center justify-center"><Icon name={line.slug} className="w-10 h-10 text-gray-300" /></div>}
                                        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
                                        <div className="absolute inset-x-0 bottom-0 px-3 py-2 text-left">
                                            <div className="text-sm font-semibold text-white truncate">{line.label}</div>
                                            {meta.hint && <div className="text-[11px] text-white/80 truncate">{meta.hint}</div>}
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                    <div className="mt-5 flex items-center justify-end">
                        <Link href="/cart" className="px-5 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)]">
                            Review cart & get your quote →
                        </Link>
                    </div>
                </div>

                <AssistanceBar />
            </div>
        </>
    );
}

/** Route entry: quote-first by default; the guided wizard when an admin enables it. */
export default function PlanPage(props) {
    return props.engineEnabled
        ? <GuidedWizard {...props} />
        : <QuoteFirstBuilder sizing={props.sizing} />;
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
PlanPage.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
