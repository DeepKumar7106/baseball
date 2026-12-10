export default function LoadingSpinner({ size = 'md', label = 'Loading', className = '' }) {
    return (
        <span
            className={`spinner spinner--${size} ${className}`.trim()}
            role="status"
            aria-live="polite"
        >
            <span className="spinner__ring" aria-hidden="true" />
            <span className="spinner__label">{label}</span>
        </span>
    );
}
