import AdminLayout from '@/Layouts/AdminLayout';
import Modal from '@/Components/Modal';
import { Head, useForm, usePage, router } from '@inertiajs/react';
import { useState, useEffect } from 'react';

const fieldCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

export default function UsersIndex({ users = [], roles = {}, currentUserId = 0 }) {
    const { flash } = usePage().props;
    const [editing, setEditing] = useState(null);

    const roleEntries = Object.entries(roles);
    const emailOf = (u) => u.email || u.username;

    const addForm = useForm({ display_name: '', username: '', password: '', role: 'order_manager' });
    const submitAdd = (e) => {
        e.preventDefault();
        addForm.post('/admin/users', { preserveScroll: true, onSuccess: () => addForm.reset() });
    };

    const toggleActive = (u) => {
        router.post(`/admin/users/${u.id}/toggle-active`, {}, { preserveScroll: true });
    };

    return (
        <AdminLayout title="Users">
            <Head title="Users - Silversky Admin" />

            {flash?.success && <div className="mb-6 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">{flash.success}</div>}
            {flash?.error && <div className="mb-6 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{flash.error}</div>}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Users table */}
                <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200">
                        <h2 className="text-lg font-semibold text-gray-800">Admin users</h2>
                        <p className="text-sm text-gray-500">{users.length} account{users.length === 1 ? '' : 's'}</p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    {['Name', 'Email', 'Role', 'Status', ''].map((h, i) => (
                                        <th key={i} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {users.map((u) => (
                                    <tr key={u.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 text-sm text-gray-900">
                                            {u.display_name}
                                            {u.id === currentUserId && <span className="ml-2 text-xs text-gray-400">(you)</span>}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-600">{emailOf(u)}</td>
                                        <td className="px-4 py-3 text-sm text-gray-600">{roles[u.role] || u.role}</td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${u.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                                                {u.active ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <button onClick={() => setEditing(u)} className="text-[var(--brand-blue)] hover:underline text-sm font-medium mr-3">Edit</button>
                                            {u.id !== currentUserId && (
                                                <button onClick={() => toggleActive(u)} className={`text-sm font-medium ${u.active ? 'text-red-600 hover:text-red-700' : 'text-green-600 hover:text-green-700'}`}>
                                                    {u.active ? 'Deactivate' : 'Activate'}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Add user */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 h-fit">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4">Add user</h2>
                    <form onSubmit={submitAdd} className="space-y-4">
                        <div>
                            <label className={labelCls}>Display name</label>
                            <input type="text" value={addForm.data.display_name} onChange={(e) => addForm.setData('display_name', e.target.value)} className={fieldCls} />
                            {addForm.errors.display_name && <p className="mt-1 text-sm text-red-600">{addForm.errors.display_name}</p>}
                        </div>
                        <div>
                            <label className={labelCls}>Email</label>
                            <input type="email" value={addForm.data.username} onChange={(e) => addForm.setData('username', e.target.value)} className={fieldCls} />
                            {addForm.errors.username && <p className="mt-1 text-sm text-red-600">{addForm.errors.username}</p>}
                        </div>
                        <div>
                            <label className={labelCls}>Password</label>
                            <input type="password" value={addForm.data.password} onChange={(e) => addForm.setData('password', e.target.value)} className={fieldCls} autoComplete="new-password" />
                            {addForm.errors.password && <p className="mt-1 text-sm text-red-600">{addForm.errors.password}</p>}
                        </div>
                        <div>
                            <label className={labelCls}>Role</label>
                            <select value={addForm.data.role} onChange={(e) => addForm.setData('role', e.target.value)} className={fieldCls}>
                                {roleEntries.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                            </select>
                        </div>
                        <button type="submit" disabled={addForm.processing} className="w-full px-4 py-2.5 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                            {addForm.processing ? 'Adding…' : 'Add user'}
                        </button>
                    </form>
                </div>
            </div>

            <EditUserModal
                user={editing}
                roles={roleEntries}
                isSelf={editing?.id === currentUserId}
                emailOf={emailOf}
                onClose={() => setEditing(null)}
            />
        </AdminLayout>
    );
}

function EditUserModal({ user, roles, isSelf, emailOf, onClose }) {
    const form = useForm({ display_name: '', email: '', role: 'order_manager', active: true, new_password: '' });

    useEffect(() => {
        if (user) {
            form.setData({
                display_name: user.display_name || '',
                email: emailOf(user) || '',
                role: user.role || 'order_manager',
                active: !!user.active,
                new_password: '',
            });
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    if (!user) return null;

    const submit = (e) => {
        e.preventDefault();
        form.post(`/admin/users/${user.id}/edit`, { preserveScroll: true, onSuccess: () => onClose() });
    };

    return (
        <Modal show={!!user} onClose={onClose} title={`Edit ${user.display_name}`} maxWidth="lg">
            <form onSubmit={submit} className="space-y-4">
                <div>
                    <label className={labelCls}>Display name</label>
                    <input type="text" value={form.data.display_name} onChange={(e) => form.setData('display_name', e.target.value)} className={fieldCls} />
                    {form.errors.display_name && <p className="mt-1 text-sm text-red-600">{form.errors.display_name}</p>}
                </div>
                <div>
                    <label className={labelCls}>Email</label>
                    <input type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} className={fieldCls} />
                    {form.errors.email && <p className="mt-1 text-sm text-red-600">{form.errors.email}</p>}
                </div>
                <div>
                    <label className={labelCls}>Role</label>
                    <select value={form.data.role} onChange={(e) => form.setData('role', e.target.value)} className={fieldCls}>
                        {roles.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>New password <span className="text-gray-400 font-normal">(leave blank to keep)</span></label>
                    <input type="password" value={form.data.new_password} onChange={(e) => form.setData('new_password', e.target.value)} className={fieldCls} autoComplete="new-password" />
                    {form.errors.new_password && <p className="mt-1 text-sm text-red-600">{form.errors.new_password}</p>}
                </div>
                <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={form.data.active} onChange={(e) => form.setData('active', e.target.checked)} disabled={isSelf} className="rounded text-[var(--brand-blue)] focus:ring-[var(--brand-blue)]" />
                    Active {isSelf && <span className="text-xs text-gray-400">(you can't deactivate yourself)</span>}
                </label>
                {form.errors.active && <p className="text-sm text-red-600">{form.errors.active}</p>}
                <div className="flex gap-3 pt-2">
                    <button type="submit" disabled={form.processing} className="px-5 py-2 bg-[var(--brand-blue)] text-white rounded-lg font-semibold hover:bg-[var(--brand-blue-dark)] disabled:opacity-60">
                        {form.processing ? 'Saving…' : 'Save'}
                    </button>
                    <button type="button" onClick={onClose} className="px-5 py-2 text-sm text-gray-500 hover:text-gray-700">Cancel</button>
                </div>
            </form>
        </Modal>
    );
}
