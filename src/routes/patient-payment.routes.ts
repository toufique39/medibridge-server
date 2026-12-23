import { Router } from "express";

import {
  getMyPaymentHistoryHandler,
} from "../controllers/patient-payment.controller.js";

import {
  authenticate,
  requireRole,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Only authenticated patients can access their own payment history.
router.use(authenticate, requireRole("patient"));

router.get("/me", getMyPaymentHistoryHandler);

export default router;
