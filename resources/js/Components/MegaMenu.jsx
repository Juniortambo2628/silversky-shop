import { Link } from '@inertiajs/react';
import { useState, useRef } from 'react';
import Icon from '@/Components/Icon';
import { titleCase } from '@/Utils/text';

const LINE_ICON = { furniture: 'furniture', av: 'av', sanitation: 'sanitation', catering: 'catering' };

/**
 * Header category megamenu: a "Services" trigger that opens a panel with the service
 * lines, their categories and a few featured products — plus a dynamic image that
 * swaps to whichever product is hovered. Shown on md+; on small screens the service
 * links live in the account menu instead.
 */
export default function MegaMenu({ menu = [] }) {
    const [open, setOpen] = useState(false);
    const [lineIdx, setLineIdx] = useState(0);
    const [hovered, setHovered] = useState(null); // { image, name }
    const closeTimer = useRef(null);

    if (!Array.isArray(menu) || menu.length === 0) return null;

    const line = menu[Math.min(lineIdx, menu.length - 1)];
    const shown = hovered || line.featured?.[0] || null;

    const openNow = () => { clearTimeout(closeTimer.current); setOpen(true); };
    const closeSoon = () => { clearTimeout(closeTimer.current); closeTimer.current = setTimeout(() => setOpen(false), 120); };
    const pickLine = (i) => { setLineIdx(i); setHovered(null); };

    return (
        <div className="relative hidden md:block" onMouseEnter={openNow} onMouseLeave={closeSoon}>
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
                className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${open ? 'text-[var(--brand-blue)]' : 'text-gray-700 hover:text-[var(--brand-blue)]'}`}>
                Our services
                <Icon name="chevron-down" className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="fixed inset-x-4 top-20 z-50 pointer-events-none">
                    <div className="pointer-events-auto mx-auto w-full max-w-[88rem] bg-white rounded-2xl border border-gray-200 shadow-xl overflow-hidden grid grid-cols-12">
                        {/* Service lines */}
                        <div className="col-span-3 bg-gray-50 border-r border-gray-100 p-2">
                            {menu.map((l, i) => {
                                const active = i === lineIdx;
                                return (
                                    <button key={l.slug} type="button" onMouseEnter={() => pickLine(i)} onFocus={() => pickLine(i)}
                                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${active ? 'bg-white text-[var(--brand-blue)] shadow-sm' : 'text-gray-600 hover:bg-white'}`}>
                                        <Icon name={LINE_ICON[l.slug]} className="w-4 h-4 shrink-0" />
                                        <span className="truncate">{l.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Categories + featured */}
                        <div className="col-span-6 p-5">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400">{line.label}</h3>
                                <Link href={line.href} className="text-xs font-semibold text-[var(--brand-blue)] hover:underline inline-flex items-center gap-1">
                                    View all <Icon name="arrow-right" className="w-3 h-3" />
                                </Link>
                            </div>

                            {line.categories?.length > 0 && (
                                <div className="grid grid-cols-2 gap-x-4 gap-y-1 mb-4">
                                    {line.categories.slice(0, 10).map((c) => (
                                        <Link key={c.id} href={c.href} className="text-sm text-gray-600 hover:text-[var(--brand-blue)] py-0.5 truncate">{c.name}</Link>
                                    ))}
                                </div>
                            )}

                            {line.featured?.length > 0 && (
                                <>
                                    <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">Popular</h4>
                                    <div className="space-y-0.5">
                                        {line.featured.map((p) => (
                                            <Link key={p.code} href={p.href} onMouseEnter={() => setHovered(p)} onFocus={() => setHovered(p)}
                                                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--brand-blue-pale)] group">
                                                <span className="text-sm text-gray-700 group-hover:text-[var(--brand-blue)] truncate">{titleCase(p.name)}</span>
                                                <Icon name="arrow-right" className="w-3.5 h-3.5 text-gray-300 group-hover:text-[var(--brand-blue)]" />
                                            </Link>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Dynamic image — fills the entire column, no padding or repeat. */}
                        <div className="col-span-3 relative border-l border-gray-100 bg-gray-50 min-h-[22rem]">
                            {shown?.image ? (
                                <>
                                    <img
                                        src={shown.image}
                                        alt={shown.name}
                                        className="absolute inset-0 w-full h-full object-cover"
                                        style={{ backgroundRepeat: 'no-repeat' }}
                                    />
                                    {shown?.name && (
                                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-3">
                                            <p className="text-xs font-semibold text-white truncate">{titleCase(shown.name)}</p>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                    <Icon name="image" className="w-10 h-10 text-gray-300" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
