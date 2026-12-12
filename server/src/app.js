const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const app = express();
const businessRoutes = require("./routes/businessRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const queueRoutes = require("./routes/queueRoutes");

app.use(helmet());

app.use(cors({ origin: [process.env.CLIENT_URL, "http://localhost:5173", "http://localhost:5174"].filter(Boolean) }));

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

module.exports = app;




