import { useEffect } from "react"
import { useLocation } from "react-router-dom"

// Scrolls the window back to the top whenever the route (pathname) changes.
// React Router keeps the old scroll position by default, so after navigating
// from a long page to a short one you can end up scrolled past the navbar.
export default function ScrollToTop() {
    // `useLocation` gives the current URL; `pathname` is just the path part.
    const { pathname } = useLocation()

    // Run this effect every time `pathname` changes (the dependency array).
    useEffect(() => {
        window.scrollTo(0, 0)
    }, [pathname])

    // This component only runs the effect; it renders nothing.
    return null
}
