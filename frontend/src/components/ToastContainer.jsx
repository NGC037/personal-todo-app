export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-region" aria-label="Notifications">
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            className={`toast toast-${toast.type || 'info'}`}
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
          >
            <span className="toast-message">{toast.message}</span>
            <div className="toast-controls">
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  className="toast-action"
                  onClick={() => {
                    onDismiss(toast.id);
                    toast.onAction();
                  }}
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                className="toast-close"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
              >
                &times;
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
