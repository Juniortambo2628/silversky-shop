import { useState } from 'react';

export default function Modal({ show, onClose, title, children, maxWidth = 'md' }) {
    if (!show) return null;

    // Roomier modals across the app: each tier is a step wider than before.
    const maxWidthClass = {
        sm: 'sm:max-w-md',
        md: 'sm:max-w-xl',
        lg: 'sm:max-w-3xl',
        xl: 'sm:max-w-4xl',
        '2xl': 'sm:max-w-5xl',
        '3xl': 'sm:max-w-6xl',
    }[maxWidth] || 'sm:max-w-xl';

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex min-h-full items-end justify-center px-4 pt-4 pb-20 text-center sm:block sm:p-0">
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={onClose} />
                <span className="hidden sm:inline-block sm:h-screen sm:align-middle">&#8203;</span>
                <div className={`relative inline-block transform overflow-hidden rounded-lg bg-white text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full ${maxWidthClass} sm:align-middle`}>
                    <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                        {title && (
                            <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
                        )}
                        {children}
                    </div>
                    <div className="bg-gray-50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex w-full justify-center rounded-md bg-[var(--brand-blue)] px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[var(--brand-blue-dark)] sm:ml-3 sm:w-auto"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
