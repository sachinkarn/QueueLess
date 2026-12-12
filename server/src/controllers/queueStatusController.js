const mongoose = require("mongoose");
const Booking = require("../models/Booking");

const getBookingStatus = async (req, res) => {
  try {
    const { bookingId } = req.params;

    if (!mongoose.isValidObjectId(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      customer: req.user._id
    }).populate("business service queue");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    let customersAhead = 0;
    let estimatedWaitMinutes = null;

    if (booking.status === "WAITING" && booking.checkedInAt) {
      customersAhead = await Booking.countDocuments({
        queue: booking.queue._id,
        status: "WAITING",
        checkedInAt: { $lt: booking.checkedInAt }
      });

      estimatedWaitMinutes =
        customersAhead * booking.queue.averageServiceDuration;
    } else if (
      booking.status === "CALLED" ||
      booking.status === "SERVING"
    ) {
      estimatedWaitMinutes = 0;
    }

    return res.status(200).json({
      success: true,
      booking: {
        id: booking._id,
        tokenNumber: booking.tokenNumber,
        status: booking.status,
        checkedInAt: booking.checkedInAt,
        business: booking.business.name,
        service: booking.service.name
      },
      queue: {
        customersAhead,
        estimatedWaitMinutes
      }
    });
  } catch (error) {
    console.error("Queue status error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve queue status"
    });
  }
};

module.exports = { getBookingStatus };
