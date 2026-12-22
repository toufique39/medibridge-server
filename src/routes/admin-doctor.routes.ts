
import { Router } from "express";

import {
  authenticate,
  requireRole,
} from "../middlewares/auth.middleware.js";

import {
  getPendingDoctors,
  reviewDoctor,
} from "../controllers/admin-doctor.controller.js";

const router = Router();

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
