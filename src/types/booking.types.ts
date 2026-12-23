
import type { ObjectId } from "mongodb";
import type { BaseDocument } from "./database.types.js";

// ========================================
// Common Types
// ========================================

export type ConsultationMode =
  | "in_person"
  | "online";

export type CurrencyCode = "BDT" | "USD";

// Amount is stored in minor units.
// Example: BDT 500.00 = 50000 paisa.

// ========================================
// Availability Slot
// ========================================

export type SlotStatus =
  | "available"
  | "booked"
  | "blocked";

export interface AvailabilitySlotDocument
  extends BaseDocument {
  doctorUserId: string;
  doctorProfileId: ObjectId;

  clinicId?: ObjectId;

  startAt: Date;
  endAt: Date;

  timeZone: string;

  mode: ConsultationMode;

  feeAmountMinor: number;
  currency: CurrencyCode;

  status: SlotStatus;

  createdByUserId: string;

  note?: string;
}

// ========================================
// Appointment
// ========================================

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled";

export type AppointmentPaymentStatus =
  | "unpaid"
  | "paid"
  | "refunded";

export interface AppointmentDocument
  extends BaseDocument {
  bookingReference: string;

  patientUserId: string;

  doctorUserId: string;
  doctorProfileId: ObjectId;

  slotId: ObjectId;

  clinicId?: ObjectId;

  // Appointment schedule snapshot
  startAt: Date;
  endAt: Date;
  timeZone: string;

  mode: ConsultationMode;

  feeAmountMinor: number;
  currency: CurrencyCode;

  status: AppointmentStatus;

  paymentStatus: AppointmentPaymentStatus;

  // True until this appointment releases
  // or consumes its reserved slot permanently.
  slotClaimed: boolean;

  holdExpiresAt?: Date;

  symptomSummary?: string;

  patientNotes?: string;

  cancellationReason?: string;
  cancelledByUserId?: string;

  completedAt?: Date;
}

// ========================================
// Payment
// ========================================

export type PaymentProvider =
  | "sslcommerz"
  | "stripe";

export type PaymentStatus =
  | "initiated"
  | "pending"
  | "paid"
  | "failed"
  | "cancelled"
  | "refunded";

export interface PaymentDocument
  extends BaseDocument {
  appointmentId: ObjectId;

  bookingReference: string;

  patientUserId: string;

  provider: PaymentProvider;

  providerTransactionId?: string;
  providerSessionId?: string;

  amountMinor: number;
  currency: CurrencyCode;

  status: PaymentStatus;

  paidAt?: Date;
  failedAt?: Date;
  refundedAt?: Date;

  failureReason?: string;
createdAt: Date;
updatedAt: Date;
}

// ========================================
// Prescription
// ========================================

export interface PrescriptionMedication {
  medicationName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export type PrescriptionStatus =
  | "active"
  | "revoked";

export interface PrescriptionDocument
  extends BaseDocument {
  appointmentId: ObjectId;

  patientUserId: string;

  doctorUserId: string;
  doctorProfileId: ObjectId;

  medications: PrescriptionMedication[];

  consultationNotes?: string;

  followUpInstructions?: string;

  attachmentUrls: string[];

  status: PrescriptionStatus;

  issuedAt: Date;
}

// ========================================
// Review
// ========================================

export type ReviewStatus =
  | "published"
  | "hidden"
  | "flagged";

export interface ReviewDocument
  extends BaseDocument {
  appointmentId: ObjectId;

  patientUserId: string;

  doctorProfileId: ObjectId;

  rating: number;

  comment?: string;

  status: ReviewStatus;
}

// ========================================
// Wishlist
// ========================================

export interface WishlistDocument
  extends BaseDocument {
  patientUserId: string;

  doctorProfileId: ObjectId;
}

// ========================================
// Support Ticket
// ========================================

export type SupportTicketStatus =
  | "open"
  | "in_progress"
  | "resolved"
  | "closed";

export type SupportTicketPriority =
  | "low"
  | "normal"
  | "high";

export interface SupportTicketDocument
  extends BaseDocument {
  requesterUserId?: string;

  name: string;
  email: string;

  subject: string;
  message: string;

  status: SupportTicketStatus;

  priority: SupportTicketPriority;

  assignedAdminUserId?: string;

  resolvedAt?: Date;
}
