
import { betterAuth } from "better-auth";

import { mongodbAdapter } from "@better-auth/mongo-adapter";

import {
  admin as adminPlugin,
  jwt,
} from "better-auth/plugins";

import {
  createAuthMiddleware,
  APIError,
} from "better-auth/api";

import { env } from "./env.js";
import { db, mongoClient } from "./db.js";

import {
  ac,
  admin,
  patient,
  operator,
} from "./permissions.js";


export const auth = betterAuth({
  // Application information
  appName: "MediBridge",

  baseURL: env.BETTER_AUTH_URL,

  secret: env.BETTER_AUTH_SECRET,

  trustedOrigins: [env.CLIENT_URL],

  // Client (Vercel) and API (Render) are on different sites in production
  ...(env.BETTER_AUTH_URL.startsWith("https://") && {
    advanced: { defaultCookieAttributes: { sameSite: "none" as const, secure: true } },
  }),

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
        const requestedRole = Reflect.get(
          user,
          "requestedRole"
        );

        const currentRole = Reflect.get(
          user,
          "role"
        );

        if (
          requestedRole !== undefined &&
          requestedRole !== "patient" &&
          requestedRole !== "operator"
        ) {
          return false;
        }

        // Preserve trusted admin creation.
        const assignedRole =
          currentRole === "admin"
            ? "admin"
            : requestedRole === "operator"
              ? "operator"
              : "patient";

        const {
          requestedRole: _requestedRole,
          ...userData
        } = user;

        return {
          data: {
            ...userData,
            role: assignedRole,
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
   
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path !== "/sign-up/email") {
      return;
    }

    const password = ctx.body?.password;

    if (typeof password !== "string") {
      throw new APIError("BAD_REQUEST", {
        message: "Password is required.",
      });
    }

    if (password.length < 6 || password.length > 128) {
      throw new APIError("BAD_REQUEST", {
        message: "Password must be between 6 and 128 characters.",
      });
    }

    if (!/[A-Z]/.test(password)) {
      throw new APIError("BAD_REQUEST", {
        message: "Password must contain at least one uppercase letter.",
      });
    }

    if (!/[a-z]/.test(password)) {
      throw new APIError("BAD_REQUEST", {
        message: "Password must contain at least one lowercase letter.",
      });
    }
  }),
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
  adminPlugin({
    ac,
    roles: {
      admin,
      patient,
      operator,
    },
    defaultRole: "patient",
  }),

  jwt({
    jwt: {
      issuer: env.BETTER_AUTH_URL,
      audience: env.BETTER_AUTH_URL,
      expirationTime: "15m",

      definePayload: ({ user }) => ({
  name: user.name,
  email: user.email,
  role: user.role,
}),
    },
  }),
],

});
