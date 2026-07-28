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

## Stripe CLI (local premium checkout)

Premium checkout relies on Stripe webhooks. When you run the frontend and
backend directly (`npm run dev`), Stripe cannot reach your local backend, so you
need the [Stripe CLI](https://docs.stripe.com/stripe-cli) to forward webhook
events to it.

```bash
# One-time: install (macOS) and sign in
brew install stripe/stripe-cli/stripe
stripe login

# Forward Stripe webhook events to the local backend (leave this running)
stripe listen --forward-to http://localhost:8080/api/payments/webhook
```

`stripe listen` prints a webhook signing secret (`whsec_…`) on startup. The
backend uses it to verify events — see `STRIPE_WEBHOOK_SECRET` in the backend's
`src/config.js`. Keep this process running alongside the dev server while testing
checkout.

> If you use Docker Compose (below), you don't need to run the CLI yourself — the
> `stripe` service already does this for you.

## Docker Compose (full local stack)

`docker-compose.yml` brings up the whole local stack with one command: the built
frontend (nginx), the backend, and the Stripe CLI forwarding webhooks. MongoDB
is **not** a service — the app connects out to MongoDB Atlas.

It assumes the **Backend** repo is checked out next to this one:

```
SEBA/
├── Frontend/   <- this repo (docker-compose.yml lives here)
└── Backend/
```

```bash
# Build and start everything
docker compose up --build

# Stop and remove the containers
docker compose down
```

| Service    | Host address            | Notes                                         |
| ---------- | ----------------------- | --------------------------------------------- |
| `frontend` | http://localhost:5173   | nginx serves the built app (container port 80) |
| `backend`  | http://localhost:8080   | the Express API                               |
| `stripe`   | —                       | Stripe CLI forwarding webhooks to `backend`   |

The Stripe CLI's `--api-key` must match the test key in the backend's
`src/config.js`. If you change it there, update it in `docker-compose.yml` too and
re-derive the webhook secret.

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
