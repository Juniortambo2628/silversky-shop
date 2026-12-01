import InputError from './InputError';
import InputLabel from './InputLabel';

export default function FormField({ label, name, type = 'text', error, className = '', ...props }) {
    return (
        <div className={className}>
            {label && <InputLabel htmlFor={name} value={label} />}
            <input
                id={name}
                name={name}
                type={type}
                className={
                    `mt-1 block w-full border-gray-300 rounded-lg shadow-sm
                    focus:border-[var(--brand-blue)] focus:ring-[var(--brand-blue)]
                    ${error ? 'border-red-300' : ''}`
                }
                {...props}
            />
            <InputError message={error} className="mt-2" />
        </div>
    );
}
