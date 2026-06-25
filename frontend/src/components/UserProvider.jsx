import { useState, useEffect } from "react";
import { API_BASE_URL } from "../config";
import { UserContext } from "../hooks/loginHooks";

// Wrap this around the part of the app that needs user data.
// It fetches /api/users/me once and shares the result with all children.
export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/me`, {
          credentials: "include",
        });
        if (!response.ok) return;
        const data = await response.json();
        setUser(data);
      } catch {
        // Not logged in or network error — user stays null.
      }
    }
    loadUser();
  }, [refresh]);

  const refreshUser = () => {
    setRefresh(refresh + 1);
  };

  return (
    <UserContext.Provider value={{ user: user, refreshUser: refreshUser }}>
      {children}
    </UserContext.Provider>
  );
}
