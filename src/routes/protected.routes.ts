
import { Router } from "express";

import {
  authenticate,
  requireRole,
  requireVerifiedOperator,
} from "../middlewares/auth.middleware.js";

import type { AuthenticatedUser } from "../types/auth.types.js";

const router = Router();

// ========================================
// 1. Any Authenticated User
// ========================================

router.get("/me", authenticate, (req, res) => {
  const authUser = res.locals.authUser as AuthenticatedUser;

  return res.status(200).json({
    success: true,
    message: "Authenticated user retrieved successfully.",
    user: authUser,
  });
});

// ========================================
// 2. Patient Only
// ========================================

router.get(
  "/patient",
  authenticate,
  requireRole("patient"),
  (_req, res) => {
    return res.status(200).json({
      success: true,
      message: "Patient access granted.",
    });
  }
);

// ========================================
// 3. Verified Operator Only
// ========================================

router.get(
  "/operator",
  authenticate,
  requireRole("operator"),
  requireVerifiedOperator,
  (_req, res) => {
    return res.status(200).json({
      success: true,
      message: "Verified operator access granted.",
    });
  }
);

// ========================================
// 4. Admin Only
// ========================================

router.get(
  "/admin",
  authenticate,
  requireRole("admin"),
  (_req, res) => {
    return res.status(200).json({
      success: true,
      message: "Admin access granted.",
    });
  }
);

export default router;
