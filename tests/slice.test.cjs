const test = require("node:test");
const assert = require("node:assert/strict");

// Read-only perimeter checks. The disposable e2e suite tests writes and isolation.
const base = process.env.TEST_API_URL || "http://localhost:10000/api/v1";
test("First Slice endpoints require authentication", async () => {
  for (const path of ["/companies", "/outlets", "/veg-mini", "/users"]) {
    assert.equal((await fetch(base + path)).status, 401);
  }
});

test("unapproved order workflows are unavailable by default", async () => {
  for (const path of ["/orders", "/kitchen/tickets"]) {
    assert.equal((await fetch(base + path)).status, 404);
  }
});
