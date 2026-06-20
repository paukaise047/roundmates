import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors'
import swaggerUi from 'swagger-ui-express';
import fileUpload from 'express-fileupload';

import { FRONTEND_URL, MONGODB_URI, PORT } from './config.js';
import { swaggerSpec } from './swagger.js';
import gameRoutes from './routes/gameRoutes.js';
import authRoutes from './routes/authRoutes.js'
import userRoutes from './routes/userRoutes.js'
import statsRoutes from './routes/statsRoutes.js'
import roundRoutes from './routes/roundRoutes.js'
import roundConfirmationRoutes from './routes/roundConfirmationRoutes.js'
import friendRoutes from './routes/friendRoutes.js'

const app = express();

// Middleware, die es deinem Server erlaubt, JSON-Daten zu empfangen (sehr wichtig für React!)
app.use(express.json());
app.use(fileUpload())
app.use(cors({origin: FRONTEND_URL, credentials: true}))

// API routes
app.use('/api/auth', authRoutes)
app.use('/api/games', gameRoutes);
app.use('/api/users', userRoutes);
app.use('/api/users', statsRoutes);
app.use('/api/friends', friendRoutes);
// Nested under /api/games/:gameId/rounds so the controller can read gameId.
app.use('/api/games/:gameId/rounds', roundRoutes);
app.use('/api/rounds', roundConfirmationRoutes);

// Interactive API docs at http://localhost:8080/api-docs
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Connect to the database first, then start the server.
async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error.message);
    process.exit(1);
  }
}

start();
