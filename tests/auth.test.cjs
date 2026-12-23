const test = require("node:test");
const assert = require("node:assert/strict");

// Read-only authentication checks against a running application.
const base = process.env.TEST_API_URL || "http://localhost:10000/api/v1";
test("authentication rejects missing and invalid credentials", async () => {
  for (const cookie of [undefined, "tableturn_session=invalid"]) {
    const response = await fetch(base + "/session", { headers: cookie ? { cookie } : {} });
    assert.equal(response.status, 401);
  }
  const response = await fetch(base + "/login", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "nonexistent@example.test", password: "invalid-test-password" }),
  });
  assert.equal(response.status, 401);
});
