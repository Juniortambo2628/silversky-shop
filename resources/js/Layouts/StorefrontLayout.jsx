import ApplicationLogo from '@/Components/ApplicationLogo';
import CartIcon from '@/Components/CartIcon';
import ChatWidget from '@/Components/ChatWidget';
import ContactFormModal from '@/Components/ContactFormModal';
import PromoBanners from '@/Components/PromoBanners';
import PageTransition from '@/Components/PageTransition';
import VerifyEmailBanner from '@/Components/VerifyEmailBanner';
import MegaMenu from '@/Components/MegaMenu';
import HeaderAccountMenu from '@/Components/HeaderAccountMenu';
import Icon from '@/Components/Icon';
import { Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

// Fallback megamenu shape when the server share is unavailable (e.g. first paint).
const FALLBACK_MENU = [
    { slug: 'furniture', label: 'Furniture & Accessories', href: '/furniture', categories: [], featured: [] },
    { slug: 'av', label: 'Audiovisual & Production', href: '/av', categories: [], featured: [] },
    { slug: 'sanitation', label: 'Mobile Sanitation', href: '/sanitation', categories: [], featured: [] },
    { slug: 'catering', label: 'Catering', href: '/catering', categories: [], featured: [] },
];

// Opens the contact-form modal from anywhere (the "Request booking assistance" CTA).
// The chat assistant stays available as its own floating widget.
const requestAssistance = () => { try { window.dispatchEvent(new Event('silversky:open-contact')); } catch { /* ignore */ } };

// Count of saved orders (browser-local) — drives the header "Saved orders" shortcut.
function useSavedPlanCount() {
    const [count, setCount] = useState(0);
    useEffect(() => {
        const read = () => {
            try {
                const obj = JSON.parse(localStorage.getItem('silversky_plan_presets') || '{}');
                setCount(Object.values(obj).filter((p) => p && p.answers).length);
            } catch { setCount(0); }
        };
        read();
        window.addEventListener('silversky:plans-changed', read);
        window.addEventListener('storage', read);
        return () => { window.removeEventListener('silversky:plans-changed', read); window.removeEventListener('storage', read); };
    }, []);
    return count;
}

export default function StorefrontLayout({ children }) {
    const { auth, megamenu, promoBanners } = usePage().props;
    const menu = (Array.isArray(megamenu) && megamenu.length) ? megamenu : FALLBACK_MENU;
    const savedPlanCount = useSavedPlanCount();

    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            <PromoBanners banners={promoBanners} />
            <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-20 gap-4">
                        <div className="flex items-center gap-6 min-w-0">
                            <Link href="/" className="flex items-center space-x-3 shrink-0">
                                <ApplicationLogo className="h-14 w-auto" />
                                <span className="text-xl font-bold text-gray-800 hidden lg:block">Silversky Events</span>
                            </Link>
                            <MegaMenu menu={menu} />
                        </div>

                        <nav className="flex items-center gap-3 sm:gap-4">
                            <button type="button" onClick={requestAssistance}
                                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-white bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-dark)] transition-colors">
                                <Icon name="phone" className="w-4 h-4" />
                                <span className="hidden lg:inline">Request booking assistance</span>
                                <span className="lg:hidden">Get help</span>
                            </button>

                            <CartIcon />

                            <HeaderAccountMenu auth={auth} menu={menu} savedPlanCount={savedPlanCount} />
                        </nav>
                    </div>
                </div>
            </header>

            <VerifyEmailBanner />

            <main className="flex-1">
                <PageTransition>{children}</PageTransition>
            </main>

            <footer className="bg-gray-800 text-gray-300">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex flex-col md:flex-row justify-between items-center">
                        <div className="mb-4 md:mb-0">
                            <p className="text-sm">
                                &copy; {new Date().getFullYear()} Silversky Events. All rights reserved.
                            </p>
                        </div>
                        <div className="flex items-center space-x-6">
                            <Link href="/terms" className="text-sm hover:text-white transition-colors">
                                Terms &amp; Conditions
                            </Link>
                            <a href="mailto:info@silverskyevents.com" className="text-sm hover:text-white transition-colors">
                                info@silverskyevents.com
                            </a>
                            <a href="tel:+254731001723" className="text-sm hover:text-white transition-colors">
                                +254 731 001 723
                            </a>
                        </div>
                    </div>
                </div>
            </footer>

            <ChatWidget />
            <ContactFormModal />
        </div>
    );
}
