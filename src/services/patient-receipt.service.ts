import { ObjectId } from "mongodb";

import {
  paymentsCollection,
  appointmentsCollection,
  doctorProfilesCollection,
  clinicsCollection,
} from "../config/collections.js";

export async function getPatientReceiptData(
  paymentId: string,
  patientUserId: string,
) {
  if (!ObjectId.isValid(paymentId)) {
    return null;
  }

  // 1. Find this payment only if it belongs to the authenticated patient.
  const payment = await paymentsCollection.findOne({
    _id: new ObjectId(paymentId),
    patientUserId,
  });

  if (!payment) {
    return null;
  }

  // 2. Verify ownership of the linked appointment as well.
  const appointment = await appointmentsCollection.findOne({
    _id: payment.appointmentId,
    patientUserId,
  });

  if (!appointment) {
    return null;
  }

  // 3. Load the doctor and clinic details linked to the appointment.
  const [doctor, clinic] = await Promise.all([
    doctorProfilesCollection.findOne(
      {
        _id: appointment.doctorProfileId,
      },
      {
        projection: {
          _id: 1,
          doctorName: 1,
          professionalTitle: 1,
          licenseNumber: 1,
        },
      },
    ),

    appointment.clinicId
      ? clinicsCollection.findOne(
          {
            _id: appointment.clinicId,
          },
          {
            projection: {
              _id: 1,
              name: 1,
              "address.city": 1,
            },
          },
        )
      : Promise.resolve(null),
  ]);

  return {
    payment,
    appointment,
    doctor,
    clinic,
  };
}