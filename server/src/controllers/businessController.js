const Business = require("../models/Business");
const BusinessMember = require("../models/BusinessMember");
const User = require("../models/User");

const createBusiness = async (req, res) => {
  try {
    const { name, category, description, address, city, phone } = req.body;

    if (
      typeof name !== "string" ||
      typeof category !== "string" ||
      typeof address !== "string" ||
      typeof city !== "string" ||
      typeof phone !== "string" ||
      (description !== undefined && typeof description !== "string") ||
      !name.trim() ||
      !address.trim() ||
      !city.trim() ||
      !phone.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required business details"
      });
    }

    if (!["clinic", "salon", "restaurant"].includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Category must be clinic, salon or restaurant"
      });
    }

    const business = await Business.create({
      name,
      category,
      description,
      address,
      city,
      phone,
      owner: req.user._id
    });

    return res.status(201).json({
      success: true,
      message: "Business created successfully",
      business
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    console.error("Create business error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to create business"
    });
  }
};

const getBusinesses = async (req, res) => {
  try {
    const { category, city } = req.query;
    const filter = { isActive: true };

    if (category) filter.category = category;
    if (city) filter.city = new RegExp(`^${city}$`, "i");

    const businesses = await Business.find(filter)
      .select("-__v")
      .populate("owner", "name");

    return res.status(200).json({
      success: true,
      count: businesses.length,
      businesses
    });
  } catch (error) {
    console.error("Get businesses error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch businesses"
    });
  }
};

const getMyBusinesses = async (req, res) => {
  try {
    const businesses = await Business.find({
      owner: req.user._id
    });

    return res.status(200).json({
      success: true,
      count: businesses.length,
      businesses
    });
  } catch (error) {
    console.error("Get my businesses error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch your businesses"
    });
  }
};

const createStaff = async (req, res) => {
  let createdUser = null;

  try {
    const { businessId } = req.params;
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required"
      });
    }

    if (name.trim().length < 2 || name.trim().length > 60) {
      return res.status(400).json({
        success: false,
        message: "Name must contain 2 to 60 characters"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters"
      });
    }

    const business = await Business.findOne({
      _id: businessId,
      owner: req.user._id
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found or you are not its owner"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered"
      });
    }

    createdUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: "staff"
    });

    await BusinessMember.create({
      business: business._id,
      user: createdUser._id,
      role: "staff"
    });

    return res.status(201).json({
      success: true,
      message: "Staff account created successfully",
      staff: {
        id: createdUser._id,
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
        business: business.name
      }
    });
  } catch (error) {
    if (createdUser) {
      await User.findByIdAndDelete(createdUser._id).catch(() => {});
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This staff account or business membership already exists"
      });
    }

    console.error("Create staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create staff account"
    });
  }
};

module.exports = {
  createBusiness,
  getBusinesses,
  getMyBusinesses,
  createStaff
};
