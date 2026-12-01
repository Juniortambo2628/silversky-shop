import StorefrontLayout from '@/Layouts/StorefrontLayout';
import Modal from '@/Components/Modal';
import HelpTooltip from '@/Components/HelpTooltip';
import Icon from '@/Components/Icon';
import { useCart } from '@/Contexts/CartContext';
import { titleCase } from '@/Utils/text';
import { Head, Link } from '@inertiajs/react';
import { useState, useMemo, useEffect, useRef } from 'react';

// Sticky header height (StorefrontLayout's h-16 bar). The hero sits directly
// below it; everything below the hero (search + category sidebar) is measured
// off the hero's live height so the offsets stay correct when the hero title
// wraps on narrow screens instead of relying on a hardcoded pixel value.
const HEADER_H = 64;

const SERVICE_LINE_INFO = {
    all: { title: 'Event Services Catalog', subtitle: 'Everything for your event — furniture, catering, mobile sanitation & audiovisual production' },
    furniture: { title: 'Furniture & Accessories', subtitle: 'Event furniture and accessories for hire — from seating to staging' },
    catering: { title: 'Catering Services', subtitle: 'Full-service catering for events of all sizes' },
    sanitation: { title: 'Mobile Sanitation (Sanloo)', subtitle: 'Premium mobile sanitation solutions' },
    av: { title: 'Audiovisual & Technical Production', subtitle: 'Complete AV and technical production services' },
};

// Service-line order + short labels used to segregate the full-store sidebar.
const SERVICE_LINES = [
    ['furniture', 'Furniture & Accessories'],
    ['catering', 'Catering'],
    ['sanitation', 'Mobile Sanitation'],
    ['av', 'Audiovisual & Production'],
];

const lineOf = (catId) => (catId || '').split('-')[0];

const priceLabel = (p) => (p.is_poa ? 'Request a quote' : (p.price_display || `KSh ${Number(p.price || 0).toLocaleString()}`));

