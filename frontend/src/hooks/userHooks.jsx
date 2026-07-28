import { createContext, useContext } from "react";

export const UserContext = createContext({
  user: null,
  refreshUser: () => {},
});
// Hook for components to read the user. Returns the user object or null.
export function useUser() {
  return useContext(UserContext).user;
}
export function useRefreshUser() {
  return useContext(UserContext).refreshUser;
}

export function useClearUser() {
  return useContext(UserContext).clearUser;
}

export function useUserLoading() {
  return useContext(UserContext).loading;
}

// true = verified, false = logged in but unverified, null = logged out.
export function useIsVerified() {
  return useContext(UserContext).isVerified;
}
