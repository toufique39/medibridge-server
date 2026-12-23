import type { Filter } from "mongodb";

import {
  paymentsCollection,
  appointmentsCollection,
  doctorProfilesCollection,
  clinicsCollection,
} from "../config/collections.js";

import type {
  PaymentDocument,
} from "../types/booking.types.js";

interface PaginationInput {
  page: number;
  limit: number;
}

export async function getPatientPaymentHistory(
  patientUserId: string,
  pagination: PaginationInput,
) {
  const { page, limit } = pagination;
  const skip = (page - 1) * limit;

  const filter: Filter<PaymentDocument> = {
    patientUserId,
  };

  const [payments, total] = await Promise.all([
    paymentsCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    paymentsCollection.countDocuments(filter),
  ]);

  if (payments.length === 0) {
    return {
      items: [],
      pagination: {
        page,
        limit,
        total,
        totalPages: 0,
      },
    };
  }

  // Collect unique appointment IDs.
  const appointmentIds = [
    ...new Map(
      payments.map((payment) => [
        payment.appointmentId.toString(),
        payment.appointmentId,
      ]),
    ).values(),
  ];

  const appointments = await appointmentsCollection
    .find(
      {
        _id: { $in: appointmentIds },
        patientUserId,
      },
      {
        projection: {
          _id: 1,
          doctorProfileId: 1,
          clinicId: 1,
          startAt: 1,
          endAt: 1,
          mode: 1,
        },
      },
    )
    .toArray();

  const doctorProfileIds = [
    ...new Map(
      appointments.map((appointment) => [
        appointment.doctorProfileId.toString(),
        appointment.doctorProfileId,
      ]),
    ).values(),
  ];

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

  const appointmentMap = new Map(
    appointments.map((appointment) => [
      appointment._id.toString(),
      appointment,
    ]),
  );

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

  const items = payments.map((payment) => {
    const appointment = appointmentMap.get(
      payment.appointmentId.toString(),
    );

    const doctor = appointment
      ? doctorMap.get(appointment.doctorProfileId.toString())
      : undefined;

    const clinic =
      appointment?.clinicId
        ? clinicMap.get(appointment.clinicId.toString())
        : undefined;

    return {
      id: payment._id.toString(),

      bookingReference: payment.bookingReference,

      transactionId: payment.providerTransactionId ?? null,

      provider: payment.provider,

      amountMinor: payment.amountMinor,
      currency: payment.currency,

      status: payment.status,

      createdAt: payment.createdAt.toISOString(),

      appointment: appointment
        ? {
            startAt: appointment.startAt.toISOString(),
            endAt: appointment.endAt.toISOString(),
            mode: appointment.mode,

            doctor: {
              name: doctor?.doctorName ?? "Medical Specialist",
              professionalTitle:
                doctor?.professionalTitle ?? "Specialist",
            },

            clinic: clinic
              ? {
                  name: clinic.name,
                  city: clinic.address?.city ?? "",
                }
              : null,
          }
        : null,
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