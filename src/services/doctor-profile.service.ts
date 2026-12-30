
import { ObjectId } from "mongodb";
import type {
  DoctorProfileDocument,
  DoctorVerificationStatus,
} from "../types/database.types.js";

import {
  doctorProfilesCollection,
  departmentsCollection,
  clinicsCollection,
} from "../config/collections.js";

import type {
  DoctorProfileInput,
  DoctorVerificationInput,
} from "../validators/doctor-profile.validator.js";

import { AppError } from "../utils/app-error.js";

// ========================================
// Validate Department and Clinic References
// ========================================

async function validateReferences(
  input: DoctorProfileInput
): Promise<{
  specialtyIds: ObjectId[];
  clinicIds: ObjectId[];
}> {
  const specialtyIds = input.specialtyIds.map(
    (id) => new ObjectId(id)
  );

  const clinicIds = input.clinicIds.map(
    (id) => new ObjectId(id)
  );

  const departmentCount =
    await departmentsCollection.countDocuments({
      _id: { $in: specialtyIds },
      isActive: true,
    });

  if (departmentCount !== specialtyIds.length) {
    throw new AppError(
      400,
      "One or more selected departments are unavailable."
    );
  }

  if (clinicIds.length > 0) {
    const clinicCount =
      await clinicsCollection.countDocuments({
        _id: { $in: clinicIds },
        status: "active",
      });

    if (clinicCount !== clinicIds.length) {
      throw new AppError(
        400,
        "One or more selected clinics are unavailable."
      );
    }
  }

  return {
    specialtyIds,
    clinicIds,
  };
}

// ========================================
// Submit or Resubmit Doctor Profile
// ========================================

export async function submitDoctorProfile(
  userId: string,
  doctorName: string,
  doctorEmail: string,
  input: DoctorProfileInput
): Promise<DoctorProfileDocument> {
  const existingProfile =
    await doctorProfilesCollection.findOne({
      userId,
    });

  // Approved or suspended profiles cannot
  // be replaced through the application form.
  if (
    existingProfile?.verificationStatus === "approved" ||
    existingProfile?.verificationStatus === "suspended"
  ) {
    throw new AppError(
      409,
      "Your current professional profile cannot be resubmitted through this endpoint."
    );
  }

  const normalizedLicenseNumber =
    input.licenseNumber.trim().toUpperCase();

  // Check for an existing license belonging to another doctor.
  const duplicateLicense =
    await doctorProfilesCollection.findOne({
      licenseNumber: normalizedLicenseNumber,
      licenseIssuingAuthority:
        input.licenseIssuingAuthority.trim(),
      userId: { $ne: userId },
    });

  if (duplicateLicense) {
    throw new AppError(
      409,
      "This medical license number is already registered."
    );
  }

  const { specialtyIds, clinicIds } =
    await validateReferences(input);

  const now = new Date();

  const updateData: Partial<DoctorProfileDocument> = {
     doctorName,
  doctorEmail,

    professionalTitle: input.professionalTitle,
    bio: input.bio,

    licenseNumber: normalizedLicenseNumber,
    licenseIssuingAuthority:
      input.licenseIssuingAuthority.trim(),
    licenseDocumentUrls: input.licenseDocumentUrls,

    specialtyIds,

    qualifications: input.qualifications,
    experienceYears: input.experienceYears,
    languages: input.languages,

    clinicIds,

    verificationStatus: "pending",
    isAcceptingPatients: false,

    ratingAverage:
      existingProfile?.ratingAverage ?? 0,

    reviewCount:
      existingProfile?.reviewCount ?? 0,

    updatedAt: now,
  };

  try {
    if (existingProfile) {
      // Allow resubmission from pending or rejected.
      const result =
        await doctorProfilesCollection.updateOne(
          {
            _id: existingProfile._id,
            userId,
            verificationStatus: {
              $in: ["pending", "rejected"],
            },
          },
          {
            $set: updateData,
            $unset: {
              verifiedByUserId: "",
              verifiedAt: "",
              rejectionReason: "",
              suspensionReason: "",
            },
          }
        );

      if (result.matchedCount !== 1) {
        throw new AppError(
          409,
          "The profile changed during submission. Please try again."
        );
      }

      const updatedProfile =
        await doctorProfilesCollection.findOne({
          _id: existingProfile._id,
          userId,
        });

      if (!updatedProfile) {
        throw new AppError(
          500,
          "Unable to retrieve the submitted profile."
        );
      }

      return updatedProfile;
    }

    const newProfile: DoctorProfileDocument = {
      _id: new ObjectId(),
      userId,

      ...updateData,

      createdAt: now,
      updatedAt: now,
    } as DoctorProfileDocument;

    await doctorProfilesCollection.insertOne(
      newProfile
    );

    return newProfile;

  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError(
        409,
        "A doctor profile or license with these details already exists."
      );
    }

    throw error;
  }
}

