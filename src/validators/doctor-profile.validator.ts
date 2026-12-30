
import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    "Invalid MongoDB ID."
  );

const secureDocumentUrlSchema = z
  .string()
  .url("Invalid document URL.")
  .refine(
    (value) => new URL(value).protocol === "https:",
    "Document URLs must use HTTPS."
  );

const qualificationSchema = z.object({
  degree: z
    .string()
    .trim()
    .min(2)
    .max(100),

  institution: z
    .string()
    .trim()
    .min(2)
    .max(150),

  passingYear: z
    .number()
    .int()
    .min(1950)
    .max(new Date().getFullYear())
    .optional(),
});

export const doctorProfileSchema = z
  .object({
    professionalTitle: z
      .string()
      .trim()
      .min(2)
      .max(120),

    bio: z
      .string()
      .trim()
      .min(30)
      .max(2000),

    licenseNumber: z
      .string()
      .trim()
      .min(3)
      .max(100),

    licenseIssuingAuthority: z
      .string()
      .trim()
      .min(2)
      .max(150),

    licenseDocumentUrls: z
      .array(secureDocumentUrlSchema)
      .min(1, "At least one medical license document is required.")
      .max(10),

    specialtyIds: z
      .array(objectIdSchema)
      .min(1, "Select at least one department.")
      .max(10)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Duplicate departments are not allowed."
      ),

    qualifications: z
      .array(qualificationSchema)
      .min(1, "At least one qualification is required.")
      .max(20),

    experienceYears: z
      .number()
      .int()
      .min(0)
      .max(70),

    languages: z
      .array(z.string().trim().min(2).max(50))
      .min(1)
      .max(10),

    clinicIds: z
      .array(objectIdSchema)
      .max(20)
      .default([])
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Duplicate clinics are not allowed."
      ),
  })
  .strict();

export type DoctorProfileInput = z.infer<
  typeof doctorProfileSchema
>;

// ========================================
// Admin Verification Validation
// ========================================

export const doctorVerificationSchema = z
  .object({
    status: z.enum([
      "approved",
      "rejected",
      "suspended",
    ]),

    reason: z
      .string()
      .trim()
      .max(1000)
      .optional(),
  })
  .superRefine((value, context) => {
    if (
      (value.status === "rejected" ||
        value.status === "suspended") &&
      !value.reason
    ) {
      context.addIssue({
        code: "custom",
        path: ["reason"],
        message: "A reason is required for this action.",
      });
    }
  });

export type DoctorVerificationInput = z.infer<
  typeof doctorVerificationSchema
>;
