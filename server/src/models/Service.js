const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true
    },
    name: {
      type: String,
      required: [true, "Service name is required"],
      trim: true,
      maxlength: 100
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ""
    },
    price: {
      type: Number,
      required: [true, "Service price is required"],
      min: 0
    },
    duration: {
      type: Number,
      required: [true, "Service duration is required"],
      min: 1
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

serviceSchema.index({ business: 1, name: 1 });

module.exports = mongoose.model("Service", serviceSchema);

