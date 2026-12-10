export default function EmptyState({
    image,
    title = 'Nothing here yet',
    description,
    action,
    className = '',
}) {
    return (
        <div className={`feedback-state feedback-state--empty ${className}`.trim()}>
            {image && <img className="feedback-state__image" src={image} alt="" aria-hidden="true" />}
            <h3 className="feedback-state__title">{title}</h3>
            {description && <p className="feedback-state__message">{description}</p>}
            {action && <div className="feedback-state__action-wrap">{action}</div>}
        </div>
    );
}
