import StorefrontLayout from '@/Layouts/StorefrontLayout';
import ProductCard from '@/Components/ProductCard';
import Icon from '@/Components/Icon';
import AddonTip from '@/Components/AddonTip';
import { Head, Link } from '@inertiajs/react';
import { useCart } from '@/Contexts/CartContext';
import { useState } from 'react';
import { titleCase } from '@/Utils/text';

const ksh = (n) => `KSh ${Number(n || 0).toLocaleString()}`;

export default function Product({ product, similar = [], serviceLine, lineLabel, categoryName }) {
    const { addItem } = useCart();
    const colors = Array.isArray(product.colors) ? product.colors : [];
    const [color, setColor] = useState(colors[0] || null);
    const [qty, setQty] = useState(1);
    const [added, setAdded] = useState(false);

    const activeImage = (color && product.color_images?.[color.id]) || product.image;
    const priceLabel = product.is_poa ? 'Request a quote' : (product.price_display || ksh(product.price));

    const add = () => {
        addItem(product, Math.max(1, qty), color);
        setAdded(true);
        window.clearTimeout(add._t);
        add._t = window.setTimeout(() => setAdded(false), 2000);
    };

    const specs = [
        ['Code', product.code],
        ['Dimensions', product.dimensions],
        ['Material', product.material],
        ['Unit', product.unit],
        ['Good for', product.capacity_note],
    ].filter(([, v]) => v);

    return (
        <>
            <Head title={`${titleCase(product.name)} — Silversky Events`} />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Breadcrumb */}
                <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-5">
                    <Link href="/" className="hover:text-[var(--brand-blue)]">Home</Link>
                    <Icon name="chevron-right" className="w-3 h-3" />
                    <Link href={`/${serviceLine}`} className="hover:text-[var(--brand-blue)]">{lineLabel}</Link>
                    <Icon name="chevron-right" className="w-3 h-3" />
                    <span className="text-gray-600 truncate">{titleCase(product.name)}</span>
                </nav>

                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-2">
                    {/* Image */}
                    <div className="bg-gray-50 flex items-center justify-center p-6 min-h-[18rem]">
                        {activeImage ? (
                            <img src={activeImage} alt={product.name} className="max-h-[26rem] w-full object-contain" />
                        ) : (
                            <Icon name="image" className="w-12 h-12 text-gray-300" />
                        )}
                    </div>

                    {/* Info */}
                    <div className="p-6 lg:p-8 flex flex-col">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand-blue)]">{categoryName}</div>
                        <h1 className="mt-1 text-2xl font-bold text-gray-900">{titleCase(product.name)}</h1>

                        <div className="mt-3">
                            {product.is_poa ? (
                                <span className="inline-flex items-center gap-1.5 text-base font-semibold text-[var(--brand-blue)] bg-[var(--brand-blue-pale)] rounded-full px-3 py-1">
                                    <Icon name="chat" className="w-4 h-4" /> {priceLabel}
                                </span>
                            ) : (
                                <span className="text-2xl font-bold text-gray-900">{priceLabel}</span>
                            )}
                        </div>

                        {product.description && <p className="mt-4 text-sm text-gray-600 leading-relaxed">{product.description}</p>}

                        {colors.length > 0 && (
                            <div className="mt-5">
                                <div className="text-xs font-medium text-gray-500 mb-1.5">Options</div>
                                <div className="flex flex-wrap gap-2">
                                    {colors.map((c) => {
                                        const active = color?.id === c.id;
                                        return (
                                            <button key={c.id} type="button" onClick={() => setColor(c)} aria-pressed={active}
                                                className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${active ? 'bg-[var(--brand-blue)] text-white border-[var(--brand-blue)]' : 'bg-white text-gray-600 border-gray-300 hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue)]'}`}>
                                                {c.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Quantity + add */}
                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            <div className="inline-flex items-center border border-gray-300 rounded-lg">
                                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-9 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-50 rounded-l-lg" aria-label="Decrease"><Icon name="minus" className="w-4 h-4" /></button>
                                <input type="number" min="1" value={qty} onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                    className="w-14 text-center text-sm h-10 border-x border-gray-200 focus:outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                                <button type="button" onClick={() => setQty((q) => q + 1)} className="w-9 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-50 rounded-r-lg" aria-label="Increase"><Icon name="plus" className="w-4 h-4" /></button>
                            </div>
                            <button type="button" onClick={add}
                                className="inline-flex items-center gap-2 px-6 h-10 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] transition-colors">
                                <Icon name={added ? 'check' : 'cart'} className="w-5 h-5" />
                                {added ? 'Added to cart' : (product.is_poa ? 'Add to quote' : 'Add to cart')}
                            </button>
                            <Link href="/cart" className="text-sm text-gray-500 hover:text-[var(--brand-blue)]">View cart</Link>
                        </div>

                        {product.notes && <p className="mt-3 text-xs text-gray-400">{product.notes}</p>}

                        <AddonTip lines={[serviceLine]} className="mt-4" />

                        {specs.length > 0 && (
                            <dl className="mt-6 border-t border-gray-100 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                                {specs.map(([k, v]) => (
                                    <div key={k} className="flex justify-between gap-3 text-sm">
                                        <dt className="text-gray-400">{k}</dt>
                                        <dd className="text-gray-800 font-medium text-right">{v}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </div>
                </div>

                {/* Similar */}
                {similar.length > 0 && (
                    <div className="mt-10">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4">You might also like</h2>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {similar.map((s) => (
                                <Link key={s.code} href={`/${serviceLine}/${encodeURIComponent(s.code)}`} className="block">
                                    <ProductCard product={s} />
                                </Link>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

// Persistent storefront chrome.
Product.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
