import { useRef, useState } from "react";
import Toast from "./ui/Toast";
// The context lives in the hooks file next to the useToast hook that reads it.
// We only provide its value here.
import { ToastContext } from "../hooks/useToast";

// Wrap the app once (in App.jsx) so any page can pop a toast. It keeps the one
// current toast in state, renders it in the top-right corner, and clears it
// after 5 seconds.
export function ToastProvider({ children }) {
  // The toast to show, e.g. { id: 1, message: 'Game created', ok: true }, or null.
  const [toast, setToast] = useState(null);
  // Holds the auto-hide timer's id across renders without causing a re-render.
  // useRef is for mutable values we want to keep but not display.
  const timerRef = useRef(null);
  // A counter giving each toast a unique id. Using it as the React `key` makes
  // a new toast remount the Toast element, which replays the fade-in animation
  // even if the previous toast is still on screen.
  const idRef = useRef(0);

  // Show a toast and auto-hide it after 5s. `ok` picks the look: true = green
  // success, false = red error, 'neutral' = plain grey confirmation.
  function showToast(message, ok) {
    // Cancel any previous auto-hide so a new toast gets its full 5 seconds and
    // the old timer can't clear it early.
    clearTimeout(timerRef.current);
    idRef.current += 1;
    setToast({ id: idRef.current, message, ok });
    timerRef.current = setTimeout(() => setToast(null), 5000);
  }

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {/* Render the toast above the page only while one is set. */}
      {toast && <Toast key={toast.id} message={toast.message} ok={toast.ok} />}
    </ToastContext.Provider>
  );
}
