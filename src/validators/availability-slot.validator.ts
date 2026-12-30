import { z } from "zod";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

export const availabilitySlotSchema = z.object({
  date: z
    .string()
    .regex(datePattern, "Date must use YYYY-MM-DD format."),

  startTime: z
    .string()
    .regex(timePattern, "Start time must use HH:mm format."),

  endTime: z
    .string()
    .regex(timePattern, "End time must use HH:mm format."),

  feeAmount: z
    .number()
    .finite()
    .positive()
    .max(1000000),

  mode: z.enum(["online", "in_person"]),

  clinicId: z
    .string()
    .regex(/^[a-fA-F0-9]{24}$/)
    .optional()
    .or(z.literal("")),

  note: z
    .string()
    .trim()
    .max(300, "Note cannot exceed 300 characters.")
    .optional()
    .default(""),
}).superRefine((data, context) => {
  if (data.endTime <= data.startTime) {
    context.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time must be later than start time.",
    });
  }

  if (data.mode === "in_person" && !data.clinicId) {
    context.addIssue({
      code: "custom",
      path: ["clinicId"],
      message: "A clinic is required for in-person consultation.",
    });
  }
});

export type AvailabilitySlotInput = z.infer<
  typeof availabilitySlotSchema
>;