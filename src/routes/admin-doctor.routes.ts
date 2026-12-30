
import { Router } from "express";
import {
  getPendingDoctors,
  getDoctorApplications,
  reviewDoctor,
} from "../controllers/admin-doctor.controller.js";

import {
  authenticate,
  requireRole,
} from "../middlewares/auth.middleware.js";



const router = Router();

router.get(
  "/",
  getDoctorApplications
);

// Every route in this file is admin-only.
router.use(authenticate, requireRole("admin"));

// ========================================
// List Pending Applications
// GET /api/admin/doctors/pending
// ========================================

router.get(
  "/pending",
  getPendingDoctors
);

// ========================================
// Approve / Reject / Suspend / Reactivate
// PATCH /api/admin/doctors/:doctorProfileId/verification
// ========================================

router.patch(
  "/:doctorProfileId/verification",
  reviewDoctor
);

export default router;
