import { useMemo } from 'react';
import Icon from '@/Components/Icon';

const STEPS = [
    { key: 'Pending',   label: 'Pending',   icon: 'clock' },
    { key: 'Approved',  label: 'Approved',  icon: 'check' },
    { key: 'Invoiced',  label: 'Invoiced',  icon: 'document' },
    { key: 'Fulfilled', label: 'Fulfilled', icon: 'check-circle' },
];

const stepStyles = {
    completed: {
        dot: 'w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold bg-[var(--brand-blue)] shadow-md',
        line: 'flex-1 h-1 bg-[var(--brand-blue)] rounded',
        label: 'text-xs font-semibold text-[var(--brand-blue)] mt-2',
    },
    current: {
        dot: 'w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold bg-[var(--brand-blue)] ring-4 ring-[var(--brand-blue)]/20 shadow-lg',
        line: 'flex-1 h-1 bg-gray-200 rounded',
        label: 'text-xs font-bold text-[var(--brand-blue)] mt-2',
    },
    upcoming: {
        dot: 'w-10 h-10 rounded-full flex items-center justify-center text-gray-400 text-sm font-bold bg-gray-100 border-2 border-gray-200',
        line: 'flex-1 h-1 bg-gray-200 rounded',
        label: 'text-xs font-medium text-gray-400 mt-2',
    },
    cancelled: {
        dot: 'w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold bg-red-500 shadow-md',
        line: 'flex-1 h-1 bg-gray-200 rounded',
        label: 'text-xs font-semibold text-red-600 mt-2',
    },
};

export default function OrderStatusTimeline({ status, className = '' }) {
    const isCancelled = status === 'Cancelled';

    const currentIndex = useMemo(() => {
        return STEPS.findIndex(s => s.key === status);
    }, [status]);

    if (isCancelled) {
        return (
            <div className={`flex items-center justify-center py-4 ${className}`}>
                <div className="flex flex-col items-center">
                    <span className={stepStyles.cancelled.dot}><Icon name="close" className="w-5 h-5" /></span>
                    <span className={stepStyles.cancelled.label}>Cancelled</span>
                </div>
            </div>
        );
    }

    return (
        <div className={`py-4 ${className}`}>
            <div className="flex items-center">
                {STEPS.map((step, idx) => {
                    let style;
                    if (idx < currentIndex) {
                        style = stepStyles.completed;
                    } else if (idx === currentIndex) {
                        style = stepStyles.current;
                    } else {
                        style = stepStyles.upcoming;
                    }

                    return (
                        <div key={step.key} className="flex items-center flex-1 last:flex-none">
                            <div className="flex flex-col items-center">
                                <span className={style.dot}>
                                    <Icon name={idx < currentIndex ? 'check' : step.icon} className="w-5 h-5" />
                                </span>
                                <span className={style.label}>{step.label}</span>
                            </div>
                            {idx < STEPS.length - 1 && (
                                <div className={`${idx < currentIndex ? stepStyles.completed.line : stepStyles.upcoming.line} mx-2 self-start mt-5`} />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
