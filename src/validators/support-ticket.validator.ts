import { z } from "zod";

export const supportTicketSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters.")
    .max(100, "Name is too long."),

  email: z
    .string()
    .trim()
    .email("Please provide a valid email address.")
    .max(254, "Email is too long."),

  subject: z
    .string()
    .trim()
    .min(3, "Subject must contain at least 3 characters.")
    .max(150, "Subject is too long."),

  message: z
    .string()
    .trim()
    .min(10, "Message must contain at least 10 characters.")
    .max(3000, "Message is too long."),

  // Honeypot field for basic bot detection.
  website: z.string().max(200).optional().default(""),
});

export type SupportTicketInput = z.infer<
  typeof supportTicketSchema
>;