
import type { RequestHandler } from "express";

import {
  createRemoteJWKSet,
  jwtVerify,
} from "jose";

import { env } from "../config/env.js";

import { doctorProfilesCollection } from "../config/collections.js";

import {
  USER_ROLES,
  type UserRole,
} from "../constants/roles.js";

import type { AuthenticatedUser } from "../types/auth.types.js";

// ========================================
// 1. Remote JWKS Configuration
// ========================================

const jwksUrl = new URL(
  `${env.BETTER_AUTH_URL.replace(/\/+$/, "")}/api/auth/jwks`
);

// Create this once, not on every request.
// jose automatically caches JWKS keys.
const JWKS = createRemoteJWKSet(jwksUrl);

// ========================================
// 2. Role Validation
// ========================================

function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

// ========================================
// 3. JWT Authentication
// ========================================

export const authenticate: RequestHandler = async (
  req,
  res,
  next
) => {
  const authHeader = req.headers.authorization;

  // Check Authorization header
  if (!authHeader || !/^Bearer\s+/i.test(authHeader)) {
    res.status(401).json({
      success: false,
      message: "Authentication required. Please provide a Bearer token.",
    });
    return;
  }

  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    res.status(401).json({
      success: false,
      message: "Access token is missing.",
    });
    return;
  }

  try {
    // Verify JWT signature and claims
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: env.BETTER_AUTH_URL,
      audience: env.BETTER_AUTH_URL,
      algorithms: ["EdDSA"],
      clockTolerance: 5,
    });

    // Validate required claims
    const userId = payload.sub;
    const email = payload.email;
    const role = payload.role;

    if (
      typeof userId !== "string" ||
      typeof email !== "string" ||
      !isUserRole(role)
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
      return;
    }

    // Attach verified identity to the response context.
    res.locals.authUser = {
      id: userId,
      email,
      role,
    } satisfies AuthenticatedUser;

    next();
  } catch (error) {
    // Never expose token or cryptographic error details.
    console.warn(
      "JWT verification failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    res.status(401).json({
      success: false,
      message: "Invalid or expired access token.",
    });
  }
};

// ========================================
// 4. Role-Based Authorization
// ========================================

export function requireRole(
  ...allowedRoles: UserRole[]
): RequestHandler {
  return (_req, res, next) => {
    const authUser = res.locals.authUser as
      | AuthenticatedUser
      | undefined;

    if (!authUser) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!allowedRoles.includes(authUser.role)) {
      res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
      return;
    }

    next();
  };
}

// ========================================
// 5. Verified Doctor Authorization
// ========================================

export const requireVerifiedOperator: RequestHandler = async (
  _req,
  res,
  next
) => {
  const authUser = res.locals.authUser as
    | AuthenticatedUser
    | undefined;

  if (!authUser || authUser.role !== "operator") {
    res.status(403).json({
      success: false,
      message: "Operator access required.",
    });
    return;
  }

  try {
    const doctorProfile =
      await doctorProfilesCollection.findOne({
        userId: authUser.id,
        verificationStatus: "approved",
      });

    if (!doctorProfile) {
      res.status(403).json({
        success: false,
        message: "Your doctor profile has not been approved by an admin.",
      });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
};
