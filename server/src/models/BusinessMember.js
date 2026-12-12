const mongoose = require("mongoose");

const businessMemberSchema = new mongoose.Schema(
  {
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    role: {
      type: String,
      enum: ["staff"],
      default: "staff",
      required: true
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

businessMemberSchema.index(
  { business: 1, user: 1 },
  { unique: true }
);

module.exports = mongoose.model("BusinessMember", businessMemberSchema);
