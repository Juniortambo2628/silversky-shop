import AdminLayout from '@/Layouts/AdminLayout';
import { Head, useForm, usePage } from '@inertiajs/react';

const fieldCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

function Section({ title, description, children }) {
    return (
        <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
            {description && <p className="text-sm text-gray-500 mb-4">{description}</p>}
            <div className={description ? '' : 'mt-4'}>{children}</div>
        </section>
    );
}

export default function AdminProfile({ profile = {}, readonly = false }) {
    const { flash, errors } = usePage().props;

    const details = useForm({ action: 'profile', display_name: profile.display_name || '', email: profile.email || '' });
    const password = useForm({ action: 'password', current_password: '', new_password: '', confirm_password: '' });

    const saveDetails = (e) => { e.preventDefault(); details.post('/admin/profile', { preserveScroll: true }); };
    const savePassword = (e) => {
        e.preventDefault();
        password.post('/admin/profile', { preserveScroll: true, onSuccess: () => password.reset() });
    };

    return (
        <AdminLayout title="My Account" subtitle={`${profile.role || 'admin'} · ${profile.username || ''}`}>
            <Head title="My Account - Silversky Admin" />

            {flash?.success && (
                <div className="mb-6 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>
            )}
            {errors?.profile && (
                <div className="mb-6 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{errors.profile}</div>
            )}

            <div className="space-y-6 max-w-2xl">
                <Section title="Account details" description={readonly ? 'This account is read-only.' : 'Update your name and sign-in email.'}>
                    <form onSubmit={saveDetails} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={labelCls}>Display name</label>
                            <input className={fieldCls} value={details.data.display_name}
                                onChange={(e) => details.setData('display_name', e.target.value)} disabled={readonly} />
                        </div>
                        <div>
                            <label className={labelCls}>Email</label>
                            <input type="email" className={fieldCls} value={details.data.email}
                                onChange={(e) => details.setData('email', e.target.value)} disabled={readonly} />
                        </div>
                        {!readonly && (
                            <div className="sm:col-span-2">
                                <button type="submit" disabled={details.processing}
                                    className="px-5 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                                    {details.processing ? 'Saving…' : 'Save details'}
                                </button>
                            </div>
                        )}
                    </form>
                </Section>

                {!readonly && (
                    <Section title="Change password" description="Enter your current password, then a new one.">
                        <form onSubmit={savePassword} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="sm:col-span-2">
                                <label className={labelCls}>Current password</label>
                                <input type="password" autoComplete="current-password" className={fieldCls}
                                    value={password.data.current_password} onChange={(e) => password.setData('current_password', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>New password</label>
                                <input type="password" autoComplete="new-password" className={fieldCls}
                                    value={password.data.new_password} onChange={(e) => password.setData('new_password', e.target.value)} />
                            </div>
                            <div>
                                <label className={labelCls}>Confirm new password</label>
                                <input type="password" autoComplete="new-password" className={fieldCls}
                                    value={password.data.confirm_password} onChange={(e) => password.setData('confirm_password', e.target.value)} />
                            </div>
                            <div className="sm:col-span-2">
                                <button type="submit" disabled={password.processing}
                                    className="px-5 py-2 bg-[var(--brand-blue)] text-white rounded-lg text-sm font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                                    {password.processing ? 'Updating…' : 'Update password'}
                                </button>
                            </div>
                        </form>
                    </Section>
                )}
            </div>
        </AdminLayout>
    );
}
