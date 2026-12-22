
import type { RequestHandler } from "express";

import { ObjectId } from "mongodb";

import type { AuthenticatedUser } from "../types/auth.types.js";

import {
  doctorVerificationSchema,
} from "../validators/doctor-profile.validator.js";

import {
  getPendingDoctorProfiles,
  reviewDoctorProfile,
} from "../services/doctor-profile.service.js";

import { AppError } from "../utils/app-error.js";

// ========================================
// GET Pending Doctor Applications
// ========================================

export const getPendingDoctors: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 50
    ) {
      throw new AppError(
        400,
        "Invalid pagination parameters."
      );
    }

    const result = await getPendingDoctorProfiles(
      page,
      limit
    );

    return res.status(200).json({
      success: true,
      message: "Pending doctor applications retrieved.",
      data: result,
    });

  } catch (error) {
    next(error);
  }
};

// ========================================
// Review Doctor Application
// PATCH /:doctorProfileId/verification
// ========================================

export const reviewDoctor: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const authUser = res.locals.authUser as AuthenticatedUser;

    const profileId = req.params.doctorProfileId;

    if (
      typeof profileId !== "string" ||
      !ObjectId.isValid(profileId) ||
      !/^[0-9a-fA-F]{24}$/.test(profileId)
    ) {
      throw new AppError(
        400,
        "Invalid doctor profile ID."
      );
    }

    const parsed =
      doctorVerificationSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError(
        400,
        "Invalid doctor verification request."
      );
    }

    const profile = await reviewDoctorProfile(
      profileId,
      authUser.id,
      parsed.data
    );

    return res.status(200).json({
      success: true,
      message: `Doctor application ${parsed.data.status} successfully.`,
      data: {
        profile,
      },
    });

  } catch (error) {
    next(error);
  }
};
