const crypto = require("crypto");

const Booking = require("../models/Booking");
const Business = require("../models/Business");
const BusinessMember = require("../models/BusinessMember");
const publishQueueUpdate = require("../utils/publishQueueUpdate");

const checkInStaffBooking = async ({
  checkInToken,
  businessId,
  user
}) => {
  const business = await Business.findOne({
    _id: businessId,
    isActive: true
  }).select("_id owner");

  if (!business) {
    throw new Error("Business not found or inactive");
  }

  if (user.role === "staff") {
    const membership = await BusinessMember.findOne({
      business: businessId,
      user: user._id,
      role: "staff",
      isActive: true
    });

    if (!membership) {
      throw new Error("You are not authorized for this business");
    }
  } else if (user.role === "business_owner") {
    if (!business.owner.equals(user._id)) {
      throw new Error("You are not authorized for this business");
    }
  } else {
    throw new Error("Only business owners and assigned staff can check in customers");
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(checkInToken)
    .digest("hex");

  const booking = await Booking.findOneAndUpdate(
    {
      checkInToken: hashedToken,
      business: businessId,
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
    throw new Error("Invalid QR code, wrong business, or ticket already checked in");
  }

  publishQueueUpdate(booking.queue);

  return booking;
};

module.exports = { checkInStaffBooking };
