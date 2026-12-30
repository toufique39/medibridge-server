import type { RequestHandler } from "express";

import {
  getPatientDashboardSummary,
} from "../services/patient-dashboard.service.js";

export const getPatientDashboardSummaryHandler: RequestHandler = async (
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

    const summary = await getPatientDashboardSummary(
      authUser.id,
    );

    return res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
};