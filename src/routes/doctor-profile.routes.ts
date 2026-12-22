
import { Router } from "express";

import {
  authenticate,
  requireRole,
} from "../middlewares/auth.middleware.js";
import {
  searchPublicDoctorsHandler,
  getPublicDoctorHandler,
  getFeaturedDoctors
} from "../controllers/public-doctor.controller.js";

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
// Public Doctor APIs
// ========================================

router.get("/featured", getFeaturedDoctors);

router.get("/search", searchPublicDoctorsHandler);

router.get("/:doctorProfileId", getPublicDoctorHandler);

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
