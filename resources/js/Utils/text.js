// Catalogue product names are stored in UPPERCASE. Render them in Title Case while
// preserving common acronyms (so "VIP TRAILER" → "VIP Trailer", not "Vip Trailer").
const ACRONYMS = new Set([
    'VIP', 'VVIP', 'AV', 'LED', 'PA', 'DJ', 'MC', 'TV', 'HDMI', 'VGA', 'WC', 'DSTV', 'HD', 'KES', 'KSH',
]);

// Turn a human label into a safe identifier (a-z, 0-9, underscores) — used so
// non-technical admins never have to type raw keys/ids; they're derived from labels.
export function slugify(input = '', { max = 60 } = {}) {
    return String(input)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')   // non-alphanumerics → underscore
        .replace(/^_+|_+$/g, '')        // trim leading/trailing underscores
        .slice(0, max)
        .replace(/_+$/g, '');           // tidy any trailing underscore left by the slice
}

export function titleCase(input = '') {
    const str = String(input);
    if (!str) return str;

    // Keep whitespace runs intact; title-case each word, preserve acronyms.
    return str
        .split(/(\s+)/)
        .map((token) => {
            if (/^\s+$/.test(token) || token === '') return token;

            const letters = token.replace(/[^A-Za-z]/g, '');
            if (letters && ACRONYMS.has(letters.toUpperCase())) {
                return token.toUpperCase();
            }

            // Capitalise the first letter found, lower-case the rest (handles "(disability)").
            return token.toLowerCase().replace(/[a-z]/, (c) => c.toUpperCase());
        })
        .join('');
}
