import type { Filter } from "mongodb";

import {
  appointmentsCollection,
  doctorProfilesCollection,
  clinicsCollection,
} from "../config/collections.js";

import type {
  AppointmentDocument,
} from "../types/booking.types.js";

const ACTIVE_APPOINTMENT_STATUSES = [
  "pending",
  "confirmed",
  "in_progress",
] as const;

export type PatientAppointmentFilter =
  | "upcoming"
  | "completed"
  | "cancelled"
  | "all";

interface PaginationInput {
  page: number;
  limit: number;
}

export async function getPatientAppointments(
  patientUserId: string,
  status: PatientAppointmentFilter,
  pagination: PaginationInput,
) {
  const { page, limit } = pagination;
  const skip = (page - 1) * limit;
  const now = new Date();

  const filter: Filter<AppointmentDocument> = {
    patientUserId,
  };

  if (status === "upcoming") {
    filter.status = {
      $in: [...ACTIVE_APPOINTMENT_STATUSES],
    };
    filter.endAt = { $gte: now };
  }

  if (status === "completed") {
    filter.status = "completed";
  }

  if (status === "cancelled") {
    filter.status = "cancelled";
  }

  const sort =
    status === "upcoming"
      ? { startAt: 1 as const }
      : { startAt: -1 as const };

  const [appointments, total] = await Promise.all([
    appointmentsCollection
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .toArray(),

    appointmentsCollection.countDocuments(filter),
  ]);

  // Collect doctor profile IDs for this page.
  const doctorProfileIds = [
    ...new Map(
      appointments.map((appointment) => [
        appointment.doctorProfileId.toString(),
        appointment.doctorProfileId,
      ]),
    ).values(),
  ];

  // Collect clinic IDs for this page.
  const clinicIds = [
    ...new Map(
      appointments
        .filter((appointment) => Boolean(appointment.clinicId))
        .map((appointment) => [
          appointment.clinicId!.toString(),
          appointment.clinicId!,
        ]),
    ).values(),
  ];

  const [doctors, clinics] = await Promise.all([
    doctorProfileIds.length > 0
      ? doctorProfilesCollection
          .find(
            { _id: { $in: doctorProfileIds } },
            {
              projection: {
                _id: 1,
                doctorName: 1,
                professionalTitle: 1,
              },
            },
          )
          .toArray()
      : Promise.resolve([]),

    clinicIds.length > 0
      ? clinicsCollection
          .find(
            { _id: { $in: clinicIds } },
            {
              projection: {
                _id: 1,
                name: 1,
                "address.city": 1,
              },
            },
          )
          .toArray()
      : Promise.resolve([]),
  ]);

  const doctorMap = new Map(
    doctors.map((doctor) => [
      doctor._id.toString(),
      doctor,
    ]),
  );

  const clinicMap = new Map(
    clinics.map((clinic) => [
      clinic._id.toString(),
      clinic,
    ]),
  );

  const items = appointments.map((appointment) => {
    const doctor = doctorMap.get(
      appointment.doctorProfileId.toString(),
    );

    const clinic = appointment.clinicId
      ? clinicMap.get(appointment.clinicId.toString())
      : undefined;

    return {
      id: appointment._id.toString(),
      bookingReference: appointment.bookingReference,

      doctor: {
        name: doctor?.doctorName ?? "Medical Specialist",
        professionalTitle:
          doctor?.professionalTitle ?? "Verified Specialist",
      },

      clinic: clinic
        ? {
            name: clinic.name,
            city: clinic.address?.city ?? "",
          }
        : null,

      startAt: appointment.startAt.toISOString(),
      endAt: appointment.endAt.toISOString(),

      mode: appointment.mode,

      feeAmountMinor: appointment.feeAmountMinor,
      currency: appointment.currency,

      status: appointment.status,
      paymentStatus: appointment.paymentStatus,
    };
  });

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}