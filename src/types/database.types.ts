
import type { Document, ObjectId } from "mongodb";

// ========================================
// Common Types
// ========================================

export interface BaseDocument extends Document {
  _id: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

// ========================================
// Doctor Profile Types
// ========================================

export type DoctorVerificationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "suspended";

export interface DoctorQualification {
  degree: string;
  institution: string;
  passingYear?: number;
}

export interface DoctorProfileDocument extends BaseDocument {
  // Reference to Better Auth User
  userId: string;

  // Professional Information
  professionalTitle: string;
  bio: string;
  licenseNumber: string;
  licenseIssuingAuthority: string;
  licenseDocumentUrls: string[];

  // Medical Specialties
  specialtyIds: ObjectId[];

  // Qualifications and Experience
  qualifications: DoctorQualification[];
  experienceYears: number;
  languages: string[];

  // Clinic Relationships
  clinicIds: ObjectId[];

  // Admin Verification
  verificationStatus: DoctorVerificationStatus;
  verifiedByUserId?: string;
  verifiedAt?: Date;
  rejectionReason?: string;

  // Patient Feedback Statistics
  ratingAverage: number;
  reviewCount: number;

  // Availability
  isAcceptingPatients: boolean;

  suspensionReason?: string;
}

// ========================================
// Clinic Types
// ========================================

export interface ClinicAddress {
  line1: string;
  line2?: string;
  city: string;
  region?: string;
  postalCode?: string;
  country: string;
}

export interface GeoLocation {
  type: "Point";
  coordinates: [number, number];
}

export type ClinicStatus = "active" | "inactive";

export interface ClinicDocument extends BaseDocument {
  name: string;
  slug: string;
  description?: string;
isPublished: boolean;
 
  doctorName?: string;
doctorEmail?: string;

  phone: string;
  email?: string;

  address: ClinicAddress;
  location?: GeoLocation;

  // Better Auth User IDs
  createdByUserId: string;
  operatorUserIds: string[];

  // Doctor Profile References
  doctorProfileIds: ObjectId[];

  status: ClinicStatus;
}

// ========================================
// Department Types
// ========================================

export interface DepartmentDocument extends BaseDocument {
  name: string;
  slug: string;
  description: string;
  icon?: string;

  isActive: boolean;
  sortOrder: number;
}


export type SupportTicketStatus =
  | "open"
  | "in_progress"
  | "resolved";

export interface SupportTicketDocument extends BaseDocument {
  name: string;
  email: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  source: "contact_page";
}

export interface UserProfileDocument extends BaseDocument {
  userId: string;
  phone: string;
  bio: string;
}