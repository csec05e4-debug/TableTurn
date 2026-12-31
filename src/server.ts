import express from "express";
import { createServer } from "node:http";
import path from "node:path";
import { api } from "./api";
import { mailConfig, mailConfigurationStatus } from "./mail";
import { attachRealtime } from "./realtime";
import { closeQueues, initQueues, queueStatus } from "./queue";

const app = express();
const httpServer = createServer(app);
attachRealtime(httpServer);
const port = Number(process.env.PORT) || 10000;

app.use(express.json());

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "tableturn-api",
    orderWorkflowsEnabled: process.env.ENABLE_ORDER_WORKFLOWS === "true",
    queue: queueStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/v1", api);
app.use(express.static(path.join(__dirname, "../web/dist")));
app.get(["/", "/login", "/register", "/forgot-password", "/menu/:outletId"], (_req, res) => {
  res.sendFile(path.join(__dirname, "../web/dist/index.html"));
});

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`TableTurn API listening on port ${port}`);
  if (!mailConfig()) console.warn("Email delivery unavailable.", mailConfigurationStatus());
  void initQueues().then((status) => {
    if (status.initialized) console.log("Redis/BullMQ queue initialized.");
  });
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}; shutting down gracefully.`);
  await closeQueues();
  httpServer.close(() => { process.exit(0); });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on("SIGTERM", () => { void shutdown("SIGTERM"); });
process.on("SIGINT", () => { void shutdown("SIGINT"); });
