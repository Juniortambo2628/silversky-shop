import { titleCase } from '@/Utils/text';
import Icon from '@/Components/Icon';

/**
 * Shared storefront product card. The image slot is a fixed aspect-square so
 * every card has the same image height regardless of the source image's
 * orientation (portrait or landscape are both centred, no cropping, no size
 * jitter between neighbouring cards). The card itself is a flex column so a
 * grid row's cards stretch to a common height.
 */
export default function ProductCard({ product, className = '' }) {
    return (
        <div className={`group bg-white rounded-2xl border border-gray-200/80 ring-1 ring-black/[0.02] shadow-sm overflow-hidden hover:shadow-lg hover:border-gray-300 hover:-translate-y-0.5 transition-all duration-200 flex flex-col h-full ${className}`}>
            <div className="relative aspect-square bg-gray-50 overflow-hidden shrink-0">
                {product.image ? (
                    <img
                        src={product.image}
                        alt={product.name}
                        className="absolute inset-0 w-full h-full object-contain p-3 group-hover:scale-[1.03] transition-transform duration-300"
                        loading="lazy"
                        style={{ backgroundRepeat: 'no-repeat' }}
                    />
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-gray-300">
                        <Icon name="image" className="w-10 h-10" />
                    </div>
                )}
            </div>
            <div className="p-4 flex flex-col flex-1">
                <h3 className="font-semibold text-gray-800">{titleCase(product.name)}</h3>
                <span className="mt-1 self-start inline-flex items-center rounded-full bg-gray-900/[0.04] backdrop-blur px-2 py-0.5 text-[11px] font-medium tracking-wide text-gray-500 ring-1 ring-gray-900/10 shadow-sm">
                    {product.code}
                </span>
                {product.capacity_note && (
                    <p className="text-xs text-gray-400 mt-1">{product.capacity_note}</p>
                )}
                <div className="mt-auto pt-3 flex items-center justify-between">
                    {product.is_poa ? (
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--brand-blue)] bg-[var(--brand-blue-pale)] rounded-full px-2.5 py-1">
                            <Icon name="chat" className="w-4 h-4" /> Request a quote
                        </span>
                    ) : (
                        <span className="text-lg font-bold text-gray-900">
                            KSh {product.price ? Number(product.price).toLocaleString() : product.price_display || '—'}
                        </span>
                    )}
                    {product.colors && product.colors.length > 0 && (
                        <span className="text-xs text-gray-400">
                            {product.colors.length} color{product.colors.length !== 1 ? 's' : ''}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}
