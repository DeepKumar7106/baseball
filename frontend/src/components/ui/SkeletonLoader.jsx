export default function SkeletonLoader({ variant = 'text', count = 3, className = '' }) {
    const items = Array.from({ length: count });

    if (variant === 'profile') {
        return (
            <div className={`skeleton skeleton--profile ${className}`.trim()} aria-hidden="true">
                <div className="skeleton__avatar" />
                <div className="skeleton__lines">
                    <div className="skeleton__line skeleton__line--lg" />
                    <div className="skeleton__line skeleton__line--sm" />
                </div>
            </div>
        );
    }

    if (variant === 'card') {
        return (
            <div className={`skeleton-grid ${className}`.trim()} aria-hidden="true">
                {items.map((_, index) => (
                    <div className="skeleton-card" key={index}>
                        <div className="skeleton__line skeleton__line--lg" />
                        <div className="skeleton__line skeleton__line--md" />
                        <div className="skeleton__line skeleton__line--sm" />
                    </div>
                ))}
            </div>
        );
    }

    if (variant === 'list') {
        return (
            <div className={`skeleton-list ${className}`.trim()} aria-hidden="true">
                {items.map((_, index) => (
                    <div className="skeleton-row" key={index}>
                        <div className="skeleton__avatar skeleton__avatar--sm" />
                        <div className="skeleton__lines">
                            <div className="skeleton__line skeleton__line--md" />
                            <div className="skeleton__line skeleton__line--sm" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className={`skeleton__lines ${className}`.trim()} aria-hidden="true">
            {items.map((_, index) => (
                <div
                    className={`skeleton__line skeleton__line--${index === 0 ? 'lg' : 'md'}`}
                    key={index}
                />
            ))}
        </div>
    );
}
