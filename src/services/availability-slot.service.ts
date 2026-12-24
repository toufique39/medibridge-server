import { ObjectId, type ClientSession } from "mongodb";

import {
  db,
  mongoClient,
} from "../config/db.js";

import {
  availabilitySlotsCollection,
  appointmentsCollection,
  doctorProfilesCollection,
  clinicsCollection,
} from "../config/collections.js";

import type {
  AvailabilitySlotInput,
} from "../validators/availability-slot.validator.js";

import type {
  AvailabilitySlotDocument,
} from "../types/booking.types.js";

const DHAKA_TIME_ZONE = "Asia/Dhaka";
const DHAKA_OFFSET = "+06:00";

const ACTIVE_APPOINTMENT_STATUSES = [
  "confirmed",
  "in_progress",
] as const;

interface OperatorIdentity {
  id: string;
  name: string;
  email: string;
}

interface ScheduleLockDocument {
  _id: string;
  revision: number;
  updatedAt: Date;
}

type SlotOperationResult =
  | { success: true; slotId?: string }
  | {
      success: false;
      reason:
        | "not_found"
        | "already_booked"
        | "overlap"
        | "invalid_clinic"
        | "profile_not_found"
        |  "invalid_time";

    };

function convertDhakaDateTime(
  date: string,
  time: string,
): Date {
  return new Date(
    `${date}T${time}:00${DHAKA_OFFSET}`,
  );
}

function getScheduleLockKey(
  doctorUserId: string,
  date: string,
): string {
  return `${doctorUserId}:${date}`;
}

function getDhakaDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

async function acquireScheduleLocks(
  session: ClientSession,
  doctorUserId: string,
  dates: string[],
) {
  const lockCollection =
    db.collection<ScheduleLockDocument>("slotScheduleLocks");

  const uniqueDates = [...new Set(dates)].sort();

  // Writing the same lock document serializes concurrent
  // slot operations for the same doctor and local calendar day.
  for (const date of uniqueDates) {
    const lockKey = getScheduleLockKey(doctorUserId, date);

    await lockCollection.updateOne(
      { _id: lockKey },
      {
        $inc: { revision: 1 },
        $set: { updatedAt: new Date() },
      },
      {
        upsert: true,
        session,
      },
    );
  }
}

async function hasSlotOverlap(
  doctorUserId: string,
  startAt: Date,
  endAt: Date,
  session: ClientSession,
  excludeSlotId?: ObjectId,
): Promise<boolean> {
  const slotFilter: Record<string, unknown> = {
    doctorUserId,
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
  };

  if (excludeSlotId) {
    slotFilter._id = { $ne: excludeSlotId };
  }

  const slotConflict = await availabilitySlotsCollection.findOne(
    slotFilter,
    { session },
  );

  if (slotConflict) {
    return true;
  }

  // Confirmed and in-progress appointments always reserve their time.
  // Pending appointments reserve time only while their slot claim is active.
  const now = new Date();

  const appointmentConflict = await appointmentsCollection.findOne(
    {
      doctorUserId,
      startAt: { $lt: endAt },
      endAt: { $gt: startAt },
      $or: [
        {
          status: { $in: [...ACTIVE_APPOINTMENT_STATUSES] },
        },
        {
          status: "pending",
          slotClaimed: true,
          $or: [
            { holdExpiresAt: { $gt: now } },
            { holdExpiresAt: { $exists: false } },
            { $expr: { $eq: ["$holdExpiresAt", null] } },
          ],
        },
      ],
    },
    { session },
  );

  return Boolean(appointmentConflict);
}

async function validateDoctorAndClinic(
  operator: OperatorIdentity,
  input: AvailabilitySlotInput,
) {
  const doctorProfile = await doctorProfilesCollection.findOne({
    userId: operator.id,
    verificationStatus: "approved",
  });

  if (!doctorProfile) {
    return {
      success: false as const,
      reason: "profile_not_found" as const,
    };
  }

  let clinicId: ObjectId | null = null;

  if (input.clinicId) {
    clinicId = new ObjectId(input.clinicId);

    const isAffiliated = doctorProfile.clinicIds.some(
      (id) => id.equals(clinicId!),
    );

    if (!isAffiliated) {
      return {
        success: false as const,
        reason: "invalid_clinic" as const,
      };
    }

    const clinic = await clinicsCollection.findOne({
      _id: clinicId,
      status: "active",
    });

    if (!clinic) {
      return {
        success: false as const,
        reason: "invalid_clinic" as const,
      };
    }
  }

  return {
    success: true as const,
    doctorProfile,
    clinicId,
  };
}

