import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import fileUpload from "express-fileupload";

import { FRONTEND_URL, MONGODB_URI, PORT } from "./config.js";
import { swaggerSpec } from "./swagger.js";
import gameRoutes from "./routes/gameRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import stripeRoutes from "./routes/stripeRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import statsRoutes from "./routes/statsRoutes.js";
import roundRoutes from "./routes/roundRoutes.js";
import roundConfirmationRoutes from "./routes/roundConfirmationRoutes.js";
import friendRoutes from "./routes/friendRoutes.js";
import leaderboardRoutes from "./routes/leaderboardRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import { handleStripeWebhook } from "./webhooks/stripeWebhooks.js";

const app = express();

// Tell browsers to trust the Content-Type we send and not "sniff" the bytes to
// guess a different type. This stops an uploaded file that is really HTML from
// being rendered as a page (a stored-XSS trick) when the profile-picture
// endpoint serves it. One header, applied to every response.
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});

app.use(
  cors({
    origin: "http://localhost:5173", // the Vite dev server
    credentials: true, // allow the session cookie to be sent
  }),
);

app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  handleStripeWebhook,
);

// Middleware, die es deinem Server erlaubt, JSON-Daten zu empfangen (sehr wichtig für React!)
app.use(express.json());
// Cap uploads at 5 MB so a huge file isn't fully read into memory.
// abortOnLimit makes the request fail at the limit instead of silently truncating.
app.use(
  fileUpload({ limits: { fileSize: 5 * 1024 * 1024 }, abortOnLimit: true }),
);
app.use(cors({ origin: FRONTEND_URL, credentials: true }));

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/settings/", settingsRoutes);
app.use("/api/payments/", stripeRoutes);
app.use("/api/games", gameRoutes);
app.use("/api/users", userRoutes);
app.use("/api/users", statsRoutes);
app.use("/api/friends", friendRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/reports", reportRoutes);
// Nested under /api/games/:gameId/rounds so the controller can read gameId.
app.use("/api/games/:gameId/rounds", roundRoutes);
app.use("/api/rounds", roundConfirmationRoutes);

// Interactive API docs at http://localhost:8080/api-docs
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Connect to the database first, then start the server.
async function start() {
  try {
    await mongoose.connect(MONGODB_URI, { minPoolSize: 5, maxPoolSize: 10 });
    console.log("Connected to MongoDB");
    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error.message);
    process.exit(1);
  }
}

start();
