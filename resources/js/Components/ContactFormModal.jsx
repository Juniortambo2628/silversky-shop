import { useEffect, useState } from 'react';
import Modal from '@/Components/Modal';
import Icon from '@/Components/Icon';

/**
 * Booking-assistance contact form. Opens on a `silversky:open-contact` event
 * (dispatched by the header "Request booking assistance" CTA) and posts to
 * `/contact`. Falls back to a mailto: link so the request always has somewhere
 * to go even if the user drops offline mid-submit.
 */
export default function ContactFormModal() {
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({ name: '', email: '', phone: '', event_date: '', message: '' });
    const [status, setStatus] = useState('idle'); // idle | sending | sent | error

    useEffect(() => {
        const show = () => { setStatus('idle'); setOpen(true); };
        window.addEventListener('silversky:open-contact', show);
        return () => window.removeEventListener('silversky:open-contact', show);
    }, []);

    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const submit = async (e) => {
        e.preventDefault();
        setStatus('sending');
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const res = await fetch('/chat/contact', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    ...(csrf ? { 'X-CSRF-TOKEN': csrf } : {}),
                },
                body: JSON.stringify(form),
            });
            if (!res.ok) throw new Error('Request failed');
            setStatus('sent');
        } catch {
            setStatus('error');
        }
    };

    const close = () => { if (status !== 'sending') setOpen(false); };

    const mailto = `mailto:info@silverskyevents.com?subject=${encodeURIComponent('Booking assistance request')}&body=${encodeURIComponent(
        `Name: ${form.name}\nEmail: ${form.email}\nPhone: ${form.phone}\nEvent date: ${form.event_date}\n\n${form.message}`
    )}`;

    return (
        <Modal show={open} onClose={close} maxWidth="md">
            <div className="p-6">
                <div className="flex items-start justify-between mb-1">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900">Request booking assistance</h2>
                        <p className="text-sm text-gray-500 mt-1">Tell us about your event and our team will get back to you.</p>
                    </div>
                    <button type="button" onClick={close} className="text-gray-400 hover:text-gray-600" aria-label="Close">
                        <Icon name="close" className="w-5 h-5" />
                    </button>
                </div>

                {status === 'sent' ? (
                    <div className="mt-6 rounded-lg bg-green-50 border border-green-200 p-4 text-sm text-green-800 flex items-start gap-2">
                        <Icon name="check-circle" className="w-5 h-5 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-semibold">Thanks — we'll be in touch shortly.</p>
                            <p className="mt-1 text-green-700">If it's urgent, call <a href="tel:+254731001723" className="underline font-semibold">+254 731 001 723</a>.</p>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={submit} className="mt-4 space-y-3">
                        <Field label="Your name" value={form.name} onChange={(v) => set('name', v)} required />
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Email" type="email" value={form.email} onChange={(v) => set('email', v)} required />
                            <Field label="Phone" type="tel" value={form.phone} onChange={(v) => set('phone', v)} />
                        </div>
                        <Field label="Event date (optional)" type="date" value={form.event_date} onChange={(v) => set('event_date', v)} />
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">How can we help?</label>
                            <textarea value={form.message} onChange={(e) => set('message', e.target.value)} rows={4} required
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm"
                                placeholder="e.g. 300-guest wedding in Nairobi, 14 Feb, need furniture + AV." />
                        </div>

                        {status === 'error' && (
                            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
                                We couldn't send that. You can retry, or <a className="underline font-semibold" href={mailto}>email us directly</a>.
                            </div>
                        )}

                        <div className="pt-2 flex items-center justify-between">
                            <div className="text-xs text-gray-500 flex flex-col gap-0.5">
                                <a href="tel:+254731001723" className="inline-flex items-center gap-1.5 hover:text-[var(--brand-blue)]"><Icon name="phone" className="w-3.5 h-3.5" /> +254 731 001 723</a>
                                <a href="mailto:info@silverskyevents.com" className="inline-flex items-center gap-1.5 hover:text-[var(--brand-blue)]"><Icon name="mail" className="w-3.5 h-3.5" /> info@silverskyevents.com</a>
                            </div>
                            <button type="submit" disabled={status === 'sending'}
                                className="px-5 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                                {status === 'sending' ? 'Sending…' : 'Send request'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </Modal>
    );
}

function Field({ label, value, onChange, type = 'text', required = false }) {
    return (
        <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">{label}</label>
            <input
                type={type}
                value={value}
                required={required}
                onChange={(e) => onChange(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm"
            />
        </div>
    );
}
