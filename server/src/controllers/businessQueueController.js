const mongoose = require("mongoose");
const Queue = require("../models/Queue");
const Booking = require("../models/Booking");
const Business = require("../models/Business");
const BusinessMember = require("../models/BusinessMember");

const getToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());

const getBusinessQueueOverview = async (req, res) => {
  try {
    const { businessId } = req.params;

    if (!mongoose.isValidObjectId(businessId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid business ID"
      });
    }

    const business = await Business.findOne({
      _id: businessId,
      isActive: true
    }).select("name category address city");

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found or inactive"
      });
    }

    let authorized = false;

    if (req.user.role === "business_owner") {
      authorized = await Business.exists({
        _id: business._id,
        owner: req.user._id,
        isActive: true
      });
    } else if (req.user.role === "staff") {
      authorized = await BusinessMember.exists({
        business: business._id,
        user: req.user._id,
        role: "staff",
        isActive: true
      });
    }

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this business queue"
      });
    }

    const queues = await Queue.find({
      business: business._id,
      queueDate: getToday(),
      isActive: true
    }).populate("service", "name price duration");

    const queueData = await Promise.all(
      queues.map(async (queue) => {
        const [waitingBookings, activeBooking, totalWaiting] =
          await Promise.all([
            Booking.find({
              queue: queue._id,
              status: "WAITING",
              checkedInAt: { $ne: null }
            })
              .sort({ checkedInAt: 1, tokenNumber: 1 })
              .select("tokenNumber status checkedInAt")
              .populate("customer", "name"),

            queue.activeBooking
              ? Booking.findById(queue.activeBooking)
                  .select("tokenNumber status calledAt startedAt")
                  .populate("customer", "name")
              : null,

            Booking.countDocuments({
              queue: queue._id,
              status: "WAITING",
              checkedInAt: { $ne: null }
            })
          ]);

        return {
          id: queue._id,
          queueDate: queue.queueDate,
          service: queue.service,
          averageServiceDuration: queue.averageServiceDuration,
          lastTokenNumber: queue.lastTokenNumber,
          totalWaiting,
          activeBooking,
          waitingBookings
        };
      })
    );

    return res.status(200).json({
      success: true,
      business,
      date: getToday(),
      queueCount: queueData.length,
      queues: queueData
    });
  } catch (error) {
    console.error("Business queue overview error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve business queue overview"
    });
  }
};

module.exports = { getBusinessQueueOverview };
