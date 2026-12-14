require("dotenv").config();

const crypto = require("crypto");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");
const { io } = require("socket.io-client");

const User = require("./src/models/User");
const Business = require("./src/models/Business");
const Service = require("./src/models/Service");
const Queue = require("./src/models/Queue");
const Booking = require("./src/models/Booking");
const { initializeSocket } = require("./src/sockets/socket");
const publishQueueUpdate = require("./src/utils/publishQueueUpdate");

const TEST_DB = "queueless_edge_test";

const joinQueue = (socket, queueId) => new Promise((resolve) => {
  socket.emit("queue:join", String(queueId), resolve);
});

async function connectSocket(url, token) {
  const socket = io(url, {
    auth: { token },
    reconnection: true,
    reconnectionDelay: 100,
    reconnectionDelayMax: 300,
    timeout: 5000
  });

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Socket connect timed out")), 7000);
    socket.once("connect", () => {
      clearTimeout(timeout);
      resolve();
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });

  return socket;
}

async function main() {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    throw new Error("Required test configuration is missing.");
  }

  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${TEST_DB}`;
  let server;
  let ioServer;
  let sockets = [];
  let passed = 0;
  let failed = 0;

  const check = (name, condition, details = "") => {
    if (condition) {
      passed++;
      console.log(`PASS: ${name}${details ? ` (${details})` : ""}`);
    } else {
      failed++;
      console.log(`FAIL: ${name}${details ? ` (${details})` : ""}`);
    }
  };

  try {
    await mongoose.connect(uri.toString());
    if (mongoose.connection.name !== TEST_DB) {
      throw new Error("Database isolation check failed.");
    }

    const owner = await User.create({
      name: "Realtime Test Owner",
      email: "realtime-owner@example.test",
      password: "TemporaryTestPassword123!",
      role: "business_owner"
    });
    const [customer, cancelledCustomer, unrelatedCustomer] = await User.create([
      { name: "Realtime Customer", email: "realtime-customer@example.test", password: "TemporaryTestPassword123!", role: "customer" },
      { name: "Cancelled Customer", email: "realtime-cancelled@example.test", password: "TemporaryTestPassword123!", role: "customer" },
      { name: "Unrelated Customer", email: "realtime-unrelated@example.test", password: "TemporaryTestPassword123!", role: "customer" }
    ]);
    const sign = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "10m" });
    const business = await Business.create({
      name: "Realtime Test Clinic",
      category: "clinic",
      address: "25 Live Queue Road",
      city: "Test City",
      phone: "9000000000",
      owner: owner._id
    });
    const service = await Service.create({
      business: business._id,
      name: "Realtime Consultation",
      price: 100,
      duration: 15
    });
    const queue = await Queue.create({
      business: business._id,
      service: service._id,
      queueDate: "2099-04-03",
      averageServiceDuration: 15,
      lastTokenNumber: 2
    });
    const rawCheckInToken = crypto.randomBytes(32).toString("hex");
    const hashedCheckInToken = crypto.createHash("sha256").update(rawCheckInToken).digest("hex");
    const booking = await Booking.create({
      queue: queue._id,
      business: business._id,
      service: service._id,
      customer: customer._id,
      tokenNumber: 1,
      status: "BOOKED",
      checkInToken: hashedCheckInToken
    });
    await Booking.create({
      queue: queue._id,
      business: business._id,
      service: service._id,
      customer: cancelledCustomer._id,
      tokenNumber: 2,
      status: "CANCELLED",
      checkInToken: "cancelled-realtime-test-token"
    });

    const app = require("./src/app");
    server = http.createServer(app);
    ioServer = initializeSocket(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    const customerSocket = await connectSocket(url, sign(customer));
    sockets.push(customerSocket);

    const customerJoin = await joinQueue(customerSocket, queue._id);
    check("Customer with an active booking can join its queue", customerJoin.success === true);

    const unrelatedSocket = await connectSocket(url, sign(unrelatedCustomer));
    sockets.push(unrelatedSocket);
    const unrelatedJoin = await joinQueue(unrelatedSocket, queue._id);
    check("Customer without a booking cannot join queue", unrelatedJoin.success === false);

    const cancelledSocket = await connectSocket(url, sign(cancelledCustomer));
    sockets.push(cancelledSocket);
    const cancelledJoin = await joinQueue(cancelledSocket, queue._id);
    check("Customer with only a cancelled booking cannot join queue", cancelledJoin.success === false);

    const updatePromise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Queue update timed out")), 7000);
      customerSocket.once("queue:updated", (event) => {
        clearTimeout(timeout);
        resolve(event);
      });
    });
    const base = `${url}/api/v1`;
    const staffCheckIn = await fetch(`${base}/queue/staff-check-in/${business._id}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sign(owner)}`
      },
      body: JSON.stringify({ checkInToken: rawCheckInToken })
    });
    const staffCheckInData = await staffCheckIn.json();
    const event = await updatePromise;
    check("Staff check-in broadcasts a queue update", staffCheckIn.status === 200 && event.queueId === String(queue._id));
    check("Queue event omits other customers' booking details", !Object.hasOwn(event, "booking"));

    const statusResponse = await fetch(`${base}/queue/${booking._id}/status`, {
      headers: { Authorization: `Bearer ${sign(customer)}` }
    });
    const statusData = await statusResponse.json();
    check("Customer can retrieve own updated status", statusResponse.status === 200 && statusData.booking.status === "WAITING");
    check("Check-in event reports the expected customer", staffCheckInData.booking.status === "WAITING");

    let connectionCount = 1;
    let reconnectResolve;
    let reconnectTimer;
    const rejoinedPromise = new Promise((resolve, reject) => {
      reconnectResolve = (response) => {
        clearTimeout(reconnectTimer);
        resolve(response);
      };
      reconnectTimer = setTimeout(() => reject(new Error("Socket reconnect timed out")), 10000);
    });
    customerSocket.on("connect", () => {
      connectionCount++;
      if (connectionCount > 1) {
        joinQueue(customerSocket, queue._id).then(reconnectResolve);
      }
    });

    const activeServerSocket = ioServer.sockets.sockets.get(customerSocket.id);
    activeServerSocket.conn.transport.close();
    const reconnectJoin = await rejoinedPromise;
    check("Socket reconnects and rejoins the authorized queue", reconnectJoin.success === true && connectionCount > 1);

    const reconnectedEvent = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Post-reconnect queue update timed out")), 7000);
      customerSocket.once("queue:updated", (eventData) => {
        clearTimeout(timeout);
        resolve(eventData);
      });
    });
    publishQueueUpdate(queue._id);
    const afterReconnect = await reconnectedEvent;
    check("Reconnected customer receives later queue events", afterReconnect.queueId === String(queue._id));

    console.log(`\nRealtime summary: ${passed} passed, ${failed} failed`);
  } finally {
    for (const socket of sockets) socket.disconnect();
    if (ioServer) await new Promise((resolve) => ioServer.close(resolve));
    else if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState === 1) {
      if (mongoose.connection.name !== TEST_DB) {
        throw new Error("Refusing cleanup: database name mismatch.");
      }
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
      console.log(`Isolated test database cleaned: ${TEST_DB}`);
    }
  }

  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error("Realtime test failed:", error.message);
  process.exitCode = 1;
});
