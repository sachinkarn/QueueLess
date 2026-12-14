const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Booking = require("../models/Booking");
const Queue = require("../models/Queue");
const Business = require("../models/Business");
const BusinessMember = require("../models/BusinessMember");

let io;

const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        const allowedOrigins = [
          process.env.CLIENT_URL,
          ...(process.env.NODE_ENV !== "production"
            ? ["http://localhost:5173", "http://localhost:5174"]
            : [])
        ].filter(Boolean);

        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS"));
      },
      methods: ["GET", "POST"]
    }
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);

      if (!user) {
        return next(new Error("User no longer exists"));
      }

      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.user._id}`);

    socket.on("queue:join", async (queueId, callback) => {
      try {
        if (typeof queueId !== "string" ||
            !mongoose.isValidObjectId(queueId)) {
          return callback?.({
            success: false,
            message: "Invalid queue ID"
          });
        }

        const queue = await Queue.findOne({
          _id: queueId,
          isActive: true
        });

        if (!queue) {
          return callback?.({
            success: false,
            message: "Queue not found or inactive"
          });
        }

        const business = await Business.findOne({
          _id: queue.business,
          isActive: true
        }).select("_id owner");

        if (!business) {
          return callback?.({
            success: false,
            message: "Queue not found or inactive"
          });
        }

        let authorized = false;

        if (socket.user.role === "customer") {
          const booking = await Booking.exists({
            queue: queue._id,
            customer: socket.user._id,
            status: { $in: ["BOOKED", "WAITING", "CALLED", "SERVING"] }
          });

          authorized = Boolean(booking);
        } else if (socket.user.role === "business_owner") {
          authorized = business.owner.equals(socket.user._id);
        } else if (socket.user.role === "staff") {
          authorized = Boolean(await BusinessMember.exists({
            business: business._id,
            user: socket.user._id,
            role: "staff",
            isActive: true
          }));
        }

        if (!authorized) {
          return callback?.({
            success: false,
            message: "You are not authorized to join this queue"
          });
        }

        const room = `queue:${queue._id}`;
        await socket.join(room);

        return callback?.({
          success: true,
          message: "Joined queue updates"
        });
      } catch (error) {
        console.error("Socket queue join error:", error);

        return callback?.({
          success: false,
          message: "Unable to join queue"
        });
      }
    });

    socket.on("queue:leave", async (queueId, callback) => {
      if (typeof queueId !== "string" ||
          !mongoose.isValidObjectId(queueId)) {
        return callback?.({
          success: false,
          message: "Invalid queue ID"
        });
      }

      try {
        await socket.leave(`queue:${new mongoose.Types.ObjectId(queueId)}`);

        return callback?.({
          success: true,
          message: "Left queue updates"
        });
      } catch (error) {
        console.error("Socket queue leave error:", error);

        return callback?.({
          success: false,
          message: "Unable to leave queue"
        });
      }
    });

    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${socket.user._id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized");
  }

  return io;
};

module.exports = {
  initializeSocket,
  getIO
};

