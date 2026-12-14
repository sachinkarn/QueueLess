const mongoose = require("mongoose");
const Service = require("../models/Service");
const Business = require("../models/Business");

// Create a service for an owned business
const createService = async (req, res) => {
  try {
    const { businessId, name, description, price, duration } = req.body;

    if (!businessId || !name || price === undefined || duration === undefined) {
      return res.status(400).json({
        success: false,
        message: "Business ID, name, price and duration are required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(businessId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid business ID"
      });
    }

    if (!Number.isFinite(Number(price)) || Number(price) < 0) {
      return res.status(400).json({
        success: false,
        message: "Price must be a valid non-negative number"
      });
    }

    if (!Number.isInteger(Number(duration)) || Number(duration) < 1) {
      return res.status(400).json({
        success: false,
        message: "Duration must be a positive whole number of minutes"
      });
    }


    const business = await Business.findOne({
      _id: businessId,
      owner: req.user._id,
      isActive: true
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found or you are not its owner"
      });
    }

    const service = await Service.create({
      business: business._id,
      name,
      description,
      price: Number(price),
      duration: Number(duration)
    });

    return res.status(201).json({
      success: true,
      message: "Service created successfully",
      service
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create service"
    });
  }
};

const setServiceActive = async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { isActive } = req.body;

    if (!mongoose.Types.ObjectId.isValid(serviceId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID"
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean"
      });
    }

    const businessIds = await Business.find({ owner: req.user._id }).distinct("_id");
    const service = await Service.findOneAndUpdate(
      { _id: serviceId, business: { $in: businessIds } },
      { $set: { isActive } },
      { returnDocument: "after", runValidators: true }
    );

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found for a business you own"
      });
    }

    return res.status(200).json({
      success: true,
      message: `Service ${isActive ? "activated" : "deactivated"} successfully`,
      service
    });
  } catch (error) {
    console.error("Update service status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update service status"
    });
  }
};

// Publicly list active services for a business
const getBusinessServices = async (req, res) => {
  try {

    if (!mongoose.Types.ObjectId.isValid(req.params.businessId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid business ID"
      });
    }

    const business = await Business.findOne({
      _id: req.params.businessId,
      isActive: true
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found"
      });
    }

    const services = await Service.find({
      business: business._id,
      isActive: true
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: services.length,
      services
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch services"
    });
  }
};

// List services belonging to the logged-in owner
const getMyServices = async (req, res) => {
  try {
    const businesses = await Business.find({
      owner: req.user._id
    }).select("_id");

    const businessIds = businesses.map((business) => business._id);

    const services = await Service.find({
      business: { $in: businessIds }
    })
      .populate("business", "name city")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: services.length,
      services
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch your services"
    });
  }
};

module.exports = {
  createService,
  setServiceActive,
  getBusinessServices,
  getMyServices
};
