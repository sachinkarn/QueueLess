const crypto = require("crypto");
const mongoose = require("mongoose");

const Queue = require("../models/Queue");
const Booking = require("../models/Booking");
const Business = require("../models/Business");
const Service = require("../models/Service");
const publishQueueUpdate = require("../utils/publishQueueUpdate");

const getQueueDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
};

const createQueueBooking = async ({ businessId, serviceId, customerId }) => {
  const business = await Business.findOne({
    _id: businessId,
    isActive: true
  });

  if (!business) {
    throw new Error("Business not found or inactive");
  }

  const service = await Service.findOne({
    _id: serviceId,
    business: business._id,
    isActive: true
  });

  if (!service) {
    throw new Error("Service not found or inactive for this business");
  }

  const queueDate = getQueueDate();

  const queueFilter = {
    business: business._id,
    service: service._id,
    queueDate
  };

  let queue;

  try {
    queue = await Queue.findOneAndUpdate(
      queueFilter,
      {
        $setOnInsert: {
          averageServiceDuration: service.duration,
          isActive: true
        }
      },
      {
        returnDocument: "after",
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true
      }
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    queue = await Queue.findOne(queueFilter);
  }

  if (!queue || !queue.isActive) {
    throw new Error("Queue is unavailable");
  }

  const checkInToken = crypto.randomBytes(32).toString("hex");

  const hashedToken = crypto
    .createHash("sha256")
    .update(checkInToken)
    .digest("hex");

  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const activeBusiness = await Business.findOne({
        _id: business._id,
        isActive: true
      }).session(session);

      if (!activeBusiness) {
        throw new Error("Business not found or inactive");
      }

      const activeService = await Service.findOne({
        _id: service._id,
        business: activeBusiness._id,
        isActive: true
      }).session(session);

      if (!activeService) {
        throw new Error("Service not found or inactive for this business");
      }

      const existingBooking = await Booking.findOne({
        queue: queue._id,
        customer: customerId,
        status: { $in: ["BOOKED", "WAITING", "CALLED", "SERVING"] }
      }).session(session);

      if (existingBooking) {
        throw new Error("Customer already has an active booking for this queue");
      }

      const updatedQueue = await Queue.findOneAndUpdate(
        {
          _id: queue._id,
          isActive: true
        },
        {
          $inc: { lastTokenNumber: 1 }
        },
        {
          returnDocument: "after",
          runValidators: true,
          session
        }
      );

      if (!updatedQueue) {
        throw new Error("Unable to allocate queue token");
      }

      const booking = new Booking({
        queue: updatedQueue._id,
        business: activeBusiness._id,
        service: activeService._id,
        customer: customerId,
        tokenNumber: updatedQueue.lastTokenNumber,
        checkInToken: hashedToken,
        status: "BOOKED"
      });

      await booking.save({ session });

      result = {
        booking,
        queue: updatedQueue,
        checkInToken
      };
    });
  } finally {
    await session.endSession();
  }

  if (!result) {
    throw new Error("Booking transaction could not be completed");
  }

  return result;
};

const checkInQueueBooking = async ({ checkInToken, customerId }) => {
  const hashedToken = crypto
    .createHash("sha256")
    .update(checkInToken)
    .digest("hex");

  const booking = await Booking.findOneAndUpdate(
    {
      checkInToken: hashedToken,
      customer: customerId,
      status: "BOOKED",
      checkedInAt: null
    },
    {
      $set: {
        status: "WAITING",
        checkedInAt: new Date()
      }
    },
    {
      returnDocument: "after",
      runValidators: true
    }
  );

  if (!booking) {
    throw new Error("Invalid, already used, or unauthorized QR token");
  }

  return booking;
};

const cancelQueueBooking = async ({ bookingId, customerId }) => {
  const booking = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      customer: customerId,
      status: { $in: ["BOOKED", "WAITING"] }
    },
    {
      $set: { status: "CANCELLED" }
    },
    {
      returnDocument: "after",
      runValidators: true
    }
  );

  if (!booking) {
    const existingBooking = await Booking.findOne({
      _id: bookingId,
      customer: customerId
    }).select("status");

    const error = new Error(
      !existingBooking
        ? "Booking not found"
        : existingBooking.status === "COMPLETED"
          ? "Completed bookings cannot be cancelled"
          : `Booking cannot be cancelled while ${existingBooking.status}`
    );
    error.statusCode = existingBooking ? 409 : 404;
    throw error;
  }

  publishQueueUpdate(booking.queue);
  return booking;
};

module.exports = {
  createQueueBooking,
  checkInQueueBooking,
  cancelQueueBooking,
  getQueueDate
};
