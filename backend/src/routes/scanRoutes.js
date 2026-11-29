const express = require("express");
const router = express.Router();
const { startScan, getScanById } = require("../controllers/scanController");

router.post("/", startScan);
router.get("/:scanId", getScanById);

module.exports = router;