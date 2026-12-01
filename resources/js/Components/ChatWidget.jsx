import { Link, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/Components/Icon';

const NUDGE_KEY = 'silversky_chat_nudged';

async function ask(payload) {
    const res = await fetch('/chat/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('chat failed');
    return res.json();
}

/**
 * Preemptive, rule-based storefront assistant. Greeting + quick replies come from
 * the admin-authored config (shared as `chatbot`); answers are fetched from
 * /chat/ask. After a short delay it nudges once per browser session.
 */
export default function ChatWidget() {
    const cfg = usePage().props.chatbot;
    const [open, setOpen] = useState(false);
    const [nudge, setNudge] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [busy, setBusy] = useState(false);
    const scrollRef = useRef(null);

    // One-time preemptive nudge per session.
    useEffect(() => {
        let nudged = false;
        try { nudged = sessionStorage.getItem(NUDGE_KEY) === '1'; } catch { /* ignore */ }
        if (nudged) return;
        const t = setTimeout(() => setNudge(true), 6000);
        return () => clearTimeout(t);
    }, []);

    useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [messages, open]);

    // Let any "Request booking assistance" CTA open the assistant.
    useEffect(() => {
        const onOpen = () => {
            setOpen(true);
            setNudge(false);
            try { sessionStorage.setItem(NUDGE_KEY, '1'); } catch { /* ignore */ }
            setMessages((m) => (m.length === 0 && cfg ? [{ from: 'bot', text: cfg.greeting }] : m));
        };
        window.addEventListener('silversky:open-chat', onOpen);
        return () => window.removeEventListener('silversky:open-chat', onOpen);
    }, [cfg]);

    if (!cfg) return null;

    const markNudged = () => { try { sessionStorage.setItem(NUDGE_KEY, '1'); } catch { /* ignore */ } };

    const openPanel = () => {
        setOpen(true);
        setNudge(false);
        markNudged();
        if (messages.length === 0) {
            setMessages([{ from: 'bot', text: cfg.greeting }]);
        }
    };

    const closePanel = () => setOpen(false);

    const pushBot = (reply) =>
        setMessages((m) => [...m, { from: 'bot', text: reply.answer, links: reply.links || [], products: reply.products || [] }]);

    const send = async (payload, display) => {
        setMessages((m) => [...m, { from: 'user', text: display }]);
        setBusy(true);
        try {
            pushBot(await ask(payload));
        } catch {
            pushBot({ answer: 'Sorry, I had trouble there. You can reach us at info@silverskyevents.com.' });
        } finally {
            setBusy(false);
        }
    };

    const submitText = (e) => {
        e.preventDefault();
        const text = input.trim();
        if (!text || busy) return;
        setInput('');
        send({ message: text }, text);
    };

    const quickReply = (qr) => send({ intent: qr.intent, message: qr.query || qr.label }, qr.label);

    return (
        <>
            {/* Nudge bubble */}
            {nudge && !open && (
                <button
                    onClick={openPanel}
                    className="fixed bottom-24 right-5 z-50 max-w-[260px] text-left bg-white border border-gray-200 shadow-lg rounded-2xl rounded-br-sm px-4 py-3 text-sm text-gray-700 hover:border-[var(--brand-blue)] transition-colors"
                >
                    {cfg.greeting}
                </button>
            )}

            {/* Launcher */}
            <button
                onClick={open ? closePanel : openPanel}
                aria-label={open ? 'Close chat' : 'Open chat assistant'}
                className="fixed bottom-5 right-5 z-50 h-14 w-14 rounded-full bg-[var(--brand-blue)] text-white shadow-lg hover:bg-[var(--brand-blue-dark)] transition-colors flex items-center justify-center"
            >
                <Icon name={open ? 'close' : 'chat'} className="w-6 h-6" />
            </button>

            {/* Panel */}
            {open && (
                <div className="fixed bottom-24 right-5 z-50 w-[92vw] max-w-sm h-[70vh] max-h-[560px] bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                    <div className="bg-[var(--brand-blue)] text-white px-4 py-3">
                        <div className="font-semibold">Silversky Assistant</div>
                        <div className="text-xs text-blue-100">Here to help you plan &amp; order</div>
                    </div>

                    <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
                        {messages.map((m, i) => (
                            <div key={i} className={m.from === 'user' ? 'text-right' : ''}>
                                <div className={`inline-block max-w-[85%] px-3 py-2 rounded-2xl text-sm ${
                                    m.from === 'user'
                                        ? 'bg-[var(--brand-blue)] text-white rounded-br-sm'
                                        : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                                }`}>
                                    {m.text}
                                </div>

                                {!!(m.links && m.links.length) && (
                                    <div className="mt-2 flex flex-wrap gap-2">
                                        {m.links.map((l, j) => (
                                            <Link key={j} href={l.href} onClick={closePanel}
                                                className="text-xs px-3 py-1.5 rounded-full border border-[var(--brand-blue)] text-[var(--brand-blue)] hover:bg-[var(--brand-blue-pale)]">
                                                {l.label}
                                            </Link>
                                        ))}
                                    </div>
                                )}

                                {!!(m.products && m.products.length) && (
                                    <div className="mt-2 space-y-1.5">
                                        {m.products.map((p, j) => (
                                            <Link key={j} href={p.href} onClick={closePanel}
                                                className="flex items-center justify-between gap-2 text-sm px-3 py-2 rounded-lg border border-gray-200 hover:border-[var(--brand-blue)]">
                                                <span className="text-gray-800 truncate">{p.name}</span>
                                                <span className="text-xs text-gray-400">{p.code}</span>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                        {busy && <div className="text-xs text-gray-400">Assistant is typing…</div>}
                    </div>

                    {/* Quick replies */}
                    {cfg.quick_replies?.length > 0 && (
                        <div className="px-3 pt-2 flex flex-wrap gap-2 border-t border-gray-100">
                            {cfg.quick_replies.map((qr, i) => (
                                <button key={i} onClick={() => quickReply(qr)} disabled={busy}
                                    className="text-xs px-3 py-1.5 rounded-full bg-[var(--brand-blue-pale)] text-[var(--brand-blue)] hover:bg-blue-100 disabled:opacity-50">
                                    {qr.label}
                                </button>
                            ))}
                        </div>
                    )}

                    <form onSubmit={submitText} className="p-3 flex gap-2">
                        <input
                            type="text" value={input} onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask a question…"
                            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent"
                        />
                        <button type="submit" disabled={busy || !input.trim()}
                            className="px-4 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-medium hover:bg-[var(--brand-blue-dark)] disabled:opacity-50">
                            Send
                        </button>
                    </form>
                </div>
            )}
        </>
    );
}
