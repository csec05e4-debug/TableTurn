if (!process.env.EDGE_PATH) throw new Error("Set EDGE_PATH to the Edge executable.");
// The shared suite starts a local SMTP capture server and uses TEST_DATABASE_URL.
require("./first-slice-e2e.cjs");
