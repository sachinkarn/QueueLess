const mongoose = require("mongoose");
const Queue = require("../models/Queue");
const Booking = require("../models/Booking");
const Business = require("../models/Business");
const BusinessMember = require("../models/BusinessMember");
const { getIO } = require("../sockets/socket");

const publishQueueUpdate = (queueId, booking) => {
  try {
    getIO().to(`queue:${queueId}`).emit("queue:updated", {
      queueId: String(queueId),
      booking: {
        id: String(booking._id),
        tokenNumber: booking.tokenNumber,
        status: booking.status,
        calledAt: booking.calledAt,
        startedAt: booking.startedAt,
        completedAt: booking.completedAt
      },
      updatedAt: new Date()
    });
  } catch (error) {
    console.error("Queue update broadcast failed:", error.message);
  }
};

const verifyQueueAccess = async ({ queueId, user, session }) => {
  const queue = await Queue.findOne({
    _id: queueId,
    isActive: true
  }).session(session);

  if (!queue) {
    throw new Error("Queue not found or inactive");
  }

  const business = await Business.findOne({
    _id: queue.business,
    isActive: true
  }).session(session);

  if (!business) {
    throw new Error("Business not found or inactive");
  }

  if (user.role === "business_owner") {
    if (!business.owner.equals(user._id)) {
      throw new Error("You are not authorized to manage this queue");
    }
  } else if (user.role === "staff") {
    const membership = await BusinessMember.findOne({
      business: business._id,
      user: user._id,
      role: "staff",
      isActive: true
    }).session(session);

    if (!membership) {
      throw new Error("You are not authorized to manage this queue");
    }
  } else {
    throw new Error("You are not authorized to manage this queue");
  }

  return queue;
};

const callNextCustomer = async ({ queueId, user }) => {
  const session = await mongoose.startSession();
  let calledBooking = null;

  try {
    await session.withTransaction(async () => {
      const queue = await verifyQueueAccess({
        queueId,
        user,
        session
      });

      if (queue.activeBooking) {
        throw new Error("A customer is already active in this queue");
      }

      const nextBooking = await Booking.findOne({
        queue: queue._id,
        status: "WAITING",
        checkedInAt: { $ne: null }
      })
        .sort({ checkedInAt: 1, tokenNumber: 1 })
        .session(session);

      if (!nextBooking) {
        throw new Error("No checked-in customers are waiting");
      }

      const claimedQueue = await Queue.findOneAndUpdate(
        {
          _id: queue._id,
          isActive: true,
          activeBooking: null
        },
        {
          $set: { activeBooking: nextBooking._id }
        },
        {
          returnDocument: "after",
          session
        }
      );

      if (!claimedQueue) {
        throw new Error("Queue is already being handled. Try again");
      }

      calledBooking = await Booking.findOneAndUpdate(
        {
          _id: nextBooking._id,
          queue: queue._id,
          status: "WAITING"
        },
        {
          $set: {
            status: "CALLED",
            calledAt: new Date()
          }
        },
        {
          returnDocument: "after",
          runValidators: true,
          session
        }
      );

      if (!calledBooking) {
        throw new Error("Unable to call the next customer");
      }
    });

    publishQueueUpdate(queueId, calledBooking);
    return calledBooking;
  } finally {
    await session.endSession();
  }
};

const startServingCustomer = async ({ queueId, user }) => {
  const session = await mongoose.startSession();
  let servingBooking = null;

  try {
    await session.withTransaction(async () => {
      const queue = await verifyQueueAccess({
        queueId,
        user,
        session
      });

      if (!queue.activeBooking) {
        throw new Error("No active customer in this queue");
      }

      servingBooking = await Booking.findOneAndUpdate(
        {
          _id: queue.activeBooking,
          queue: queue._id,
          status: "CALLED"
        },
        {
          $set: {
            status: "SERVING",
            startedAt: new Date()
          }
        },
        {
          returnDocument: "after",
          runValidators: true,
          session
        }
      );

      if (!servingBooking) {
        throw new Error("Active booking is not in CALLED status");
      }
    });

    publishQueueUpdate(queueId, servingBooking);
    return servingBooking;
  } finally {
    await session.endSession();
  }
};

const completeServingCustomer = async ({ queueId, user }) => {
  const session = await mongoose.startSession();
  let completedBooking = null;

  try {
    await session.withTransaction(async () => {
      const queue = await verifyQueueAccess({
        queueId,
        user,
        session
      });

      if (!queue.activeBooking) {
        throw new Error("No active customer in this queue");
      }

      completedBooking = await Booking.findOneAndUpdate(
        {
          _id: queue.activeBooking,
          queue: queue._id,
          status: "SERVING"
        },
        {
          $set: {
            status: "COMPLETED",
            completedAt: new Date()
          }
        },
        {
          returnDocument: "after",
          runValidators: true,
          session
        }
      );

      if (!completedBooking) {
        throw new Error("Active booking is not in SERVING status");
      }

      const releasedQueue = await Queue.findOneAndUpdate(
        {
          _id: queue._id,
          activeBooking: completedBooking._id
        },
        {
          $set: { activeBooking: null }
        },
        {
          returnDocument: "after",
          session
        }
      );

      if (!releasedQueue) {
        throw new Error("Unable to release the active queue slot");
      }
    });

    publishQueueUpdate(queueId, completedBooking);
    return completedBooking;
  } finally {
    await session.endSession();
  }
};

module.exports = {
  callNextCustomer,
  startServingCustomer,
  completeServingCustomer
};
