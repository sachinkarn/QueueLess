const { io } = require("socket.io-client");

const token = process.env.QUEUELESS_TEST_TOKEN;
const queueId = process.env.QUEUELESS_TEST_QUEUE_ID;

if (!token || !queueId) {
  console.error("Missing test token or queue ID environment variables.");
  process.exit(1);
}

const socket = io("http://localhost:5000", {
  auth: { token },
  reconnection: false,
  timeout: 10000
});

const timeout = setTimeout(() => {
  console.error("Timed out waiting for queue:updated");
  socket.disconnect();
  process.exit(1);
}, 60000);

socket.on("connect", () => {
  console.log("Socket connected:", socket.id);

  socket.emit("queue:join", queueId, (response) => {
    console.log("Queue join response:", response);

    if (!response?.success) {
      clearTimeout(timeout);
      socket.disconnect();
      process.exit(1);
    }

    console.log("Listening for queue:updated...");
  });
});

socket.on("queue:updated", (data) => {
  console.log("REAL-TIME EVENT RECEIVED");
  console.log(JSON.stringify(data, null, 2));

  clearTimeout(timeout);
  socket.disconnect();
  process.exit(0);
});

socket.on("connect_error", (error) => {
  console.error("Socket connection failed:", error.message);
  clearTimeout(timeout);
  process.exit(1);
});
