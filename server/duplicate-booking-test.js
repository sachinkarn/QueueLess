require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");

const User = require("./src/models/User");
const Business = require("./src/models/Business");
const Service = require("./src/models/Service");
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

    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));

    const base = `http://127.0.0.1:${server.address().port}/api/v1`;

    const owner = await User.create({
      name: "Test Owner",
      email: "duplicate-owner@example.test",
      password: "TemporaryTestPassword123!",
      role: "business_owner"
    });

    const customer = await User.create({
      name: "Test Customer",
      email: "duplicate-customer@example.test",
      password: "TemporaryTestPassword123!",
      role: "customer"
    });

    const secondCustomer = await User.create({
      name: "Second Customer",
      email: "duplicate-second@example.test",
      password: "TemporaryTestPassword123!",
      role: "customer"
    });

    const makeToken = user =>
      jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "10m" });

    const business = await Business.create({
      name: "Duplicate Test Clinic",
      category: "clinic",
      address: "Temporary Test Address",
      city: "Test City",
      phone: "9000000000",
      owner: owner._id,
      isActive: true
    });

    const service = await Service.create({
      business: business._id,
      name: "Test Consultation",
      price: 100,
      duration: 15,
      isActive: true
    });

    const requestBooking = async user => {
      const response = await fetch(`${base}/queue/book`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${makeToken(user)}`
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

    const first = await requestBooking(customer);

    check(
      "First customer booking succeeds",
      first.status === 201,
      `HTTP ${first.status}`
    );

    const duplicate = await requestBooking(customer);

    check(
      "Duplicate active booking rejected",
      duplicate.status === 409,
      `HTTP ${duplicate.status}`
    );

    const other = await requestBooking(secondCustomer);

    check(
      "Different customer can book same queue",
      other.status === 201,
      `HTTP ${other.status}`
    );

    if (first.status === 201 && first.data.booking?._id) {
      await Booking.updateOne(
        { _id: first.data.booking._id },
        { $set: { status: "COMPLETED" } }
      );

      const afterCompletion = await requestBooking(customer);

      check(
        "Customer can book again after completion",
        afterCompletion.status === 201,
        `HTTP ${afterCompletion.status}`
      );
    } else {
      check("Customer can book again after completion", false, "First booking unavailable");
    }

    console.log("\n--- Test 14 Summary ---");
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
