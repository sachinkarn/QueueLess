const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

const app = express();
const businessRoutes = require("./routes/businessRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const queueRoutes = require("./routes/queueRoutes");

app.use(helmet());

const allowedOrigins = [
  process.env.CLIENT_URL,
  ...(process.env.NODE_ENV !== "production"
    ? ["http://localhost:5173", "http://localhost:5174"]
    : [])
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    const error = new Error("Origin not allowed by CORS");
    error.status = 403;
    return callback(error);
  }
}));

app.use(express.json());

const authRoutes = require("./routes/authRoutes");

app.use("/api/v1/auth", authRoutes);

app.use("/api/v1/businesses", businessRoutes);
app.use("/api/v1/services", serviceRoutes);
app.use("/api/v1/queue", queueRoutes);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "QueueLess API is running"
  });
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;




