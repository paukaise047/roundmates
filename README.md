# Roundmates

Roundmates is a web app for organizing casual and ranked (ELO) Roundnet ("Spikeball")
games — host a game at a spot on the map, join open games nearby, enter results,
track stats and leaderboards, and manage a premium subscription.

It was built as a university project (TUM SEBA Master, Team 54) and this repository
combines what were originally two separate GitLab repositories — the frontend and
the backend — into a single monorepo, preserving the full commit history and
authorship of everyone on the team.

## Repository structure

```
.
├── frontend/   # React 19 + Vite client (Mapbox map, Stripe checkout)
└── backend/    # Node.js + Express REST API, MongoDB via Mongoose
```

Each subproject has its own `README.md` with detailed setup instructions.

## Quick start

```bash
# Backend (http://localhost:8080)
cd backend
npm install
npm run dev

# Frontend (http://localhost:5173), in a second terminal
cd frontend
npm install
npm run dev
```

## Configuration & secrets

There is no `.env` file — configuration lives in `src/config.js` in each subproject.
All real credentials (MongoDB URI, JWT secret, Gmail app password, Stripe keys,
Mapbox token) have been **removed from the entire git history** and replaced with
`<PLACEHOLDER>` values before this repository was made public. To run the app,
replace those placeholders in `backend/src/config.js` and `frontend/src/config.js`
with your own values.

## Team

- Helen Vedder
- Joshua Büchs
- Leonard Kuech
- Paul Kaiser
