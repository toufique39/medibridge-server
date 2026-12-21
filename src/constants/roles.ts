
export const USER_ROLES = [
  "patient",
  "operator",
  "admin",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const REGISTRATION_ROLES = [
  "patient",
  "operator",
] as const;

export type RegistrationRole =
  (typeof REGISTRATION_ROLES)[number];

export const DOCTOR_VERIFICATION_STATUS = [
  "pending",
  "approved",
  "rejected",
  "suspended",
] as const;

export type DoctorVerificationStatus =
  (typeof DOCTOR_VERIFICATION_STATUS)[number];

export const DEFAULT_USER_ROLE: UserRole = "patient";