function buildSlotDocument(
  operator: OperatorIdentity,
  doctorProfileId: ObjectId,
  clinicId: ObjectId | null,
  input: AvailabilitySlotInput,
  existing?: AvailabilitySlotDocument,
): AvailabilitySlotDocument {
  const startAt = convertDhakaDateTime(
    input.date,
    input.startTime,
  );

  const endAt = convertDhakaDateTime(
    input.date,
    input.endTime,
  );

  const now = new Date();

  return {
    ...(existing ?? {
      _id: new ObjectId(),
      createdAt: now,
    }),

    doctorUserId: operator.id,
    doctorProfileId,
    clinicId: clinicId ?? undefined,

    startAt,
    endAt,

    timeZone: DHAKA_TIME_ZONE,

    mode: input.mode,

    feeAmountMinor: Math.round(input.feeAmount * 100),
    currency: "BDT",

    status: "available",

    createdByUserId: operator.id,

    note: input.note.trim(),

    updatedAt: now,
  } as AvailabilitySlotDocument;
}

export async function createAvailabilitySlot(
  operator: OperatorIdentity,
  input: AvailabilitySlotInput,
): Promise<SlotOperationResult> {
  const startAt = convertDhakaDateTime(
    input.date,
    input.startTime,
  );

  

  const endAt = convertDhakaDateTime(
    input.date,
    input.endTime,
  );

  if (
    Number.isNaN(startAt.getTime()) ||
    Number.isNaN(endAt.getTime()) ||
    startAt <= new Date() ||
    endAt <= startAt
  ) {
    return {
      success: false,
      reason: "overlap",
    };
  }

  const validation = await validateDoctorAndClinic(
    operator,
    input,
  );

  if (!validation.success) {
    return validation;
  }

  const slot = buildSlotDocument(
    operator,
    validation.doctorProfile._id,
    validation.clinicId,
    input,
  );

  const session = mongoClient.startSession();

  let outcome: SlotOperationResult = {
    success: false,
    reason: "overlap",
  };

  try {
    await session.withTransaction(async () => {
      await acquireScheduleLocks(
        session,
        operator.id,
        [input.date],
      );

      const conflict = await hasSlotOverlap(
        operator.id,
        startAt,
        endAt,
        session,
      );

      if (conflict) {
        outcome = {
          success: false,
          reason: "overlap",
        };
        return;
      }

      await availabilitySlotsCollection.insertOne(
        slot,
        { session },
      );

      outcome = {
        success: true,
        slotId: slot._id.toString(),
      };
    });
  } finally {
    await session.endSession();
  }

  return outcome;
}

export async function getOperatorAvailabilitySlots(
  operatorUserId: string,
) {
  const slots = await availabilitySlotsCollection
    .find({
      doctorUserId: operatorUserId,
    })
    .sort({ startAt: 1 })
    .limit(200)
    .toArray();

  return slots.map((slot) => ({
    id: slot._id.toString(),

    startAt: slot.startAt.toISOString(),
    endAt: slot.endAt.toISOString(),

    timeZone: slot.timeZone,

    mode: slot.mode,

    feeAmountMinor: slot.feeAmountMinor,
    currency: slot.currency,

    status: slot.status,

    clinicId: slot.clinicId?.toString() ?? null,

    note: slot.note ?? "",
  }));
}

