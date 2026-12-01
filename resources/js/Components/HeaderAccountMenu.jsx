import { Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/Components/Icon';

const LINE_ICON = { furniture: 'furniture', av: 'av', sanitation: 'sanitation', catering: 'catering' };

/**
 * Groups all the header links (everything except the cart) into one tidy dropdown:
 * ordering, saved orders, account pages and sign-in/out — plus the service lines on
 * small screens, where the megamenu is hidden.
 */
export default function HeaderAccountMenu({ auth, menu = [], savedPlanCount = 0 }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        const onEsc = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDoc);
        document.addEventListener('keydown', onEsc);
        return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onEsc); };
    }, []);

    const user = auth?.user;
    const firstName = (user?.name || '').split(' ')[0];
    const close = () => setOpen(false);

    const item = 'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-[var(--brand-blue-pale)] hover:text-[var(--brand-blue)] transition-colors';

    return (
        <div className="relative" ref={ref}>
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors">
                <Icon name={user ? 'user' : 'menu'} className="w-5 h-5" />
                <span className="hidden lg:inline max-w-[8rem] truncate">{user ? (firstName || 'Account') : 'Menu'}</span>
                <Icon name="chevron-down" className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute right-0 top-full mt-2 w-60 bg-white rounded-xl border border-gray-200 shadow-xl p-2 z-50">
                    <Link href="/plan" onClick={close} className={item}>
                        <Icon name="sparkles" className="w-4 h-4" /> Build your order
                    </Link>
                    {savedPlanCount > 0 && (
                        <Link href="/plan" onClick={close} className={`${item} justify-between`}>
                            <span className="flex items-center gap-2.5"><Icon name="clipboard" className="w-4 h-4" /> Saved orders</span>
                            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-[var(--brand-blue-pale)] text-[var(--brand-blue)] text-xs font-semibold">{savedPlanCount}</span>
                        </Link>
                    )}

                    {user && (
                        <>
                            <Link href="/account/orders" onClick={close} className={item}><Icon name="orders" className="w-4 h-4" /> My Orders</Link>
                            <Link href="/account/locations" onClick={close} className={item}><Icon name="pin" className="w-4 h-4" /> Saved places</Link>
                            <Link href="/dashboard" onClick={close} className={item}><Icon name="dashboard" className="w-4 h-4" /> Dashboard</Link>
                            <Link href="/profile" onClick={close} className={item}><Icon name="user" className="w-4 h-4" /> Edit profile</Link>
                        </>
                    )}

                    {/* Service lines — reachable on mobile where the megamenu is hidden. */}
                    {menu.length > 0 && (
                        <div className="md:hidden border-t border-gray-100 mt-2 pt-2">
                            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">Our services</p>
                            {menu.map((l) => (
                                <Link key={l.slug} href={l.href} onClick={close} className={item}>
                                    <Icon name={LINE_ICON[l.slug]} className="w-4 h-4" /> {l.label}
                                </Link>
                            ))}
                        </div>
                    )}

                    <div className="border-t border-gray-100 mt-2 pt-2">
                        {user ? (
                            <Link href="/logout" method="post" as="button" onClick={close} className={`${item} w-full text-left`}>
                                <Icon name="logout" className="w-4 h-4" /> Sign out
                            </Link>
                        ) : (
                            <>
                                <Link href="/login" onClick={close} className={item}><Icon name="user" className="w-4 h-4" /> Sign in</Link>
                                <Link href="/register" onClick={close} className="flex items-center justify-center gap-2 mt-1 px-3 py-2 rounded-lg text-sm font-semibold text-white bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-dark)]">Register</Link>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
