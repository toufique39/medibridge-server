
import {
  doctorProfilesCollection,
  clinicsCollection,
  departmentsCollection,
  availabilitySlotsCollection,
  appointmentsCollection,
  paymentsCollection,
  prescriptionsCollection,
  reviewsCollection,
  wishlistsCollection,
  supportTicketsCollection,
  userProfilesCollection,
} from "./collections.js";

export async function createApplicationIndexes(): Promise<void> {
  console.log("Creating MediBridge database indexes...");

  await Promise.all([

    // ======================================
    // DOCTOR PROFILE INDEXES
    // ======================================

    doctorProfilesCollection.createIndex(
      { userId: 1 },
      {
        unique: true,
        name: "uniq_doctor_user_id",
      }
    ),

    doctorProfilesCollection.createIndex(
      { verificationStatus: 1, createdAt: -1 },
      {
        name: "idx_doctor_verification_created",
      },
      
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
doctorProfilesCollection.createIndex(
  {
    licenseIssuingAuthority: 1,
    licenseNumber: 1,
  },
  {
    unique: true,
    name: "uniq_doctor_license",
  }
),



    userProfilesCollection.createIndex(
      { userId: 1 },
      {
        unique: true,
        name: "idx_user_profile_user_id",
      },
    ),

// Doctor experience sorting
doctorProfilesCollection.createIndex(
  {
    verificationStatus: 1,
    experienceYears: -1,
  },
  {
    name: "idx_doctor_experience",
  }
),

// Doctor rating sorting (public search + featured)
doctorProfilesCollection.createIndex(
  {
    verificationStatus: 1,
    ratingAverage: -1,
    reviewCount: -1,
  },
  {
    name: "idx_doctor_rating",
  }
),

    // ======================================
    // CLINIC INDEXES
    // ======================================

    clinicsCollection.createIndex(
      { slug: 1 },
      {
        unique: true,
        name: "uniq_clinic_slug",
      }
    ),

    clinicsCollection.createIndex(
      { "address.city": 1, status: 1 },
      {
        name: "idx_clinic_city_status",
      }
    ),

    clinicsCollection.createIndex(
      { status: 1, name: 1 },
      {
        name: "idx_clinic_status_name",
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
    // DEPARTMENT INDEXES
    // ======================================

    departmentsCollection.createIndex(
      { slug: 1 },
      {
        unique: true,
        name: "uniq_department_slug",
      }
    ),

    departmentsCollection.createIndex(
      { isActive: 1, sortOrder: 1 },
      {
        name: "idx_department_active_order",
      }
    ),

    // ======================================
    // AVAILABILITY SLOT INDEXES
    // ======================================


    // Upcoming available BDT consultation fee filtering
availabilitySlotsCollection.createIndex(
  {
    status: 1,
    currency: 1,
    startAt: 1,
    feeAmountMinor: 1,
    doctorUserId: 1,
  },
  {
    name: "idx_available_slot_fee_search",
  }
),

    availabilitySlotsCollection.createIndex(
      {
        doctorUserId: 1,
        startAt: 1,
        endAt: 1,
      },
      {
        unique: true,
        name: "uniq_doctor_exact_slot",
      }
    ),

    availabilitySlotsCollection.createIndex(
      {
        doctorUserId: 1,
        status: 1,
        startAt: 1,
      },
      {
        name: "idx_doctor_available_slots",
      }
    ),

    availabilitySlotsCollection.createIndex(
      {
        clinicId: 1,
        startAt: 1,
        status: 1,
      },
      {
        name: "idx_clinic_slots",
      }
    ),

    // ======================================
    // APPOINTMENT INDEXES
    // ======================================

    appointmentsCollection.createIndex(
      { bookingReference: 1 },
      {
        unique: true,
        name: "uniq_booking_reference",
      }
    ),

    // Prevent multiple non-cancelled
    // appointments using the same slot.

    appointmentsCollection.createIndex(
      { slotId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          slotClaimed: true,
        },
        name: "uniq_claimed_appointment_slot",
      }
    ),

    appointmentsCollection.createIndex(
      {
        doctorUserId: 1,
        status: 1,
        startAt: 1,
      },
      {
        name: "idx_doctor_appointments",
      }
    ),

    appointmentsCollection.createIndex(
      {
        patientUserId: 1,
        status: 1,
        startAt: -1,
      },
      {
        name: "idx_patient_appointments",
      }
    ),

    appointmentsCollection.createIndex(
      { slotId: 1, status: 1 },
      {
        name: "idx_appointment_slot_status",
      }
    ),

    // ======================================
    // PAYMENT INDEXES
    // ======================================

    paymentsCollection.createIndex(
      {
        appointmentId: 1,
        createdAt: -1,
      },
      {
        name: "idx_appointment_payments",
      }
    ),

    paymentsCollection.createIndex(
      {
        patientUserId: 1,
        createdAt: -1,
      },
      {
        name: "idx_patient_payments",
      }
    ),

    paymentsCollection.createIndex(
      {
        provider: 1,
        providerTransactionId: 1,
      },
      {
        unique: true,
        partialFilterExpression: {
          providerTransactionId: {
            $type: "string",
          },
        },
        name: "uniq_provider_transaction",
      }
    ),
{
  collection: paymentsCollection,
  index: { patientUserId: 1, createdAt: -1 },
  options: {
    name: "idx_payment_patient_created",
  },
},
    // ======================================
    // PRESCRIPTION INDEXES
    // ======================================

    prescriptionsCollection.createIndex(
      { appointmentId: 1 },
      {
        unique: true,
        name: "uniq_appointment_prescription",
      }
    ),

    prescriptionsCollection.createIndex(
      {
        patientUserId: 1,
        issuedAt: -1,
      },
      {
        name: "idx_patient_prescriptions",
      }
    ),

    prescriptionsCollection.createIndex(
      {
        doctorUserId: 1,
        issuedAt: -1,
      },
      {
        name: "idx_doctor_prescriptions",
      }
    ),

    // ======================================
    // REVIEW INDEXES
    // ======================================

    reviewsCollection.createIndex(
      { appointmentId: 1 },
      {
        unique: true,
        name: "uniq_appointment_review",
      }
    ),

    reviewsCollection.createIndex(
      {
        doctorProfileId: 1,
        status: 1,
        createdAt: -1,
      },
      {
        name: "idx_doctor_reviews",
      }
    ),

    {
  collection: reviewsCollection,
  index: { isPublished: 1, createdAt: -1 },
  options: { name: "idx_public_reviews_created" },
},

    // ======================================
    // WISHLIST INDEXES
    // ======================================

    wishlistsCollection.createIndex(
      {
        patientUserId: 1,
        doctorProfileId: 1,
      },
      {
        unique: true,
        name: "uniq_patient_wishlist_doctor",
      }
    ),

    wishlistsCollection.createIndex(
      {
        doctorProfileId: 1,
      },
      {
        name: "idx_wishlist_doctors",
      }
    ),

    // ======================================
    // SUPPORT TICKET INDEXES
    // ======================================

    supportTicketsCollection.createIndex(
      {
        status: 1,
        createdAt: -1,
      },
      {
        name: "idx_support_status_created",
      }
    ),

    supportTicketsCollection.createIndex(
      {
        requesterUserId: 1,
        createdAt: -1,
      },
      {
        name: "idx_user_support_tickets",
      }
    ),

  ]);

  console.log(
    "MediBridge database indexes created successfully."
  );
}
