
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce.number().int().positive().default(5000),

  CLIENT_URL: z.string().url(),

  BETTER_AUTH_URL: z.string().url(),

  BETTER_AUTH_SECRET: z.string().min(32),

  MONGODB_URI: z.string().min(1),

  MONGODB_DB_NAME: z.string().default("medibridge"),

  GOOGLE_CLIENT_ID: z.string().optional(),

  GOOGLE_CLIENT_SECRET: z.string().optional(),
  IMGBB_API_KEY: z.string().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:");
  console.error(parsedEnv.error.flatten().fieldErrors);
  throw new Error("Environment validation failed");
}

if (
  Boolean(parsedEnv.data.GOOGLE_CLIENT_ID) !==
  Boolean(parsedEnv.data.GOOGLE_CLIENT_SECRET)
) {
  throw new Error(
    "Both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required for Google OAuth."
  );
}

export const env = parsedEnv.data;
