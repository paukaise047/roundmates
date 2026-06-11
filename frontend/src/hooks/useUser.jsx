import { createContext, useContext, useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';

// Context that holds the logged-in user's data. Components that need the user
// (AppNav, ProfilePage, etc.) call useUser() instead of fetching /me themselves.
const UserContext = createContext(null);

// Wrap this around the part of the app that needs user data.
// It fetches /api/users/me once and shares the result with all children.
export function UserProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/me`, {
          credentials: 'include',
        });
        if (!response.ok) return;
        const data = await response.json();
        setUser(data);
      } catch {
        // Not logged in or network error — user stays null.
      }
    }
    loadUser();
  }, []);

  return (
    <UserContext.Provider value={user}>
      {children}
    </UserContext.Provider>
  );
}

// Hook for components to read the user. Returns the user object or null.
export function useUser() {
  return useContext(UserContext);
}
