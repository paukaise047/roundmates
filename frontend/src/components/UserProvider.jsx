import { useState, useEffect } from "react";
import { API_BASE_URL } from "../config";
import { UserContext } from "../hooks/userHooks";

// Wrap this around the part of the app that needs user data.
// It fetches /api/users/me once and shares the result with all children.
export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      try {
        const userRes = fetch(`${API_BASE_URL}/api/users/me`, {
          credentials: "include",
        });

        if (!userRes.ok) return;
        const userContent = await userRes.json();
        setUser(userContent);
      } catch {
        // Not logged in or network error — user stays null.
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, [refresh]);

  const refreshUser = () => {
    setRefresh(refresh + 1);
  };

  return (
    <UserContext.Provider
      value={{
        user: user,
        refreshUser: refreshUser,
        loading: loading,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}