export default function FurnitureCatalog({ products = [], categories = [], serviceLine = 'furniture' }) {
    const { addItem } = useCart();
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [modalProduct, setModalProduct] = useState(null);
    const [added, setAdded] = useState(null);
    const info = SERVICE_LINE_INFO[serviceLine] || SERVICE_LINE_INFO.all;
    const isAllStore = serviceLine === 'all';

    // Measure the sticky hero so the search bar + category sidebar pin directly
    // beneath it regardless of how tall the hero renders (title wrapping, etc.).
    const heroRef = useRef(null);
    const [stackTop, setStackTop] = useState(HEADER_H + 104);
    useEffect(() => {
        const el = heroRef.current;
        if (!el) return;
        const update = () => setStackTop(HEADER_H + el.offsetHeight);
        update();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
        ro?.observe(el);
        window.addEventListener('resize', update);
        return () => { ro?.disconnect(); window.removeEventListener('resize', update); };
    }, []);

    const categoryLabels = useMemo(() => {
        const labels = {};
        categories.forEach(catId => {
            const parts = catId.split('-');
            const name = parts.slice(1).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            labels[catId] = name;
        });
        return labels;
    }, [categories]);

    const categoryCounts = useMemo(() => {
        const counts = {};
        products.forEach(p => { counts[p.category_id] = (counts[p.category_id] || 0) + 1; });
        return counts;
    }, [products]);

    // selectedCategory holds '' (all), a service-line slug (e.g. "furniture" — whole
    // line), or a full category id (e.g. "furniture-chairs"). Category ids contain a
    // hyphen; line slugs don't.
    const filtered = useMemo(() => {
        return products.filter(p => {
            const matchSearch = !search ||
                p.name.toLowerCase().includes(search.toLowerCase()) ||
                p.code.toLowerCase().includes(search.toLowerCase());
            const matchCat = !selectedCategory
                || (selectedCategory.includes('-')
                    ? p.category_id === selectedCategory
                    : lineOf(p.category_id) === selectedCategory);
            return matchSearch && matchCat;
        });
    }, [products, search, selectedCategory]);

    // Full-store sidebar: categories grouped under each service line (with counts).
    const groups = useMemo(() => {
        if (!isAllStore) return null;
        return SERVICE_LINES.map(([slug, label]) => {
            const cats = categories.filter(c => lineOf(c) === slug);
            if (cats.length === 0) return null;
            const count = products.filter(p => lineOf(p.category_id) === slug).length;
            return { slug, label, count, cats };
        }).filter(Boolean);
    }, [isAllStore, categories, products]);

    // Show a brief "added" toast.
    const flash = (name) => {
        setAdded(name);
        window.clearTimeout(flash._t);
        flash._t = window.setTimeout(() => setAdded(null), 2200);
    };

    return (
        <>
            <Head title={`${info.title} - Silversky Events`} />

            <div ref={heroRef} className="bg-[var(--brand-blue)] text-white py-6 sticky top-16 z-30">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold">{info.title}</h1>
                        <p className="mt-1 text-sm text-blue-100">{info.subtitle}</p>
                    </div>
                    {isAllStore && (
                        <Link
                            href="/plan"
                            className="inline-flex items-center gap-2 bg-white text-[var(--brand-blue)] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-50 transition-colors whitespace-nowrap"
                        >
                            <Icon name="sparkles" className="w-4 h-4" /> Not sure what you need? Build your order
                        </Link>
                    )}
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex flex-col lg:flex-row gap-8">
                    {/* ── Persistent category sidebar ── */}
                    <aside className="lg:w-64 flex-shrink-0">
                        <div
                            className="lg:sticky bg-white rounded-lg border border-gray-200 overflow-hidden"
                            style={{ top: stackTop }}
                        >
                            <div className="px-4 py-3 border-b border-gray-100">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">Categories</h2>
                            </div>
                            <nav
                                className="py-1 overflow-y-auto"
                                style={{ maxHeight: `calc(100vh - ${stackTop + 28}px)` }}
                            >
                                <CategoryItem
                                    label={isAllStore ? 'All Products' : `All ${info.title}`}
                                    count={products.length}
                                    active={selectedCategory === ''}
                                    onClick={() => setSelectedCategory('')}
                                />

                                {isAllStore ? (
                                    groups.map(g => (
                                        <div key={g.slug}>
                                            <CategoryItem
                                                label={g.label}
                                                count={g.count}
                                                active={selectedCategory === g.slug}
                                                onClick={() => setSelectedCategory(g.slug)}
                                                header
                                            />
                                            {g.cats.map(catId => (
                                                <CategoryItem
                                                    key={catId}
                                                    label={categoryLabels[catId] || catId}
                                                    count={categoryCounts[catId] || 0}
                                                    active={selectedCategory === catId}
                                                    onClick={() => setSelectedCategory(catId)}
                                                    indent
                                                />
                                            ))}
                                        </div>
                                    ))
                                ) : (
                                    categories.map(catId => (
                                        <CategoryItem
                                            key={catId}
                                            label={categoryLabels[catId] || catId}
                                            count={categoryCounts[catId] || 0}
                                            active={selectedCategory === catId}
                                            onClick={() => setSelectedCategory(catId)}
                                        />
                                    ))
                                )}
                            </nav>
                        </div>
                    </aside>

                    {/* ── Main: search + product grid ── */}
                    <div className="flex-1 min-w-0">
                        <div className="sticky z-20 bg-gray-50 pt-1 pb-3" style={{ top: stackTop }}>
                            <input
                                type="text"
                                placeholder="Search by name or code..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent"
                            />
                        </div>
                        <p className="text-sm text-gray-500 mb-4">{filtered.length} products</p>

                        {filtered.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-6">
                        {filtered.map((product) => (
                            <ProductCard
                                key={product.id}
                                product={product}
                                onOpen={() => setModalProduct(product)}
                                onAdd={(qty, color) => { addItem(product, qty, color); flash(product.name); }}
                            />
                        ))}
                    </div>
                        ) : (
                            <div className="text-center py-12">
                                <p className="text-gray-500">
                                    {search || selectedCategory ? 'No products match your filters.' : 'Loading catalog...'}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <ProductModal
                product={modalProduct}
                onClose={() => setModalProduct(null)}
                onAdd={(product, qty, color) => {
                    addItem(product, qty, color);
                    setModalProduct(null);
                    flash(product.name);
                }}
            />

            {/* ── Added-to-cart toast ── */}
            {added && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-sm px-4 py-3 rounded-lg shadow-lg flex items-center gap-3">
                    <span>Added <strong>{added}</strong> to cart</span>
                    <Link href="/cart" className="text-[var(--brand-blue-light,#7cc)] underline font-medium">View cart</Link>
                </div>
            )}
        </>
    );
}

