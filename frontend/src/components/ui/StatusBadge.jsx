const VARIANT_LABELS = {
    win: 'Win',
    loss: 'Loss',
    draw: 'Draw',
    pending: 'Pending',
    accepted: 'Friends',
    blocked: 'Blocked',
    info: 'Info',
};

export default function StatusBadge({ variant = 'info', children, className = '' }) {
    return (
        <span className={`status-badge status-badge--${variant} ${className}`.trim()}>
            {children ?? VARIANT_LABELS[variant]}
        </span>
    );
}
