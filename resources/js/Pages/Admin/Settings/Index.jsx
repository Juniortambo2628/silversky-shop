import AdminLayout from '@/Layouts/AdminLayout';
import { Head, useForm, usePage } from '@inertiajs/react';

const fieldCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

function Section({ title, description, children }) {
    return (
        <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
            {description && <p className="text-sm text-gray-500 mb-4">{description}</p>}
            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${description ? '' : 'mt-4'}`}>{children}</div>
        </section>
    );
}

function Field({ label, name, form, type = 'text', full = false, placeholder = '', help = '' }) {
    return (
        <div className={full ? 'sm:col-span-2' : ''}>
            <label className={labelCls}>{label}</label>
            <input
                type={type}
                value={form.data[name] ?? ''}
                onChange={(e) => form.setData(name, e.target.value)}
                className={fieldCls}
                placeholder={placeholder}
                autoComplete={type === 'password' ? 'new-password' : 'off'}
            />
            {help && <p className="mt-1 text-xs text-gray-400">{help}</p>}
            {form.errors[name] && <p className="mt-1 text-sm text-red-600">{form.errors[name]}</p>}
        </div>
    );
}

export default function SettingsPage({ settings = {}, google_secret_set = false, smtp_password_set = false }) {
    const { flash } = usePage().props;

    const form = useForm({
        company_name: settings.company_name || '',
        company_email: settings.company_email || '',
        company_phone: settings.company_phone || '',
        company_whatsapp: settings.company_whatsapp || '',
        company_address: settings.company_address || '',
        company_pin: settings.company_pin || '',
        bank_transfer_details: settings.bank_transfer_details || '',
        bank_charge_warning_text: settings.bank_charge_warning_text || '',
        mpesa_paybill_number: settings.mpesa_paybill_number || '',
        mpesa_account_number: settings.mpesa_account_number || '',
        smtp_host: settings.smtp_host || '',
        smtp_port: settings.smtp_port || '',
        smtp_encryption: settings.smtp_encryption || '',
        smtp_username: settings.smtp_username || settings.gmail_address || '',
        smtp_password: '',
        smtp_from_address: settings.smtp_from_address || '',
        smtp_from_name: settings.smtp_from_name || '',
        admin_notification_email: settings.admin_notification_email || '',
        google_client_id: settings.google_client_id || '',
        google_client_secret: '',
        google_redirect: settings.google_redirect || '',
    });

    const submit = (e) => {
        e.preventDefault();
        form.post('/admin/settings', { preserveScroll: true });
    };

    return (
        <AdminLayout title="Settings">
            <Head title="Settings - Silversky Admin" />

            {flash?.success && (
                <div className="mb-6 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">
                    {flash.success}
                </div>
            )}

            <form onSubmit={submit} className="space-y-6 max-w-4xl">
                <Section title="Company">
                    <Field label="Company name" name="company_name" form={form} />
                    <Field label="Email" name="company_email" form={form} type="email" />
                    <Field label="Phone" name="company_phone" form={form} />
                    <Field label="WhatsApp" name="company_whatsapp" form={form} />
                    <Field label="Address" name="company_address" form={form} full />
                    <Field label="Tax PIN" name="company_pin" form={form} />
                </Section>

                <Section
                    title="M-Pesa (manual payment)"
                    description="Paybill and account shown to customers at checkout. Leave both blank to hide M-Pesa as a payment option until Daraja is set up."
                >
                    <Field label="Paybill number" name="mpesa_paybill_number" form={form} placeholder="e.g. 400200" />
                    <Field label="Account number / format" name="mpesa_account_number" form={form} placeholder="e.g. SSE or order reference" />
                </Section>

                <Section title="Bank transfer">
                    <div className="sm:col-span-2">
                        <label className={labelCls}>Bank transfer details</label>
                        <textarea
                            value={form.data.bank_transfer_details}
                            onChange={(e) => form.setData('bank_transfer_details', e.target.value)}
                            className={fieldCls}
                            rows={4}
                        />
                    </div>
                    <Field label="Bank charge warning" name="bank_charge_warning_text" form={form} full />
                </Section>

                <Section
                    title="Email (SMTP)"
                    description="Used to send order confirmations and invoices. Works with any SMTP server — your cPanel/hosting mailbox, Gmail, or a custom relay. The password is stored securely; leave it blank to keep the current one."
                >
                    <Field label="SMTP host" name="smtp_host" form={form} placeholder="mail.silverskyevents.com" help="cPanel mail server, or smtp.gmail.com for Gmail" />
                    <Field label="SMTP port" name="smtp_port" form={form} placeholder="465" help="465 for SSL, 587 for TLS" />
                    <div>
                        <label className={labelCls}>Encryption</label>
                        <select
                            value={form.data.smtp_encryption}
                            onChange={(e) => form.setData('smtp_encryption', e.target.value)}
                            className={fieldCls}
                        >
                            <option value="">Auto (by port)</option>
                            <option value="ssl">SSL (port 465)</option>
                            <option value="tls">TLS / STARTTLS (port 587)</option>
                            <option value="none">None</option>
                        </select>
                    </div>
                    <Field label="Username" name="smtp_username" form={form} placeholder="orders@silverskyevents.com" help="Usually the full mailbox email address" />
                    <Field
                        label="Password"
                        name="smtp_password"
                        form={form}
                        type="password"
                        placeholder={smtp_password_set ? '•••••••• (unchanged)' : ''}
                        help={smtp_password_set ? 'A password is stored. Leave blank to keep it.' : 'Mailbox password (or Gmail app password)'}
                    />
                    <Field label="From address" name="smtp_from_address" form={form} type="email" placeholder="orders@silverskyevents.com" help="Defaults to the company email / username" />
                    <Field label="From name" name="smtp_from_name" form={form} placeholder="Silversky Events" />
                    <Field label="Admin notification email" name="admin_notification_email" form={form} type="email" full />
                </Section>

                <Section
                    title="Google sign-in (OAuth)"
                    description="Lets customers register and log in with Google. Get these from a Google Cloud OAuth 2.0 Client. Leave the Client ID blank to hide the Google button. The authorized redirect URI must match the one you register with Google."
                >
                    <Field label="Client ID" name="google_client_id" form={form} full placeholder="xxxxxxxx.apps.googleusercontent.com" />
                    <Field
                        label="Client secret"
                        name="google_client_secret"
                        form={form}
                        type="password"
                        placeholder={google_secret_set ? '•••••••• (unchanged)' : ''}
                        help={google_secret_set ? 'A secret is stored. Leave blank to keep it.' : 'Leave blank to keep unchanged'}
                    />
                    <Field label="Redirect URI" name="google_redirect" form={form} placeholder="https://shop.silverskyevents.com/auth/google/callback" help="Defaults to this site's /auth/google/callback if left blank." />
                </Section>

                <div className="flex items-center gap-4">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="px-6 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60"
                    >
                        {form.processing ? 'Saving…' : 'Save settings'}
                    </button>
                    {form.recentlySuccessful && <span className="text-sm text-green-600">Saved.</span>}
                </div>
            </form>
        </AdminLayout>
    );
}
