// server.js

// === Imports ===
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const sensorRoutes = require("./routes/sensorRoutes");

// === App Initialization ===
const app = express();

// === Middlewares ===
app.use(cors());            // Enables frontend from another system to access backend
app.use(express.json());    // Parses incoming JSON bodies

// === Serve Frontend (STATIC) ===
// IMPORTANT: This must be placed BEFORE Base Route ("/")
app.use(express.static("public"));   // <-- Add this line

// === Base Route ===
app.get("/", (req, res) => {
  // When index.html exists inside /public, this will NOT run anymore
  // because static middleware serves the file automatically.
  res.send("Smart Drainage Backend is Running 🚀");
});

// === API Routes ===
app.use("/api/sensors", sensorRoutes);

// === Server Configuration ===
const PORT = process.env.PORT || 5000;

// ✅ IMPORTANT: Listen on all interfaces (not just localhost)
app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Smart Drainage Backend is running at:`);
  console.log(`   • Local:     http://localhost:${PORT}`);
  console.log(`   • Network:   http://<Your-IP>:${PORT}`);
  console.log(`🚀 Ready to accept requests from other devices on the LAN.`);
});
