const { getIO } = require("../sockets/socket");

const publishQueueUpdate = (queueId) => {
  try {
    getIO().to(`queue:${queueId}`).emit("queue:updated", {
      queueId: String(queueId),
      updatedAt: new Date()
    });
  } catch (error) {
    console.error("Queue update broadcast failed:", error.message);
  }
};

module.exports = publishQueueUpdate;
