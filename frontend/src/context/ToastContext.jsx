import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import ToastContainer from '../components/ToastContainer';

const ToastContext = createContext(null);

const DEFAULT_DURATION_MS = 4000;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'info', durationOrOptions = DEFAULT_DURATION_MS, maybeOptions = {}) => {
      if (!message) return null;

      let duration = DEFAULT_DURATION_MS;
      let options = maybeOptions;
      if (typeof durationOrOptions === 'object' && durationOrOptions !== null) {
        options = durationOrOptions;
        duration = options.duration ?? DEFAULT_DURATION_MS;
      } else if (typeof durationOrOptions === 'number') {
        duration = durationOrOptions;
      }

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const toastItem = {
        id,
        message,
        type,
        actionLabel: options?.actionLabel || null,
        onAction: typeof options?.onAction === 'function' ? options.onAction : null,
      };

      setToasts((prev) => [...prev.slice(-3), toastItem]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((toast) => toast.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      showToast,
      dismissToast,
      success: (msg, durationOrOptions, options) =>
        showToast(msg, 'success', durationOrOptions, options),
      error: (msg, durationOrOptions, options) =>
        showToast(msg, 'error', durationOrOptions, options),
      info: (msg, durationOrOptions, options) =>
        showToast(msg, 'info', durationOrOptions, options),
    }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
