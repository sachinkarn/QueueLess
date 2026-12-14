require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");
const { PNG } = require("pngjs");
const jsQR = require("jsqr");

const User = require("./src/models/User");
const Business = require("./src/models/Business");
const Service = require("./src/models/Service");
const { initializeSocket } = require("./src/sockets/socket");
const TEST_DB = "queueless_edge_test";

async function main() {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    throw new Error("Required test configuration is missing.");
  }

  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${TEST_DB}`;
  let server;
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

    const app = require("./src/app");
    server = http.createServer(app);
    initializeSocket(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/v1`;

    const owner = await User.create({
      name: "Cancellation Test Owner",
      email: "cancel-owner@example.test",
      password: "TemporaryTestPassword123!",
      role: "business_owner"
    });
    const customers = await User.create([
      { name: "First Customer", email: "cancel-first@example.test", password: "TemporaryTestPassword123!", role: "customer" },
      { name: "Second Customer", email: "cancel-second@example.test", password: "TemporaryTestPassword123!", role: "customer" },
      { name: "Third Customer", email: "cancel-third@example.test", password: "TemporaryTestPassword123!", role: "customer" },
      { name: "Other Customer", email: "cancel-other@example.test", password: "TemporaryTestPassword123!", role: "customer" }
    ]);
    const makeToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "10m" });
    const ownerToken = makeToken(owner);
    const customerTokens = customers.map(makeToken);
    const business = await Business.create({
      name: "Cancellation Test Clinic",
      category: "clinic",
      address: "10 Queue Road",
      city: "Test City",
      phone: "9000000000",
      owner: owner._id
    });
    const service = await Service.create({
      business: business._id,
      name: "Consultation",
      price: 100,
      duration: 15
    });

    const request = async (path, options = {}) => {
      const response = await fetch(`${base}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
        },
        body: options.body ? JSON.stringify(options.body) : undefined
      });
      return { status: response.status, data: await response.json().catch(() => ({})) };
    };

    const bookings = [];
    for (const customerToken of customerTokens.slice(0, 3)) {
      const result = await request("/queue/book", {
        method: "POST",
        token: customerToken,
        body: { businessId: business._id, serviceId: service._id }
      });
      bookings.push(result);
    }
    check("Customers create three queue bookings", bookings.every((item) => item.status === 201));

    const decodeQr = (dataUrl) => {
      const image = PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64"));
      return jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data;
    };

    for (let index = 0; index < 3; index++) {
      const checkInToken = decodeQr(bookings[index].data.qrCode);
      const checkedIn = await request(`/queue/staff-check-in/${business._id}`, {
        method: "POST",
        token: ownerToken,
        body: { checkInToken }
      });
      check(`Customer ${index + 1} enters waiting queue`, checkedIn.status === 200 && checkedIn.data.booking.status === "WAITING");
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
    const bookedBeforeCheckIn = await request("/queue/book", {
      method: "POST",
      token: customerTokens[3],
      body: { businessId: business._id, serviceId: service._id }
    });
    check("Additional customer receives a booked ticket", bookedBeforeCheckIn.status === 201);

    const firstBookingId = bookings[0].data.booking._id;
    const secondBookingId = bookings[1].data.booking._id;
    let result = await request(`/queue/${firstBookingId}/cancel`, {
      method: "POST",
      token: customerTokens[1]
    });
    check("Another customer cannot cancel this booking", result.status === 404);

    result = await request("/queue/not-a-valid-id/cancel", {
      method: "POST",
      token: customerTokens[0]
    });
    check("Invalid cancellation ID is rejected", result.status === 400);

    result = await request(`/queue/${firstBookingId}/cancel`, {
      method: "POST",
      token: customerTokens[0]
    });
    check("Waiting customer can cancel booking", result.status === 200 && result.data.booking.status === "CANCELLED");

    result = await request(`/queue/${secondBookingId}/status`, { token: customerTokens[1] });
    check(
      "Cancelled booking is excluded from queue position",
      result.status === 200 && result.data.queue.customersAhead === 0 && result.data.queue.estimatedWaitMinutes === 0
    );

    const queueId = bookings[1].data.queue.id;
    result = await request(`/queue/${queueId}/call-next`, { method: "POST", token: ownerToken });
    check("Queue can call the next eligible customer", result.status === 200 && result.data.booking.status === "CALLED");

    result = await request(`/queue/${secondBookingId}/cancel`, {
      method: "POST",
      token: customerTokens[1]
    });
    check("Called booking cannot be cancelled", result.status === 409);

    await request(`/queue/${queueId}/start`, { method: "POST", token: ownerToken });
    await request(`/queue/${queueId}/complete`, { method: "POST", token: ownerToken });
    result = await request(`/queue/${secondBookingId}/cancel`, {
      method: "POST",
      token: customerTokens[1]
    });
    check("Completed booking cannot be cancelled", result.status === 409);

    result = await request(`/queue/${bookedBeforeCheckIn.data.booking._id}/cancel`, {
      method: "POST",
      token: customerTokens[3]
    });
    check("Booked customer can cancel before check-in", result.status === 200 && result.data.booking.status === "CANCELLED");

    result = await request(`/queue/${firstBookingId}/status`, { token: customerTokens[0] });
    check("Cancelled status is persisted", result.status === 200 && result.data.booking.status === "CANCELLED");

    console.log(`\nCancellation summary: ${passed} passed, ${failed} failed`);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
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
  console.error("Cancellation test failed:", error.message);
  process.exitCode = 1;
});
