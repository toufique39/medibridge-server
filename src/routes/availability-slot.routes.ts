import { Router } from "express";

import {
  authenticate,
  requireRole,
  requireVerifiedOperator,
} from "../middlewares/auth.middleware.js";

import {
  getMyAvailabilitySlotsHandler,
  createAvailabilitySlotHandler,
  updateAvailabilitySlotHandler,
  deleteAvailabilitySlotHandler,
  getMyAffiliatedClinicsHandler,
} from "../controllers/availability-slot.controller.js";

const router = Router();

// Only approved operators can manage availability.
router.use(
  authenticate,
  requireRole("operator"),
  requireVerifiedOperator,
);

router.get("/me", getMyAvailabilitySlotsHandler);

router.post("/", createAvailabilitySlotHandler);

router.patch("/:slotId", updateAvailabilitySlotHandler);

router.delete("/:slotId", deleteAvailabilitySlotHandler);
router.get("/clinics", getMyAffiliatedClinicsHandler);

export default router;