// Self-contained product card: variant pills + quantity live on the card and add
// straight to the cart (matching the reference layout). The image swaps to the
// selected variant's photo when one exists. Clicking the image/name navigates to
// the product detail page; "Quick view" opens the lightweight modal (specs/notes).
function ProductCard({ product, onOpen, onAdd }) {
    const colors = Array.isArray(product.colors) ? product.colors : [];
    const needsColor = colors.length > 1;
    const [color, setColor] = useState(needsColor ? colors[0] : null);
    const [qty, setQty] = useState(1);
    const [imgError, setImgError] = useState(false);

    const colorImages = product.color_images || {};
    const currentImage = (color && colorImages[color.id]) || product.image || null;
    useEffect(() => { setImgError(false); }, [currentImage]);

    // Each card knows its own service line (works on both single-line pages and
    // the all-store view where product lines are mixed).
    const line = lineOf(product.category_id) || 'furniture';
    const detailHref = `/${line}/${product.code}`;

    return (
        <div className="group bg-white rounded-2xl border border-gray-200/80 ring-1 ring-black/[0.02] shadow-sm overflow-hidden hover:shadow-lg hover:border-gray-300 hover:-translate-y-0.5 transition-all duration-200 flex flex-col h-full">
            <Link href={detailHref} className="block text-left" aria-label={`View ${titleCase(product.name)}`}>
                {currentImage && !imgError ? (
                    <div className="relative aspect-square bg-gray-50 overflow-hidden">
                        <img
                            src={currentImage}
                            alt={product.name}
                            className="w-full h-full object-contain p-3 group-hover:scale-[1.03] transition-transform duration-300"
                            onError={() => setImgError(true)}
                        />
                        {/* Fade the image bottom into the white card body. */}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-white to-transparent" />
                    </div>
                ) : (
                    <div className="aspect-square bg-gray-100 flex items-center justify-center text-gray-400 text-sm">
                        No image
                    </div>
                )}
            </Link>

            <div className="p-4 flex flex-col flex-1">
                <span className="self-start inline-flex items-center rounded-full bg-gray-900/[0.04] backdrop-blur px-2 py-0.5 mb-1.5 text-[11px] font-medium tracking-wide text-gray-500 ring-1 ring-gray-900/10 shadow-sm">
                    {product.code}
                </span>
                <div className="flex items-start gap-1.5">
                    <Link
                        href={detailHref}
                        className="font-semibold text-gray-800 text-left hover:text-[var(--brand-blue)]"
                    >
                        {titleCase(product.name)}
                    </Link>
                    <span className="mt-1">
                        <HelpTooltip text={product.serving_info} label={`Details about ${product.name}`} />
                    </span>
                </div>
                {product.description && (
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{product.description}</p>
                )}
                {product.dimensions && (
                    <p className="text-xs text-gray-400 mt-1 inline-flex items-center gap-1"><Icon name="sizing" className="w-3.5 h-3.5" /> {product.dimensions}</p>
                )}
                {product.capacity_note && (
                    <p className="text-xs text-gray-400 mt-1">{product.capacity_note}</p>
                )}

                {/* Variant pills — togglable directly on the card */}
                {needsColor && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                        {colors.map((c) => {
                            const active = color?.id === c.id;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setColor(c)}
                                    aria-pressed={active}
                                    className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                                        active
                                            ? 'bg-[var(--brand-blue)] text-white border-[var(--brand-blue)]'
                                            : 'bg-white text-gray-600 border-gray-300 hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue)]'
                                    }`}
                                >
                                    {c.name}
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Price pinned toward the bottom so cards stay aligned */}
                <div className="mt-auto pt-3">
                    {product.is_poa ? (
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--brand-blue)] bg-[var(--brand-blue-pale)] rounded-full px-2.5 py-1">
                            <Icon name="chat" className="w-4 h-4" /> Request a quote
                        </span>
                    ) : (
                        <span className="text-lg font-bold text-gray-900">
                            {product.price_display || `KSh ${Number(product.price || 0).toLocaleString()}`}
                        </span>
                    )}
                    {product.unit && <span className="text-xs text-gray-400 ml-1">/ {product.unit}</span>}
                </div>

                {/* Quantity + add — passes the on-card selection straight to the cart */}
                <div className="flex items-center gap-2 mt-3">
                    <div className="flex items-center border border-gray-300 rounded-lg">
                        <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}
                            className="w-8 h-9 text-gray-600 hover:bg-gray-50 rounded-l-lg" aria-label="Decrease quantity">−</button>
                        <span className="w-8 text-center text-sm">{qty}</span>
                        <button type="button" onClick={() => setQty((q) => q + 1)}
                            className="w-8 h-9 text-gray-600 hover:bg-gray-50 rounded-r-lg" aria-label="Increase quantity">+</button>
                    </div>
                    <button
                        type="button"
                        onClick={() => { onAdd(qty, color); setQty(1); }}
                        className="flex-1 bg-[var(--brand-blue)] text-white py-2 rounded-lg text-sm font-semibold hover:bg-[var(--brand-blue-dark)] transition-colors"
                    >
                        {product.is_poa ? 'Add for quote' : 'Add to Cart'}
                    </button>
                </div>

                {/* View-details deep link + lightweight quick view. */}
                <div className="mt-2 flex items-center justify-between text-xs">
                    <Link href={detailHref} className="text-[var(--brand-blue)] font-semibold hover:underline">
                        View details →
                    </Link>
                    <button type="button" onClick={onOpen} className="text-gray-500 hover:text-gray-700">
                        Quick view
                    </button>
                </div>
            </div>
        </div>
    );
}

function CategoryItem({ label, count, active, onClick, header = false, indent = false }) {
    const base = header
        ? 'mt-1 border-t border-gray-100 pt-2 uppercase tracking-wide text-xs font-bold'
        : 'text-sm';
    const pad = indent ? 'pl-7 pr-4' : 'px-4';
    return (
        <button
            type="button"
            onClick={onClick}
            className={`w-full flex items-center justify-between gap-2 py-2 text-left transition-colors ${base} ${pad} ${
                active
                    ? 'bg-[var(--brand-blue-pale)] text-[var(--brand-blue)] font-semibold'
                    : header ? 'text-gray-500 hover:bg-gray-50' : 'text-gray-700 hover:bg-gray-50'
            }`}
        >
            <span className="truncate">{label}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${active ? 'bg-[var(--brand-blue)] text-white' : 'bg-gray-100 text-gray-500'}`}>
                {count}
            </span>
        </button>
    );
}

// Compact spec table for the product dialog — only renders rows that have data,
// so products with sparse catalog entries don't show empty fields.
function ProductSpecs({ product }) {
    // Turn "furniture-tables-bar" into "Tables Bar" for a readable category row.
    const categoryLabel = (product.category_id || '')
        .split('-').slice(1)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || null;

    const rows = [
        ['Dimensions', product.dimensions],
        ['Material', product.material],
        ['Capacity', product.capacity_note],
        ['Category', categoryLabel],
    ].filter(([, v]) => v !== null && v !== undefined && v !== '');

    if (rows.length === 0) return null;

    return (
        <dl className="mb-4 divide-y divide-gray-100 border-y border-gray-100">
            {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-1.5">
                    <dt className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</dt>
                    <dd className="text-sm text-gray-700 text-right">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

function ProductModal({ product, onClose, onAdd }) {
    const [qty, setQty] = useState(1);
    const [color, setColor] = useState(null);
    const [imgError, setImgError] = useState(false);

    const colors = Array.isArray(product?.colors) ? product.colors : [];
    const needsColor = colors.length > 1;

    // Pre-select the first variant so the thumbnail + Add-to-cart are ready.
    useEffect(() => {
        setQty(1);
        setColor(needsColor ? colors[0] : null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [product?.id]);

    // Show the selected colour's photo when one exists, else the default image.
    const colorImages = product?.color_images || {};
    const currentImage = (color && colorImages[color.id]) || product?.image || null;
    useEffect(() => { setImgError(false); }, [currentImage]);

    if (!product) return null;

    return (
        <Modal show={!!product} onClose={onClose} title={titleCase(product.name)} maxWidth="xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {currentImage && !imgError ? (
                    <div className="aspect-square bg-gray-50 rounded-lg overflow-hidden">
                        <img
                            src={currentImage}
                            alt={product.name}
                            className="w-full h-full object-contain p-3"
                            onError={() => setImgError(true)}
                        />
                    </div>
                ) : (
                    <div className="aspect-square bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 text-sm">
                        No image
                    </div>
                )}

                <div>
                    <span className="inline-flex items-center rounded-full bg-gray-900/[0.04] backdrop-blur px-2 py-0.5 text-[11px] font-medium tracking-wide text-gray-500 ring-1 ring-gray-900/10 shadow-sm">{product.code}</span>
                    <div className="mt-2 mb-3">
                        {product.is_poa ? (
                            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--brand-blue)] bg-[var(--brand-blue-pale)] rounded-full px-2.5 py-1"><Icon name="chat" className="w-4 h-4" /> Request a quote</span>
                        ) : (
                            <span className="text-xl font-bold text-gray-900">{priceLabel(product)}</span>
                        )}
                        {product.unit && <span className="text-xs text-gray-400 ml-1">/ {product.unit}</span>}
                    </div>
                    {product.is_poa && (
                        <p className="text-xs text-gray-500 -mt-2 mb-3">Add it to your cart and we’ll confirm pricing before any payment.</p>
                    )}

                    {product.description && <p className="text-sm text-gray-600 mb-3">{product.description}</p>}

                    {product.serving_info && (
                        <p className="text-sm text-[var(--brand-blue)] bg-[var(--brand-blue-pale)] rounded-lg px-3 py-2 mb-3">
                            ℹ️ {product.serving_info}
                        </p>
                    )}

                    <ProductSpecs product={product} />

                    {product.notes && (
                        <div className="mb-4 rounded-lg bg-[var(--brand-blue-pale)] border border-[var(--brand-blue-light,#bde6f7)] px-3 py-2">
                            <p className="text-xs font-semibold text-[var(--brand-blue)] uppercase tracking-wide mb-0.5">Good to know</p>
                            <p className="text-sm text-gray-700">{product.notes}</p>
                        </div>
                    )}

                    {needsColor && (
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Colour / option{color && <span className="text-gray-400 font-normal"> · {color.name}</span>}
                            </label>
                            <div className="flex flex-wrap gap-2">
                                {colors.map((c) => {
                                    const active = color?.id === c.id;
                                    return (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => setColor(c)}
                                            aria-pressed={active}
                                            className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                                                active
                                                    ? 'bg-[var(--brand-blue)] text-white border-[var(--brand-blue)]'
                                                    : 'bg-white text-gray-700 border-gray-300 hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue)]'
                                            }`}
                                        >
                                            {c.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-3 mb-4">
                        <label className="text-sm font-medium text-gray-700">Quantity</label>
                        <div className="flex items-center gap-2">
                            <button type="button" onClick={() => setQty(q => Math.max(1, q - 1))} className="w-8 h-8 rounded border border-gray-300 hover:bg-gray-50">-</button>
                            <span className="w-8 text-center text-sm">{qty}</span>
                            <button type="button" onClick={() => setQty(q => q + 1)} className="w-8 h-8 rounded border border-gray-300 hover:bg-gray-50">+</button>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => onAdd(product, qty, color)}
                        className="w-full bg-[var(--brand-blue)] text-white py-2.5 rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] transition-colors"
                    >
                        {product.is_poa ? 'Add for quote' : 'Add to cart'}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
FurnitureCatalog.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
