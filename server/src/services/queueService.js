const crypto = require("crypto");

const Queue = require("../models/Queue");
const Booking = require("../models/Booking");
const Business = require("../models/Business");
const Service = require("../models/Service");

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
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true
      }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    queue = await Queue.findOne(queueFilter);
  }

  if (!queue || !queue.isActive) {
    throw new Error("Queue is unavailable");
  }

  const updatedQueue = await Queue.findOneAndUpdate(
    { _id: queue._id, isActive: true },
    { $inc: { lastTokenNumber: 1 } },
    { new: true, runValidators: true }
  );

  if (!updatedQueue) {
    throw new Error("Unable to allocate queue token");
  }

  const tokenNumber = updatedQueue.lastTokenNumber;
  const checkInToken = crypto.randomBytes(32).toString("hex");

  const hashedToken = crypto
    .createHash("sha256")
    .update(checkInToken)
    .digest("hex");

  const booking = await Booking.create({
    queue: updatedQueue._id,
    business: business._id,
    service: service._id,
    customer: customerId,
    tokenNumber,
    checkInToken: hashedToken,
    status: "BOOKED"
  });

  return {
    booking,
    queue: updatedQueue,
    checkInToken
  };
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
      new: true,
      runValidators: true
    }
  );

  if (!booking) {
    throw new Error("Invalid, already used, or unauthorized QR token");
  }

  return booking;
};

module.exports = {
  createQueueBooking,
  checkInQueueBooking,
  getQueueDate
};
