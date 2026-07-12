# Roundmates MERN Project - Backend

This is the backend repository for roundmates, built using the MERN stack (Node.js, Express).
It exposes a REST API (base path `/api`) for auth, games, rounds, friends, stats,
leaderboards and Stripe payments, backed by MongoDB via Mongoose.

## Prerequisites

Before running the project, ensure you have the following installed:

- [Node.js](https://nodejs.org/) (v14+ recommended)
- [npm](https://www.npmjs.com/) (comes with Node.js)

## Getting Started

Follow these steps to set up and run the backend locally:

### 1. Clone the Repository

If you haven't already, clone this repository to your local machine:

```bash
git clone <repository-url>
cd <backend-folder-name>
```

### 2. Install Dependencies

Run the following command to install all necessary packages specified in `package.json` (such as Express and Nodemon):

```bash
npm install
```

### 3. Run the application with docker

If you want to run the full application with docker, switch to the frontend repo 

### 4. Run the Development Server


To start the backend server with auto-reload enabled (via Nodemon), run:

```bash
npm run dev
```

The server should now be running, typically at `http://localhost:8080` (or the port specified in `index.js`).

### 5. Production Start

If you want to start the server normally without auto-reload:

```bash
npm start
```

## Demo Mode & Timing (for our presentation)

These help us demo the review flow live without waiting for the real 24h timers.

**Demo Mode** (`DEMO_MODE` in `Backend/src/config.js` and `Frontend/src/config.js`,
set both the same). When `true`, in-review games show a **DEMO** button that
skips the review-window wait, so a round resolves (Confirmed/Disputed)
instantly instead of after 24h. Use it to demo confirming results and the
dispute flow in one sitting. Set both back to `false` for production-like behavior.

**If the host enters no results:** 24h after the scheduled start the game is
auto-marked `NoResultsSubmitted`. To see this without waiting a day, lower the
deadline: `NO_RESULTS_DEADLINE_MS` in `src/services/gameProgress.js` (e.g.
`5 * 60 * 1000` for 5 min). The review window itself is `WINDOW_MS` in the same
file. Both are in milliseconds; save and the dev server reloads.

**If a round is disputed and the host does not correct it:** the round sits in
`Disputed` waiting for the host. If they never correct it, after 24h it
auto-resolves on its own —> `Unresolved` (no ELO) if at least 2 players disputed,
otherwise `Confirmed` with the original score. Note: the DEMO button only skips
the review window (Review/Recheck), **not** this correction wait, so to demo
this case lower `WINDOW_MS` in `src/services/gameProgress.js` instead.

## Configuration

There is no `.env` (course rule): all config lives in `src/config.js` as plain
values — MongoDB URI, port, JWT secret, Gmail credentials, and Stripe keys.
Everything runs straight from the repo after `npm install`.

## Project Structure

We follow a layered structure: requests flow **routes → controllers → models**,
with shared logic in services. No database queries in route files.

- `src/index.js` - App entry point; sets up Express, middleware and mounts routes.
- `src/config.js` - Central config (see above).
- `src/routes/` - API endpoints; each file maps URLs to controller functions.
- `src/controllers/` - Request handlers (auth, game, round, friend, stats, stripe, ...).
- `src/models/` - Mongoose schemas, one model per file (User, GameSession, Round, ...).
- `src/services/` - Business logic reused across controllers (ELO, email, game progress, ...).
- `src/middleware/` - Cross-cutting request logic, e.g. auth checks.
- `src/utils/` - Small helpers (input validation, HTML sanitizing).
- `src/webhooks/` - Stripe webhook handling.
- `src/swagger.js` - Swagger/OpenAPI setup; API docs served at `/api-docs`.
- `package.json` - Dependencies and scripts (`dev`, `start`, `lint`).
