const express = require("express");
const router = express.Router();

const {
  createService,
  getBusinessServices,
  getMyServices
} = require("../controllers/serviceController");

const {
  protect,
  requireRole
} = require("../middleware/authMiddleware");

// Owner routes
router.post("/", protect, requireRole("business_owner"), createService);
router.get("/my", protect, requireRole("business_owner"), getMyServices);

// Public route
router.get("/:businessId", getBusinessServices);

module.exports = router;