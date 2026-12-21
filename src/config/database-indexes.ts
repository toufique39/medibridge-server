
import {
  doctorProfilesCollection,
  clinicsCollection,
  departmentsCollection,
} from "./collections.js";

export async function createApplicationIndexes(): Promise<void> {
  console.log("Creating MediBridge database indexes...");

  await Promise.all([
    // ======================================
    // Doctor Profile Indexes
    // ======================================

    doctorProfilesCollection.createIndex(
      { userId: 1 },
      {
        unique: true,
        name: "uniq_doctor_user_id",
      }
    ),

    doctorProfilesCollection.createIndex(
      {
        verificationStatus: 1,
        createdAt: -1,
      },
      {
        name: "idx_doctor_verification_created",
      }
    ),

    doctorProfilesCollection.createIndex(
      {
        specialtyIds: 1,
        verificationStatus: 1,
        isAcceptingPatients: 1,
      },
      {
        name: "idx_doctor_specialties_status",
      }
    ),

    doctorProfilesCollection.createIndex(
      { clinicIds: 1 },
      {
        name: "idx_doctor_clinics",
      }
    ),

    // ======================================
    // Clinic Indexes
    // ======================================

    clinicsCollection.createIndex(
      { slug: 1 },
      {
        unique: true,
        name: "uniq_clinic_slug",
      }
    ),

    clinicsCollection.createIndex(
      {
        "address.city": 1,
        status: 1,
      },
      {
        name: "idx_clinic_city_status",
      }
    ),

    clinicsCollection.createIndex(
      { operatorUserIds: 1 },
      {
        name: "idx_clinic_operators",
      }
    ),

    clinicsCollection.createIndex(
      { location: "2dsphere" },
      {
        name: "idx_clinic_location",
      }
    ),

    // ======================================
    // Department Indexes
    // ======================================

    departmentsCollection.createIndex(
      { slug: 1 },
      {
        unique: true,
        name: "uniq_department_slug",
      }
    ),

    departmentsCollection.createIndex(
      {
        isActive: 1,
        sortOrder: 1,
      },
      {
        name: "idx_department_active_order",
      }
    ),
  ]);

  console.log(
    "MediBridge database indexes created successfully."
  );
}
