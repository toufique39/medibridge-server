import type { RequestHandler } from "express";

import {
  getPatientPaymentHistory,
} from "../services/patient-payment.service.js";

function parsePositiveInteger(
  value: unknown,
  fallback: number,
  maximum: number,
): number {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.min(parsed, maximum);
}

export const getMyPaymentHistoryHandler: RequestHandler = async (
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

    const page = parsePositiveInteger(
      req.query.page,
      1,
      100000,
    );

    const limit = parsePositiveInteger(
      req.query.limit,
      10,
      30,
    );

    const result = await getPatientPaymentHistory(
      authUser.id,
      { page, limit },
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};