const express = require("express");
const cors = require("cors");
const scanRoutes = require("./routes/scanRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "CyberTrace Backend API",
    timestamp: new Date().toISOString()
  });
});

app.use("/api/scans", scanRoutes);

module.exports = app;