import express from "express";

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

app.listen(port, "0.0.0.0", () => {
  console.log(`TableTurn API listening on port ${port}`);
});
