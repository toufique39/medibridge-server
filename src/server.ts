
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";

dotenv.config();

const app = express();

const PORT = 5000;

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:10000",
    credentials: true,
  })
);

app.use(express.json());

app.use(morgan("dev"));

// Health Check API
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "MediBridge API is running",
  });
});

app.listen(PORT, () => {
  console.log(`MediBridge API running on port ${PORT}`);
});
