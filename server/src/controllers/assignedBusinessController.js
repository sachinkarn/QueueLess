const BusinessMember = require("../models/BusinessMember");

const getAssignedBusinesses = async (req, res) => {
  try {
    const memberships = await BusinessMember.find({
      user: req.user._id,
      role: "staff",
      isActive: true
    }).populate({
      path: "business",
      match: { isActive: true },
      select: "name category address city phone"
    });

    const businesses = memberships
      .filter((membership) => membership.business)
      .map((membership) => membership.business);

    return res.status(200).json({
      success: true,
      count: businesses.length,
      businesses
    });
  } catch (error) {
    console.error("Assigned businesses error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch assigned businesses"
    });
  }
};

module.exports = { getAssignedBusinesses };
