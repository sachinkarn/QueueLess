const express = require("express");

const {
  createBusiness,
  getBusinesses,
  getMyBusinesses,
  createStaff
} = require("../controllers/businessController");

const {
  getAssignedBusinesses
} = require("../controllers/assignedBusinessController");

const {
  protect,
  requireRole
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", getBusinesses);

router.get(
  "/my/assigned",
  protect,
  requireRole("staff"),
  getAssignedBusinesses
);

router.post(
  "/",
  protect,
  requireRole("business_owner", "admin"),
  createBusiness
);

router.get(
  "/my",
  protect,
  requireRole("business_owner"),
  getMyBusinesses
);

router.post(
  "/:businessId/staff",
  protect,
  requireRole("business_owner"),
  createStaff
);

module.exports = router;
