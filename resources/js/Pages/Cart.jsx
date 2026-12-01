import StorefrontLayout from '@/Layouts/StorefrontLayout';
import TwoPanel from '@/Components/TwoPanel';
import Icon from '@/Components/Icon';
import AddonTip from '@/Components/AddonTip';
import { Head, Link } from '@inertiajs/react';
import { useCart } from '@/Contexts/CartContext';
import { useMemo, useState, useEffect } from 'react';

const ksh = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

// Service lines in display order, matching the storefront.
const LINES = [
    { slug: 'furniture', label: 'Furniture', icon: 'furniture' },
    { slug: 'av', label: 'AV & Production', icon: 'av' },
    { slug: 'sanitation', label: 'Sanitation', icon: 'sanitation' },
    { slug: 'catering', label: 'Catering', icon: 'catering' },
];
const lineOf = (it) => (it.category_id || '').split('-')[0] || 'other';

export default function Cart() {
    const { items, removeItem, updateQuantity, clearCart, subtotal, totalItems } = useCart();
    const hasPoa = items.some((i) => i.is_poa);

    // Group items by service line, keeping the display order; unknown lines come last.
    const groups = useMemo(() => {
        const present = [...LINES.filter((l) => items.some((i) => lineOf(i) === l.slug))];
        const others = [...new Set(items.map(lineOf))].filter((s) => !LINES.some((l) => l.slug === s));
        others.forEach((s) => present.push({ slug: s, label: s.charAt(0).toUpperCase() + s.slice(1), icon: 'bag' }));
        return present;
    }, [items]);

    const [active, setActive] = useState('summary');
    useEffect(() => { setActive(groups[0]?.slug || 'summary'); }, [groups.length]); // eslint-disable-line react-hooks/exhaustive-deps

    const checkoutBtn = (
        <Link href="/checkout" className="px-5 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] whitespace-nowrap inline-flex items-center gap-2">
            <Icon name="bag" className="w-4 h-4" /> Checkout
        </Link>
    );

    return (
        <>
            <Head title="Cart — Silversky Events" />

            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {items.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-12 text-center">
                        <Icon name="bag" className="w-10 h-10 mx-auto text-gray-300" />
                        <p className="text-gray-500 mt-3 mb-4">Your cart is empty.</p>
                        <Link href="/plan" className="inline-flex items-center gap-2 bg-[var(--brand-blue)] text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)]">
                            Build your order <Icon name="arrow-right" className="w-4 h-4" />
                        </Link>
                    </div>
                ) : (
                    <TwoPanel
                        title="Your cart"
                        subtitle={`${totalItems} item${totalItems !== 1 ? 's' : ''}${hasPoa ? ' · some on quote' : ''}`}
                        headerActions={<><div className="text-right hidden sm:block"><div className="text-[11px] uppercase tracking-wide text-gray-400">Subtotal</div><div className="text-lg font-bold text-gray-900">{ksh(subtotal)}</div></div>{checkoutBtn}</>}
                        tabs={[
                            ...groups.map((g) => ({ key: g.slug, label: g.label, icon: g.icon, count: items.filter((i) => lineOf(i) === g.slug).length })),
                            { key: 'summary', label: 'Summary', icon: 'summary' },
                        ]}
                        activeKey={active}
                        onTab={setActive}
                        footer={
                            <div className="flex items-center justify-between gap-3">
                                <button type="button" onClick={clearCart} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-red-500">
                                    <Icon name="trash" className="w-4 h-4" /> Clear cart
                                </button>
                                <Link href="/plan" className="text-sm text-gray-500 hover:text-[var(--brand-blue)] inline-flex items-center gap-1.5">
                                    <Icon name="plus" className="w-4 h-4" /> Add more items
                                </Link>
                            </div>
                        }
                    >
                        {active === 'summary' ? (
                            <SummaryPanel items={items} subtotal={subtotal} hasPoa={hasPoa} />
                        ) : (
                            <>
                                <AddonTip lines={[active]} className="mb-3" />
                                <div className="divide-y divide-gray-100">
                                    {items.filter((i) => lineOf(i) === active).map((item) => (
                                        <CartRow key={item.key} item={item} onQty={(q) => updateQuantity(item.key, q)} onRemove={() => removeItem(item.key)} />
                                    ))}
                                </div>
                            </>
                        )}
                    </TwoPanel>
                )}
            </div>
        </>
    );
}

