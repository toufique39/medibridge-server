
import { Router } from "express";

import {
  authenticate,
  requireRole,
} from "../middlewares/auth.middleware.js";

import {
  submitMyDoctorProfile,
  getMyDoctorProfileHandler,
} from "../controllers/doctor-profile.controller.js";

const router = Router();

// ========================================
// Operator: Submit / Resubmit Profile
// ========================================

router.post(
  "/profile",
  authenticate,
  requireRole("operator"),
  submitMyDoctorProfile
);

// ========================================
// Operator: View Own Profile
// ========================================

router.get(
  "/profile/me",
  authenticate,
  requireRole("operator"),
  getMyDoctorProfileHandler
);

export default router;
