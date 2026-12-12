
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    queue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Queue",
      required: true
    },
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    tokenNumber: {
      type: Number,
      required: true,
      min: 1
    },
    status: {
      type: String,
      enum: [
        "BOOKED",
        "WAITING",
        "CALLED",
        "SERVING",
        "COMPLETED",
        "SKIPPED",
        "NO_SHOW",
        "CANCELLED"
      ],
      default: "BOOKED"
    },
    checkInToken: {
      type: String,
      required: true,
      unique: true,
      select: false
    },
    checkedInAt: {
      type: Date,
      default: null
    },
    calledAt: {
      type: Date,
      default: null
    },
    startedAt: {
      type: Date,
      default: null
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

bookingSchema.index(
  { queue: 1, tokenNumber: 1 },
  { unique: true }
);

bookingSchema.index({ queue: 1, status: 1, tokenNumber: 1 });
bookingSchema.index({ customer: 1, createdAt: -1 });

module.exports = mongoose.model("Booking", bookingSchema);
