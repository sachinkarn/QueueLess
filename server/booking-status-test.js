require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");

const User = require("./src/models/User");
const Business = require("./src/models/Business");
const Service = require("./src/models/Service");
const Queue = require("./src/models/Queue");
const Booking = require("./src/models/Booking");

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

    await new Promise((resolve) =>
      server.listen(0, "127.0.0.1", resolve)
    );

    const base = `http://127.0.0.1:${server.address().port}/api/v1`;

    const owner = await User.create({
      name: "Status Test Owner",
      email: "status-owner@example.test",
      password: "TemporaryTestPassword123!",
      role: "business_owner"
    });

    const customer = await User.create({
      name: "Status Test Customer",
      email: "status-customer@example.test",
      password: "TemporaryTestPassword123!",
      role: "customer"
    });

    const stranger = await User.create({
      name: "Status Test Stranger",
      email: "status-stranger@example.test",
      password: "TemporaryTestPassword123!",
      role: "customer"
    });

    const makeToken = (user) =>
      jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
        expiresIn: "10m"
      });

    const customerToken = makeToken(customer);
    const strangerToken = makeToken(stranger);

    const business = await Business.create({
      name: "Temporary Status Test Clinic",
      category: "clinic",
      address: "Temporary Test Address",
      city: "Test City",
      phone: "9000000000",
      owner: owner._id,
      isActive: true
    });

    const service = await Service.create({
      business: business._id,
      name: "Temporary Consultation",
      description: "Temporary test service",
      price: 100,
      duration: 15,
      isActive: true
    });

    const queue = await Queue.create({
      business: business._id,
      service: service._id,
      queueDate: "2099-01-01",
      averageServiceDuration: 15,
      lastTokenNumber: 2,
      isActive: true
    });

    const earlierBooking = await Booking.create({
      queue: queue._id,
      business: business._id,
      service: service._id,
      customer: stranger._id,
      tokenNumber: 1,
      status: "WAITING",
      checkInToken: "status-test-token-1",
      checkedInAt: new Date("2099-01-01T09:00:00.000Z")
    });

    const targetBooking = await Booking.create({
      queue: queue._id,
      business: business._id,
      service: service._id,
      customer: customer._id,
      tokenNumber: 2,
      status: "WAITING",
      checkInToken: "status-test-token-2",
      checkedInAt: new Date("2099-01-01T09:15:00.000Z")
    });

    const request = async (bookingId, token) => {
      const headers = {};

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(
        `${base}/queue/${bookingId}/status`,
        { headers }
      );

      return {
        status: response.status,
        body: await response.json()
      };
    };

    let result = await request(targetBooking._id);
    check(
      "Unauthenticated request rejected",
      result.status === 401,
      `HTTP ${result.status}`
    );

    result = await request("not-a-valid-id", customerToken);
    check(
      "Invalid booking ID rejected",
      result.status === 400,
      `HTTP ${result.status}`
    );

    result = await request(targetBooking._id, customerToken);
    check(
      "Customer retrieves own booking",
      result.status === 200,
      `HTTP ${result.status}`
    );

    check(
      "Correct booking status returned",
      result.body.booking?.status === "WAITING"
    );

    check(
      "Correct token number returned",
      result.body.booking?.tokenNumber === 2
    );

    check(
      "Business and service details returned",
      result.body.booking?.business === business.name &&
      result.body.booking?.service === service.name
    );

    check(
      "One customer ahead calculated",
      result.body.queue?.customersAhead === 1
    );

    check(
      "Estimated waiting time calculated",
      result.body.queue?.estimatedWaitMinutes === 15
    );

    result = await request(targetBooking._id, strangerToken);
    check(
      "Other customer cannot access booking",
      result.status === 404,
      `HTTP ${result.status}`
    );

    console.log("\n--- Booking Status Test Summary ---");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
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

main().catch(async (error) => {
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
