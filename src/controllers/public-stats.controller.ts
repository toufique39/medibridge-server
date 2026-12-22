import type { RequestHandler } from "express";

import {
  doctorProfilesCollection,
  clinicsCollection,
  appointmentsCollection,
} from "../config/collections.js";

export const getPublicPlatformStats: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const [
      verifiedSpecialists,
      activeClinics,
      completedConsultations,
    ] = await Promise.all([
      doctorProfilesCollection.countDocuments({
        verificationStatus: "approved",
      }),

      clinicsCollection.countDocuments({
        status: "active",
      }),

      appointmentsCollection.countDocuments({
        status: "completed",
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        verifiedSpecialists,
        activeClinics,
        completedConsultations,
      },
    });
  } catch (error) {
    next(error);
  }
};