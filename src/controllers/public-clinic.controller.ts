import type { RequestHandler } from "express";

import { clinicsCollection } from "../config/collections.js";

export const getPublicClinicsHandler: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const clinics = await clinicsCollection
      .find(
        {
          status: "active",
        },
        {
          projection: {
            _id: 1,
            name: 1,
            description: 1,
            "address.city": 1,
          },
        },
      )
      .sort({ name: 1 })
      .limit(12)
      .toArray();

    const publicClinics = clinics.map((clinic) => ({
      id: clinic._id.toString(),
      name: clinic.name,
      description: clinic.description ?? "",
      city: clinic.address?.city ?? "",
    }));

    res.status(200).json({
      success: true,
      data: publicClinics,
    });
  } catch (error) {
    next(error);
  }
};