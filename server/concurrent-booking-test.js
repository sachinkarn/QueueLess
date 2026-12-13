require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");

const User = require("./src/models/User");
const Business = require("./src/models/Business");
const Service = require("./src/models/Service");
const Booking = require("./src/models/Booking");
const Queue = require("./src/models/Queue");

const TEST_DB = "queueless_edge_test";

async function main() {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    throw new Error("Required environment configuration is missing.");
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

    console.log(`Connected to isolated database: ${TEST_DB}`);

    const app = require("./src/app");
    server = http.createServer(app);

    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));

    const base = `http://127.0.0.1:${server.address().port}/api/v1`;

    const customer = await User.create({
      name: "Concurrent Test Customer",
      email: "concurrent-customer@example.test",
      password: "TemporaryTestPassword123!",
      role: "customer"
    });

    const owner = await User.create({
      name: "Concurrent Test Owner",
      email: "concurrent-owner@example.test",
      password: "TemporaryTestPassword123!",
      role: "business_owner"
    });

    const token = jwt.sign(
      { id: customer._id },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    );

    const business = await Business.create({
      name: "Concurrent Test Clinic",
      category: "clinic",
      address: "Temporary Test Address",
      city: "Test City",
      phone: "9000000000",
      owner: owner._id,
      isActive: true
    });

    const service = await Service.create({
      business: business._id,
      name: "Concurrent Test Service",
      price: 100,
      duration: 15,
      isActive: true
    });

    const sendBooking = async () => {
      const response = await fetch(`${base}/queue/book`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          businessId: business._id.toString(),
          serviceId: service._id.toString()
        })
      });

      return {
        status: response.status,
        data: await response.json()
      };
    };

    console.log("Sending two simultaneous booking requests...");

    const results = await Promise.all([
      sendBooking(),
      sendBooking()
    ]);

    const statuses = results.map(result => result.status).sort();

    check(
      "Exactly one concurrent request succeeds",
      statuses.filter(status => status === 201).length === 1,
      `HTTP responses: ${results.map(r => r.status).join(", ")}`
    );

    check(
      "Other concurrent request is rejected",
      statuses.filter(status => status === 409).length === 1,
      `HTTP responses: ${results.map(r => r.status).join(", ")}`
    );

    const bookings = await Booking.find({
      customer: customer._id,
      business: business._id,
      status: { $in: ["BOOKED", "WAITING", "CALLED", "SERVING"] }
    });

    check(
      "Only one active booking exists",
      bookings.length === 1,
      `Active bookings: ${bookings.length}`
    );

    const queues = await Queue.find({
      business: business._id,
      service: service._id
    });

    check(
      "Only one queue token was allocated",
      queues.length === 1 && queues[0].lastTokenNumber === 1,
      `Queues: ${queues.length}, last token: ${queues[0]?.lastTokenNumber}`
    );

    console.log("\n--- Test 15 Summary ---");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
  } finally {
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }

    if (mongoose.connection.readyState === 1) {
      if (mongoose.connection.name !== TEST_DB) {
        throw new Error("Refusing cleanup: database name mismatch.");
      }

      await mongoose.connection.dropDatabase();
      console.log(`Isolated test database cleaned: ${TEST_DB}`);
      await mongoose.disconnect();
    }
  }

  if (failed > 0) process.exitCode = 1;
}

main().catch(async error => {
  console.error("Test execution failed:", error.message);

  if (
    mongoose.connection.readyState === 1 &&
    mongoose.connection.name === TEST_DB
  ) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    console.log("Isolated test database cleaned after failure.");
  }

  process.exitCode = 1;
});
