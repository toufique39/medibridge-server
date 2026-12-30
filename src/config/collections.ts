
import { db } from "./db.js";

import type {
  UserProfileDocument,
} from "../types/database.types.js";

import type {
  DoctorProfileDocument,
  ClinicDocument,
  DepartmentDocument,
} from "../types/database.types.js";

import type {
  AvailabilitySlotDocument,
  AppointmentDocument,
  PaymentDocument,
  PrescriptionDocument,
  ReviewDocument,
  WishlistDocument,
  SupportTicketDocument,
} from "../types/booking.types.js";


export const userProfilesCollection =
  db.collection<UserProfileDocument>("userProfiles");

// ========================================
// Existing Healthcare Collections
// ========================================

export const doctorProfilesCollection =
  db.collection<DoctorProfileDocument>(
    "doctor_profiles"
  );

export const clinicsCollection =
  db.collection<ClinicDocument>(
    "clinics"
  );

export const departmentsCollection =
  db.collection<DepartmentDocument>(
    "departments"
  );

// ========================================
// Availability & Appointment Collections
// ========================================

export const availabilitySlotsCollection =
  db.collection<AvailabilitySlotDocument>(
    "availability_slots"
  );

export const appointmentsCollection =
  db.collection<AppointmentDocument>(
    "appointments"
  );

// ========================================
// Payment Collection
// ========================================

export const paymentsCollection =
  db.collection<PaymentDocument>(
    "payments"
  );

// ========================================
// Prescription & Review Collections
// ========================================

export const prescriptionsCollection =
  db.collection<PrescriptionDocument>(
    "prescriptions"
  );

export const reviewsCollection =
  db.collection<ReviewDocument>(
    "reviews"
  );

// ========================================
// Wishlist Collection
// ========================================

export const wishlistsCollection =
  db.collection<WishlistDocument>(
    "wishlists"
  );

// ========================================
// Support Ticket Collection
// ========================================

export const supportTicketsCollection =
  db.collection<SupportTicketDocument>(
    "support_tickets"
  );


