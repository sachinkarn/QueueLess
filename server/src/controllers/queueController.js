const mongoose = require("mongoose");
const QRCode = require("qrcode");

const {
  createQueueBooking,
  checkInQueueBooking,
  cancelQueueBooking
} = require("../services/queueService");

const {
  checkInStaffBooking
} = require("../services/staffCheckInService");

const createBooking = async (req, res) => {
  try {
    const { businessId, serviceId } = req.body;

    if (!businessId || !serviceId) {
      return res.status(400).json({
        success: false,
        message: "Business ID and service ID are required"
      });
    }

    if (
      !mongoose.isValidObjectId(businessId) ||
      !mongoose.isValidObjectId(serviceId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid business ID or service ID"
      });
    }

    if (req.user.role !== "customer") {
      return res.status(403).json({
        success: false,
        message: "Only customers can book queue tokens"
      });
    }

    const { booking, queue, checkInToken } = await createQueueBooking({
      businessId,
      serviceId,
      customerId: req.user._id
    });

    const qrCode = await QRCode.toDataURL(checkInToken);

    const bookingData = booking.toObject();
    delete bookingData.checkInToken;

    return res.status(201).json({
      success: true,
      message: "Queue token booked successfully",
      booking: bookingData,
      queue: {
        id: queue._id,
        queueDate: queue.queueDate
      },
      qrCode
    });
  } catch (error) {
    console.error("Create booking error:", error.message);

    let statusCode = 500;
    let message = "Failed to create booking";

    if (
      error.message === "Business not found or inactive" ||
      error.message === "Service not found or inactive for this business"
    ) {
      statusCode = 404;
      message = error.message;
    } else if (
      error.message === "Queue is unavailable" ||
      error.message === "Unable to allocate queue token" ||
      error.message === "Customer already has an active booking for this queue"
    ) {
      statusCode = 409;
      message = error.message;
    } else if (error.name === "ValidationError") {
      statusCode = 400;
      message = "Invalid booking data";
    } else if (error.code === 11000) {
      statusCode = 409;
      message = "Duplicate booking data";
    }

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};

const checkInBooking = async (req, res) => {
  try {
    const { checkInToken } = req.body;

    if (!checkInToken || typeof checkInToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "QR check-in token is required"
      });
    }

    if (req.user.role !== "customer") {
      return res.status(403).json({
        success: false,
        message: "Only customers can check in"
      });
    }

    const booking = await checkInQueueBooking({
      checkInToken,
      customerId: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: "Physical check-in successful",
      booking
    });
  } catch (error) {
    console.error("QR check-in error:", error.message);

    return res.status(400).json({
      success: false,
      message: error.message || "QR check-in failed"
    });
  }
};

const cancelBooking = async (req, res) => {
  const { bookingId } = req.params;

  if (!mongoose.isValidObjectId(bookingId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking ID"
    });
  }

  try {
    const booking = await cancelQueueBooking({
      bookingId,
      customerId: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      booking: {
        id: booking._id,
        tokenNumber: booking.tokenNumber,
        status: booking.status
      }
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    if (statusCode >= 500) {
      console.error("Cancel booking error:", error.message);
    }

    return res.status(statusCode).json({
      success: false,
      message: statusCode >= 500 ? "Unable to cancel booking" : error.message
    });
  }
};

const staffCheckInBooking = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { checkInToken } = req.body;

    if (!mongoose.isValidObjectId(businessId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid business ID"
      });
    }

    if (
      typeof checkInToken !== "string" ||
      !checkInToken.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "QR check-in token is required"
      });
    }

    const booking = await checkInStaffBooking({
      checkInToken: checkInToken.trim(),
      businessId,
      user: req.user
    });

    return res.status(200).json({
      success: true,
      message: "Customer checked in successfully",
      booking: {
        id: booking._id,
        tokenNumber: booking.tokenNumber,
        status: booking.status,
        checkedInAt: booking.checkedInAt,
        queue: booking.queue,
        business: booking.business,
        service: booking.service
      }
    });
  } catch (error) {
    console.error("Staff check-in error:", error.message);

    const statusCode = error.message.includes("not authorized") ? 403 : 400;

    return res.status(statusCode).json({
      success: false,
      message: error.message || "Staff check-in failed"
    });
  }
};

module.exports = {
  createBooking,
  checkInBooking,
  cancelBooking,
  staffCheckInBooking
};
