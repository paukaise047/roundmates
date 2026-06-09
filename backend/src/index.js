import express from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { MONGODB_URI, PORT } from './config.js';
import { swaggerSpec } from './swagger.js';
import gameRoutes from './routes/gameRoutes.js';
import authRoutes from './routes/authRoutes.js'

const app = express();

// Middleware, die es deinem Server erlaubt, JSON-Daten zu empfangen (sehr wichtig für React!)
app.use(express.json());

// Eine einfache Route zum Testen
app.get('/', (req, res) => {
  res.send('Hello from Express!');
});

// API routes
app.use('/api/auth', authRoutes)
app.use('/api/games', gameRoutes);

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
