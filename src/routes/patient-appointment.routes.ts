import { Router } from "express";

import {
  getMyAppointmentsHandler,
  cancelMyPendingAppointmentHandler,
} from "../controllers/patient-appointment.controller.js";

import {
  authenticate,
  requireRole,
} from "../middlewares/auth.middleware.js";
import { getPatientDashboardSummaryHandler } from "../controllers/patient-dashboard.controller.js";

const router = Router();

// Patient-only API.
router.use(authenticate, requireRole("patient"));

// GET /api/appointments/me
router.get("/me", getMyAppointmentsHandler);

// PATCH /api/appointments/:appointmentId/cancel
router.patch(
  "/:appointmentId/cancel",
  cancelMyPendingAppointmentHandler,
);
router.get(
  "/dashboard-summary",
  getPatientDashboardSummaryHandler,
);

export default router;