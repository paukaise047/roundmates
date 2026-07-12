import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Scrolls the window back to the top whenever the route (pathname) changes.
export default function ScrollToTop() {
  // `useLocation` gives the current URL; `pathname` is just the path part.
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