export async function updateAvailabilitySlot(
  operator: OperatorIdentity,
  slotId: string,
  input: AvailabilitySlotInput,
): Promise<SlotOperationResult> {
  if (!ObjectId.isValid(slotId)) {
    return {
      success: false,
      reason: "not_found",
    };
  }

  const id = new ObjectId(slotId);

  const existing = await availabilitySlotsCollection.findOne({
    _id: id,
    doctorUserId: operator.id,
  });

  if (!existing) {
    return {
      success: false,
      reason: "not_found",
    };
  }

  const validation = await validateDoctorAndClinic(
    operator,
    input,
  );

  if (!validation.success) {
    return validation;
  }

  const startAt = convertDhakaDateTime(
    input.date,
    input.startTime,
  );

  const endAt = convertDhakaDateTime(
    input.date,
    input.endTime,
  );

  if (
    startAt <= new Date() ||
    endAt <= startAt
  ) {
    return {
      success: false,
      reason: "overlap",
    };
  }

  const session = mongoClient.startSession();

  let outcome: SlotOperationResult = {
    success: false,
    reason: "not_found",
  };

  try {
    await session.withTransaction(async () => {
      const current = await availabilitySlotsCollection.findOne(
        {
          _id: id,
          doctorUserId: operator.id,
        },
        { session },
      );

      if (!current) {
        outcome = {
          success: false,
          reason: "not_found",
        };
        return;
      }

      if (current.status !== "available") {
        outcome = {
          success: false,
          reason: "already_booked",
        };
        return;
      }

      const claimedAppointment = await appointmentsCollection.findOne(
        {
          slotId: id,
          slotClaimed: true,
        },
        { session },
      );

      if (claimedAppointment) {
        outcome = {
          success: false,
          reason: "already_booked",
        };
        return;
      }

      await acquireScheduleLocks(
        session,
        operator.id,
        [
          getDhakaDate(current.startAt),
          input.date,
        ],
      );

      const conflict = await hasSlotOverlap(
        operator.id,
        startAt,
        endAt,
        session,
        id,
      );

      if (conflict) {
        outcome = {
          success: false,
          reason: "overlap",
        };
        return;
      }

      const updatedSlot = buildSlotDocument(
        operator,
        validation.doctorProfile._id,
        validation.clinicId,
        input,
        current,
      );

      const result = await availabilitySlotsCollection.replaceOne(
        {
          _id: id,
          doctorUserId: operator.id,
          status: "available",
        },
        updatedSlot,
        { session },
      );

      if (result.modifiedCount !== 1) {
        outcome = {
          success: false,
          reason: "already_booked",
        };
        return;
      }

      outcome = {
        success: true,
        slotId: id.toString(),
      };
    });
  } finally {
    await session.endSession();
  }

  return outcome;
}

export async function deleteAvailabilitySlot(
  operator: OperatorIdentity,
  slotId: string,
): Promise<SlotOperationResult> {
  if (!ObjectId.isValid(slotId)) {
    return {
      success: false,
      reason: "not_found",
    };
  }

  const id = new ObjectId(slotId);

  const session = mongoClient.startSession();

  let outcome: SlotOperationResult = {
    success: false,
    reason: "not_found",
  };

  try {
    await session.withTransaction(async () => {
      const slot = await availabilitySlotsCollection.findOne(
        {
          _id: id,
          doctorUserId: operator.id,
        },
        { session },
      );

      if (!slot) {
        outcome = {
          success: false,
          reason: "not_found",
        };
        return;
      }

      if (slot.status !== "available") {
        outcome = {
          success: false,
          reason: "already_booked",
        };
        return;
      }

      await acquireScheduleLocks(
        session,
        operator.id,
        [getDhakaDate(slot.startAt)],
      );

      const claimedAppointment = await appointmentsCollection.findOne(
        {
          slotId: id,
          slotClaimed: true,
        },
        { session },
      );

      if (claimedAppointment) {
        outcome = {
          success: false,
          reason: "already_booked",
        };
        return;
      }

      const result = await availabilitySlotsCollection.deleteOne(
        {
          _id: id,
          doctorUserId: operator.id,
          status: "available",
        },
        { session },
      );

      outcome = result.deletedCount === 1
        ? { success: true }
        : { success: false, reason: "already_booked" };
    });
  } finally {
    await session.endSession();
  }

  return outcome;
}

export async function getOperatorAffiliatedClinics(
  operatorUserId: string,
) {
  const doctorProfile = await doctorProfilesCollection.findOne(
    {
      userId: operatorUserId,
      verificationStatus: "approved",
    },
    {
      projection: {
        _id: 1,
        clinicIds: 1,
      },
    },
  );

  if (!doctorProfile || doctorProfile.clinicIds.length === 0) {
    return [];
  }

  const clinics = await clinicsCollection
    .find(
      {
        _id: { $in: doctorProfile.clinicIds },
        status: "active",
      },
      {
        projection: {
          _id: 1,
          name: 1,
          "address.city": 1,
        },
      },
    )
    .sort({ name: 1 })
    .toArray();

  return clinics.map((clinic) => ({
    id: clinic._id.toString(),
    name: clinic.name,
    city: clinic.address?.city ?? "",
  }));
}