// ========================================
// Get Current Operator Profile
// ========================================

export async function getMyDoctorProfile(
  userId: string
): Promise<DoctorProfileDocument> {
  const profile =
    await doctorProfilesCollection.findOne({
      userId,
    });

  if (!profile) {
    throw new AppError(
      404,
      "Doctor profile has not been submitted yet."
    );
  }

  return profile;
}

// ========================================
// List Pending Doctor Applications
// ========================================

export async function getPendingDoctorProfiles(
  page: number,
  limit: number
) {
  const skip = (page - 1) * limit;

  const filter = {
    verificationStatus: "pending" as const,
  };

  const [profiles, total] = await Promise.all([
    doctorProfilesCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    doctorProfilesCollection.countDocuments(filter),
  ]);

  return {
    profiles,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// ========================================
// Admin Verification Decision
// ========================================

export async function reviewDoctorProfile(
  profileId: string,
  adminUserId: string,
  input: DoctorVerificationInput
): Promise<DoctorProfileDocument> {
  const _id = new ObjectId(profileId);

  const existing =
    await doctorProfilesCollection.findOne({
      _id,
    });

  if (!existing) {
    throw new AppError(
      404,
      "Doctor profile not found."
    );
  }

  const currentStatus = existing.verificationStatus;

  // Validate status transitions.
  const allowed =
    input.status === "approved"
      ? ["pending", "rejected", "suspended"].includes(currentStatus)
      : input.status === "rejected"
        ? currentStatus === "pending"
        : currentStatus === "approved";

  if (!allowed) {
    throw new AppError(
      409,
      `Cannot change doctor status from ${currentStatus} to ${input.status}.`
    );
  }

  const now = new Date();

  const setData: Partial<DoctorProfileDocument> = {
    verificationStatus: input.status,
    verifiedByUserId: adminUserId,
    updatedAt: now,
  };

  if (input.status === "approved") {
    setData.verifiedAt = now;
    setData.isAcceptingPatients = true;
  }

  if (input.status === "rejected") {
    setData.rejectionReason = input.reason;
  }

  if (input.status === "suspended") {
    setData.suspensionReason = input.reason;
    setData.isAcceptingPatients = false;
  }

  const unsetFields: Record<string, ""> = {};

  if (input.status === "approved") {
    unsetFields.rejectionReason = "";
    unsetFields.suspensionReason = "";
  }

  if (input.status === "rejected") {
    unsetFields.verifiedAt = "";
    unsetFields.suspensionReason = "";
  }

  if (input.status === "suspended") {
    unsetFields.verifiedAt = "";
    unsetFields.rejectionReason = "";
  }

  const update: {
    $set: typeof setData;
    $unset?: Record<string, "">;
  } = {
    $set: setData,
  };

  if (Object.keys(unsetFields).length > 0) {
    update.$unset = unsetFields;
  }

  const result =
    await doctorProfilesCollection.updateOne(
      {
        _id,
        verificationStatus: currentStatus,
      },
      update
    );

  if (result.matchedCount !== 1) {
    throw new AppError(
      409,
      "The application was modified by another administrator. Reload and try again."
    );
  }

  const updated =
    await doctorProfilesCollection.findOne({
      _id,
    });

  if (!updated) {
    throw new AppError(
      500,
      "Unable to retrieve the updated doctor profile."
    );
  }

  return updated;
}



export async function getDoctorProfilesByStatus(
  status: DoctorVerificationStatus,
  page: number,
  limit: number
) {
  const skip = (page - 1) * limit;

  const filter = {
    verificationStatus: status,
  };

  const [profiles, total] = await Promise.all([
    doctorProfilesCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    doctorProfilesCollection.countDocuments(filter),
  ]);

  return {
    profiles,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
