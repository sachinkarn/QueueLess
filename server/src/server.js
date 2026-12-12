require("dotenv").config();

const http = require("http");
const app = require("./app");
const connectDB = require("./config/db");
const { initializeSocket } = require("./sockets/socket");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  const httpServer = http.createServer(app);

  initializeSocket(httpServer);

  httpServer.listen(PORT, () => {
    console.log(`QueueLess server running on port ${PORT}`);
    console.log("Socket.IO initialized successfully");
  });
};

startServer().catch((error) => {
  console.error("Failed to start QueueLess server:", error);
  process.exit(1);
});
