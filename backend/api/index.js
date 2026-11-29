require("dotenv").config();
const app = require("../src/app");

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`CyberTrace API running locally at http://localhost:${PORT}`);
  });
}

module.exports = app;