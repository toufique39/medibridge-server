
import type { RequestHandler } from "express";

import {
  searchDoctors,
  getPublicDoctorById,
  type DoctorSearchInput,
} from "../services/public-doctor.service.js";

import { AppError } from "../utils/app-error.js";



function getQueryString(
  value: unknown
): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();

  return normalized || undefined;
}

function parseFee(
  value: unknown,
  fieldName: string
): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new AppError(400, `Invalid ${fieldName}.`);
  }

  const amount = Number(value);

  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 1_000_000
  ) {
    throw new AppError(
      400,
      `${fieldName} must be between 0 and 1000000.`
    );
  }

  return amount;
}

// ========================================
// Search Public Doctors
// GET /api/doctors/search
// ========================================

export const searchPublicDoctorsHandler: RequestHandler =
  async (req, res, next) => {
    try {
      const keyword = getQueryString(req.query.keyword);
      const department = getQueryString(req.query.department);
      const city = getQueryString(req.query.city);

      const minFee = parseFee(req.query.minFee, "Minimum fee");
      const maxFee = parseFee(req.query.maxFee, "Maximum fee");

      const rawSort = getQueryString(req.query.sort);

      const allowedSorts = [
        "rating_desc",
        "experience_desc",
        "newest",
      ] as const;

      type SearchSort = (typeof allowedSorts)[number];

      const sort: SearchSort =
        rawSort && allowedSorts.includes(rawSort as SearchSort)
          ? (rawSort as SearchSort)
          : "rating_desc";

      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 9);

      if (
        !Number.isInteger(page) ||
        page < 1 ||
        page > 100000
      ) {
        throw new AppError(400, "Invalid page number.");
      }

      if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 30
      ) {
        throw new AppError(
          400,
          "Page limit must be between 1 and 30."
        );
      }

      if (
        minFee !== undefined &&
        maxFee !== undefined &&
        minFee > maxFee
      ) {
        throw new AppError(
          400,
          "Minimum fee cannot be greater than maximum fee."
        );
      }

      const input: DoctorSearchInput = {
        keyword,
        department,
        city,
        minFee,
        maxFee,
        sort,
        page,
        limit,
      };

      const result = await searchDoctors(input);

      return res.status(200).json({
        success: true,
        message: "Doctors retrieved successfully.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

// ========================================
// Get Public Doctor Details
// GET /api/doctors/:doctorProfileId
// ========================================

export const getPublicDoctorHandler: RequestHandler =
  async (req, res, next) => {
    try {
      const doctorId = req.params.doctorProfileId;

      if (
        typeof doctorId !== "string" ||
        !/^[0-9a-fA-F]{24}$/.test(doctorId)
      ) {
        throw new AppError(400, "Invalid doctor ID.");
      }

      const doctor = await getPublicDoctorById(doctorId);

      if (!doctor) {
        throw new AppError(
          404,
          "Verified doctor profile not found."
        );
      }

      return res.status(200).json({
        success: true,
        message: "Doctor profile retrieved successfully.",
        data: {
          doctor,
        },
      });
    } catch (error) {
      next(error);
    }
  };

export const getFeaturedDoctors: RequestHandler =
  async (_req, res, next) => {
    try {
      const input: DoctorSearchInput = {
        sort: "rating_desc",
        page: 1,
        limit: 5,
      };

      const result = await searchDoctors(input);

      return res.status(200).json({
        success: true,
        message: "Featured doctors retrieved successfully.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };