import express from 'express';
import mongoose from 'mongoose';
import { MONGODB_URI, PORT } from './config.js';

const app = express();

// Middleware, die es deinem Server erlaubt, JSON-Daten zu empfangen (sehr wichtig für React!)
app.use(express.json());

// Eine einfache Route zum Testen
app.get('/', (req, res) => {
  res.send('Hello from Express!');
});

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
