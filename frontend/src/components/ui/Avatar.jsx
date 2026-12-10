function getInitials(name = '') {
    const cleaned = String(name).trim();

    if (!cleaned) return '?';

    const parts = cleaned.split(/[\s_#-]+/).filter(Boolean);

    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }

    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Avatar({ name = '', size = 'md', tone = 'primary', className = '' }) {
    return (
        <span
            className={`avatar avatar--${size} avatar--${tone} ${className}`.trim()}
            aria-hidden="true"
        >
            {getInitials(name)}
        </span>
    );
}
