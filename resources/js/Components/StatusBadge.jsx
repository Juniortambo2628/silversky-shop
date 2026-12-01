const statusConfig = {
    'Pending':     { bg: 'bg-yellow-100',  text: 'text-yellow-800' },
    'Approved':    { bg: 'bg-green-100',   text: 'text-green-800' },
    'Invoiced':    { bg: 'bg-blue-100',    text: 'text-blue-800' },
    'Fulfilled':   { bg: 'bg-[#E8F6FC]',   text: 'text-[#17ACE3]' },
    'Cancelled':   { bg: 'bg-red-100',     text: 'text-red-800' },
    'Unverified':  { bg: 'bg-gray-100',    text: 'text-gray-600' },
};

export default function StatusBadge({ status, className = '' }) {
    const config = statusConfig[status] || { bg: 'bg-gray-100', text: 'text-gray-800' };

    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text} ${className}`}>
            {status}
        </span>
    );
}
