const express = require("express");
const router = express.Router();

const { protect, requireRole } = require("../middleware/authMiddleware");

const {
  createBooking,
  checkInBooking,
  cancelBooking,
  staffCheckInBooking
} = require("../controllers/queueController");

const { getBookingStatus } = require("../controllers/queueStatusController");
const { getBusinessQueueOverview } = require("../controllers/businessQueueController");

const {
  callNext,
  startServing,
  completeService
} = require("../controllers/queueOperationsController");

router.post("/book", protect, createBooking);
router.post("/check-in", protect, checkInBooking);
router.post("/:bookingId/cancel", protect, requireRole("customer"), cancelBooking);

router.post(
  "/staff-check-in/:businessId",
  protect,
  requireRole("staff", "business_owner"),
  staffCheckInBooking
);

router.get(
  "/business-overview/:businessId",
  protect,
  requireRole("staff", "business_owner"),
  getBusinessQueueOverview
);

router.get("/:bookingId/status", protect, getBookingStatus);

router.post(
  "/:queueId/call-next",
  protect,
  requireRole("business_owner", "staff"),
  callNext
);

router.post(
  "/:queueId/start",
  protect,
  requireRole("business_owner", "staff"),
  startServing
);

router.post(
  "/:queueId/complete",
  protect,
  requireRole("business_owner", "staff"),
  completeService
);

module.exports = router;
