import { useState, useEffect, useCallback } from "react";
import { BACKEND_URL } from "../config";
import { UserContext } from "../hooks/userHooks";

// Wrap this around the part of the app that needs user data.
// It fetches /api/users/me once and shares the result with all children.
export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  // Three-way flag, because "not logged in" and "logged in but email not
  // verified" need different redirects:
  //   true  → verified session (user object is loaded)
  //   false → logged in but not verified yet
  //   null  → not logged in (or we don't know yet)
  const [isVerified, setIsVerified] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      setLoading(true);
      try {
        const userRes = await fetch(`${BACKEND_URL}/users/me`, {
          credentials: "include",
        });

        // The backend is the source of truth on reload: 200 = verified,
        // 403 = logged in but unverified, 401/anything else = logged out.
        if (userRes.status === 200) {
          const userContent = await userRes.json();
          setUser(userContent);
          setIsVerified(true);
        } else if (userRes.status === 403) {
          setUser(null);
          setIsVerified(false);
        } else {
          setUser(null);
          setIsVerified(null);
        }
      } catch {
        // Network error — treat as logged out.
        setUser(null);
        setIsVerified(null);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, [refresh]);

  const refreshUser = useCallback(() => {
    setRefresh((r) => r + 1);
  }, []);

  // Reset to the logged-out state right away, without waiting for a refetch.
  // Used after logging out so guards see "no session" on the very next render
  // instead of the stale logged-in state.
  const clearUser = useCallback(() => {
    setUser(null);
    setIsVerified(null);
  }, []);

  return (
    <UserContext.Provider
      value={{
        user: user,
        refreshUser: refreshUser,
        clearUser: clearUser,
        loading: loading,
        isVerified: isVerified,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}
