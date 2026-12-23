import type { RequestHandler } from "express";

import {
  getUserProfile,
  updateUserProfile,
} from "../services/user-profile.service.js";

import {
  updateUserProfileSchema,
} from "../validators/user-profile.validator.js";

export const getMyProfileHandler: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const authUser = res.locals.authUser;

    if (!authUser?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const profile = await getUserProfile(authUser.id);

    return res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (error) {
    next(error);
  }
};

export const updateMyProfileHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const authUser = res.locals.authUser;

    if (!authUser?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = updateUserProfileSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Please check your profile information.",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const profile = await updateUserProfile(
      authUser.id,
      parsed.data,
    );

    return res.status(200).json({
      success: true,
      message: "Profile information updated successfully.",
      data: profile,
    });
  } catch (error) {
    next(error);
  }
};