const LOGOS = {
    standard: '/brand/logo-standard.svg', // grey + blue wordmark, for light backgrounds
    'blue-bg': '/brand/logo-blue-bg.svg', // white wordmark on Silversky Blue, for blue bars
    white: '/brand/logo-white.svg',       // white wordmark, for dark backgrounds
};

export default function ApplicationLogo({ className = '', variant = 'standard' }) {
    return (
        <img
            src={LOGOS[variant] || LOGOS.standard}
            alt="Silversky Events"
            className={className}
        />
    );
}
