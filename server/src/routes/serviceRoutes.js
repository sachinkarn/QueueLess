const express = require("express");
const router = express.Router();

const {
  createService,
  getBusinessServices,
  getMyServices
} = require("../controllers/serviceController");

const { protect } = require("../middleware/authMiddleware");

// Owner routes
router.post("/", protect, createService);
router.get("/my", protect, getMyServices);

// Public route
router.get("/:businessId", getBusinessServices);

module.exports = router;

