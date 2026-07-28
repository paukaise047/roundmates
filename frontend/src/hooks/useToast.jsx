import { createContext, useContext } from 'react'

// Context that holds the function for showing a toast. Components call
// useToast() to get showToast(message, ok) instead of managing their own popup.
// The ToastProvider component (in components/ToastProvider.jsx) fills in the
// value; it lives in its own file so this hook file exports no component, which
// keeps Vite's Fast Refresh happy.
export const ToastContext = createContext(null)

// Hook for components to get the showToast function.
export function useToast() {
  return useContext(ToastContext)
}
