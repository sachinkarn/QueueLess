const express = require("express");
const router = express.Router();

const {
  createService,
  setServiceActive,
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
router.patch("/:serviceId/active", protect, requireRole("business_owner"), setServiceActive);

// Public route
router.get("/:businessId", getBusinessServices);

module.exports = router;
