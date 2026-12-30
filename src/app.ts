
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import doctorProfileRoutes from "./routes/doctor-profile.routes.js";
import catalogRoutes from "./routes/catalog.routes.js";
import adminDoctorRoutes from "./routes/admin-doctor.routes.js";
import publicReviewRoutes from "./routes/public-review.routes.js";
import { AppError } from "./utils/app-error.js";
import publicClinicRoutes from "./routes/public-clinic.routes.js";
import { toNodeHandler } from "better-auth/node";
import protectedRoutes from "./routes/protected.routes.js";
import supportTicketRoutes from "./routes/support-ticket.routes.js";

import { auth } from "./config/auth.js";
import { db } from "./config/db.js";
import { env } from "./config/env.js";
import publicStatsRoutes from "./routes/public-stats.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import patientAppointmentRoutes from "./routes/patient-appointment.routes.js";
import patientPaymentRoutes from "./routes/patient-payment.routes.js";
import { downloadPatientReceiptHandler } from "./controllers/patient-receipt.controller.js";
import router from "./routes/patient-payment.routes.js";
import availabilitySlotRoutes from "./routes/availability-slot.routes.js";
import careRoutes from "./routes/care.routes.js";






const app = express();

// ========================================
// 1. Security Middleware
// ========================================

app.use(helmet());

// ========================================
// 2. CORS Configuration
// ========================================

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],
  })
);

// ========================================
// 3. HTTP Request Logger
// ========================================

app.use(morgan("dev"));

// ========================================
// 4. Better Auth Handler
// ========================================

// IMPORTANT:
// Better Auth handler must be registered
// BEFORE express.json() middleware.

// Express 5:
app.all("/api/auth/*splat", toNodeHandler(auth));

// Express 4 alternative:
// app.all("/api/auth/*", toNodeHandler(auth));

// ========================================
// 5. Body Parser
// ========================================

app.use(express.json({ limit: "1mb" }));

app.use(express.urlencoded({ extended: true }));

// ========================================
// API Routes
// ========================================
// Register API routes after security, CORS, logging, and body parsing so
// protected JSON/multipart endpoints receive those middlewares.

app.use("/api/protected", protectedRoutes);
app.use("/api/doctor-profile", doctorProfileRoutes);
app.use("/api/admin/doctors", adminDoctorRoutes);
app.use("/api", catalogRoutes);
app.use("/api/doctors", doctorProfileRoutes);
app.use("/api/stats", publicStatsRoutes);
app.use("/api/reviews", publicReviewRoutes);
app.use("/api/clinics", publicClinicRoutes);
app.use("/api/support-tickets", supportTicketRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/appointments", patientAppointmentRoutes);
app.use("/api/payments", patientPaymentRoutes);
app.use("/api/slots", availabilitySlotRoutes);
app.use("/api", careRoutes);

// ========================================
// 6. Health Check API
// ========================================

app.get("/api/health", async (_req, res) => {
  try {
    await db.command({ ping: 1 });

    return res.status(200).json({
      success: true,
      message: "MediBridge API is running",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    return res.status(503).json({
      success: false,
      message: "Database unavailable",
      database: "disconnected",
    });
  }
});



app.get("/api/health/db", async (_req, res) => {
    try {
        await db.command({ ping: 1 });

        return res.status(200).json({
            success: true,
            message: "Database is connected",
            timestamp: new Date().toISOString(),
        });
    }
    catch (error) {
        console.error("Database health check failed:", error);

        return res.status(503).json({
            success: false,
            message: "Database unavailable",
            timestamp: new Date().toISOString(),
        });
    }
}
);


app.get("/api/health/auth", async (_req, res) => {
    try {
        // Check if the auth instance is initialized
        if (!auth) {
            throw new Error("Auth instance is not initialized");
        }

        return res.status(200).json({
            success: true,
            message: "Authentication service is running",
            timestamp: new Date().toISOString(),
        });
    }
    catch (error) {
        console.error("Authentication health check failed:", error);

        return res.status(503).json({
            success: false,
            message: "Authentication service unavailable",
            timestamp: new Date().toISOString(),
        });
    }
}
);




// ========================================
// 7. API Root Route
// ========================================

app.get("/", (_req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to MediBridge API",
    version: "1.0.0",
  });
});

// ========================================
// 8. Not Found Handler
// ========================================

app.use((_req, res) => {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

// ========================================
// 9. Global Error Handler
// ========================================


app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error("Application error:", error);

    const isAppError = error instanceof AppError;

    const statusCode = isAppError
      ? error.statusCode
      : 500;

    const message = isAppError
      ? error.message
      : env.NODE_ENV === "production"
        ? "Internal server error"
        : error instanceof Error
          ? error.message
          : "Unknown error";

    return res.status(statusCode).json({
      success: false,
      message,
    });
  }
);


export default app;
