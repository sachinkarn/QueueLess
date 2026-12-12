const mongoose = require("mongoose");
const {
  callNextCustomer,
  startServingCustomer,
  completeServingCustomer
} = require("../services/queueOperationsService");

const handleQueueAction = async (req, res, action, successMessage) => {
  try {
    const { queueId } = req.params;

    if (!mongoose.isValidObjectId(queueId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid queue ID"
      });
    }

    const booking = await action({
      queueId,
      ownerId: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: successMessage,
      booking: {
        id: booking._id,
        tokenNumber: booking.tokenNumber,
        status: booking.status,
        calledAt: booking.calledAt,
        startedAt: booking.startedAt,
        completedAt: booking.completedAt
      }
    });
  } catch (error) {
    console.error("Queue operation error:", error);

    const message = error.message || "Queue operation failed";

    const statusCode =
      message.includes("authorized") ? 403 :
      message.includes("not found") ? 404 :
      message.includes("No checked-in") ||
      message.includes("already") ||
      message.includes("active customer") ||
      message.includes("Active booking") ? 409 : 500;

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};

const callNext = (req, res) =>
  handleQueueAction(
    req,
    res,
    callNextCustomer,
    "Next customer called successfully"
  );

const startServing = (req, res) =>
  handleQueueAction(
    req,
    res,
    startServingCustomer,
    "Service started successfully"
  );

const completeService = (req, res) =>
  handleQueueAction(
    req,
    res,
    completeServingCustomer,
    "Service completed successfully"
  );

module.exports = {
  callNext,
  startServing,
  completeService
};
