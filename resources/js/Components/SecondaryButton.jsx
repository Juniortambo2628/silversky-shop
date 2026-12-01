export default function SecondaryButton({ className = '', disabled, children, ...props }) {
    return (
        <button
            {...props}
            className={
                `inline-flex items-center px-4 py-2 bg-gray-200 text-gray-700 font-semibold rounded-lg
                hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2
                disabled:opacity-50 transition-colors ${className}`
            }
            disabled={disabled}
        >
            {children}
        </button>
    );
}