function CartRow({ item, onQty, onRemove }) {
    return (
        <div className="flex items-center gap-4 p-4">
            {item.image ? (
                <img src={item.image} alt={item.name} className="w-16 h-16 object-contain bg-gray-50 rounded-lg border border-gray-100" />
            ) : (
                <div className="w-16 h-16 bg-gray-50 rounded-lg border border-gray-100 flex items-center justify-center text-gray-300">
                    <Icon name="image" className="w-6 h-6" />
                </div>
            )}
            <div className="flex-1 min-w-0">
                {item.code && <p className="text-[11px] text-gray-400">{item.code}</p>}
                <p className="font-medium text-gray-900 truncate">{item.name}</p>
                {item.color_name && <p className="text-xs text-gray-500">{item.color_name}</p>}
                {item.is_poa ? (
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-[var(--brand-blue)]"><Icon name="chat" className="w-4 h-4" /> Quote on request</span>
                ) : (
                    <span className="text-sm font-semibold text-gray-900">{ksh(item.price)}</span>
                )}
            </div>
            <div className="inline-flex items-center border border-gray-300 rounded-lg">
                <button type="button" onClick={() => onQty(item.quantity - 1)} className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-50 rounded-l-lg" aria-label="Decrease"><Icon name="minus" className="w-4 h-4" /></button>
                <span className="w-10 text-center text-sm tabular-nums">{item.quantity}</span>
                <button type="button" onClick={() => onQty(item.quantity + 1)} className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-50 rounded-r-lg" aria-label="Increase"><Icon name="plus" className="w-4 h-4" /></button>
            </div>
            <div className="text-right w-24 hidden sm:block">
                {item.is_poa ? <p className="text-xs text-gray-400">on quote</p> : <p className="font-semibold text-gray-900">{ksh(item.price * item.quantity)}</p>}
            </div>
            <button type="button" onClick={onRemove} className="text-gray-300 hover:text-red-500" aria-label="Remove">
                <Icon name="trash" className="w-5 h-5" />
            </button>
        </div>
    );
}

function SummaryPanel({ items, subtotal, hasPoa }) {
    return (
        <div className="p-5 space-y-5">
            <div>
                <h3 className="font-semibold text-gray-800 mb-2">Order summary</h3>
                <div className="border border-gray-100 rounded-xl divide-y divide-gray-100 overflow-hidden">
                    {items.map((item) => (
                        <div key={item.key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                            <span className="min-w-0 text-gray-800 truncate">
                                {item.quantity} × {item.name}
                                {item.color_name && <span className="text-gray-400"> · {item.color_name}</span>}
                            </span>
                            <span className="font-semibold text-gray-900 flex-shrink-0">{item.is_poa ? <span className="text-[var(--brand-blue)]">Quote</span> : ksh(item.price * item.quantity)}</span>
                        </div>
                    ))}
                </div>
            </div>
            <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                <span className="text-sm text-gray-600">Subtotal</span>
                <span className="text-lg font-bold text-gray-900">{ksh(subtotal)}</span>
            </div>
            {hasPoa && (
                <p className="text-xs text-gray-500">Quote items aren’t in this subtotal — we’ll confirm their pricing before any payment.</p>
            )}
            <Link href="/checkout" className="w-full inline-flex items-center justify-center gap-2 bg-[var(--brand-blue)] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)]">
                <Icon name="bag" className="w-5 h-5" /> Proceed to checkout
            </Link>
        </div>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
Cart.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
