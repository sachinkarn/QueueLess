const mongoose = require("mongoose");

const queueSchema = new mongoose.Schema(
  {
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
    queueDate: {
      type: String,
      required: true
    },
    lastTokenNumber: {
      type: Number,
      default: 0,
      min: 0
    },
    averageServiceDuration: {
      type: Number,
      required: true,
      min: 1
    },
    activeBooking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

queueSchema.index(
  { business: 1, service: 1, queueDate: 1 },
  { unique: true }
);

module.exports = mongoose.model("Queue", queueSchema);
