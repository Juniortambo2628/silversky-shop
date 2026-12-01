import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { Head } from '@inertiajs/react';

export default function Terms({ clauses = [], acknowledgement = '' }) {
    return (
        <>
            <Head title="Terms & Conditions - Silversky Events" />

            <div className="bg-[var(--brand-blue)] text-white py-8">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                    <h1 className="text-2xl sm:text-3xl font-bold">Terms &amp; Conditions</h1>
                    <p className="mt-1 text-blue-100">
                        The terms that apply to every Silversky Events quote and order.
                    </p>
                </div>
            </div>

            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
                    <ol className="space-y-5">
                        {clauses.map((clause, i) => (
                            <li key={i} className="flex gap-4">
                                <span className="flex-shrink-0 h-7 w-7 rounded-full bg-[var(--brand-blue-pale)] text-[var(--brand-blue)] text-sm font-semibold flex items-center justify-center">
                                    {i + 1}
                                </span>
                                <p className="text-sm leading-relaxed text-gray-700">{clause}</p>
                            </li>
                        ))}
                    </ol>

                    {acknowledgement && (
                        <p className="mt-8 pt-6 border-t border-gray-100 text-sm font-medium text-gray-900">
                            {acknowledgement}
                        </p>
                    )}
                </div>

                <p className="mt-4 text-xs text-gray-400">
                    Questions about these terms? Email{' '}
                    <a href="mailto:info@silverskyevents.com" className="text-[var(--brand-blue)] hover:underline">
                        info@silverskyevents.com
                    </a>{' '}
                    or call +254 731 001 723.
                </p>
            </div>
        </>
    );
}

// Persistent layout: keeps the storefront chrome mounted across navigations.
Terms.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
