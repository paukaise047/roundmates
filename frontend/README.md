# Frontend

Frontend for the SEBA Master project (Team 54) — the React client for roundmates.
It talks to the backend REST API (base URL set in `src/config.js`).

## Tech Stack

- **JavaScript**
- **React 19** with **React Router** (client-side routing)
- **Vite** (dev server + build)
- **Mapbox GL** (`react-map-gl`) for the spot map
- **Stripe** (`@stripe/react-stripe-js`) for premium checkout
- **lucide-react** for icons

## Getting Started

```bash
# Install dependencies
npm install

# Start the development server (http://localhost:5173)
npm run dev

# Build for production
npm run build
```

The backend must be running as well. The API base URL and the Mapbox token are
configured in `src/config.js` (no `.env`, course rule).

## Project Structure

The whole app lives in `src/`:

```
src/
├── main.jsx        # Entry point: mounts the app and the router
├── App.jsx         # Top-level routes
├── config.js       # API base URL, Mapbox token, DEMO_MODE flag
├── pages/          # One component per route/screen (Games, Friends, ...)
├── components/     # Reusable UI pieces used across pages
├── layouts/        # Shared page shells (e.g. nav + content wrapper)
├── hooks/          # Custom React hooks (shared stateful logic)
├── lib/            # Helpers and API/fetch utilities
├── assets/         # Images and static assets imported by components
└── index.css       # Global styles
```

## Contributing

This repository is maintained by Team 54 as part of the SEBA Master course.
