
import {
  Filter,
  ObjectId,
} from "mongodb";

import {
  doctorProfilesCollection,
  departmentsCollection,
  clinicsCollection,
  availabilitySlotsCollection,
} from "../config/collections.js";

import type {
  DoctorProfileDocument,
} from "../types/database.types.js";

import type {
  AvailabilitySlotDocument,
} from "../types/booking.types.js";

import { AppError } from "../utils/app-error.js";

// ========================================
// Types
// ========================================

export interface DoctorSearchInput {
  keyword?: string;
  department?: string;
  city?: string;
  minFee?: number;
  maxFee?: number;
  sort:
    | "rating_desc"
    | "experience_desc"
    | "newest";
  page: number;
  limit: number;
}

export interface PublicDoctorResult {
  id: string;
  doctorName: string;
  professionalTitle: string;
  bio: string;
  experienceYears: number;
  ratingAverage: number;
  reviewCount: number;
  isAcceptingPatients: boolean;

  departments: {
    name: string;
    slug: string;
  }[];

  clinics: {
    name: string;
    city: string;
  }[];

  minimumAvailableFeeMinor: number | null;
  currency: "BDT";
  nextAvailableAt: Date | null;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ========================================
// Enrich Public Doctor Results
// ========================================

async function enrichDoctorResults(
  profiles: DoctorProfileDocument[]
): Promise<PublicDoctorResult[]> {
  if (profiles.length === 0) {
    return [];
  }

  const specialtyIds = [
    ...new Map(
      profiles.flatMap((doctor) =>
        doctor.specialtyIds.map((id) => [
          id.toString(),
          id,
        ])
      )
    ).values(),
  ];

  const clinicIds = [
    ...new Map(
      profiles.flatMap((doctor) =>
        doctor.clinicIds.map((id) => [
          id.toString(),
          id,
        ])
      )
    ).values(),
  ];

  const doctorUserIds = profiles.map(
    (doctor) => doctor.userId
  );

  const now = new Date();

  // Load related departments, clinics and
  // upcoming available BDT slots in parallel.

  const [departments, clinics, slotSummaries] =
    await Promise.all([
      departmentsCollection
        .find(
          {
            _id: { $in: specialtyIds },
            isActive: true,
          },
          {
            projection: {
              name: 1,
              slug: 1,
            },
          }
        )
        .toArray(),

      clinicsCollection
        .find(
          {
            _id: { $in: clinicIds },
            status: "active",
          },
          {
            projection: {
              name: 1,
              "address.city": 1,
            },
          }
        )
        .toArray(),

      availabilitySlotsCollection
        .aggregate<{
          _id: string;
          minimumFee: number;
          nextAvailableAt: Date;
        }>([
          {
            $match: {
              doctorUserId: {
                $in: doctorUserIds,
              },
              status: "available",
              currency: "BDT",
              startAt: {
                $gte: now,
              },
            },
          },
          {
            $group: {
              _id: "$doctorUserId",

              minimumFee: {
                $min: "$feeAmountMinor",
              },

              nextAvailableAt: {
                $min: "$startAt",
              },
            },
          },
        ])
        .toArray(),
    ]);

  const departmentMap = new Map(
    departments.map((department) => [
      department._id.toString(),
      {
        name: department.name,
        slug: department.slug,
      },
    ])
  );

  const clinicMap = new Map(
    clinics.map((clinic) => [
      clinic._id.toString(),
      {
        name: clinic.name,
        city: clinic.address.city,
      },
    ])
  );

  const slotMap = new Map(
    slotSummaries.map((slot) => [
      slot._id,
      {
        minimumFee: slot.minimumFee,
        nextAvailableAt: slot.nextAvailableAt,
      },
    ])
  );

  return profiles.map((doctor) => {
    const availableSlot = slotMap.get(doctor.userId);

    return {
      id: doctor._id.toString(),

      doctorName: doctor.doctorName,
      professionalTitle: doctor.professionalTitle,
      bio: doctor.bio,
      experienceYears: doctor.experienceYears,

      ratingAverage: doctor.ratingAverage,
      reviewCount: doctor.reviewCount,

      isAcceptingPatients: doctor.isAcceptingPatients,

      departments: doctor.specialtyIds
        .map((id) =>
          departmentMap.get(id.toString())
        )
        .filter(
          (item): item is NonNullable<typeof item> =>
            item !== undefined
        ),

      clinics: doctor.clinicIds
        .map((id) =>
          clinicMap.get(id.toString())
        )
        .filter(
          (item): item is NonNullable<typeof item> =>
            item !== undefined
        ),

      minimumAvailableFeeMinor:
        availableSlot?.minimumFee ?? null,

      currency: "BDT",

      nextAvailableAt:
        availableSlot?.nextAvailableAt ?? null,
    };
  });
}

// ========================================
// Search Doctors
// ========================================

export async function searchDoctors(
  input: DoctorSearchInput
) {
  const filter: Filter<DoctorProfileDocument> = {
    verificationStatus: "approved",
  };

  const now = new Date();

  // ======================================
  // 1. Keyword Search
  // ======================================

  if (input.keyword) {
    const keyword = new RegExp(
      escapeRegex(input.keyword),
      "i"
    );

    filter.$or = [
      { doctorName: keyword },
      { professionalTitle: keyword },
      { bio: keyword },
    ];
  }

  // ======================================
  // 2. Department Filtering
  // ======================================

  if (input.department) {
    const department =
      await departmentsCollection.findOne({
        slug: input.department,
        isActive: true,
      });

    if (!department) {
      return {
        doctors: [],
        pagination: {
          page: input.page,
          limit: input.limit,
          total: 0,
          totalPages: 0,
        },
      };
    }

    filter.specialtyIds = {
      $in: [department._id],
    };
  }

  // ======================================
  // 3. City / Location Filtering
  // ======================================

  if (input.city) {
    const cityPattern = new RegExp(
      escapeRegex(input.city),
      "i"
    );

    const matchingClinics =
      await clinicsCollection
        .find({
          "address.city": cityPattern,
          status: "active",
        })
        .project({ _id: 1 })
        .toArray();

    const matchingClinicIds =
      matchingClinics.map((clinic) => clinic._id);

    if (matchingClinicIds.length === 0) {
      return {
        doctors: [],
        pagination: {
          page: input.page,
          limit: input.limit,
          total: 0,
          totalPages: 0,
        },
      };
    }

    filter.clinicIds = {
      $in: matchingClinicIds,
    };
  }

  // ======================================
  // 4. Consultation Fee Filtering
  // ======================================

  if (
    input.minFee !== undefined ||
    input.maxFee !== undefined
  ) {
    const feeFilter: Record<string, number> = {};

    if (input.minFee !== undefined) {
      feeFilter.$gte = Math.round(
        input.minFee * 100
      );
    }

    if (input.maxFee !== undefined) {
      feeFilter.$lte = Math.round(
        input.maxFee * 100
      );
    }

    const slotFilter: Filter<AvailabilitySlotDocument> = {
      status: "available",
      currency: "BDT",
      startAt: {
        $gte: now,
      },
      feeAmountMinor: feeFilter,
    };

    const matchingDoctorIds =
      await availabilitySlotsCollection.distinct(
        "doctorUserId",
        slotFilter
      );

    if (matchingDoctorIds.length === 0) {
      return {
        doctors: [],
        pagination: {
          page: input.page,
          limit: input.limit,
          total: 0,
          totalPages: 0,
        },
      };
    }

    filter.userId = {
      $in: matchingDoctorIds,
    };
  }

  // ======================================
  // 5. Sorting
  // ======================================

  const sortOptions = {
    rating_desc: {
      ratingAverage: -1,
      reviewCount: -1,
    },

    experience_desc: {
      experienceYears: -1,
    },

    newest: {
      createdAt: -1,
    },
  } as const;

  const sort = sortOptions[input.sort];

  // ======================================
  // 6. Pagination
  // ======================================

  const skip = (input.page - 1) * input.limit;

  const [profiles, total] = await Promise.all([
    doctorProfilesCollection
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(input.limit)
      .toArray(),

    doctorProfilesCollection.countDocuments(filter),
  ]);

  // ======================================
  // 7. Enrich Public Results
  // ======================================

  const doctors = await enrichDoctorResults(profiles);

  return {
    doctors,

    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages: Math.ceil(total / input.limit),
    },
  };
}

// ========================================
// Get One Public Doctor Profile
// ========================================

export async function getPublicDoctorById(
  doctorId: string
): Promise<PublicDoctorResult | null> {
  if (!/^[0-9a-fA-F]{24}$/.test(doctorId)) {
    throw new AppError(400, "Invalid doctor profile ID.");
  }

  const profile = await doctorProfilesCollection.findOne({
    _id: new ObjectId(doctorId),
    verificationStatus: "approved",
  });

  if (!profile) {
    return null;
  }

  const [doctor] = await enrichDoctorResults([profile]);

  return doctor;
}
