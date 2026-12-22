
import { Router } from "express";

import {
  departmentsCollection,
  clinicsCollection,
} from "../config/collections.js";

const router = Router();

// ========================================
// GET Active Departments
// GET /api/departments
// ========================================

router.get("/departments", async (_req, res, next) => {
  try {
    const departments = await departmentsCollection
      .find({ isActive: true })
      .project({
        name: 1,
        slug: 1,
        description: 1,
        icon: 1,
        sortOrder: 1,
      })
      .sort({ sortOrder: 1 })
      .toArray();

    return res.status(200).json({
      success: true,
      data: { departments },
    });
  } catch (error) {
    next(error);
  }
});

// ========================================
// GET Active Clinics
// GET /api/clinics
// ========================================

router.get("/clinics", async (_req, res, next) => {
  try {
    const clinics = await clinicsCollection
      .find({ status: "active" })
      .project({
        name: 1,
        slug: 1,
        address: 1,
      })
      .sort({ name: 1 })
      .toArray();

    return res.status(200).json({
      success: true,
      data: { clinics },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
