export default function PrimaryButton({ className = '', disabled, children, ...props }) {
    return (
        <button
            {...props}
            className={
                `inline-flex items-center px-4 py-2 bg-[var(--brand-blue)] text-white font-semibold rounded-lg
                hover:bg-[var(--brand-blue-dark)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-blue)] focus:ring-offset-2
                disabled:opacity-50 transition-colors ${className}`
            }
            disabled={disabled}
        >
            {children}
        </button>
    );
}
