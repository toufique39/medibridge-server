import { z } from "zod";

export const updateUserProfileSchema = z.object({
  phone: z
    .string()
    .trim()
    .max(25, "Phone number is too long.")
    .optional()
    .default(""),

  bio: z
    .string()
    .trim()
    .max(500, "Bio cannot exceed 500 characters.")
    .optional()
    .default(""),
});

export type UpdateUserProfileInput = z.infer<
  typeof updateUserProfileSchema
>;