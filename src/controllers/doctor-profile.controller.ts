
import type { RequestHandler } from "express";

import type { AuthenticatedUser } from "../types/auth.types.js";

import {
  doctorProfileSchema,
} from "../validators/doctor-profile.validator.js";

import {
  submitDoctorProfile,
  getMyDoctorProfile,
} from "../services/doctor-profile.service.js";

import { AppError } from "../utils/app-error.js";

// ========================================
// Submit Doctor Profile
// POST /api/doctors/profile
// ========================================

export const submitMyDoctorProfile: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const authUser = res.locals.authUser as AuthenticatedUser;

    const parsed =
      doctorProfileSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(
        400,
        "Invalid doctor profile information."
      );
    }

    const profile = await submitDoctorProfile(
      authUser.id,
  authUser.name,
  authUser.email,
  parsed.data
    );

    return res.status(201).json({
      success: true,
      message: "Professional profile submitted successfully. Awaiting admin verification.",
      data: {
        profile,
      },
    });

  } catch (error) {
    next(error);
  }
};

// ========================================
// Get Own Doctor Profile
// GET /api/doctors/profile/me
// ========================================

export const getMyDoctorProfileHandler: RequestHandler = async (
  _req,
  res,
  next
) => {
  try {
    const authUser = res.locals.authUser as AuthenticatedUser;

    const profile = await getMyDoctorProfile(
      authUser.id
    );

    return res.status(200).json({
      success: true,
      message: "Doctor profile retrieved successfully.",
      data: {
        profile,
      },
    });

  } catch (error) {
    next(error);
  }
};
