export default function ErrorState({
    title = 'Something went wrong',
    message = 'We could not load this right now. Please try again.',
    onRetry,
    className = '',
}) {
    return (
        <div className={`feedback-state feedback-state--error ${className}`.trim()} role="alert">
            <span className="feedback-state__icon feedback-state__icon--error" aria-hidden="true">
                <i className="fa-solid fa-triangle-exclamation" />
            </span>
            <h3 className="feedback-state__title">{title}</h3>
            <p className="feedback-state__message">{message}</p>
            {onRetry && (
                <button type="button" className="feedback-state__action" onClick={onRetry}>
                    Try again
                </button>
            )}
        </div>
    );
}
