import { createContext, useContext } from "react";

export const UserContext = createContext({
  user: null,
  subsscription: null,
  refreshUser: () => {},
});
// Hook for components to read the user. Returns the user object or null.
export function useUser() {
  return useContext(UserContext).user;
}

export function useSubscription() {
  return useContext(UserContext).subscription;
}
export function useRefreshUser() {
  return useContext(UserContext).refreshUser;
}

export function useUserLoading() {
  return useContext(UserContext).loading;
}
