import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AccountShell from '@/Components/AccountShell';
import { Head } from '@inertiajs/react';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import UpdateProfileInformationForm from './Partials/UpdateProfileInformationForm';
import TwoFactorAuthenticationForm from './Partials/TwoFactorAuthenticationForm';
import PasskeysForm from './Partials/PasskeysForm';

export default function Edit({ mustVerifyEmail, status }) {
    return (
        <>
            <Head title="Profile — Silversky Events" />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <AccountShell active="profile" title="Edit profile" subtitle="Manage your account details and security.">
                    <div className="space-y-6">
                        <section className="rounded-xl border border-gray-200 p-6">
                            <UpdateProfileInformationForm mustVerifyEmail={mustVerifyEmail} status={status} className="max-w-xl" />
                        </section>
                        <section className="rounded-xl border border-gray-200 p-6">
                            <UpdatePasswordForm className="max-w-xl" />
                        </section>
                        <section className="rounded-xl border border-gray-200 p-6">
                            <TwoFactorAuthenticationForm className="max-w-xl" />
                        </section>
                        <section className="rounded-xl border border-gray-200 p-6">
                            <PasskeysForm className="max-w-xl" />
                        </section>
                        <section className="rounded-xl border border-gray-200 p-6">
                            <DeleteUserForm className="max-w-xl" />
                        </section>
                    </div>
                </AccountShell>
            </div>
        </>
    );
}

// Shared storefront chrome — consistent with the rest of the account area.
Edit.layout = (page) => <StorefrontLayout>{page}</StorefrontLayout>;
