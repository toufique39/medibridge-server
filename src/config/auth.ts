
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { admin, jwt } from "better-auth/plugins";
import { env } from "./env.js";
import { db, mongoClient } from "./db.js";

export const auth = betterAuth({
  // Application information
  appName: "MediBridge",

  baseURL: env.BETTER_AUTH_URL,

  secret: env.BETTER_AUTH_SECRET,

  trustedOrigins: [env.CLIENT_URL],

  // MongoDB Atlas Adapter
  database: mongodbAdapter(db, {
    client: mongoClient,
  }),

  // User Schema Extensions
  user: {
    additionalFields: {
      role: {
        type: ["patient", "operator", "admin"],
        required: true,
        defaultValue: "patient",
        input: false,
      },

      requestedRole: {
        type: ["patient", "operator"],
        required: false,
        defaultValue: "patient",
        input: true,
        returned: false,
      },
    },
  },

  // Secure role assignment during registration
  

databaseHooks: {
  user: {
    create: {
      before: async (user) => {
        // Preserve trusted server-created admin accounts.
        const currentRole = Reflect.get(user, "role");

        if (currentRole === "admin") {
          return {
            data: user,
          };
        }

        const requestedRole = Reflect.get(
          user,
          "requestedRole"
        );

        if (
          requestedRole !== undefined &&
          requestedRole !== "patient" &&
          requestedRole !== "operator"
        ) {
          return false;
        }

        return {
          data: {
            ...user,
            role:
              requestedRole === "operator"
                ? "operator"
                : "patient",
          },
        };
      },
    },
  },
},


  // Email and Password Authentication
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    maxPasswordLength: 128,
  },

  // Google OAuth
  ...(env.GOOGLE_CLIENT_ID &&
  env.GOOGLE_CLIENT_SECRET
    ? {
        socialProviders: {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        },
      }
    : {}),

  // JWT Authentication
  plugins: [
  admin({
    defaultRole: "patient",
    adminRoles: ["admin"],
  }),
  jwt(),
],
});
