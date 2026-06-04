const express = require('express');
const app = express();
const port = 3000;

// Middleware, die es deinem Server erlaubt, JSON-Daten zu empfangen (sehr wichtig für React!)
app.use(express.json()); 

// Eine einfache Route zum Testen
app.get('/', (req, res) => {
  res.send('Hello from Express!');
});

// Startet den Server auf Port 3000
app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});