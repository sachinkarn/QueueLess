require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const http = require("http");

const User = require("./src/models/User");
const Business = require("./src/models/Business");
const Service = require("./src/models/Service");
const Queue = require("./src/models/Queue");

const TEST_DB = "queueless_edge_test";

async function main() {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    throw new Error("MONGODB_URI or JWT_SECRET is missing.");
  }

  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${TEST_DB}`;

  if (uri.pathname !== `/${TEST_DB}`) {
    throw new Error("Database isolation check failed.");
  }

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
      throw new Error("Connected database is not the isolated test database.");
    }

    console.log(`Connected to isolated database: ${TEST_DB}`);

    const app = require("./src/app");
    server = http.createServer(app);

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

    const base = `http://127.0.0.1:${server.address().port}/api/v1`;

    const owner = await User.create({
      name: "Edge Test Owner",
      email: "edge-owner@example.test",
      password: "TemporaryTestPassword123!",
      role: "business_owner"
    });

    const customer = await User.create({
      name: "Edge Test Customer",
      email: "edge-customer@example.test",
      password: "TemporaryTestPassword123!",
      role: "customer"
    });

    const stranger = await User.create({
      name: "Edge Test Stranger",
      email: "edge-stranger@example.test",
      password: "TemporaryTestPassword123!",
      role: "customer"
    });

    const secondOwner = await User.create({
      name: "Second Edge Owner",
      email: "edge-second-owner@example.test",
      password: "TemporaryTestPassword123!",
      role: "business_owner"
    });

    const token = (user) =>
      jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "10m" });

    const ownerToken = token(owner);
    const customerToken = token(customer);
    const strangerToken = token(stranger);
    const secondOwnerToken = token(secondOwner);

    const business = await Business.create({
      name: "Temporary Edge Test Clinic",
      category: "clinic",
      address: "Temporary Test Address",
      city: "Test City",
      phone: "9000000000",
      owner: owner._id,
      isActive: true
    });

    const inactiveBusiness = await Business.create({
      name: "Temporary Inactive Clinic",
      category: "clinic",
      address: "Temporary Test Address",
      city: "Test City",
      phone: "9000000001",
      owner: owner._id,
      isActive: false
    });

    const service = await Service.create({
      business: business._id,
      name: "Temporary Consultation",
      price: 100,
      duration: 15,
      isActive: true
    });

    const inactiveService = await Service.create({
      business: business._id,
      name: "Temporary Inactive Service",
      price: 100,
      duration: 15,
      isActive: false
    });

    const request = async (path, options = {}) => {
      const response = await fetch(`${base}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
          ...options.headers
        },
        body: options.body ? JSON.stringify(options.body) : undefined
      });

      return {
        status: response.status,
        data: await response.json().catch(() => ({}))
      };
    };

    let result;

    result = await request("/businesses", {
      method: "POST",
      token: customerToken,
      body: {
        name: "Unauthorized Business",
        category: "restaurant",
        address: "Temporary Test Address",
        city: "Test City",
        phone: "9000000002"
      }
    });
    check("Customer cannot create a business", result.status === 403, `HTTP ${result.status}`);

    result = await request("/businesses", {
      method: "POST",
      token: ownerToken,
      body: {
        name: "Temporary Test Restaurant",
        category: "restaurant",
        address: "Temporary Test Address",
        city: "Test City",
        phone: "9000000002",
        description: "Temporary restaurant description"
      }
    });
    check(
      "Owner can create a restaurant business",
      result.status === 201 && result.data.business?.category === "restaurant" && String(result.data.business?.owner) === String(owner._id),
      `HTTP ${result.status}`
    );

    result = await request("/services", {
      method: "POST",
      token: customerToken,
      body: { businessId: business._id, name: "Unauthorized Service", price: 100, duration: 15 }
    });
    check("Customer cannot create a service", result.status === 403, `HTTP ${result.status}`);

    result = await request("/services/my", { token: ownerToken });
    check(
      "Owner can list services across owned businesses",
      result.status === 200 && result.data.services?.some((item) => String(item._id) === String(service._id)),
      `HTTP ${result.status}`
    );

    result = await request(`/services/${service._id}/active`, {
      method: "PATCH",
      token: customerToken,
      body: { isActive: false }
    });
    check("Customer cannot change service status", result.status === 403, `HTTP ${result.status}`);

    result = await request("/services/not-a-valid-id/active", {
      method: "PATCH",
      token: ownerToken,
      body: { isActive: false }
    });
    check("Invalid service status ID rejected", result.status === 400, `HTTP ${result.status}`);

    result = await request(`/services/${service._id}/active`, {
      method: "PATCH",
      token: secondOwnerToken,
      body: { isActive: false }
    });
    check("Other owner cannot change service status", result.status === 404, `HTTP ${result.status}`);

    result = await request(`/services/${service._id}/active`, {
      method: "PATCH",
      token: ownerToken,
      body: { isActive: false }
    });
    check("Owning business owner can deactivate service", result.status === 200 && result.data.service?.isActive === false, `HTTP ${result.status}`);

    result = await request(`/services/${service._id}/active`, {
      method: "PATCH",
      token: ownerToken,
      body: { isActive: true }
    });
    check("Owning business owner can reactivate service", result.status === 200 && result.data.service?.isActive === true, `HTTP ${result.status}`);

    result = await request("/queue/book", {
      method: "POST",
      body: {}
    });
    check("Unauthenticated booking rejected", result.status === 401, `HTTP ${result.status}`);

    result = await request("/queue/book", {
      method: "POST",
      token: customerToken,
      body: {}
    });
    check("Missing booking fields rejected", result.status === 400, `HTTP ${result.status}`);

    result = await request("/queue/book", {
      method: "POST",
      token: ownerToken,
      body: { businessId: business._id, serviceId: service._id }
    });
    check("Non-customer booking rejected", result.status === 403, `HTTP ${result.status}`);

    result = await request("/queue/book", {
      method: "POST",
      token: customerToken,
      body: { businessId: inactiveBusiness._id, serviceId: service._id }
    });
    check("Inactive business booking rejected", result.status >= 400, `HTTP ${result.status}`);

    result = await request("/queue/book", {
      method: "POST",
      token: customerToken,
      body: { businessId: business._id, serviceId: inactiveService._id }
    });
    check("Inactive service booking rejected", result.status >= 400, `HTTP ${result.status}`);

    result = await request("/queue/book", {
      method: "POST",
      token: customerToken,
      body: { businessId: business._id, serviceId: new mongoose.Types.ObjectId() }
    });
    check("Unavailable service booking rejected", result.status >= 400, `HTTP ${result.status}`);

    result = await request("/queue/not-a-valid-id/status", {
      token: customerToken
    });
    check("Invalid booking ID rejected", result.status === 400, `HTTP ${result.status}`);

    result = await request("/queue/not-a-valid-id/call-next", {
      method: "POST",
      token: ownerToken
    });
    check("Invalid queue ID rejected", result.status === 400, `HTTP ${result.status}`);

    const queue = await Queue.create({
      business: business._id,
      service: service._id,
      queueDate: "2099-01-01",
      averageServiceDuration: 15,
      lastTokenNumber: 0,
      isActive: true
    });

    result = await request(`/queue/${queue._id}/start`, {
      method: "POST",
      token: ownerToken
    });
    check("Start without active customer rejected", result.status === 409, `HTTP ${result.status}`);

    result = await request(`/queue/${queue._id}/complete`, {
      method: "POST",
      token: ownerToken
    });
    check("Complete without active customer rejected", result.status === 409, `HTTP ${result.status}`);

    console.log("\n--- Edge Case Summary ---");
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
  if (mongoose.connection.readyState === 1 &&
      mongoose.connection.name === TEST_DB) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    console.log("Isolated test database cleaned after failure.");
  }
  process.exitCode = 1;
});
