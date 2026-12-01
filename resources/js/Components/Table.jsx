export default function Table({ className = '', children, ...props }) {
    return (
        <div className="overflow-x-auto">
            <table className={`w-full ${className}`} {...props}>
                {children}
            </table>
        </div>
    );
}

export function TableHead({ children }) {
    return (
        <thead className="bg-gray-50">{children}</thead>
    );
}

export function TableBody({ children }) {
    return (
        <tbody className="divide-y divide-gray-200">{children}</tbody>
    );
}

export function TableRow({ className = '', children, ...props }) {
    return (
        <tr className={`hover:bg-gray-50 ${className}`} {...props}>
            {children}
        </tr>
    );
}

export function TableCell({ className = '', children, ...props }) {
    return (
        <td className={`px-6 py-4 whitespace-nowrap text-sm ${className}`} {...props}>
            {children}
        </td>
    );
}

export function TableHeader({ className = '', children, ...props }) {
    return (
        <th className={`px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${className}`} {...props}>
            {children}
        </th>
    );
}
