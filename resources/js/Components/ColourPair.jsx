/**
 * Event colour scheme as up to two colours. Stored as one string ("Gold & Ivory")
 * so the existing `event_theme` field, quote and order views stay unchanged.
 */
const SEP = ' & ';

const COMMON = ['White', 'Ivory', 'Gold', 'Silver', 'Black', 'Navy', 'Royal Blue', 'Burgundy', 'Red', 'Blush Pink', 'Emerald', 'Sage Green', 'Purple', 'Champagne'];

export default function ColourPair({ value = '', onChange, className = '' }) {
    const [first = '', second = ''] = String(value || '').split(SEP);
    // No trimming while typing (it would swallow spaces in names like "Royal Blue").
    const emit = (a, b) => onChange([a, b].filter((c) => c.trim() !== '').join(SEP));

    return (
        <div className="grid grid-cols-2 gap-2">
            <input type="text" list="colour-pair-options" value={first} onChange={(e) => emit(e.target.value, second)}
                className={className} placeholder="Main colour" aria-label="Main colour" />
            <input type="text" list="colour-pair-options" value={second} onChange={(e) => emit(first, e.target.value)}
                className={className} placeholder="Accent (optional)" aria-label="Accent colour" />
            <datalist id="colour-pair-options">
                {COMMON.map((c) => <option key={c} value={c} />)}
            </datalist>
        </div>
    );
}
