import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ToastContext = createContext(null);
/** Returns notify(message, isError). */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const notify = useCallback((message, isError = false) => setToast({ message, isError }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), toast.isError ? 7000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={notify}>
      {children}
      <div className="toast-area" role="status">
        {toast && <p className={toast.isError ? 'toast toast-error' : 'toast'}>{toast.message}</p>}
      </div>
    </ToastContext>
  );
}
