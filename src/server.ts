import express from "express";
import path from "node:path";
import { api } from "./api";
import { mailConfig, mailConfigurationStatus } from "./mail";

const app = express();
const port = Number(process.env.PORT) || 10000;

app.use(express.json());

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "tableturn-api",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/v1", api);
app.use(express.static(path.join(__dirname, "../web/dist")));
app.get(["/", "/login", "/register", "/forgot-password"], (_req, res) => {
  res.sendFile(path.join(__dirname, "../web/dist/index.html"));
});

app.listen(port, "0.0.0.0", () => {
  console.log(`TableTurn API listening on port ${port}`);
  if (!mailConfig()) console.warn("Email delivery unavailable.", mailConfigurationStatus());
});
