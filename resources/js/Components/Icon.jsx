import {
    PhoneIcon, EnvelopeIcon, ShoppingBagIcon, TrashIcon, PlusIcon, MinusIcon,
    CheckIcon, CheckCircleIcon, ChevronDownIcon, ChevronRightIcon, ArrowRightIcon,
    XMarkIcon, UserIcon, MapPinIcon, Squares2X2Icon, ClipboardDocumentListIcon,
    ChatBubbleLeftRightIcon, SparklesIcon, InformationCircleIcon, TagIcon, TruckIcon,
    ClockIcon, BanknotesIcon, DocumentTextIcon, PhotoIcon, ArrowsPointingOutIcon,
    MicrophoneIcon, ArrowRightStartOnRectangleIcon, Bars3Icon, CalendarDaysIcon,
    GiftIcon, PrinterIcon,
} from '@heroicons/react/24/solid';

/**
 * One place for all UI icons — professional filled (Heroicons solid) mapped to
 * semantic names, plus a few custom brand/service glyphs Heroicons doesn't carry.
 * Used everywhere in place of emoji so the app reads as one consistent system:
 *   <Icon name="phone" className="w-4 h-4" />
 * `name` falls back to nothing (renders null) rather than throwing, so a typo
 * never breaks a page.
 */

// Custom filled glyphs for the service lines (no good Heroicons equivalent).
const Chair = (p) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
        <path d="M6 3a1 1 0 0 1 1 1v7h10V4a1 1 0 1 1 2 0v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
        <path d="M4 13h16a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-1v4a1 1 0 1 1-2 0v-4H7v4a1 1 0 1 1-2 0v-4H4a1 1 0 0 1-1-1v-1a1 1 0 0 1 1-1Z" />
    </svg>
);
const Droplet = (p) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
        <path d="M12 2.2c.3 0 .6.14.8.38C15.6 5.9 18 9.4 18 13a6 6 0 1 1-12 0c0-3.6 2.4-7.1 5.2-10.42.2-.24.5-.38.8-.38Zm-2.5 9.3a1 1 0 0 0-2 0A4.5 4.5 0 0 0 12 16a1 1 0 1 0 0-2 2.5 2.5 0 0 1-2.5-2.5Z" />
    </svg>
);
const ForkKnife = (p) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
        <path d="M7 2a1 1 0 0 1 1 1v4a1 1 0 0 0 2 0V3a1 1 0 1 1 2 0v4a3 3 0 0 1-2 2.83V21a1 1 0 1 1-2 0v-11.17A3 3 0 0 1 6 7V3a1 1 0 0 1 1-1Z" />
        <path d="M17 2c.4 0 .76.24.92.6C18.6 4.1 19 6.2 19 8.5c0 1.9-1.1 3.2-2 3.78V21a1 1 0 1 1-2 0V3a1 1 0 0 1 1-1h1Z" />
    </svg>
);

const CUSTOM = { furniture: Chair, sanitation: Droplet, catering: ForkKnife };

const HERO = {
    phone: PhoneIcon,
    mail: EnvelopeIcon,
    cart: ShoppingBagIcon,
    bag: ShoppingBagIcon,
    trash: TrashIcon,
    plus: PlusIcon,
    minus: MinusIcon,
    check: CheckIcon,
    'check-circle': CheckCircleIcon,
    'chevron-down': ChevronDownIcon,
    'chevron-right': ChevronRightIcon,
    'arrow-right': ArrowRightIcon,
    close: XMarkIcon,
    user: UserIcon,
    pin: MapPinIcon,
    dashboard: Squares2X2Icon,
    clipboard: ClipboardDocumentListIcon,
    orders: ClipboardDocumentListIcon,
    summary: DocumentTextIcon,
    chat: ChatBubbleLeftRightIcon,
    sparkles: SparklesIcon,
    info: InformationCircleIcon,
    tag: TagIcon,
    truck: TruckIcon,
    clock: ClockIcon,
    cash: BanknotesIcon,
    document: DocumentTextIcon,
    image: PhotoIcon,
    sizing: ArrowsPointingOutIcon,
    av: MicrophoneIcon,
    logout: ArrowRightStartOnRectangleIcon,
    menu: Bars3Icon,
    calendar: CalendarDaysIcon,
    gift: GiftIcon,
    printer: PrinterIcon,
};

export default function Icon({ name, className = 'w-5 h-5', ...rest }) {
    const Cmp = HERO[name] || CUSTOM[name];
    if (!Cmp) return null;
    return <Cmp className={className} aria-hidden="true" {...rest} />;
}
