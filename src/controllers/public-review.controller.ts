import type { RequestHandler } from "express";

import {
  getPublicTestimonials,
} from "../services/public-review.service.js";

export const getPublicTestimonialsHandler: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const testimonials = await getPublicTestimonials();

    res.status(200).json({
      success: true,
      data: testimonials,
    });
  } catch (error) {
    next(error);
  }
};